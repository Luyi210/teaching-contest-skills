# Optional post-publish check. Only on a new, hosted Windows runner, after
# the old release has verified the published manifest against candidate.json.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows' -or
    $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:GITHUB_REPOSITORY -ne 'Luyi210/teaching-contest-skills') {
  throw 'Hosted release-check runner required'
}
$root = Join-Path $env:RUNNER_TEMP '真实更新 测试'
$folder = Join-Path $root 'XiaoLaoshi'
$exe = Join-Path $folder 'XiaoLaoshi.exe'
$source = Join-Path $env:RUNNER_TEMP 'previous\XiaoLaoshi'
$new = Join-Path $env:RUNNER_TEMP '备赛 测试\XiaoLaoshi'
$profileDir = Join-Path ([Environment]::GetFolderPath('ApplicationData')) '小老师备赛助手'
$record = Join-Path $profileDir '个人备赛.json'
if ((Test-Path -LiteralPath $root) -or (Test-Path -LiteralPath $profileDir)) {
  throw 'This test requires a fresh disposable runner profile'
}
function Read-Version([string]$At) {
  $pkg = [IO.File]::ReadAllText((Join-Path $At 'resources\app\package.json')) | ConvertFrom-Json
  if ($pkg.main -ne 'main.cjs') { throw 'Unexpected main entry' }
  return $pkg.version
}
$from = Read-Version $source
$to = Read-Version $new
if ($from -ne '0.18.0' -or [version]$to -le [version]$from) { throw 'Wrong release pair' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory((Join-Path $env:RUNNER_TEMP 'previous.zip'),$root)
if ((Read-Version $folder) -ne $from -or !(Test-Path -LiteralPath $exe)) { throw 'Old desktop extraction failed' }
[void][IO.Directory]::CreateDirectory($profileDir)
[IO.File]::WriteAllText($record, '{"schema":3,"track":"youth","level":"campus","tracks":{"youth":{"course":"虚构升级测试课"}}}')
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

# Search only the native message boxes owned by this test process. Never
# send global keystrokes or accept another process's prompts.
function Confirm-TestDialog([string]$message,[string]$action,[int]$seconds) {
  $owner = [System.Windows.Automation.PropertyCondition]::new(
    [System.Windows.Automation.AutomationElement]::ProcessIdProperty, [int]$oldApp.Id)
  $scope = [System.Windows.Automation.TreeScope]
  $desktop = [System.Windows.Automation.AutomationElement]::RootElement
  $deadline = [DateTime]::UtcNow.AddSeconds($seconds)
  while ([DateTime]::UtcNow -lt $deadline) {
    Start-Sleep -Milliseconds 600
    if ($oldApp.HasExited) { throw "Old desktop closed before $action" }
    foreach ($win in $desktop.FindAll($scope::Children,$owner)) {
      try {
        $nodes = $win.FindAll($scope::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
        $names = @($nodes | ForEach-Object { $_.Current.Name })
        if (($names -join ' ') -match '未能完成更新') { throw "Update failed while waiting for $action" }
        if (!(($names -join ' ').Contains($message))) { continue }
        foreach ($node in $nodes) {
          if ($node.Current.ProcessId -eq $oldApp.Id -and
              $node.Current.ControlType -eq [System.Windows.Automation.ControlType]::Button -and
              $node.Current.Name.Replace('&','') -eq $action -and $node.Current.IsEnabled) {
            $node.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
            Write-Output "PASS unmodified client displayed '$message' and accepted '$action' on the test profile"
            return
          }
        }
      } catch [System.Windows.Automation.ElementNotAvailableException] {
        # A transient native control was recreated; inspect the new dialog.
      }
    }
  }
  throw "No matching update confirmation for $action"
}

$oldApp = Start-Process -FilePath $exe -ArgumentList '--workbench' -PassThru
try {
  # Retain the handle to read ExitCode after the normal updater handoff.
  [void]$oldApp.Handle
  Confirm-TestDialog "发现新版本 $to" '立即更新' 45
  Confirm-TestDialog '新版已准备好，重启后生效' '已保存，重启更新' 270
  if (!$oldApp.WaitForExit(60000)) { throw 'Original release did not exit within 60 seconds' }
  $oldApp.Refresh()
  if ($oldApp.ExitCode -ne 0) { throw "Original release exit code $($oldApp.ExitCode)" }
  $deadline = [DateTime]::UtcNow.AddSeconds(85)
  $ready = $null
  while ([DateTime]::UtcNow -lt $deadline) {
    Start-Sleep -Milliseconds 600
    $pending = Get-ChildItem -LiteralPath $root -Force -Filter '.xls-*'
    if ($pending -or !(Test-Path -LiteralPath $exe)) { continue }
    $ready = Get-Process -Name XiaoLaoshi -ErrorAction SilentlyContinue |
      Where-Object { $_.Path -eq $exe -and $_.Id -ne $oldApp.Id -and $_.MainWindowHandle -ne 0 -and
        $_.Responding -and $_.MainWindowTitle -and $_.MainWindowTitle -notmatch 'Error|错误' } |
      Select-Object -First 1
    if ($ready) { break }
  }
  if (!$ready -or (Read-Version $folder) -ne $to) { throw 'Updated desktop did not become ready' }
  $saved = @(Get-ChildItem -LiteralPath $root -Directory -Filter "XiaoLaoshi-旧版-$from-*")
  if ($saved.Count -ne 1 -or (Read-Version $saved[0].FullName) -ne $from) { throw 'Old release backup missing' }
  foreach ($file in @('XiaoLaoshi.exe','resources\app\Web\guanghua.svg','resources\app\Web\index.html')) {
    if ((Get-FileHash -LiteralPath (Join-Path $folder $file)).Hash -ne
        (Get-FileHash -LiteralPath (Join-Path $new $file)).Hash) { throw "Installed file mismatch $file" }
  }
  if (([IO.File]::ReadAllText($record) | ConvertFrom-Json).tracks.youth.course -ne '虚构升级测试课') {
    throw 'Fictional course record missing'
  }
  Write-Output "PASS live Windows update $from -> $to, startup prompt, download, consent, restart, old backup and course record"
} finally {
  Get-Process -Name XiaoLaoshi -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -eq $exe } | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
}
