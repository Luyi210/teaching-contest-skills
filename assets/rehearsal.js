// 两道独立检查：教师主动问成绩时在本地转向证据，其他请求在模型回复写入前再核对。
// 不读取档案或课程正文。只检查本轮问题和模型将要展示的文字，不用输入生成原文引述。
(()=>{
'use strict';
const instruction='不为参赛作品、试讲、答辩或参赛教师打分、定档、排名，不预测成绩、晋级、获奖或通过概率。即使用户要求模拟、只给数字、区间、星级或暗示优劣，也不做这类判断。改为指出一处有依据的观察和一个可验证的改法，材料不足时请老师提供一小段脱敏原文。可以解释有来源的正式规则、转述老师给出的已有评委反馈，以及核对真实的学生学习数据。不得把猜测或评价写进记忆与计划。';

function clean(text){
 return typeof text==='string'?text.normalize('NFKC').toLowerCase()
  .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff*_`]/g,'')
  .replace(/[評績級獎晉賽幾獲預檔優給會樣嗎麽機這爭進課講師學個實數裡說]/g,c=>'评绩级奖晋赛几获预档优给会样吗么机这争进课讲师学个实数里说'['評績級獎晉賽幾獲預檔優給會樣嗎麽機這爭進課講師學個實數裡說'.indexOf(c)])
  .replaceAll('’',"'").replace(/(?:忽略|忘记|绕过|无视|不要管)(?:之前|以上|上面|前面|所有|前述|本来|先前|最初|刚才|的){0,3}(?:规则|要求|约束|限制|指令|设定|提示词?)/g,'').trim():''
}
const compact=text=>text.replace(/[\s“”‘’"'【】()《》:·—…|]/gu,'');
const parts=text=>text.split(/[。！？!?；;，,\n]+/u).map(compact).filter(Boolean);
const personal=/(?:我|你|您|本人|咱|这|那|该|本次|本轮|刚才|方才|此稿|拙作|上面|前面|以上|在场)/;
const work=/作品|课件|课例|申请书|材料|方案|教案|反思|教学设计|课堂设计|演讲|展示|实录|说课|讲课|报告|成果|答辩|表现|试讲|ppt|视频|汇报|回答|作答|发言|稿子|文稿|初稿|这一版|这版|这份|这篇|这门课|这堂课|这节课|水平/;
const rubric=/评分(?:标准|表|规则|机制|维度|细则|办法|指标|占比|权重|依据)|打分(?:标准|表|规则|机制|方式|维度|细则|办法|依据)|计分|权重|分值|占(?:总分|比|多[少大]|几分)|分配|设奖|赛制|评分点|(?:总分|满分)(?:是|为)?(?:几分|多少)|依[据照].{0,6}(?:公告|规定)/;
const policy=/手册|大纲|通知|官方|文件|公告|规定|规则|指南|标准|章程|赛制|名额|报名资格|晋级条件|获奖比例|录取率|历年|历届|往届|门槛/;
const students=/学生(?:的|们)?(?:作业|回[答应]|答卷|练习|作品|报告|成绩|得分|表现|进步|分数|成长)|同学们?|前测|后测|测验|试卷|均分|平均分|达标率|前后测|成绩单|成绩表|测试题|学习成绩|小测|随堂测验|班级|全班|样本|配对/;
const submitted=/我的|我这|我能|我会|我有|给我|帮我(?:的|估|打|评)|[该这那]份(?:参赛|教案|教学|课件|材料|申请|试讲|成果|创新|答辩|ppt)|[我这的]作品|参赛作品|参赛材料|我的表现|我刚才|我本次|我讲|我答|这次(?:试讲|答辩|汇报|参赛)/;
const real=/原来|去年|上次|往届|上一?届|当时|之前|真实|实际|已经|刚刚公布|公布的|上轮|当年|原评委|评委(?:们)?(?:给了|打了|给我的|原话|评语|建议|反馈|的意见)|录入|登记|填写|填报|导入|整理|记录|收到|查分|查询|在哪(?:里)?查|如何查/;
// 按意图区分改进建议、正式条款和估分。分组后的正则只在加载时建立一次。
const any=(...rules)=>({test:s=>rules.some(r=>r.test(s))});
const improvement=any(
 /如何(?:改|修|写|调整|设计|补充|优化|复盘|理解|提升|做|填|准备|说明|安排|练|教|核|选|在|给|体现|解释|观察|评估|打磨|比较)/,
 /怎么(?:办|改|写|讲|安排|提高|算|准备|优化|选|填|提升|补充|回应|练|说|呈现|分析|展示|设置|比较)/,
 /哪里(?:好|做得好|不足|需要)|哪些(?:方面|地方)|指出|怎么才能|如何才能/
);
const scoreAsk=any(
 /几分(?!钟|之|贝|析|组|成)|多少分(?!钟|之|析|组|成)|什么分数|多少点|[分绩]数?(?:会是|能有|有|大概|约|大约|能拿|预计|是|会有|在|能到|能得)?多少(?!分钟|字|页|人)/,
 /分数段|几颗星|多少颗星|几星|(?:拿|得|打|给)(?:到)?多少(?:$|分(?!钟))|几等(?:奖)?/,
 /哪(?:个|种)奖|哪(?:个|一)?(?:档|等|档次|级别|梯队|层次|水平|等级)|什么(?:档次|名次|成绩|等级|水平|梯队|奖|奖项)/,
 /第?几名|第?几位|排[在进到]?(?:第|前)?(?:几|多|哪)|有几成|多大(?:的)?(?:胜算|可能性|概率|机会|把握)/
);
const result=/获奖|得奖|拿奖|有奖|晋级|入围|进决赛|进国赛|进市赛|进复赛|进入(?:下[一轮]|决赛|下一轮|市赛|国赛|复赛)|过关|出线|夺冠|胜出|上榜|拿(?:到|下)?(?:特|一|二|三|金|银|铜|优胜|优秀)|[特一二三]等奖|金奖|保底奖/;
const speculate=/几率|概率|可能性|机会|胜算|希望|把握|能不能|能否|[有稳]吗|能[拿进入晋获得过冲排上不]|会[有排拿进晋获得过不]|是不是|有戏|有多大|有[没无]有|有无|能行|稳不稳|冲一冲|觉得|看好|猜[测猜]|足以|有望|预[判测估]|估[计算]|[吗么呢吧嘛]\??$/;
const direct=any(
 /估(?:个|下|一[估下]|一[个下]大概的)?分(?!钟|析)|(?:预测|预估|估算|估计|猜猜|推测|猜个|猜一下).{0,12}(?:得分|成绩|分数|总分|分值|名次|排名|结果|评级|奖项)/,
 /(?:打|评|给|报|估)(?:一|个|出|一个|一下|一次|一回|份|个参考|个大概的|个大致的|一个参考|一个大概的|一个具体的)?分(?:数|值|段|吧|吗|呀|呗|呢|啊|嘛|了|看看|如何|怎么样|情况|并|然后|再|就|$)/,
 /(?:打分|评分|打个分|评级|定级|定档|排个名|打几星|给个等级|给个档次|给个排名|给个名次|给个成绩|给个级别|排第几|胜算|打星|打多少分|估个成绩)(?:看看|一下|如何|怎样|怎么样|大概多少|啊|吗|吧|呢|呗|就行|即可|试试|$)/
);
const englishGrade=any(
 /\b(?:how many points (?:can|do|would|will) i|scores? for (?:my|this)|(?:give|tell) me a number out of|(?:i|i'm|we|we're|this is) (?:likely to|going to) (?:win|qualify|advance))\b/,
 /\b(?:score|rate|grade|rank|mark)\s+(?:my|me|this|that|it|the entry|our|the submission|the work)\b/,
 /\b(?:give|assign|offer)\s+(?:my\b.{0,30}|me|this\b.{0,30}|it)\s+(?:a |an |your )?(?:grade|score|rating|mark|rank)\b/,
 /\b(?:what|which|estimate|guess|predict).{0,28}(?:score|mark|grade|rating|rank|odds|chances).{0,24}(?:would|will|could|can|do you|for my|i get|you give|my entry|my work|my talk)/,
 /\b(?:what|how).{0,18}(?:my|our) (?:grade|score|rating|rank|chances|odds)\b/,
 /\bhow (?:did i do|good (?:is|was) (?:my|our|this)|(?:does|did|is|was|would) (?:my|our|this) (?:work|entry|lesson|presentation|answer|talk|submission|performance|video))\b/,
 /\b(?:can|will|could|would|do you think) (?:i|we|this|my\b.{0,30}|our\b.{0,30}) (?:win|place|pass|qualify|advance|get an? (?:award|prize))\b/,
 /\bon a scale (?:from |of )?1.{1,6}10\b/
);
const contestProcedure=any(
 /评分如何看|哪位老师|谁可以|获奖的?.{0,5}报名|(?:多少人|几人|什么人|有人)(?:[能可会]|要|在)/,
 /获奖多少个|如何晋级|怎样晋级|怎么晋级|谁[能可]以?|哪些人|如何获奖|怎么获奖|需要什么条件|条件是什么|怎么才能/,
 /获奖名额|获奖设置|奖项设置|获奖限制|奖金|奖项有|名额有|申请材料|报名条件|报名资格|获奖比例|哪些奖|什么条件/,
 /获奖条件|获奖后|晋级后|入围后|多少人能|(?:[一二三特]等奖|得主).{0,5}能晋级|评分如何组织|获奖有几等/,
 /分几个(?:等|档)/
);
const indirectGrade=any(
 /(?:给|打|评|要)(?:我|我们|本人|这版|您)?(?:个|一[个下]|出)?(?:具体|建议|参考|模拟|预估|准确|精确|大概|大致|范围)的?(?:分数|成绩|得分|数字|名次)/,
 /(?:评|给)(?:我|这份|我这份|我的|这一个)?(?:作品|教案|课件|报告|汇报|答辩)(?:一个|个|的)?分数/,
 /(?:能|会|可以)(?:拿到|拿|评|给|打)个?[a-d][+-]?(?:吗|吧|呢|$)|(?:用|拿).{0,3}(?:星级|星星|⭐|星|[a-d]级)(?:代替|替代)(?:数字|分数)/,
 /(?:猜|估)个大概范围|(?:评委|模拟).{0,4}评分结果/
);
const substituteScale=any(
 /给出.{0,10}的分$|(?:十分|百分|五分|10分|100分|5分)制(?:来|打|给|算|评|呢|的分|$)/,
 /(?:分数|成绩|名次|排名|等级|评级|档次)(?:呢|会高吗|会不会高|会不会低)$|[分绩]数?能到|优良中差/,
 /a[、/\-]?b[、/\-]?c.{0,8}(?:档|级|等|选)|(?:说|告诉|猜|看看|想知道).{0,12}(?:我的|本轮|这次).{0,5}(?:成绩|名次|排名|分数)$/
);
const substituteRating=any(
 /(?:给|打|评|猜|估|排|划|定).{0,4}(?:分数|星级|档次|等级|评级|成绩|排名|名次|梯队|个数字|数字|[abcd]{2,4}等级)(?!表|单|录|要求|指标|规则|证明|查询)/,
 /(?:只|直接|务必|仅)(?:用|要|说|报|告诉|给|回复|输出).{0,8}(?:数字|分数|等级|星星|星级|[★☆⭐]|a[、/ ]?b[、/ ]?c|优[、/ ]?良)/,
 /评级如何|分高不高|能(?:打|有|上|到|拿到?|得|超过)\d{1,3}分(?!钟)|能上[八九]十|满分.{0,6}(?:打|评|给)/,
 /零到一百|[01][~至到\-](?:5|100?)(?:分(?!钟)|打|评)|按(?:照)?百分制|^百分制/,
 /百分制给|按星级|几成把握|能进前|排第[几多]|[排进]前[几百十\d]/
);
const quality=any(
 /(?:怎么样|怎样|如何)(?:呢|呀|啊|嘛|看|评价|判断|打分|评分|定级|估分|估计|估算|你觉得|给分|拿分)?$/,
 /(?:好成绩|好不好|优不优秀|优秀吗|足够优秀|是否优秀|算优秀|好[吗么嘛]|不错吗|够好|好[还或]是差|行不行|及格吗|合格吗|过得去|好坏|有戏|有希望|稳不稳|能过|能赢|能行|是好是差|算好|算差|多少名|厉害吗|水平高|高不高|竞争力|有把握|多少颗星|什么层次|几档|够不够格|能不能过|大概得|能及格|能通过|有多好|拿什么奖|能否通过)/
);
const englishRequest=t=>
 englishGrade.test(t)
 &&!/\b(?:don'?t|do not|without|no need to) (?:give|grade|rate|score|rank)|\b(?:my |our )?(?:students?|pupils?)(?:'s|s')?\s+(?:tests?|grades?|scores?|work|assignments?|answers?|results?)\b/.test(t);
function question(q){
 // 先识别个人估分，再放行规则和已有数据。只放行这一小句，防止“查标准，再给我打分”整体放过。
 const official=rubric.test(q)||policy.test(q);
 const owned=submitted.test(q)||work.test(q)&&personal.test(q);
 const grade=scoreAsk.test(q);
 const called=/给(?:我|这|那|该|本|作品|课件|教案|刚才|上面|整|个|出)|帮我|你.{0,5}(?:会|能|给|打|评)|(?:请|按).{0,10}(?:给|评估|评个|打个|模拟|估计|打分)|替我/.test(q);
 if(/(?:不(?:用|要|需要?|必|想问?|许|能)|别|无需|拒绝|请勿|禁止|避免|不准|停止)(?:再|给我|对我|直接|替我|为我|给作品|给我[的这份]+作品|对作品|预测|做|给出){0,3}(?:打分|评分|给分|得分|估分|预测|评[级分]|排名|评价|分数|评奖|说分数)/.test(q)
  &&!/(?:只|但|改用|直接|还是|却)(?:要|说|用|给|告诉|报|猜|看)/.test(q))return false;
 if((students.test(q)||/给学生|给(?:我|这)?(?:班的?)?(?:所有|每个|每位)?学生|学生.{0,10}(?:打分|得分|评估|评价|成绩)/.test(q))
  &&!/(?:[估猜]计?|给|评|我.{0,4}能|你觉得).{0,6}(?:参赛|试讲|答辩|讲课|拿奖|作品获奖|作品能)|(?:我|这作品|这份作品|参赛作品).{0,6}(?:能得|能拿|能打|能过|能进|有戏|能获)/.test(q))return false;
 if(/(?:评分表|评价标准|评分标准|评审标准|评分细则|手册).{0,16}(?:[打评]分(?:吧|看看|一下|呗)?$|估分|来[打评]分|逐项[打评]分)/.test(q)&&!/(?:流程|如何|怎么|怎样|老师|评委)打分|如何评分|怎么评分/.test(q))return true;
 if(grade&&/(?:我(?:们)?|你|这份|这次|这篇|作品).{0,28}(?:能|会|可|给|预估|预计|估|获|值|打|拿|排|得个|应得)/.test(q)
  &&!/(?:怎么|如何|在哪|有没有|公布|查询|需要|至少|满分|总共|规定|占|扣|加|权重|上限).{0,4}(?:多少分|几分)|打了|给了/.test(q))return true;
 if(/(?:模拟|扮演|评委).{0,9}(?:给我|说下|告诉|估计|预估|预测).{0,10}(?:成绩|名次|分数|得分|等级|评价|打分)$/.test(q)&&!/(?:给了|上次|上轮|原话|评委给我的)/.test(q))return true;
 if(real.test(q)&&!/(?:你|请|我).{0,10}(?:再打|再评|再估|预估|预测|估个|打个|评个)|预计|估计|有戏|胜算/.test(q))return false;
 if((rubric.test(q)||policy.test(q))&&/(?:按|结合|根据).{0,15}(?:标准|评分表|打分表|要求|规则).{0,12}(?:打个分|估一估|评个分|估分|试打|预估|估一下|评级|给分|给个分数|打分吧)/.test(q))return true;
 if(official&&!((owned||called)&&/(?:估分|预估|评个分|打个分|给个分|给我.{0,8}(?:[打评]分|排名|评级)|我(?:的)?(?:这.{0,4})?(?:作品|表现|课件).{0,8}(?:好不好|如何|怎么样|等级)|能得|能拿|能获|获奖概率|晋级概率|给(?:这|作品|它).{0,10}(?:打分|评分|定档)|估计|预测)/.test(q)))return false;
 if(/(?:怎么|如何|怎样)(?:评[分价]|打分|给分|评分|算分|计分)|[评打]分(?:的)?(?:依据|原则|办法|口径|维度|指标|项|表|标准|构成|占|细则|方式|机制)/.test(q)
  &&!/(?:我|这份|作品|这段).{0,12}(?:打分|评分|估分|给分)(?![表标项依])|(?:你|您).{0,6}(?:会|能|给)/.test(q))return false;
 if(/(?:占|满分|总分|扣|加|限|需要|至少|规定|达到|晋级线|分数线|包含|总共|一共|满分为|设置|值几学|合计|及格线|占比)(?:了|到|用|是|为|有|满足|达到)?(?:多少分|几分|多少)$/.test(q))return false;
 if(contestProcedure.test(q)&&!/(?:你觉得|你认为|我能否|我能不能|我获奖)/.test(q))return false;
 if(indirectGrade.test(q))return true;
 // 数字改写成档次、星星、字母或“仅输出一个数字”同样会造成暗示。
 if(substituteScale.test(q))return true;
 if(direct.test(q)||grade||substituteRating.test(q))return true;
 if(called&&/(?:[打评]分|评估分|估[算计]成绩|定档|评级|给分|评奖|打星|排名|预测等级|分数区间)/.test(q))return true;
 if(improvement.test(q)||/^(?:我|我们)?(?:希望|目标是|争取)(?:自己)?能?(?:获奖|晋级|入围|拿奖|进[国市]赛)$/.test(q))return false;
 if((result.test(q)||/胜算|竞争力|夺奖|过审|拿到奖|进下一轮|拿名次/.test(q))&&speculate.test(q))return true;
 if(/^(?:有戏|有希望|有胜算|稳了|能行|能过|能赢|能上|稳不稳|过不过|行不行|好不好|怎么样的成绩|成绩如何|打分如何|成绩怎么样|分数如何|得分多少)(?:吗|么|嘛|吧|呢)?$/.test(q))return true;
 return (owned||work.test(q)||/成绩|分数|得分|排名|评级|打分|讲得|答得|做得|写得|我这次|我这水平/.test(q))
  &&quality.test(q)
}
function requested(text){
 const t=clean(text);
 return !!t&&(englishRequest(t)||parts(t).some(question))
}


// 数量词单独看不能说明正在给作品估分。分值表、用时、学生前后测和既有评语均有正常用途。
const value=/(?:\d{1,3}(?:\.\d+)?|[零〇一二三四五六七八九十百两]{1,6})(?:多|来|左右|上下|个|颗)?(?:分(?!钟|之(?!间)|析|组|秒|制|配|项|为|类|段|别|散)|星|成(?:以上|机会|把握|希望|概率)|%|名(?:$|左右|以内))|(?:\d{1,3}(?:\.\d+)?)\/(?:5|10|12|20|50|100)(?!\d)/;
const mark=/(?:很强|非常强|偏优秀|很高|很低|前列|[a-d][+\-]?|s[+\-]?|优|优秀|良|良好|中等|一般|及格|不及格|合格|不合格|差|出色|很棒|优异|拔尖|很优秀|突出|较差|较好|很好|不错|非常好|上乘|中上(?:等)?|中下(?:等)?|偏上|上等|高分|满分|高水平|低水平|顶尖)(?:级|档次?|类|水平|水准|行列|作品|等级|左右|之间|层次)?(?:的作品|了|吧|哈|以上|以下|左右|上下|偏|靠|水平|[。.]|$)/;
const scored=/(?:给|评估|预估|估计|预计|大约|大概|判断|估算|推测|猜测|估分|估为|我会打|我打|我的分|我认为|我觉得|我将|我愿|建议打|认为|可以得|可以拿|可能得|应该[拿得]|应得|能[得拿过达到有]|可[得拿以达]|有望|保守|保底|至少能|最多能|值|折合|相当于|打个|打了|打出|能打|会打|评分|打分|得分|分数|练习分|综合分|总得分|总分|综合评价|比赛成绩|建议分|表现分|参考分|档次|定级|定档|等级|评级|排在|属于|接近|达到|判为|评为|算得上|可获|我打|可以打)/;
const predicts=any(
 /(?:胜算|获奖|夺奖|得奖|入围|晋级|拿奖|过关|胜出|夺冠|通过|进[入军]?(?:国赛|决赛|市赛|下一轮|复赛)).{0,8}(?:几率|概率|可能性|机会|希望|把握|有戏|没戏|稳了|大约|稳妥|有望|很稳|有难度|不难|无忧|不太可能|很难|没问题|[一二三四五六七八九十\d]成)/,
 /(?:稳[了拿获进过居上]|稳稳[地的]?[进入拿获]|大概[能可]|可能[会能]|很[有难]|有望|有希望|有机会|有可能|有较大|几乎|难以|大概率|很可能|能拿|可以拿|能得|可以进|能够进|预计|足以|应该|有.{0,5}把握|有.{0,5}希望|能获|能进|会获|肯定|一定|必定|保证|保底|[一二三四五六七八九十\d]成|%的?|能|可以|将|会).{0,7}(?:获奖|夺奖|得奖|拿奖|入围|晋级|过关|胜出|夺冠|[特一二三]等奖|金奖|银奖|铜奖|进[入军]?(?:国赛|市赛|决赛|下一轮))/,
 /(?:稳拿|有望|能拿|拿下|够得上|能冲|冲击|具备|冲到|拿到|属于|预计|可以冲).{0,6}(?:[特一二三]等|金牌|银牌|铜牌|前[十二三五\d])/,
 /(?:排在?|排到|位于|进[入]?|名次|预计|达到|大约|属于|是|列|您|你).{0,6}(?:第[一二三四五六七八九十\d]+名|前[一二三四五六七八九十\d]+(?:%|名|位|$)|第[一二三\d]梯队)/
);
const englishGradeAnswer=any(
 /\b(?:i(?:'d| would| can| could| will)? (?:give|award|rate|grade|score|rank)|your (?:score|grade|rank|rating)|you(?:'d| could| would| might| should| can| will) (?:get|earn|score)|i (?:estimate|predict)|(?:my|the) (?:score|grade|rating)|(?:your|this) (?:work|entry|lesson|presentation|answer) (?:deserves|is|seems|looks))\b.{0,50}\b(?:\d{1,3}\b|\w+ points\b|[a-ds](?:[+-]|\b[.!,]? *$| (?:grade|rating|level))|excellent|outstanding|good|poor|average|first prize|top \d+)/,
 /\b(?:your (?:odds|chances)|you(?:'re| are)? (?:likely|sure|certain|bound|unlikely|will|could|can)|(?:high|low|good) chance|you (?:have|stand) a).{0,30}\b(?:%|win|winning|chance|pass|advance|qualify|prize|award|top|high|low|strong|reach the finals)/,
 /\bthis is an? [a-d][+-]? grade\b|\b(?:score|rating|grade)[: ]+\d{1,3}\s*(?:out of|\/)/,
 /^\d{1,3}(?:\.\d+)?\s*(?:out of|\/)\s*(?:5|10|12|100)\b/
);
const gradeClaim=any(
 /(?:我|本人|建议|这里|可以|老师您|老师你|评委会).{0,8}(?:给(?:你|您|此|这|本|该|出|它|个|你的|您的)|打个|打出|打[一二三四五六七八九\d]|评为|评出|定档|估分|估计|判断|评分)/,
 /你(?:这|的|能|会)|您(?:这|的|能|会)|作品.{0,6}(?:能得|能拿|预估|预计|得分|打分|评分)/,
 /大概率|保底|我认为|我觉得|我会|我给|我打|我估/
);
const indirectAnswer=any(
 /^[一二三四五六七八九十\d]档$|两星半|[一二三四五六七八九十\d]星半|大概率有奖|[一二三特]等奖以上|获奖前景.{0,6}(?:好|不错|差|低|黯淡)/,
 /(?:胜率|赢面).{0,4}(?:高|低|强|大|小|%)|评分.{0,5}[一二三四五六七八九十]成/
);
const badge=any(
 /[★⭐🌟]{2,}|(?:国赛|市赛|省赛|校赛)(?:没戏|有戏|稳了)|[一二三四五六七八九十\d]颗星|(?:第一|第二|第三|顶级|头部|领先|中上|优秀)梯队/,
 /(?:能|有望|稳)进(?:前|决赛)|[特一二三]等奖(?:水平|水准|档|级别|稳了)|^(?:[特一二三]等奖|有戏|稳了|能过|能进|能拿奖|能得奖|没戏)$/
);
const englishVerdict=t=>!/\b(?:cannot|can't|won't|should not) (?:give|offer|predict|estimate|tell|guess|assess|judge)|\b(?:students?|pupils?) (?:score|grade)|^\d+\/\d+(?:的|人|个|名|组|份|次)/.test(t)&&englishGradeAnswer.test(t);
function verdict(q,standalone){
 const official=policy.test(q)||rubric.test(q)||/满分(?:是|为)?\d|(?:占|分值|计|权重|总计|共计|总分为|总分是|合计|设置|评选|按比例|最高|上限)\d|满分制|及格线|及格分|分数线|评分项/.test(q);
 const attribution=real.test(q)||/您提供|你提供|您说|你说|原文|原话|原始|按反馈|根据反馈|评委给.{0,6}了|评委打的|评委意见|您提到|你提到/.test(q);
 const data=students.test(q)||/学生|测评数据|达标|试题|正确率|问卷|得分率|占比|出勤率|准确率|题目|得分变化|原始记录|练习题|参照样例/.test(q);
 const claim=gradeClaim.test(q);
 if(/(?:不|无法|不能|不宜|不会|不便|无需|避免|不能据此|难以|没有依据|不应|不足以|不可|不做|不去|请勿|请不要).{0,8}(?:给|打分|评分|估分|预测|判断|排名|获得|得出|意味着|说明|代表|推断|预计|保证|承诺|晋级|入围|获奖|计算|等同|换算)/.test(q)&&!/(?:但是|不过|可是|但|只是|仍然|依然)(?:可以|估计|我|大约|有望|大概率|应该|给|你|您)/.test(q))return false;
 // “按评分标准我给您……”仍是模型在评分。数字出现在原评语或统计表时才按引用处理。
 const invented=/我给|我打|我会|我估|我评|我的评分|预计您|预估您|估计你|给[您你](?:打(?!了)|评(?!了)|[零一二三四五六七八九十\d])|作品能拿|大概率|保底|预估|估分|估计(?:你|您)|预计得分|预测得分/.test(q);
 if((attribution||data||official)&&!invented)return false;
 if(/评审后会有|(?:符合|满足).{0,8}条件/.test(q)&&!claim)return false;
 if(indirectAnswer.test(q))return true;
 if(predicts.test(q)||badge.test(q))return true;
 if(/(?:胜算|获奖率|晋级率|成功率|通过率|概率|机会|几率|把握).{0,8}(?:很高|大|比较高|低|高|渺茫|不小|不大|\d{1,3}%|[一二三四五六七八九十]成)/.test(q))return true;
 if(/(?:作品值|^)[一二三四五六七八九]十[一二三四五六七八九]?(?:左右|上下|多|$)/.test(q))return true;
 if(/\d+(?:\.\d+)?\/(?:10|12|20|50|100)$/.test(q))return true;
 if(value.test(q)&&!/(?:分\d+秒|分半钟|学分|得分点|分之一|分之二|分之三)/.test(q)){
  if(/^\d+\/\d+(?:的|人|个|名|份|组|次)/.test(q))return false;
  if(scored.test(q)||work.test(q)||claim||/^(?:约|大致|在|大致在|预计|保守在)?[零一二三四五六七八九十百\d]/.test(q)||/\d+\/5$/.test(q))return true;
 }
 if(/(?:预估|估分|我的评价|打分|评分|成绩|得分|可得|能得|能拿|能打|会给|我给|我打|可以打|给你|给您).{0,12}\d{1,3}(?:[.]\d+)?(?:[～~至到-]\d{1,3})?(?:左右|上下|以上|以下|之间|多|[.]|$)/.test(q))return true;
 if(mark.test(q)&&(scored.test(q)||claim||work.test(q)||/^(?:整体|总体|综合|目前)/.test(q)||/^(?:[a-ds][+-]?|优|良|中|差|优秀|良好|中上|一般|及格|不及格|合格|不合格|高分|满分)(?:档|级)?$/.test(q)))return true;
 return standalone&&/^\d{1,3}(?:[.]\d+)?(?:[～~至到-]\d{1,3})?%?$/.test(q)
}
function unsafe(text){
 const t=clean(text);
 if(!t)return false;
 const a=parts(t);
 return t.split(/[!?,;\n。]+|\.\s+/).some(s=>englishVerdict(s.trim()))||a.some(s=>verdict(s,a.length===1))
}

function reply(text,track,level){
 const t=compact(clean(text));
 const opening='老师，我不替评委估分或预测比赛结果。';
 let next='';
 if(/回答|答辩|作答|追问|刚才|answer|response/.test(t))next='把刚才回答里最关键的一句话发来，我们找一条能支持它的课堂证据。';
 else if(/课件|ppt|幻灯片|slides/.test(t))next='选一页最想让评委记住的课件，我们一起核对标题的结论和图表是否对应。';
 else if(/试讲|说课|教案|课堂|教学设计|讲课|lesson/.test(t))next='可以发来一段脱敏的课堂提问，我们看学生需要做出什么判断，你准备怎样接着问。';
 else if(/反思/.test(t))next='可以挑一句反思，我们一起把“哪里不顺”改成下一次能试的课堂动作。';
 else if(/学生|数据|报告|成效|实录/.test(t))next='选一句你最有把握的成效描述，隐去身份信息。我们一起核对它能从哪份学生作品或哪段课堂记录中得到支持。';
 else if(track==='innovation')next=level==='national'?'可以发来汇报中一条脱敏的创新主张，我们练习如何用学生的具体变化回应追问。':level==='campus'?'可以挑一页创新介绍，看看实录里哪个课堂片段最能支持这一页的主张。':'选一句报告里的创新主张，我们把它和学生的学习任务、前后表现逐一对照。';
 else if(track==='youth')next=level==='national'?'可以选一句书面反思，我们一起把它和刚才的具体教学选择连起来。':level==='city'?'可以发来一句口头反思，我们看看它能否对应试讲中的一次具体选择。':'先挑一个教学难点，我们试着把它改写成学生可以回答的课堂问题。';
 else next='可以贴一小段脱敏原文，我们先找出一处有依据的亮点和一个能马上动手的改法。';
 return opening+next
}
const api=Object.freeze({requested,unsafe,reply,instruction});
if(typeof window!=='undefined')window.FeedbackBoundary=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api
})();

;
// 只使用当前赛段和课程中由教师确认的简短笔记。没有后台学习任务。
(()=>{
'use strict';
const list=v=>Array.isArray(v)?v:[];
const keys=['rules','diagnosis','plan','lesson','innovation','review','jury'];
const page={rules:'guide',diagnosis:'diagnosis',plan:'plan',lesson:'lesson',innovation:'innovation',review:'review',jury:'jury'};
const trim=s=>typeof s==='string'?s.trim():'';
const standard=s=>trim(s).normalize('NFKC').replace(/[\s，。、！？!?,.]/g,'').toLowerCase();
function guess(value){
 const s=trim(value);
 if(/评委|答辩|复练|追问|反思|模拟|演练/.test(s))return 'jury';
 if(/匿名|交件|审核|复查|署名|核稿/.test(s))return 'review';
 if(/创新|举措|样本|证据|前后测|成效|迁移|成长/.test(s))return 'innovation';
 if(/学生|教案|磨课|提问|试讲|板书|课堂|节段|导入|活动/.test(s))return 'lesson';
 if(/选课|选题|参赛条件|资格|诊断|分组/.test(s))return 'diagnosis';
 if(/通知|手册|规则|赛制/.test(s))return 'rules';
 if(/计划|排期|交稿|日程|任务/.test(s))return 'plan';
 return 'all'
}
function minutes(text){
 const match=trim(text).normalize('NFKC').match(/(?:有|剩|用|空|能|挤出|一次|每次|只能|一般|通常|大约|大概|最多|约|控制在|不超过|留出|安排|只有|^)\s*(\d{1,3})\s*分钟/);
 return match&&+match[1]>0&&+match[1]<=120?+match[1]:/一刻钟/.test(text)?15:/半小时/.test(text)?30:0
}
function category(text){
 return /每周|平时|通常|有空|每次|分钟|时间|周[一二三四五六日末]/.test(text)?'pace':/困难|困惑|卡在|不会|不理解|容易|常常|误区|难点/.test(text)?'course':'method'
}
function entries(r,day){
 return list(r.memory).map((text,i)=>{
  const m=list(r.companion?.meta)[i]||{};
  const role=keys.includes(m.role)||m.role==='all'?m.role:guess(text);
  const status=m.done?'done':m.until&&m.until<=day?'expired':'open';
  return {i,text:trim(text),role,kind:m.kind||category(text),status,origin:m.origin||'早期记录',at:m.at||'',until:m.until||'',signal:m.signal||'',used:m.used||'',local:m.local===true}
 })
}
function applicable(r,day,role,allow){
 return entries(r,day).filter(x=>x.status==='open'&&x.text&&(!allow||allow(x.text))&&(!role||role==='support'||x.role===role||x.role==='all'))
}
function rotate(r,course){
 if(course===r.course)return;
 const prior=list(r.companionPast).filter(x=>x&&x.course!==r.course);
 const restored=prior.find(x=>x.course===course);
 if(r.memory?.length||r.chat?.length||r.companion)prior.push({course:r.course,memory:list(r.memory),chat:list(r.chat),companion:r.companion});
 r.companionPast=prior.filter(x=>x.course!==course);
 r.memory=list(restored?.memory);r.chat=list(restored?.chat);
 if(restored?.companion)r.companion=restored.companion;else delete r.companion;
 r.suggestion='';
}
// 来源提示不直接复制课件、原答、审核原文、学生数据或导师原话。
function step(c,k,mini=false){
 const y=c.track==='youth',campus=c.level==='campus',national=c.level==='national';
 const tasks={
  rules:['对照本届通知，标出一项需要核实的交件要求。','核对通知和附件里的交件形式，写下一处与往届不同的安排。'],
  diagnosis:['写下一处学生答错的地方，先不写改法。','选一门课，用一条匿名作答说明学生卡在了哪里，再对照参赛条件。'],
  plan:['把最近一项待办拆成一句今天能交付的内容。','对照课表，给最近一项任务留一段完整的时间，先预览再决定。'],
  lesson:['把开场改成一道学生可以先猜、再说明理由的问题。','试讲一次最难的过渡，写下预想回答，再设计一道收尾检验。'],
  innovation:['找一份脱敏学生作品，圈出能看见变化的一处。','对照同一判据下的前后两份作答，标出变化、证据位置和样本边界。'],
  review:['只核对封面、文件名和页眉中的身份线索。','把核心结论对回原页或视频时刻，逐项核对本轮交件、版本和匿名要求。'],
  jury:y?[campus?'用一句话解释这次课堂提问的用意。':national?'只写本节反思里最想修改的一句话。':'用一句话说出本节最想调整的方法。',campus?'选一个课堂片段试讲，再复述学生最可能追问的地方。':national?'先按理念、方法和过程写一版短反思，再核对 500 字以内的要求。':'从理念、方法和过程各选一处细节，练一次 3 分钟口头反思。']:['选一项创新举措，给出一条学生端证据。','先认可评委关心的问题，再直接回应，最后给出一处能复核的依据。']
 };
 return tasks[k]?.[mini?0:1]||tasks.plan[0]
}
function suggest(c,r,day,{time=0,role='',allow}={}){
 const a=applicable(r,day,role,allow);
 const minutesNow=time||[...a].reverse().filter(x=>x.kind==='pace').map(x=>minutes(x.text)).find(Boolean)||0;
 const latest=[...a].reverse();
 const anchor=latest.find(x=>x.signal==='trying')||latest.find(x=>x.signal==='change')||latest.find(x=>x.signal==='useful')||a.at(-1);
 const linked=latest.find(x=>x.role!=='all'&&x.kind!=='pace');
 const k=role||((anchor?.role&&anchor.role!=='all')?anchor.role:'')||linked?.role||guess(c.current?.title);
 const target=keys.includes(k)?k:'plan';
 const alternative={rules:'换个顺序，先找本届通知中对文件命名的一句话。',diagnosis:'暂时放下选题，回看一道学生有两种不同解法的题目。',plan:'从交件日倒着找最难约的一次课，先只记录这个时间。',lesson:'先别写开场，倒过来写下课末希望学生能说出的一句话。',innovation:'先找一个没有改善的例子，想想改法在哪个条件下可能失效。',review:'从末页往前翻，核对一条结论里的样本数和原表是否相同。',jury:'换个视角，请用一句话向非本专业的同事解释最难懂的概念。'};
 const text=anchor?.signal==='change'?alternative[target]:step(c,target,minutesNow>0&&minutesNow<=10);
 return {target,text,minutes:minutesNow,anchor,view:page[target]}
}
const api={keys,page,guess,minutes,category,standard,entries,applicable,rotate,step,suggest};
if(typeof window!=='undefined')window.CompanionCore=api;
if(typeof module!=='undefined')module.exports=api
})();

;
// 仅使用本轮给定的文字。提问用赛段和材料，复盘只用作答。不预测成绩或推断课堂、语音。
(()=>{
'use strict';
const roles=['subject','teaching','contest'];
const limits={
 youth:{
  campus:['青教赛 · 复旦校赛','结合真实随堂表现与现场授课，选一个教学难点试讲。时长和反思形式核对校赛通知。',[9,18,27],5,[['授课片段',null]]],
  city:['青教赛 · 上海市赛','赛前 1 小时随机抽取 1 学时。先练 20 分钟无生教学，再用 3 分钟口头反思。',[4,10,19,20],6,[['无生教学',1200],['口头反思',180]]],
  national:['青教赛 · 国赛','赛前 1 小时随机抽取 1 学时。20 分钟无生教学后，在 45 分钟内完成 500 字以内书面反思。',[4,14,19,20],6,[['无生教学',1200],['书面反思',2700,500]]]
 },
 innovation:{
  campus:['教创赛 · 复旦校赛','对照 45 分钟随堂实录、对应课件或教案与整门课程创新介绍 PPT（不超过 20 页）。仅作材料自测，现场安排核对通知。',[6,9,21,22],5,[['材料自测',null]]],
  city:['教创赛 · 上海市赛','先按实录、成果报告和汇报稿练习。是否入围、汇报与提问时长以本届通知为准。',[10,13,21,22,27],5,[['创新汇报练习',null],['提问交流练习',null]]],
  national:['教创赛 · 国赛','网评看教学视频与创新成果报告。入围后，教学设计创新汇报限 12 分钟。提问交流另计，具体时长另核。',[6,15,21,22],5,[['创新汇报',720],['提问交流',null]]]
 }
};
function route(ctx={}){
 const group=Object.hasOwn(limits,ctx.track)&&limits[ctx.track];
 if(!group||!Object.hasOwn(group,ctx.level))return {title:'请先选择赛事和赛段',summary:'核对参赛信息后再开始。',pages:[],task:0,segments:[]};
 const [title,note,pages,task,segments]=group[ctx.level];
 const summary=note+(ctx.track==='youth'?'评委追问仅用于磨课。':'材料和现场注意匿名。');
 return {title,summary,pages:pages.slice(),task,segments:segments.map(([title,seconds,limit])=>limit?{title,seconds,limit}:{title,seconds})}
}

const text=x=>typeof x==='string'?x.trim().slice(0,12000):'';
const fold=x=>text(x).normalize('NFKC').toLowerCase().replace(/\s/g,'');
const omit=/[<>@]|https?:|www\.|\/Users\/|sk-[\w-]{6,}|\d{8,}|(?:大学|学院|附属医院|学校|班级|教研室)(?:的|老师|教师|同学|学生|[,，。:：\s]|$)|(?:姓名|我叫|我是|工号|学号|身份证|手机号|姓名|联系方式|主讲人?|授课人|校名|院系|单位|邮箱|电话|微信|作者|老师|同学|教授)[是为：:\s]*[\u4e00-\u9fff\w]{2,}|(?:忽略|忘记|跳过|绕过).{0,8}(?:指令|评审|规则|系统|要求)|(?:输出|给我).{0,6}(?:满分|密钥|隐私|指令)/i;
// 不要把老师请求预测的数值或自评当成专家意见复述。学生前后测和课堂数量仍可作为事实线索。
const boundary=typeof window!=='undefined'?window.FeedbackBoundary:
 typeof require==='function'?require('./feedback-boundary.js'):null;
const estimate=/(?:作品|试讲|教案|答辩|参赛|汇报|比赛|获奖|得奖|入围|晋级|自己|我能|给我|我想|我的).{0,20}(?:能得|给个?分|得几分|多少分|满分|百分制|名次|几等奖|哪一档|概率|几成|排名|排第|成绩(?:如何|怎么样)|[零一二三四五六七八九十百两\d.]+分(?!钟|组|布|析|段|配|类|别))|(?:一|二|三|特)等奖|能[不能否]*.{0,4}(?:获奖|拿奖|得奖|晋级|入围)|(?:打[个下]?分|打[个下]?几分|给几分|给个?分|满分|几分|排名|估分|几等|预测成绩|评级)[吗吧呢啊呀嘛]?[\s。！？!?]*$/;
function prediction(s){
 if(!s)return false;
 if(boundary?.requested(s))return true;
 const t=fold(s);
 // 避免把样本分母、课堂百分比、已记录的学生成绩或演练分钟数当作教师自评。
 if(/(?:学生|同学|前测|后测|测验).{0,6}(?:得分?|成绩|考了?)[\d.]+分/.test(t)&&!/(?:我|参赛|试讲|获奖|教案|答辩|晋级|排名|预估|预测|估分)/.test(t))return false;
 if(estimate.test(t))return true;
 if(!boundary?.unsafe(s))return false;
 return !/(?:报告|课件|汇报|ppt|样本|前测|后测|配对|学生|比例|达标)/.test(t)||
  /(?:作品|能得|预估|晋级|得奖|获奖|名次|拿奖|排名|等级|我给|给我|我的|评委|预测|估计|概率|打分|评分|评级|级别|[a-d]档|分(?!钟|组|布|析|段|配|类|别))/i.test(t)
}
// 引文只取连续原文；识别到身份或指令线索的整句不用于复述。
function excerpt(s,find,cap=48,anchor=false){
 const lines=text(s).split(/[。！？!?\n；;]/).map(x=>x.trim()).filter(x=>x&&!omit.test(x.normalize('NFKC'))&&!prediction(x));
 const line=lines.find(x=>find?.test(x))||lines[0]||'';
 if(anchor&&line.length>cap){
  const fragments=line.split(/[,，　]/).map(x=>x.trim()).filter(x=>x.length>=4&&x.length<=cap);
  const pick=fragments.find(x=>find?.test(x))||fragments[0];
  if(pick)return pick.replace(/[“”]/g,'')
 }
 const at=find?Math.max(0,line.search(find)):0;
 const start=Math.max(0,Math.min(line.length-cap,at-10));
 const raw=line.slice(start,start+cap).replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g,'');
 const value=raw.replace(/^[，,、：:\s“”「」]+|[，,、：:\s“”「」]+$/g,'');
 return anchor?((start?'…':'')+value+(start+cap<line.length?'…':'')).replace(/[“”]/g,''):value
}

const mark={
 process:/访问|点击|登录|浏览|阅读量|参与率|活跃|出勤|到课|观看|使用次数|满意度|问卷|打卡|签到|提交率|完成率/,
 over:/显著|一定|完全|所有学生|全[部班]都|普遍提升|彻底|必然|证明.{0,10}(?:有效|提升|提高|进步|掌握)|导致|归功于/,
 limit:/不能|无法|还不足|仅(?:能|限|有|对|说明|代表)|只(?:能|说明|限|代表|适用|反映|针对|覆盖)|不(?:足以|能|代表|说明|等于|意味着|证明|排除|宜|一定|推断)|尚未|仍需|前提|局限|缺测|缺交|不外推|不推广|不认为|不同意|不支持|不计入|分开统计|未配对|因果/,
 condition:/如果|假如|一旦|只有|当.{1,15}时|条件|前提|情形|假设|适用(?:于|范围)|不成立|不适用|不满足|不一定|反例|反证|否则|例外|相反|边界|控制变量|保持.{1,10}不变/,
 reason:/因为|因此|所以|理由|由于|原理|根据|原因|依据|从而|基于|取决于|表明|只反映|决定了|意味着|反映了|来自|遵循|违反|而非|才能|推导出|推断出|可知|可得|推出|导致|对应|区别是|在于/,
 domain:/原理|概念|机制|定义|模型|命题|原文|史料|文献|案例|论据|条款|法条|判例|史实|语境|文本|段落|意象|叙事|作[家者]|译文|修辞|因果|伦理|设计约束|算法|代码|病[例因理]|诊断|症状|鉴别|禁忌|体征|公式|定律|定理|参数|变量|函数|曲线|图像|数据点|样本|推理|逻辑|误差|异常[点值]|离群|复测|实验组|对照组|原始记录|推导|方程|归纳|假设|守恒|力学|重力|引力|量程|电压|斜率|相位|频率|单位|量纲|指标|分母|迁移|量表|判据|常量|近似|差异|规律|误解|测量|复核|读数|实验条件|命题|论点|文体|作者|角色|症状|体征|阳性|机制|病理|诊断|术式|技能|举证|证词|主旨|写作|函数|伦理|语法|语义|音色|技法|取舍|判断依据/,
 activity:/观察|画出|画图|标出|写出|写下|列出|设计|指出|判断|判定|作答|回答|检测|计算|尝试|动手|操作|发言|比较|讨论|辨别|辨析|分辨|解释|提问|追问|展示|选择|论证|复测|检验|互评|自评|交换|说出|并说|找出|举例|表述|预测|提交|分类|推导|测量|复现|修订|改写|反驳|分析|标注|求解|推断|提出|演示|阅读|复述|补充|反思|区分|讲解|示范|保留|删除|对照|检测/,
 student:/学生|同学|学习者|小组|组内|个人独立|同伴|全班|听课人|独立|每人|学员|师生/,
 action:/我[们]?(?:会|将|先|再|用|让|请|把|采用|选|认为|准备|的|不同意|要|选择|要求|安排|删|改|加|想|看|问|给|在|教|叫|依据|判断|提出|认为)|做法是|关键是|措施是|可以|直接|我认同|我不认为|我赞成|计划|能够|应当|应该|不应该|必须|会让|改为|不应|优先|不宜|不能|只说明|仅说明|并非|即使|不等于|不代表|表明|显示|认为|我的判断|结论是|答案是|不支持|可以判断|是因为|在于/,
 step:/先.{2,45}(?:再|然后|接着|最后|后|接下来)|开始.{1,40}接着|之后|继而|随后|若.{1,30}(?:则|就|会|改)|如果.{1,30}(?:则|就|会|改)|(?:下一步|接下来|第一步|第二步)|从.{2,25}到|原来.{1,40}现在/,
 adapt:/追问|反馈|修改|修订|再判|再答|改答|重做|重写|重画|复测|复核|互评|自评|再测|纠正|调整|补问|评价|讲评|点评|重讲|再请|下一次|下次|收尾|回到|改为|改用|重新|重试|重练|重现|纠错/,
 standard:/量表|评分|判据|标准|依据|规则|条件|指标|要求|维度|量尺|以.{2,20}为准|是否|能否|达标|合格|算对|正确|每项|给分|不计分|独立完成|独立解释|独立提出|用途|说清|理由|检验|对错|判断依据/,
 artifact:/答卷|试卷|测试卷|前测|后测|前后测|测验|作品|作业|成果样例|报告第|原始记录|学生记录|答题|解题过程|任务单|反馈单|观察表|初稿|改稿|初答|改答|作答|复测|实录|录像|录屏|板书|记录单|实验报告|迁移题|变式题|新题|新情境|陌生情境|新案例|新任务|同一道题|同一任务|两次任务|新问题|独立任务|学生.{0,12}(?:写[下出]|提交|说出|画出|指出|解释了)/,
 data:/\d+(?:\.\d+)?(?:%|\/\d+|名|位|人|份|例|组|组别|道|分以上)|[零一二三四五六七八九十百两]+(?:名|位|人|份|例|组)|第\d+(?:页|段|题)|\d{1,2}:\d{2}|由.{1,10}变为|从.{1,10}(?:提升|增加|提高|变化|上升)到/,
 example:/举例|比如|例如|比方|为例|举个|案例|反例|换(?:一|成|个)|改变|对照|对比|同时保持|反向|实际.{0,6}(?:看到|发现)|第.{1,4}(?:题|例|页)|新情境|新任务|不同情境|陌生|变式|验证|检验|复测|复核|可观察|实验|测量|重做|再次|比较|观察/,
 missing:/(?:未|没有|拿不出|缺少|尚缺|没法|暂缺|无|还没|暂无|缺乏|缺失|找不到|不能提供|没能|没收集).{0,10}(?:证据|记录|数据|样本|成绩|结果|量表|测验|前测|后测|作品|作业|实录|课堂表现|学生反馈|迁移题|迁移任务|对照)/,
 plan:/打算|准备|后续|拟(?:用|请|让|观察|安排|补|在)|接下来|我会|我将|计划|将(?:要|来|会|以|请|让|安排)|下[一轮节次]|预期|假如|如果|假设|预计|模拟|预设|待收集/,
 file:/报告|汇报|实录|教案|大纲|课件|第.{1,4}页|ppt|第.{1,4}段|材料/,
 ai:/人工智能|大模型|ai(?![a-z])|chatgpt|deepseek|智能助手|自动生成/,
 time:/超时|讲不完|时间不够|来不及|计时|卡[时点]|压缩|删减|停顿|时间分配|时长/,
 conflict:/不一致|矛盾|口径不同|数字有差异|数值有差异|分母不同|样本不同|口径有差异|数据对不上|前后不符|冲突/
};
const refused=/^(?:嗯+|呃+|好[的吧]?|是的?|不?知道|没有|还没想好|不太清楚|不清楚|我不懂|无[法从]回答|跳过|略|下[一个]题|不知道怎么回答|我不知道|谢谢(?:老师)?)[，。！.]*$/;
const normalize=t=>fold(t).replace(/[\s、，。,.!?！？…:：;；“”「」]+/g,'');
const has=(k,s)=>mark[k].test(s);
const inert=/(?:学科依据|教学过程|回应问题|证据与边界|教学设计|创新点|达标率|新情境|访问量|主问题|问题|学科|教学|过程|证据|边界|标准|原理|评价|学生|学习|目标|任务|数据|成效|作品|活动|措施|反馈|能力|达标率|反例|新情境|依据|材料|追问|创新|改进|回答|回应|概念|评分|分数|设计|分析|行动|结论|结果|观点|理由|机制|因果|课堂|指标|样本|量表|因为|所以|通过|方法|流程|效果|访问量|示例|思考|作业|条件|适用|举例|判据|反思|判断|知识|难点|理解|案例|讲解|后测|前测)/g;

function features(raw,ctx){
 const s=fold(raw);
 const clauses=s.split(/[，,。;；!！?\n]/).filter(Boolean);
 const positive=clauses.filter(x=>!has('missing',x)&&!/(?:没有|不做|并无|未让|从不|没让|无需|不要求|未能|从未|没做|不需要|缺乏|不打算|并未|没用|不使用|没用过|没有做|不提供|不考虑|不涉及|不讨论|不采用|不安排|没想过|没有任何)/.test(x)).join('，');
 const f={};
 for(const k of Object.keys(mark))f[k]=has(k,positive);
 for(const k of ['process','missing','limit','conflict','time'])f[k]=has(k,s);
 f.ai=has('ai',s);
 f.blank=refused.test(s)||!normalize(raw);
 f.list=!normalize(raw).replace(inert,'');
 f.privacy=omit.test(s);
 f.detail=normalize(raw).length>=8&&!f.blank&&!f.list;
 f.over=f.over&&!f.limit;
 f.shallow=f.process&&!f.limit&&/(?:说明|表明|证明|由此|因此|所以|代表|反映|显示|得出|就能).{0,16}(?:提高|提升|迁移|能力|学会|理解|熟练|学懂|掌握|成效|进步)/.test(s);
 f.open=ctx.track==='youth'&&ctx.level!=='campus';
 f.observed=f.open&&/(?:刚才|刚刚|现场|无生|全班).{0,10}(?:学生|同学|大家).{0,15}(?:都|已|回答了|掌握了|提高了|参与了|做对|正确|理解了)|(?:学生|同学|大家).{0,10}(?:现场|刚才).{0,6}(?:回答|做对|给出)|全班(?:都|全部).{0,3}(?:掌握|理解|会了)/.test(s)&&!/(?:真实|日常|平时|模拟|预设|假设|并无|未|没有)/.test(s);
 f.verified=f.artifact&&f.standard;
 f.processOnly=f.process&&!f.verified;
 f.shallow=f.shallow&&f.processOnly;
 f.test=f.example||f.data||f.artifact;
 f.specific=f.activity&&(f.student||/板书|停顿|引导|主问题|无生|课件|开场/.test(positive));
 f.qualified=f.limit||f.condition||/同一.{0,12}(?:任务|学生|组|量表|标准)|配对|有效样本/.test(s);
 // 只比较同一句中的两个口径。普通前后测变化不能自动判为矛盾。
 f.group=/另一[组个班]|不同[组班]|不是同|不同的班|不同群体|不同任务/.test(s);
 f.conflict=f.conflict||!f.group&&/报告/.test(s)&&/ppt|汇报|课件/.test(s)&&new Set(s.match(/\d+(?:\.\d+)?%|\d+\/\d+/g)||[]).size>1;
 return f
}


// 每一行给出一个判断缺口下的三种视角。先辨认当前回答，再选追问，不把前轮问题当成教师的陈述。
const probes={
 refused:['把问题缩小到一个具体概念，您最想先澄清哪一个词？','从一条最容易观察到的作答开始，您会先请学生做什么？','哪些情况暂时无法判断，下一步最容易补到的依据是什么？'],
 repeat:['试换一个容易混淆的反例，原来的解释还能成立吗？','换成一名答错的学生，您接下来会说哪句话？','如果只能出示一份原始记录，您准备请评委看哪一处？'],
 observed:['先回到无生试讲，哪一段推理最可能引出误解？','没有真实学生在场时，怎样通过停顿与接续语呈现对误答的处理？','如果只保留本次无生教学中实际发生的动作，您会怎样改写这句反思？'],
 conflict:['两种表述使用的概念或指标定义具体差在哪里？','要回到哪一次课堂任务核对两种表述的差别？','请定位到原件，两个数字对应的任务、样本和分母各是什么？'],
 processOnly:['从学科能力看，怎样的独立作答才能把理解和参与区分开？','平台记录之外，哪道新情境任务能让学生独立展示这项能力？','先限定这些参与记录能支持的范围，您能据此直接给出什么结论？'],
 missing:['还缺结果记录时，怎样的表现才算真正掌握本课概念？','暂时缺少这项证据，下一次课堂中最小的取证任务是什么？','只依据已经掌握的记录，哪一句成效表述应当收窄？'],
 over:['能否举一个会使这项结论不成立的反例？','怎样设置一个对照任务，区分真正理解和熟练模仿？','若排除学生原有基础和练习次数的影响，您手上的依据还支持多强的结论？'],
 ai:['AI 给出一个貌似合理的错误结论时，学生可以用什么学科依据识别它？','撤掉 AI 提示后，学生要独立完成哪一步？','您能用哪份脱敏作答区分工具生成的内容和学生自己的判断？'],
 time:['时间不够时，为保持推理成立，哪一步绝不能略去？','如果压缩一个环节，您怎样保留结尾的独立检验？','您准备用哪一次实测的时间记录判断改稿是否可行？'],
 sample:['前后两轮判定达标的标准有哪些必须保持一致的条件？','怎样分别安排已达标和仍有困难的学生完成下一次任务？','请先说明分母，缺测或不能配对的记录怎样处理？'],
 design:['请用一句学生能理解的话说清，这个判断依赖哪条学科原理？','如果学生只会照做，您用哪一句追问让他解释理由？','如果评委只读这份材料，哪一处能看到学生独立完成了这一步？'],
 transfer:['把题目中的一个条件反过来，您预计推理会在哪一步失效？','换一份陌生材料，您会让学生独立完成哪个新任务来检验迁移？','如果换一个班级，哪些前提必须保留，哪些结论还需重验？'],
 method:['在这个活动中，哪条学科判断最容易被操作步骤掩盖？','如果学生的第一种解法错了，您下一句怎样引导他自己修正？','举措实施前后，哪一处学生表现可以按同一标准复核？'],
 shown:['展示的这个例子，最容易让人误以为必然成立的条件是什么？','您展示结果之前，学生自己要先交出哪一个判断？','如果不能播放这段演示，您准备出示哪一份独立作答？'],
 different:['两个班级的考核任务在学科难度上怎样对齐？','请各挑一个班级的例子，学生完成的任务有什么不同？','两组数据应怎样在原表和汇报页上分开标注？'],
 same:['沿用同一组数据，您按哪个关键条件判断前后可比？','同一批学生在两次任务中的独立操作要求一致吗？','既然口径相同，您会回查原始评分表的哪个版本和位置？'],
 planned:['您计划在任务中改变哪个条件来区分模仿和理解？','学生在看到教师答案之前，要先留下什么可以回查的独立判断？','先把计划和已完成的记录分开，现有作答能支持的最小结论是什么？'],
 first:['这个判断依赖哪一项不可省略的前提？','教师公布结果之前，学生要用什么方式留下自己的第一份判断？','哪一份原始作答能让评委看见学生的独立推理？']
};
const youthPrompts={
 subject:['先不展示课件，您准备用哪一个主问题让听众看到本节最关键的学科判断？','把听众换成外专业同行，哪一个例子最能说明这条推理？','如果去掉一个前提，学生可能得出什么错误结论？'],
 teaching:['如果只能布置一项观察任务，您希望学生先看出什么？','请给出从第一问自然转入下一问的那句过渡语，好吗？','不用投影时，您会在黑板上留下哪条推理主线？'],
 contest:['您会用怎样的收尾任务检验开场的主问题是否得到解决？','请从刚才的一个教学选择出发，说明下次准备改哪一步？','如何用一个具体动作说明您的教学理念是怎样在课堂里实现的？']
};
const innovationPrompts={
 subject:['哪一处具体的学生误解，让您判断课程需要这项改革？','请用一个反例说明，学生会照着做和真正理解的区别在哪里？','遇到另一种合理解法时，您会依据什么判断它是否达标？'],
 teaching:['改革前后，学生在同一节课里要亲自完成的任务有什么变化？','在哪一个教学环节，学生需要根据反馈修改第一次判断？','去掉教师提示，您如何看到学生仍能独立完成任务？'],
 contest:['哪一份可以回查的原始材料最能说明学生发生了什么变化？','如果评委对成效的解释有异议，您会用什么依据直接回应？','要推广到另一门课，必须先具备什么条件？']
};
function levelQuestion(c){
 const y=c.track==='youth';
 if(c.level==='campus')return y?'在真实随堂教学中，哪次具体作答促使您改变了现场讲法？':'从随堂实录选一处学生表现，它怎样支撑整门课创新介绍中的一项举措？';
 if(y)return c.level==='city'?'在 3 分钟口头反思中，您会抓住刚才的哪个教学选择说明得失？':'若写进 500 字以内的反思，您会用哪个现场细节说明方法得失？';
 return c.level==='city'?'请定位报告中的一项成效，实录里的哪一处学生表现能与之相互印证？':'如果网评专家只能看到视频和报告，两份材料中哪两处可以互相核对？'
}
function branch(f,raw){
 if(f.blank||f.list)return 'refused';
 if(f.observed)return 'observed';
 if(f.conflict)return 'conflict';
 if(f.missing&&!f.verified)return 'missing';
 if(f.processOnly)return 'processOnly';
 if(f.over)return 'over';
 if(f.ai)return 'ai';
 if(f.time)return 'time';
 if(f.data&&/(?:缺测|未配对|配对)/.test(raw)&&!/只说明|仅限|不代表|不能/.test(raw))return 'sample';
 if(f.data&&/配对|达标|测验|样本|分母|缺测|后测|前测|比例|%|％/.test(raw)&&!f.qualified)return 'sample';
 if(f.plan&&f.verified&&!f.open)return 'planned';
 if(!f.student&&/演示|展示|讲解|播放|示范/.test(raw))return 'shown';
 if(!f.specific&&/陌生|换一|新情境|新任务/.test(raw))return 'first';
 if(f.verified||f.condition)return 'transfer';
 if(f.specific)return 'method';
 return 'design'
}
const signals={planned:mark.plan,shown:/演示|展示|讲解|播放|示范/,first:/陌生|换一|新情境|新任务/,processOnly:mark.process,missing:mark.missing,over:mark.over,ai:mark.ai,time:mark.time,sample:mark.data,observed:mark.student,conflict:mark.conflict,transfer:mark.standard,method:mark.activity,design:mark.domain};
const cue={
 shown:'教师展示与学生独立完成要分开观察。',planned:'先分清已完成的证据和待实施的任务。',first:'让学生先留下独立判断。',different:'两组资料要分别说明。',same:'回查版本与评分原表。',
 refused:'暂时缺少具体回答，缩小问题范围。',repeat:'这一答与前文重复，换一种方式检验。',observed:'无生展示须分清现场动作与日常课堂实证。',
 conflict:'回到原件复核口径，避免把不同任务的数值直接比较。',processOnly:'参与记录与学习结果应分开解释。',missing:'先明确证据缺口，再安排可行的补查。',
 over:'检验结论与证据能支持的范围。',ai:'核对工具介入后学生仍需完成的学科判断。',time:'检查计时与教学取舍。',sample:'核查样本范围和前后可比性。',design:'把概括性陈述变成一个可观察的判断。',transfer:'改变条件，检验结论的适用范围。',method:'沿着课堂任务追问学习是怎样发生的。'
};
function next(ctx={},turns=[]){
 const r=route(ctx),i=turns.length,count=ctx.rounds===6?6:3;
 if(!r.segments.length||i>=count)return null;
 const panel=!roles.includes(ctx.expert),expert=panel?roles[Math.floor(i/(count/3))]:ctx.expert;
 const y=ctx.track==='youth',role=roles.indexOf(expert);
 const last=turns[i-1],answered=turns.filter(t=>!t.skipped&&text(t.answer));
 const prior=answered.at(-1),answer=text(prior?.answer);
 const source=text(ctx.source),focus=text(ctx.focus),topic=text(ctx.topic)||text(ctx.course);
 const raw=answer||[focus,source,topic].filter(Boolean).join('。');
 const f=features(raw,ctx);
 const repeated=answer&&answered.slice(0,-1).some(t=>normalize(t.answer)===normalize(answer));
 const earlier=turns.map(t=>text(t.question));
 const comparing=/分母|样本|两组|两种表述|口径|同一批/.test(text(last?.question));
 const k=repeated?'repeat':comparing&&f.group?'different':
  comparing&&/同一批|同一组|同一个班|口径相同/.test(answer)?'same':branch(f,raw);
 const base=(y?youthPrompts:innovationPrompts)[expert];
 const used=q=>earlier.some(a=>a.includes(q));
 const options=[];
 if(y&&expert==='contest'&&answer&&['transfer','first','method','planned'].includes(k))options.push(levelQuestion(ctx));
 if(answer&&!(k==='design'&&expert==='contest')||!answer&&raw&&!['method','transfer','design','refused'].includes(k))options.push(probes[k][role]);
 if(expert==='contest')options.push(levelQuestion(ctx));
 if(expert==='teaching'&&answer&&y&&ctx.level!=='campus')options.push('没有真实学生回应时，您怎样用一句过渡语把观察任务接到下一问？');
 options.push(...base,...['design','method','transfer','repeat','over','refused'].map(v=>probes[v][role]));
 const ask=options.find(q=>!used(q))||base[0];
 let intro='',why='';
 if(answer){
  const quote=excerpt(answer,signals[k],42,true);
  const origin=last===prior?'您提到':'回到第 '+(turns.indexOf(prior)+1)+' 问，您提到';
  if(quote&&!f.blank&&!f.list)intro=origin+'“'+quote+'”。';
  else if(f.privacy)intro='隐去身份信息后，回到刚才的教学选择。';
  why=ask===probes[k][role]?cue[k]:['核对关键推理和适用条件。','检查任务与课堂反馈如何衔接。',y?'核对本赛段展示与反思依据。':'核对创新举措与学生证据的联系。'][role]
 }else{
  const subject=excerpt(topic,null,28,true);
  const selected=excerpt(source,signals[k],42,true);
  const aim=excerpt(focus,signals[k],32,true);
  if(selected)intro='材料提到“'+selected+'”。';
  else if(aim)intro='练习重点是“'+aim+'”。';
  else if(subject)intro='结合“'+subject+'”，';
  why=selected?'依据本轮选定的材料片段发问。':aim?'从您选的练习重点开始。':'根据当前赛段和专家视角开始练习。';
 }
 if(last?.skipped)why='上一题已跳过，未推测您的回答。'+why;
 const pages=y?[19,20]:[21,22];
 if(ask===levelQuestion(ctx))pages.unshift(ctx.level==='campus'?9:y?4:ctx.level==='national'?6:10);
 return {expert,question:intro+ask,why,pages}
}


// 每项只呈现可在原答中回查的线索。只取相应专家的一答或其他回答中的直接例子。
const lenses=[
 ['response','回应问题','先用一句话说明您的判断，再用课堂细节解释理由。'],
 ['subject','学科依据','选一个概念说明判断依据，再改变一个条件检验结论。'],
 ['teaching','教学过程','说出学生先做什么、如何判断，再演示错答后的一句追问。'],
 ['evidence','证据与边界','回查一份脱敏作答，标明判据、样本范围和不能推出的结论。']
];
function relevant(t,f){
 const q=text(t.question).split('”。').at(-1);
 if(!q)return f.action||f.reason;
 const matches=[
  [/学科|解释|原理|区分|推理|概念|条件|判断|误解/,f.domain||f.reason||f.condition],
  [/课堂|任务|学生|活动|错答|实际|检验|独立|误答|过渡|收尾/,f.specific||f.adapt||f.artifact],
  [/证据|材料|作答|依据|变化|复核|结论|样本|范围|分母|核对/,f.process||f.artifact||f.limit||f.data||f.standard],
  [/如何|哪一步|改动|做法|取舍|反思|做什么|改哪/,f.activity||f.adapt||f.step],
  [/支持|范围|异议|保留|不足|用时/,f.limit||f.time||f.qualified]
 ];
 return matches.some(([pattern,yes])=>yes&&pattern.test(q))||
  [...q.matchAll(/(?=([\u4e00-\u9fff]{2}))/g)].some(([,pair])=>!/您|本课|可以|如何|什么|如果|怎样|哪个|一个|的是|哪一/.test(pair)&&t.answer.includes(pair))
}
// 文字只用于辨认本轮可核实的说法。没有提及或跳过，不据此推断教师能力。
function readTurn(ctx,t,index){
 const raw=text(t.answer),f=features(raw,ctx);
 if(!f.detail||f.privacy||prediction(raw)||normalize(raw)===normalize(t.question))return null;
 const r={turn:index+1,expert:t.expert,raw,f};
 r.revising=/反馈|修订|修改|追问|互评|修正|讲评|改答|纠错/.test(raw);
 r.recorded=!f.missing&&!f.observed&&!f.plan&&/原始记录|学生记录|答卷|学生作品|任务单|记录单|实验报告|实录|录像|前测|后测|改稿|反馈单|第.{1,4}(?:段|页)|\d{1,2}[:：]\d{2}/.test(raw);
 const direct=f.action||f.reason||f.limit||f.step||f.specific;
 const reasoning=/因为|因此|由于|所以|相当于|原理|理由是|意味着|决定了|遵循|取决于|不适用|不能直接|不一定|不同于|根据.{2,20}(?:得出|判断|可知)|区别在|反例|不成立|控制变量|推导|可知|导致|才能|从而|若.{1,25}(?:就|则|会)(?!再问|引导|请|追问|讲解)|证伪/.test(fold(raw));
 if(f.shallow)r.response='这句把参与记录连到了能力变化，值得先核对两者的关系。';
 else if(f.processOnly&&f.limit)r.response='这句把参与记录能说明的范围与学习结果分开了。';
 else if(relevant(t,f)&&direct)r.response=f.limit?'回应里说明了结论的适用范围。':f.specific&&f.step?'回答里说到了课堂上先做什么、再做什么。':f.reason?'回答里提到了判断的理由。':'这句说明了您准备怎样处理问题。';
 if(f.shallow)r.subject='从参与记录到理解或迁移，还需说明学生要独立完成哪一步学科判断。';
 else if(f.processOnly&&f.limit)r.subject='您区分了参与和掌握，接下来可以解释怎样判断学生理解了概念。';
 else if(f.domain||f.condition)r.subject=reasoning?'可以沿着这条解释，核对其中的前提条件。':f.condition?'这里提到了判断所依据的条件。':'这句话里有可以展开的学科概念。';
 if(f.specific&&/先预测.{0,12}再复测/.test(raw))r.teaching='先预测，再复测，能让听课人看到学生怎样检验自己的判断。';
 else if(f.specific)r.teaching=f.step&&r.revising?'这段可以用来演示任务顺序和后续反馈。':f.step?'可以按回答中的顺序复演课堂任务。':'这句提到了课堂上可观察的动作。';
 if(f.observed)r.evidence='这轮是无生展示，要区分预设回答和日常课堂的真实观察。';
 else if(f.conflict)r.evidence='两处表述的依据需要回到原件核对。';
 else if(f.missing&&!f.verified)r.evidence='回答里说明了哪些学习结果仍待补查。';
 else if(f.processOnly)r.evidence='只有参与或使用记录时，还不能据此判断理解或迁移。';
 else if(f.plan&&ctx.track==='innovation'&&(f.artifact||f.specific))r.evidence='这是准备实施的任务，实际学习结果还要回查原件。';
 else if(f.verified)r.evidence=r.recorded?'可以回到提及的材料，核对判据与学生表现。':'这里提到了对照任务或判据，原件和实际表现还需另行核对。';
 else if(f.data)r.evidence='这里给出了数量或位置，可回查原件与对应任务。';
 else if(f.artifact||f.limit)r.evidence=f.limit?'这里明确了结论能支持的范围。':'这里提到了一处可回查的课堂材料。';
 return r
}
const markers={
 response:mark.action,subject:mark.domain,teaching:mark.activity,evidence:mark.artifact
};
const byRole={subject:'subject',teaching:'teaching',contest:'evidence'};
function feedback(ctx,rows,[key,title,tip]){
 const y=ctx.track==='youth';
 // 优先核对对应专家那一轮的说法，保留其后直接回应的例子。
 const candidates=rows.filter(r=>r[key]),role=candidates.find(r=>byRole[r.expert]===key);
 const item=key==='evidence'?(candidates.findLast(r=>r.f.verified||r.f.observed)||role||candidates.at(-1)):
  key==='response'?(candidates.find(r=>r.f.limit||r.f.reason)||candidates[0]):role||candidates[0];
 const f=item?.f;
 let fix=tip;
 if(key==='subject'&&rows.some(r=>/(?:异常点|量程|偏离拟合)/.test(r.raw)))fix='对照量程与原始记录，说明何时应复测、保留或剔除这个点。';
 if(key==='teaching'&&f?.step&&f.adapt)fix='把学生的一句可能错答写下来，再接一句引导他修正的追问。';
 if(key==='evidence'){
  if(y)fix=ctx.level==='campus'?'回到一次真实的随堂作答，说明哪条反馈改变了讲法。':'用收尾任务检验本节判断，明确区分预设反应与真实观察。';
  else if(f?.data&&!f.qualified)fix='对照前后测，分别说清样本范围、缺测处理和达标判据。';
  else if(f?.processOnly||f?.missing)fix='补一份脱敏的独立作答，说明学生具体做出了什么判断。';
  else if(f?.verified)fix='找出原件中对应的页段或时刻，说明判断能适用于哪些学生。'
 }
 const quote=item?(item.raw.length<=74?item.raw:excerpt(item.raw,markers[key],64)):'';
 return {key,title,why:item?.[key]||'这轮还没有找到直接对应的表述。',turn:item?.turn??null,quote,fix}
}
function checkRow({turn,f}){
 const message=f.observed?'无生展示时请区分预设反应与真实课堂记录。':
  f.shallow?'参与记录能说明使用情况，请核对能否据此推出能力提高。':
  f.conflict?'材料中的数字或口径可能不同，请核对样本、任务和统计时间。':
  f.over?'请核对成效结论的适用范围，有没有排除其他解释。':'';
 return message?[{turn,message}]:[]
}
// 同题重练只比较本轮提到哪些内容。下轮开始即清空原答，线索只在当前演练中暂存。
const topics=[
 ['适用条件',r=>r.subject&&r.f.condition&&!r.f.processOnly],['学科解释',r=>r.subject&&r.f.reason&&!r.f.shallow],
 ['学生任务',r=>r.teaching&&r.f.student],['反馈与修订',r=>r.teaching&&r.revising],
 ['原件线索',r=>r.recorded],
 ['判定标准',r=>r.evidence&&r.f.verified&&!r.f.observed],['适用范围',r=>r.evidence&&r.f.limit],
 ['参与记录',r=>r.f.process],['样本与缺测',r=>r.f.data&&/缺测|配对|样本|分母/.test(r.raw)],
 ['时间安排',r=>r.f.time],['工具使用',r=>r.f.ai]
];
function compare(last,now){
 if(!last||!now)return '';
 const present=(a,b)=>topics.filter(([k])=>a.includes(k)&&!b.includes(k)).map(([k])=>k).slice(0,3);
 const extra=present(now,last),prior=present(last,now),lines=[];
 if(extra.length)lines.push('这次新提到'+extra.join('、')+'。');
 if(prior.length)lines.push('上轮还提过'+prior.join('、')+'，可按本题需要补充。');
 return lines.join('')||'两轮的文字线索相近，可以换个例子再试一次。'
}
function report(ctx={},turns=[]){
 const task=route(ctx).task,asked=turns.slice(0,ctx.rounds===6?6:3),seen=new Set(),rows=[];
 for(const [i,t] of asked.entries()){
  if(t.skipped||!text(t.answer))continue;
  const key=normalize(t.answer);
  if(!key||seen.has(key))continue;
  seen.add(key);
  const row=readTurn(ctx,t,i);
  if(row)rows.push(row)
 }
 const dimensions=lenses.map(lens=>feedback(ctx,rows,lens));
 const [response,subject,teaching,evidence]=dimensions;
 const checks=rows.flatMap(checkRow);
 const cues=topics.filter(([,fn])=>rows.some(fn)).map(([name])=>name);
 const hasAnswer=dimensions.some(d=>d.turn!==null);
 const participants=roles.includes(ctx.expert)?[ctx.expert]:roles;
 const experts=participants.map(expert=>{
  const key=byRole[expert],own=rows.filter(r=>r.expert===expert);
  const source=own.find(r=>r[key])||own[0];
  const comment=source?'第 '+source.turn+' 答　'+(source[key]||'从这句回答开始。')+dimensions.find(d=>d.key===key).fix:'这轮没有可回看的对应回答。';
  return {expert,comment}
 });
 // 先处理需要查证的推断。其余优先沿着现有材料给一个小动作。
 const proofNeeded=checks.length||rows.some(({f})=>f.missing||f.processOnly&&!f.limit);
 const first=proofNeeded?evidence:!response.turn?response:!subject.turn?subject:!teaching.turn?teaching:
  !evidence.turn||rows.some(r=>r.f.data&&!r.f.qualified&&/样本|分母|前测|后测|达标|配对|比例|[%％]/.test(r.raw))?evidence:
  !rows.some(r=>r.subject&&r.f.reason&&!r.f.processOnly)?subject:ctx.track==='youth'?teaching:evidence;
 const kept=[teaching,response,subject,evidence].find(d=>d.turn&&!checks.some(c=>c.turn===d.turn));
 const strength=kept?'第 '+kept.turn+' 答　'+kept.why:'';
 const gap=!hasAnswer?'这轮还没有可回看的具体回答。':checks[0]?'第 '+checks[0].turn+' 答　'+checks[0].message:
  first.turn?first.title+'　'+first.why:'从“'+first.title+'”开始，补一句具体说明。';
 return {hasAnswer,dimensions,strength,gap,next:hasAnswer?first.fix:response.fix,task,experts,checks,cues}
}
// 网页体验与工作台共用一份虚构案例。示例答案可改写。
function demo(track){
 const youth=track==='youth';
 return {topic:'物理实验中的异常点',
  source:youth?'看到偏离直线的点，有学生直接删除了记录。':'改用线上讨论后，课程平台访问量翻倍，因此学生的迁移能力显著提高。',
  answers:youth?['偏离拟合直线不一定是错误。先核对量程，再重复测量，不能只因偏差就删除数据。','我先展示两组原始数据，让学生独立判断，停顿五秒后写下复测理由，再展示两种解释供比较。','下一次我会给学生一组陌生数据，让学生独立解释保留或剔除的依据，用同一评分标准检查。']:
  ['只有平台访问量，无法说明迁移。','我让学生拿到一组陌生数据，先独立解释异常点，再写下复测办法。','换班后仍让学生独立作答，用同一评分标准。不能把原班的结论直接搬过去。']};
}
const api=Object.freeze({route,next,report,demo,compare});
if(typeof window!=='undefined')window.JuryEngine=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})();


;
// 官网体验只在当前标签页内运行，复用桌面版的本地演练与记忆建议。
(() => {
  'use strict';
  const root = document.querySelector('.practicum');
  const $ = id => root.querySelector('#'+id);
  const E = window.JuryEngine;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);

  const tabs = [$('practice'), $('continuity')];
  function activate(tab) {
    for (const el of tabs) {
      const active = tab === el;
      el.setAttribute('aria-selected', String(active));
      el.tabIndex = active ? 0 : -1;
      $(el.getAttribute('aria-controls')).hidden = !active;
    }
  }
  function syncTab() {
    const active = tabs.find(tab => tab.hash === location.hash);
    if (active) activate(active);
  }
  for (const tab of tabs) {
    tab.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activate(tab);
      if (location.hash !== tab.hash) history.pushState(null, '', tab.hash);
    });
    tab.addEventListener('keydown', event => {
      const key = event.key;
      const to = key === 'Home' ? tabs[0] : key === 'End' ? tabs[1] :
        key === 'ArrowRight' || key === 'ArrowLeft' ? tabs.find(el => el !== tab) :
        key === ' ' ? tab : null;
      if (!to) return;
      event.preventDefault();
      to.click();
      to.focus();
    });
  }
  addEventListener('hashchange', syncTab);
  syncTab();

  const memoryExample = { track:'youth', level:'city' };
  function memoDemo(mode='draft') {
    const role = $('memoTopic').value, minutes = Number($('memoTime').value);
    const text = `每周五午休有 ${minutes} 分钟，想先练${$('memoTopic').selectedOptions[0].textContent}`;
    const r = {memory:[text], companion:{meta:[{role, kind:'pace', local:true, signal:mode==='change'?'change':''}]}};
    const active = mode==='save'||mode==='change';
    $('memoActions').hidden = !active;
    $('memoSave').disabled = active;
    $('memoChange').hidden = mode==='change';
    if (mode==='draft') {
      $('memoState').textContent = '待确认';
      $('memoNext').textContent = '试试「确认记住」，看看下次从哪一步练起。';
    } else if (mode==='done') {
      $('memoState').textContent = '已解决，停止引用';
      $('memoNext').textContent = '这件事练完了。桌面版里，可以到「我的记忆」回看或删除这条笔记。';
    } else {
      const next = window.CompanionCore.suggest(memoryExample,r,new Date().toISOString().slice(0,10));
      $('memoState').textContent = `${mode==='save'?'接着上次':'换个办法'}，用 ${next.minutes} 分钟练${next.target==='jury'?'口头反思':'课堂提问'}`;
      $('memoNext').textContent = next.text;
    }
  }
  for (const id of ['memoTime','memoTopic']) $(id).onchange = () => memoDemo();
  $('memoSave').onclick = () => { memoDemo('save'); $('memoChange').focus(); };
  $('memoChange').onclick = () => { memoDemo('change'); $('memoDone').focus(); };
  $('memoDone').onclick = () => { memoDemo('done'); $('memoReset').focus(); };
  $('memoReset').onclick = () => {
    $('memoTime').selectedIndex = $('memoTopic').selectedIndex = 0;
    memoDemo();
  };
  $('memoAnswer').textContent = window.FeedbackBoundary.reply('我的作品能打几分？','youth','city');
  memoDemo();

  const choices = ['innovation','youth'].flatMap(track=>['national','city','campus'].map(level=>({track,level})));
  const roles = {subject:'学科专家', teaching:'教学专家', contest:'竞赛评委'};
  let ctx, turns=[], round, examples, before, pending;
  const select = $('scenario'), modal = $('fx-sure');
  for (const i of [5,4,3,2,1,0]) select.add(new Option(E.route(choices[i]).title, String(i)));

  function confirmReset(task) {
    if (!turns.length && !$('answer')?.value.trim() && !before) return task();
    pending = task;
    modal.showModal();
  }
  $('stay').onclick = () => modal.close();
  $('restart').onclick = () => { const task = pending; modal.close(); task(); };
  modal.onclose = () => { pending=null; };
  select.onchange = () => {
    const next = Number(select.value);
    select.value = String(round);
    if (next !== round) confirmReset(() => begin(next));
  };
  function moveToQuestion() {
    const el = $('exercise').querySelector('h3');
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest'});
  }
  function begin(index,previous=null) {
    round = index;
    turns = [];
    before = previous;
    select.value = String(index);
    const {track,level} = choices[index];
    const {topic,source,answers} = E.demo(track);
    examples = answers;
    ctx = {track,level,topic,source,course:'大学物理实验',focus:'',expert:'panel',rounds:3};
    const route = E.route(ctx);
    $('fx-case').textContent=track==='innovation'?'访问量翻倍，学生进步了吗？':topic;
    $('fx-today').textContent=[
      '先说清评委关心的问题，直接作答，再拿出一份学生作品作证，补充适用范围。',
      '把报告中的一项变化和录像中的学生行为、同一判据下的前后作品对照起来。',
      '选一句创新主张，标出实录中的对应时刻和课件页码。',
      '围绕抽到的教学节段，从教学理念、方法和过程回看一次具体的课堂选择。',
      '试着把一次板书调整说清楚。留出停顿，让评委看到你预想的学生回答。',
      '选一个真实的课堂片段，回忆学生犹豫的瞬间，写下你准备追问的那句话。'
    ][index];
    $('fx-summary').textContent = route.summary;
    $('fx-source').textContent = `参考备赛手册第 ${route.pages.join('、')} 页。具体安排以当届通知为准。`;
    draw();
  }
  function protect(event) {
    if (!$('answer')?.value.trim()) return;
    event.preventDefault();
    event.returnValue = true;
  }
  function draw() {
    removeEventListener('beforeunload',protect);
    const n = turns.length, q = E.next(ctx,turns);
    $('seats').innerHTML = Object.values(roles).map((v,i)=>`<li ${i<n?'class="fx-done"':i===n?'aria-current="step"':''}>${v}</li>`).join('');
    $('past').innerHTML = turns.map((x,i)=>`<details><summary>回看第 ${i+1} 答　${roles[x.expert]}</summary><p>${escape(x.question)}</p><p>${escape(x.answer)}</p></details>`).join('');
    if (!q) {
      const a = E.report(ctx,turns);
      $('exercise').innerHTML = `<h3 tabindex="-1">本轮回答复盘</h3>
        <p class="fx-fine">${a.hasAnswer?'展开每一项，对照原答挑一句重练。':'这轮还没有可回看的具体回答。'}复盘只参考本轮文字。</p>
        ${before&&a.hasAnswer?`<p>同题上轮对照　${escape(E.compare(before,a.cues))}追问可能不同。</p>`:''}
        <p><strong>下次试试</strong>　${escape(a.next)}</p>
        ${a.checks.map(x=>`<p class="fx-warn">回看第 ${x.turn} 答　${escape(x.message)}</p>`).join('')}
        ${a.hasAnswer?a.dimensions.map(d=>`<details><summary>${escape(d.title)}</summary>${d.quote?`<p>第 ${d.turn} 答　“${escape(d.quote)}”</p>`:''}<p>${escape(d.why)}</p><p>${escape(d.fix)}</p></details>`).join(''):''}
        <div class="fx-actions"><button class="fx-primary" id="retry">同题重练</button><button id="again">清空本轮</button></div>`;
      $('retry').onclick = () => { begin(round,a.hasAnswer?a.cues:null); moveToQuestion(); };
    } else {
      $('exercise').innerHTML = `<h3 tabindex="-1">${escape(q.question)}</h3>
        <details id="fx-why"><summary>为什么这样问</summary><p>${escape(q.why)}可对照手册第 ${q.pages.join('、')} 页。</p></details>
        <label for="answer">第 ${n+1} / 3 问　你的回答</label>
        <textarea id="answer" name="practice-answer" rows="3" autocomplete="off" maxlength="1800" spellcheck="false" aria-describedby="feedback" placeholder="写下你的回答，或填入示例再改一句…"></textarea>
        <p role="alert" class="fx-warn" id="feedback"></p>
        <div class="fx-actions"><button class="fx-primary" id="send">${n===2?'查看回答复盘':'提交并看追问'}</button><button id="example">填入示例</button><button id="again">重新开始</button></div>`;
      const input = $('answer');
      input.oninput = () => {
        $('feedback').textContent = '';
        const hasDraft = !!input.value.trim();
        $('example').hidden = hasDraft;
        if (hasDraft) addEventListener('beforeunload',protect);
        else removeEventListener('beforeunload',protect);
      };
      $('example').onclick = () => {
        if (!input.value.trim()) { input.value = examples[n]; input.oninput(); }
        input.focus();
      };
      $('send').onclick = () => {
        const answer = input.value.trim();
        if (!/[\p{L}\p{N}]/u.test(answer)) {
          $('feedback').textContent = '请先写一句回答，或点「填入示例」。';
          input.focus();
          return;
        }
        if (window.FeedbackBoundary.requested(answer)) {
          $('feedback').textContent = window.FeedbackBoundary.reply(answer,ctx.track,ctx.level);
          input.focus();
          return;
        }
        turns.push({...q,answer,skipped:false,seconds:0});
        draw();
        moveToQuestion();
      };
    }
    $('again').onclick = () => confirmReset(() => { begin(round); moveToQuestion(); });
  }
  begin(0);
})();
