/* Offline quick commands. Syntax checked against the listed 7.1 core sources; no game-session test. */
(function (root) {
  'use strict';
  const BASE = 'https://github.com/capyb2222/LunaGC_7.1.0/blob/4d75804a2badee76d369d951a6b107bd0854fff6/src/main/java/emu/grasscutter/';
  const records = [];
  const categories = [
    ['battle', '战斗与恢复'], ['progress', '等级与进度'], ['items', '物品与外观'],
    ['avatar', '角色与养成'], ['world', '地图与天气'], ['coop', '联机与会话'],
    ['cleanup', '背包与重置'], ['help', '查询与帮助']
  ].map(function (c) { return {id:c[0], label:c[1]}; });
  function add(id, title, category, commands, description, file, extra) {
    records.push(Object.assign({id:id, title:title, category:category,
      commands:Array.isArray(commands) ? commands : [commands], description:description,
      note:'按 新语法 L · 7.1 格式核对；其他版本先用 /help 核实，未进行游戏实测。', cores:['lunagc-7.1'],
      compatibility:'source', risk:'normal', origin:'user', keywords:[],
      sources:file ? [BASE + 'command/commands/' + file + '.java'] : []}, extra || {}));
  }

  add('god-on','开启无敌','battle','/prop god on','开启目标玩家的无敌属性。','SetPropCommand',{keywords:['godmode','无敌模式']});
  add('stamina-on','开启无限体力','battle','/prop ns on','关闭体力消耗。','SetPropCommand',{keywords:['nostamina','跑步','攀爬']});
  add('energy-on','开启无限能量','battle','/prop ue on','关闭能量消耗；不等于立即充满全队能量。','SetPropCommand',{keywords:['unlimitedenergy','充能','大招']});
  add('adventure-exp','添加冒险阅历 1880200','progress','/give 102 x1880200','按物品 ID 添加冒险阅历。','GiveCommand',{compatibility:'conditional',note:'你原清单写“冒险等级升60级”。这是增加经验，并非直接设置60级；结果取决于已有经验、等级突破和服务端实现。可搜索“冒险等级设为60”。',keywords:['60级','冒险等级']});
  add('teapot-exp','添加尘歌壶信任经验 10900','progress','/give 121 x10900','保留你提供的信任经验物品指令。','GiveCommand',{compatibility:'conditional',note:'物品 ID 的行为需与本服资源匹配，不能保证直接到10级。另提供 /teapot setLevel 10。',keywords:['尘歌壶','信任等级','10级']});
  add('world-level-8','世界等级设为 8','progress','/prop wl 8','设置世界等级，可能改变怪物难度。','SetPropCommand',{risk:'caution'});
  add('unlock-map','点亮地图','world','/prop unlockmap 1','请求解锁地图信息。','SetPropCommand',{risk:'caution',note:'需服务端资源与实现支持；不能据此保证所有区域、任务或传送点都正常。'});
  add('abyss-12','解锁深渊至第 12 层','progress','/prop ut 12','修改深渊楼层解锁进度。','SetPropCommand',{risk:'caution',note:'仅解锁入口/进度，不会补齐服务端缺失的深渊机制、怪物配置或结算逻辑。'});
  add('battlepass-50','纪行等级设为 50','progress','/prop bp 50','设置纪行等级。','SetPropCommand',{risk:'caution'});
  add('friendship-10','当前角色好感度设为 10','avatar','/setfetterlevel 10','修改当前选中角色好感等级。','SetFetterLevelCommand');
  add('heal','全队回血与复活','battle','/h','恢复当前队伍角色生命并复活。','HealCommand',{keywords:['heal','回血','复活']});
  add('kill-original','使当前角色倒下','battle','/kill 0','保留你提供的写法，目标是当前角色。','KillCharacterCommand',{risk:'caution',note:'当前核对的版本忽略这里的 0，直接 /kill 即可；不代表杀死目标ID为0的实体。',keywords:['自杀','suicide']});
  add('energy-orbs','生成 25 个充能实体〔待实测〕','battle','/spawn 2008 x25','保留你提供的充能方案。','SpawnCommand',{compatibility:'unverified',risk:'caution',note:'spawn 语法有实现，但当前资源中 2008 的定义、拾取效果及全队充能结果未独立核验，不能保证充满。',keywords:['全队充能','能量球']});
  add('position','查看当前坐标','help','/pos','显示所在位置。','PositionCommand',{keywords:['position','坐标','位置']});
  add('give-all','角色、武器与材料各取 1 件','items','/give all x1 lv90 c6 r5 sl10','每种物品默认只发放 1 件。','GiveCommand',{risk:'danger',note:'all 仍会一次发放很多种物品，先核对背包容量并备份存档；不要直接把数量改成几千。该版本的 all 不包含批量圣遗物；材料还排除低于100000的ID和特定物品。'});
  add('give-avatars','获取全部已收录角色','avatar','/give avatars lv90 c6 sl10','按90级、满命、天赋10级参数发放角色。','GiveCommand',{risk:'caution',note:'仅覆盖本服资源与版本支持的角色。已有角色如何变化由具体版本决定。'});
  add('give-weapons','获取全部已收录武器各 1 把','items','/give weapons x1 lv90 r5','按90级、精炼5阶参数发放武器。','GiveCommand',{risk:'caution'});
  add('talent-all','当前角色全部天赋设为 10','avatar','/talent all 10','修改当前选中角色的天赋。','TalentCommand',{note:'这里的 all 指当前角色的全部天赋，不是全部角色的天赋。'});
  add('talent-normal','普通攻击天赋设为 10','avatar','/talent n 10','修改当前角色的普通攻击天赋。','TalentCommand');
  add('talent-burst','元素爆发天赋设为 10','avatar','/talent q 10','修改当前角色的 Q 技能天赋。','TalentCommand',{keywords:['Q技能','大招']});
  add('talent-skill','元素战技天赋设为 10','avatar','/talent e 10','修改当前角色的 E 技能天赋。','TalentCommand',{keywords:['E技能','小技能']});
  add('const-all','全部已拥有角色满命','avatar','/setConst 6 all','把已拥有角色的命座设为6。','SetConstCommand',{risk:'caution'});
  add('const-current','当前角色满命','avatar','/setConst 6','把当前角色的命座设为6。','SetConstCommand',{risk:'caution'});
  add('achievements','达成全部已收录成就','progress','/achievement grantall','批量修改成就进度。','AchievementCommand',{risk:'danger',note:'会批量改变存档中的成就状态，可能影响正常收集体验；不代表对应任务或玩法已经实现。'});
  add('fates-intertwined','纠缠之缘 ×10000','items','/give 223 x10000','按物品 ID 发放纠缠之缘。','GiveCommand',{compatibility:'conditional'});
  add('fates-acquaint','相遇之缘 ×10000','items','/give 224 x10000','按物品 ID 发放相遇之缘。','GiveCommand',{compatibility:'conditional'});
  add('primogems','原石 ×100000','items','/give 201 x100000','按物品 ID 发放原石。','GiveCommand',{compatibility:'conditional'});
  add('mora','摩拉 ×100000000','items','/give 202 x100000000','按物品 ID 发放一亿摩拉。','GiveCommand',{compatibility:'conditional'});
  add('kick','断开当前会话，手动重登','coop','/kick','让当前目标退出连接；随后需自己登录。','KickCommand',{risk:'caution',note:'不是自动重新登录。先确认命令目标为自己；多人聊天、@UID 或之前设置的 target 可能改变目标。',keywords:['重新登陆','重新登录','卡住','bug']});
  add('reset-const-current','清空当前角色命座','cleanup','/resetconst','把当前角色命座重置为0。','ResetConstCommand',{risk:'danger',note:'会改变存档。执行后需重新登录检查效果；重新登录本身不会恢复原来的命座。'});
  add('reset-const-all','清空全部角色命座','cleanup','/resetconst all','批量重置已拥有角色的命座。','ResetConstCommand',{risk:'danger',note:'会批量改变存档。需重新登录检查效果；这不是临时关闭命座效果。'});
  add('clear-all','清理符合条件的背包物品','cleanup','/clear all lv90 r5 5*','删除等级、精炼、星级筛选范围内未锁定且未装备的物品。','ClearCommand',{risk:'danger',note:'不可一键撤销。锁定和已装备项保留；lv90、r5、5* 是筛选上限，不是仅删除90级精5五星物品。all 还可能涉及材料、家具与虚拟物品。不能按单个物品 ID 精准删除，也不会删除已拥有角色。',keywords:['清除物品','删除物品','背包清空']});
  add('clear-weapons','清理未锁定、未装备武器','cleanup','/clear wp lv90 r5 5*','按等级≤90、精炼≤5、星级≤5筛选武器。','ClearCommand',{risk:'danger',note:'会删除符合条件的武器，保留锁定和已装备项。不是仅删除五星武器。'});
  add('clear-artifacts','清理未锁定、未装备圣遗物','cleanup','/clear art lv20 5*','按等级≤20、星级≤5筛选圣遗物。','ClearCommand',{risk:'danger',note:'会删除符合条件的圣遗物；锁定和已装备项保留。不是仅删除20级五星圣遗物。'});
  add('clear-materials','清理默认范围内材料','cleanup','/clear mat','按当前版本默认筛选范围删除未锁定材料。','ClearCommand',{risk:'danger',note:'核对的 新语法 L 实现默认星级上限为4，不能叫“清空所有材料”。即使不写筛选参数也会实际删除物品。'});
  add('kill-loaded','击杀当前场景已加载怪物','battle','/killall','作用于当前场景已加载的怪物。','KillAllCommand',{risk:'caution',note:'不是整个游戏世界的所有怪物；在任务或挑战中使用可能改变正常流程。'});
  add('coop-mode','进入自己世界的多人模式','coop','/coop','无参数时进入自己世界的多人模式。','CoopCommand');
  add('teleport-all','将同世界玩家传送到身边','coop','/tpall','影响当前世界里的玩家位置。','TeleportAllCommand',{risk:'caution',note:'会移动其他玩家，需本服权限与场景支持。'});
  add('online-uids','查看在线玩家及 UID','help','/list uid','查询当前在线玩家信息。','ListCommand');
  add('unlock-all','批量解锁地图与相关内容','progress','/unlockall','批量修改地图、外观及相关解锁数据，范围取决于核心版本。','UnlockAllCommand',{risk:'danger',note:'新语法 L 与较旧 A 核心会强制完成主线并跳过剧情；近期 A 已取消这项和全部场景标签解锁。实际范围取决于核心版本，不能把它当作任务修复；体验剧情时先确认版本与当前进度。',keywords:['解锁全部状态','跳过剧情']});
  add('cooldown-zero','当前角色 100% 冷却缩减','battle','/setstats cdr 100%','设置当前角色冷却缩减属性。','SetStatsCommand',{compatibility:'conditional',note:'非所有角色永久无CD，可能被属性重算覆盖，部分技能机制不受该属性控制。',keywords:['无cd','无冷却']});
  add('skin-batch','皮肤 ID 340000–340013','items',Array.from({length:14},function(_,i){return '/give '+(340000+i);}),
    '保留你提供的14条皮肤领取指令，支持逐条复制。','GiveCommand',
    {compatibility:'conditional',note:'这不是当前版本全部皮肤清单。每个ID需本服资源支持。请逐条执行；竖线 | 不是通用批量执行符，复制全部仅生成多行文本。',keywords:['全部皮肤','时装','外观'],sources:[BASE+'command/commands/GiveCommand.java',BASE+'command/CommandMap.java']});
  add('monthly-card','月卡相关物品 ×999〔待实测〕','items','/give 1202 x999','保留原清单中的物品指令。','GiveCommand',{compatibility:'unverified',note:'未确认该ID在当前资源中是否会激活月卡权益，不能保证获得999个月或999张生效月卡。'});
  add('paimon','生成派蒙实体〔待实测〕','world','/spawn 90000003','尝试生成你指定的实体。','SpawnCommand',{compatibility:'unverified',risk:'caution',note:'尚未独立核验该实体ID与跟随行为。生成一个实体不等于会持续跟随。',keywords:['派蒙跟随']});
  [ ['white','无元素'],['fire','火元素'],['ice','冰元素'],['water','水元素'],['wind','风元素'],['rock','岩元素'],['electro','雷元素'],['grass','草元素'] ].forEach(function(e) {
    add('element-'+e[0],'旅行者切换'+e[1],'avatar','/se '+e[0],'先切到旅行者，再使用元素切换命令。','seCommand',
      {compatibility:'conditional',risk:'caution',note:'新语法 L 扩展指令。当前实现省略命座参数时默认设为0；可编辑为 /se '+e[0]+' 6 以指定6命。是否存在该元素技能配置取决于本服，尤其无元素、火、冰需核实。',keywords:['主角','切换元素']});
  });
  [ ['sunny','晴天'],['cloudy','多云'],['rain','雨天'],['thunderstorm','雷暴雨'],['snow','雪天'],['mist','雾天'] ].forEach(function(w) {
    add('weather-'+w[0],'切换到'+w[1],'world','/weather '+w[0],'切换当前场景气候。','WeatherCommand',
      {compatibility:'conditional',note:'气候名称在核对的版本中有定义；最终视觉效果由场景、天气资源和客户端决定。',keywords:['天气'],sources:[BASE+'command/commands/WeatherCommand.java',BASE+'game/props/ClimateType.java']});
  });

  // Additional useful commands with source-backed syntax.
  const extra = {origin:'added'};
  add('god-off','关闭无敌','battle','/prop god off','恢复正常受伤规则。','SetPropCommand',extra);
  add('stamina-off','关闭无限体力','battle','/prop ns off','恢复正常体力消耗。','SetPropCommand',extra);
  add('energy-off','关闭无限能量','battle','/prop ue off','恢复正常能量消耗。','SetPropCommand',extra);
  add('adventure-level-60','冒险等级直接设为 60','progress','/prop player_level 60','直接修改冒险等级属性。','SetPropCommand',{origin:'added',risk:'caution',note:'与“增加冒险阅历”不同，此项直接设置等级；任务突破、经验值及奖励一致性需本服实现支持。'});
  add('world-level-0','世界等级设为 0','progress','/prop wl 0','把世界等级设置为0，便于低难度探索。','SetPropCommand',{origin:'added',risk:'caution'});
  add('teapot-level-10','尘歌壶信任等级设为 10','progress','/teapot setLevel 10','通过尘歌壶管理命令直接设置等级。','TeapotCommand',{origin:'added',risk:'caution'});
  add('furniture','全部已收录家具各 1 件','items','/teapot giveAllFurniture 1','发放本服资源收录的家具。','TeapotCommand',{origin:'added',compatibility:'conditional',risk:'caution'});
  add('max-current','拉满当前角色与装备武器','avatar','/max','修改当前已拥有角色及其装备武器的养成状态。','MaxCommand',{origin:'added',risk:'danger',note:'新语法 L 扩展。会改变等级、突破、天赋、命座、好感以及装备武器；不是临时战斗增益。'});
  add('max-all','拉满全部已有角色与装备武器','avatar','/max all','批量修改已有角色及其装备武器。','MaxCommand',{origin:'added',risk:'danger',note:'批量改变养成存档；不会凭空授予所有未拥有角色。先确认需要改动全部角色。'});
  add('dive-on','启用潜水能力','world','/prop dive on','启用对应潜水属性。','SetPropCommand',{origin:'added',compatibility:'conditional',note:'还需要客户端、场景及资源支持；不意味着能在任何水域潜水。'});
  add('dive-off','关闭潜水能力','world','/prop dive off','关闭对应潜水属性。','SetPropCommand',extra);
  add('waypoints-unlock','解锁当前场景传送锚点','world','/waypoints','解锁当前场景锚点并开放该场景区域。','WaypointsCommand',{origin:'added',risk:'caution',note:'此实现不调用强制完成主线逻辑，但仍会改变地图进度；无法补齐缺失场景数据。'});
  add('waypoints-list','查看当前场景锚点统计','help','/waypoints list','查看当前场景传送点解锁统计。','WaypointsCommand',extra);
  add('time-get','查看游戏内时间','help','/time get','查询当前游戏时间。','TimeCommand',extra);
  [['06:00','清晨'],['12:00','正午'],['18:00','傍晚'],['00:00','午夜']].forEach(function(t){
    add('time-'+t[0].replace(':',''),'切换到'+t[1],'world','/time set '+t[0],'设置当前游戏时间为 '+t[0]+'。','TimeCommand',{origin:'added',keywords:['时间','白天','晚上']});
  });
  add('weather-get','查看当前天气','help','/weather','查询当前天气与气候信息。','WeatherCommand',extra);
  add('weather-desert','切换沙漠气候','world','/weather desert','请求切换沙漠气候。','WeatherCommand',{origin:'added',compatibility:'conditional',note:'desert 有气候定义，最终效果取决于当前场景资源。'});
  add('talent-ids','查看当前角色天赋 ID','help','/talent getid','查看当前选中角色的天赋标识。','TalentCommand',extra);
  add('cooldown-lock','锁定当前角色冷却缩减','battle','/setstats lock cdr 100%','锁定当前角色100%冷却缩减属性。','SetStatsCommand',{origin:'added',compatibility:'conditional',risk:'caution',note:'此版本有属性锁定语法；具体技能效果未游戏实测，部分技能机制可能不受影响。'});
  add('cooldown-unlock','解除冷却缩减属性锁定','battle','/setstats unlock cdr','移除当前角色 cdr 属性的锁定规则。','SetStatsCommand',{origin:'added',note:'此版本移除 cdr 覆盖后立即重算角色属性；最终属性和技能冷却表现仍需游戏实测。'});
  add('namecard-default','恢复默认名片','avatar','/namecard default','把目标玩家名片改回默认。','NameCardCommand',extra);
  add('help-general','查看本服可用指令','help','/help','优先查看当前连接的服务器实际支持哪些命令。','HelpCommand',{origin:'added',note:'帮助内容和命令权限由本服决定。资料版本不能替代服务器支持情况。'});
  [['give','发放物品'],['prop','属性设置'],['talent','天赋设置'],['teleport','坐标传送'],['quest','任务操作'],['clear','背包清理'],['se','旅行者元素'],['teapot','尘歌壶'],['spawn','生成实体'],['weather','天气'],['setstats','战斗属性'],['max','一键养成']].forEach(function(h){
    add('help-'+h[0],'查看'+h[1]+'用法','help','/help '+h[0],'查询本服对 '+h[0]+' 指令的说明。','HelpCommand',{origin:'added',note:'若本服没有该指令或别名，会返回未知命令；这不会为服务器安装缺失的功能。'});
  });
  add('online','查看在线玩家','help','/list','列出在线玩家。','ListCommand',extra);
  add('heal-long','全队回血与复活〔完整写法〕','battle','/heal','与 /h 相同，便于不支持简称的分支使用。','HealCommand',extra);
  add('give-materials','全部已收录材料各 1 件','items','/give mats x1','按本服材料分类批量发放。','GiveCommand',{origin:'added',risk:'caution',note:'材料覆盖范围由该版本分类逻辑和资源决定；大量物品可能让背包拥挤。'});
  add('time-forward','游戏时间前进 1 小时','world','/time step 01:00','在当前游戏时间基础上向前推进一小时。','TimeCommand',extra);
  add('teapot-realms','解锁洞天形态 1–4','progress',[1,2,3,4].map(function(id){return '/teapot unlockModule '+id;}),'按该版本支持的1–4编号解锁洞天形态。','TeapotCommand',{origin:'added',compatibility:'conditional',risk:'caution',note:'逐条执行；不能据此推断此版本支持更新的洞天形态。'});
  add('stamina-cap','最大体力上限设为 24000 内部单位','progress','/prop max_stamina 24000','修改服务端最大体力上限属性。','SetPropCommand',{origin:'added',compatibility:'conditional',risk:'caution',note:'24000是此版本使用的内部单位，不是游戏界面显示的24000点体力。实际显示与刷新需要本服支持。'});
  add('coop-join','加入指定玩家世界〔填写 UID〕','coop','/coop {UID}','在详情里将 {UID} 换成目标玩家的实际数字UID。','CoopCommand',{origin:'added',compatibility:'conditional',risk:'caution',note:'请先填写UID，目标需在线且本服允许进入；不要原样发送占位符。'});
  add('teleport-custom','传送到坐标〔填写 XYZ〕','world','/tp {x} {y} {z}','在详情里填写真实坐标；可在末尾补充场景ID。','TeleportCommand',{origin:'added',compatibility:'conditional',risk:'caution',note:'不要原样发送占位符。确认位置有效；错误位置可能落空或卡住。可先用 /pos 保存当前位置。'});
  add('scene-custom','进入指定场景〔填写场景 ID〕','world','/scene {sceneId}','传送到指定场景脚本中的出生点。','SceneTeleporterCommand',{origin:'added',compatibility:'conditional',risk:'caution',note:'需要对应场景数据和出生点脚本；请输入有效ID，不保证所有副本可直接进入。'});
  add('quest-add','添加指定任务〔填写子任务 ID〕','progress','/quest add {questId}','把指定任务加入玩家进度。','QuestCommand',{origin:'added',compatibility:'conditional',risk:'caution',note:'任务必须存在于配套资源，且任务系统需要启用并有实现。不会修好缺失的剧情、演出或任务逻辑。不要原样发送占位符。'});
  add('quest-finish','完成指定任务〔填写子任务 ID〕','progress','/quest finish {questId}','修改已经存在的指定任务状态。','QuestCommand',{origin:'added',compatibility:'conditional',risk:'danger',note:'会改变任务进度，可能跳过剧情并影响后续流程；先备份存档并确认ID，不能撤回剧情进度。'});
  add('quest-state','查询指定任务状态〔填写 ID〕','help','/quest running {questId}','查询指定任务运行状态。','QuestCommand',{origin:'added',note:'填写对应子任务 ID；不是列出所有进行中任务，也不与助手本地完成记录同步。'});
  add('quest-talk','查询对话记录〔填写对话 ID〕','help','/quest talking {talkId}','查询指定对话记录。','QuestCommand',{origin:'added',note:'这里填写talkId（对话ID），不是questId（任务ID）。'});
  add('quest-dungeons','查看已完成副本 ID','help','/quest dungeons','查询已记录的完成副本列表。','QuestCommand',extra);

  // Core-specific presets: additions to this helper, not new command names in 7.1.
  const ASTA = 'https://github.com/MeChen618/AstaPS/blob/f6c033f909d8ade71cb4e6d94fc93e81b618db95/src/main/java/emu/grasscutter/command/commands/';
  function asta(id, title, category, commands, description, file, options) {
    add(id, title, category, commands, description, file, Object.assign({origin:'added',cores:['astaps-7.1'],
      sources:[ASTA + file + '.java'], compatibility:'conditional',
      note:'按 新语法 A · 7.1 分支核对；该命令在7.0已存在，本次补录到助手。未实机验证。'}, options || {}));
  }
  add('energy-direct','直接恢复队伍元素能量','battle','/ER','请求恢复当前队伍各元素和特殊能量。','erCommand', {origin:'added',compatibility:'conditional',note:'7.1格式已核对；不代表所有角色机制都正常，也不是持续无限能量。'});
  add('luna-windy','新语法 L：执行服主脚本','help','/windy {脚本名}','脚本名不带扩展名。','WindyCommand',{origin:'added',risk:'caution',note:'新语法 L读取 C:/Windy/<脚本名>.luac。需服主预置脚本与 player.windy 权限；此写法不能直接套到 新语法 A · 7.1。'});
  asta('asta-windy','新语法 A：执行服主脚本〔7.1写法〕','help','/windy {完整文件名.luac}','参数必须填写完整文件名，包括扩展名。','WindyCommand',{risk:'caution',note:'7.1变更：服务器工作目录/lua/下的文件；不自动补扩展名，权限改为server.windy，/w别名已删除。需服主预置字节码文件；未实机验证。'});
  asta('asta-time-help','新语法 A：检查时间指令支持','help','/help time','新语法 A · 7.1 已移除 /time，不能沿用本页 新语法 L 的时间预设。','HelpCommand',{compatibility:'source',note:'新语法 A · 7.1 已移除 /time；若服主自行加回，以本服 /help 为准。这里只查询帮助。'});
  asta('asta-extra-current','新语法 A：当前角色额外突破','avatar','/extralevel','用突破材料把符合条件的当前角色再提升5级。','ExtraLevelCommand',{risk:'caution',note:'需突破阶段6、角色等级90或95和足够额外突破材料；不是无条件升100级。命令7.0已存在，7.1格式复核。'});
  asta('asta-extra-id','新语法 A：指定角色额外突破','avatar','/extralevel {角色ID}','指定已拥有角色，按本服规则消耗突破材料。','ExtraLevelCommand',{risk:'caution',note:'请填写完整avatarId。需突破阶段6且90或95级；资源与版本共同决定材料要求，未实机验证。'});
  asta('asta-give-100','新语法 A：发放指定100级角色','avatar','/give {角色ID} lv100 c6 sl10','新语法 A支持1–100级的/give参数。','GiveCommand',{risk:'caution',note:'100级语法在新语法 A 7.0已存在；新语法 L · 7.1会将非圣遗物等级限制在90，不能混用。'});
  asta('asta-dps','新语法 A：60秒伤害测试','battle','/dps 60 x1','启动1个目标、60秒的伤害测试。','DPSCommand',{risk:'caution',note:'可改为1–120秒、x1–x10。用/dps stop停止；实际机制依本服实现，未实机验证。'});
  asta('asta-dps-stop','新语法 A：停止伤害测试','battle','/dps stop','结束当前DPS测试。','DPSCommand');
  asta('asta-trackmat','新语法 A：标记材料采集点','world','/trackmat {材料ID或名称}','在地图标记指定材料的采集点。','TrackMatCommand',{note:'依新语法 A配套采集点资源，不会自动采集；资源缺失时可能没有标记。'});
  asta('asta-trackmat-clear','新语法 A：清除材料追踪','world','/trackmat clear','清除该功能建立的材料地图标记。','TrackMatCommand');
  asta('asta-statue-status','新语法 A：查询附近神像','help','/statue status','查询最近七天神像的锁定、解锁状态。','StatueCommand');
  asta('asta-statue-unlock','新语法 A：解锁附近神像','world','/statue unlock','请求解锁最近神像。','StatueCommand',{risk:'caution',note:'会修改地图解锁状态；可在末尾填pointId指定目标，执行前确认位置。'});
  asta('asta-statue-lock','新语法 A：锁定附近神像','world','/statue lock','锁定最近神像以测试解锁流程。','StatueCommand',{risk:'danger',note:'会改动地图及相关状态，可能影响正常流程，先备份存档。'});
  asta('asta-statue-level','新语法 A：设置神像等级','progress','/statue level {城市ID} {等级}','城市ID为1–8，等级为1–10。','StatueCommand',{risk:'danger',note:'此操作同时清零供奉结晶计数，会改变供奉与奖励进度；先备份存档。'});
  asta('asta-bp-buy','新语法 A：购买1级纪行','progress','/bpbuy 1','消耗150原石购买1级纪行，最高50级。','BpBuyCommand',{risk:'caution',note:'每级实际扣150原石，不是免费设级。可更改购买等级数，服务端按剩余等级与余额处理。'});
  asta('asta-bp-paid-status','新语法 A：查询付费纪行标志','help','/bppaid','读取本服纪行paid状态。','BpPaidCommand');
  asta('asta-bp-paid','新语法 A：切换付费纪行标志','progress',['/bppaid on','/bppaid off'],'分别开启或关闭本服付费纪行标志。','BpPaidCommand',{risk:'caution',note:'只影响私人服务端状态，不是官方充值；选择需要的那一条执行。'});
  asta('asta-sysmail-help','新语法 A：系统邮件管理帮助','help','/sysmail help','查看服主系统邮件命令。','SysMailCommand',{risk:'caution',note:'管理员功能，需要server.sendmail权限；/sysmail all是开始全服邮件草稿，并非查看全部邮件。'});
  asta('asta-ip-help','新语法 A：IP封禁管理帮助','help',['/help banip','/help unbanip'],'查询服主IP封禁与解封命令。','HelpCommand',{risk:'caution',note:'管理员功能需要server.banip权限和管理密码。不要在保存的指令组或分享文本中保留密码。'});

  // The presets using these handlers have matching argument grammar in both pinned sources.
  // Implementations need not be byte-identical; only these reviewed preset usages are shared.
  // This is grammar compatibility, not a live game test.
  const sharedCommandClasses = new Set(["AchievementCommand", "AnnounceCommand", "BarrierCommand", "CutsceneCommand", "DailyTaskCommand", "DebugCommand", "Element", "EnterDungeonCommand", "GameSpeedCommand", "HideUICommand", "InfoCommand", "KillCharacterCommand", "LanguageCommand", "ListCommand", "LookupCommand", "NameCardCommand", "NameCommand", "NoFogCommand", "PositionCommand", "QuestCommand", "RemoveCensorshipCommand", "ResetConstCommand", "ResetShopLimitCommand", "SendMessageCommand", "SetConstCommand", "SetFetterLevelCommand", "SetPropCommand", "SetSceneTagCommand", "SgvCommand", "SoundCommand", "TeamCommand", "TeapotCommand", "TeleportAllCommand", "UnBanCommand", "erCommand", "fpsCommand", "seCommand", "ClearCommand", "HealCommand", "CoopCommand", "MaxCommand", "WeatherCommand", "WaypointsCommand", "TalentCommand", "GiveCommand", "SetStatsCommand", "HelpCommand", "TeleportCommand", "SpawnCommand", "SceneTeleporterCommand", "UnlockAllCommand"]);
  records.forEach(function (record) {
    if (record.cores.length !== 1 || record.cores[0] !== 'lunagc-7.1') return;
    if (!record.sources.length || !record.sources.every(function (url) {
      const name = url.split('/').pop().replace(/\.java$/, '');
      return sharedCommandClasses.has(name);
    })) return;
    record.cores.push('astaps-7.1');
    record.sources = record.sources.concat(record.sources.map(function (url) {
      return url.replace('capyb2222/LunaGC_7.1.0/blob/4d75804a2badee76d369d951a6b107bd0854fff6', 'MeChen618/AstaPS/blob/f6c033f909d8ade71cb4e6d94fc93e81b618db95');
    }));
    record.note = record.note.replace(/新语法 L/g, '两套写法');
    if (record.id === 'give-avatars') record.note += ' 两套均接受本预设的90级、c6和sl10参数；只核对格式与执行分支。';
    if (record.id === 'quest-add') record.note += ' 当前预设填写子任务 ID；配套新语法 A v5 核心还支持父任务 ID，可在生成器中使用独立父任务入口。';
  });

  records.find(function (record) { return record.id === 'unlock-all'; }).sources.push(
    'https://github.com/MeChen618/AstaPS/blob/d7aae5223c04fa4911dca3ca2bdb253467c970f1/src/main/java/emu/grasscutter/command/commands/UnlockAllCommand.java');
  root.QUICK_COMMANDS = records;
  root.QUICK_CATEGORIES = categories;
  root.QUICK_METADATA = {
    schemaVersion:1, moduleVersion:'1.2.0', checkedAt:'2026-10-02',
    recentChangesCheckedAt:'2026-10-10',
    recentChangeCommits:{'lunagc-7.1':'8be69a16c1410fc4233c4872996581317c876ffe','astaps-7.1':'d7aae5223c04fa4911dca3ca2bdb253467c970f1'},
    core:'新语法 L · 7.1 / 新语法 A · 7.1（逐条标注）', commit:'4d75804a2badee76d369d951a6b107bd0854fff6 / f6c033f909d8ade71cb4e6d94fc93e81b618db95',
    commits:{'lunagc-7.1':'4d75804a2badee76d369d951a6b107bd0854fff6','astaps-7.1':'f6c033f909d8ade71cb4e6d94fc93e81b618db95'},
    summary:'常用快捷预设；完整命令、子用法与参数在指令生成器。保留旧条目与收藏ID，兼容标注按两套7.1版本逐项核对。',
    verification:'源码和文档核对；未连接游戏服务器实测。',
    warning:'界面的指令版本、游戏客户端版本和服务端支持范围不是一回事。'
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {commands:records, categories:categories, metadata:root.QUICK_METADATA};
  }
})(typeof window === 'undefined' ? globalThis : window);
