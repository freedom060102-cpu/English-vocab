// Indexed by photo number minus one. Entries come from the five local dictionaries.
window.SceneWords = [
  // 01 富士山 · 樱花
  ["blossom n. 花朵","flourish v. 繁茂","magnificent adj. 壮丽的","delicate adj. 娇嫩的","cherry n. 樱花树","branch n. 树枝","sacred adj. 神圣的","bloom v. 开花","overlook v. 俯瞰","admire v. 欣赏","spectacular adj. 壮观的","romantic adj. 浪漫的","bud n. 花苞","frame v. 框住"],
  // 02 箱根 · 湖中鸟居
  ["sanctuary n. 圣地，庇护所","pillar n. 柱子","reflect v. 映照","sacred adj. 神圣的","ritual n. 仪式","worship v. 敬奉","entrance n. 入口","emerge v. 浮现","religious adj. 宗教的","fog n. 雾","shadow n. 倒影","border n. 边界","guard v. 守护"],
  // 03 京都 · 山林鸟居
  ["staircase n. 石阶","approach v. 走近","timber n. 木材","mysterious adj. 神秘的","wander v. 漫步","moss n. 苔藓","shade n. 树荫","surround v. 环绕","threshold n. 门槛","faith n. 信仰","explore v. 探索","lead v. 通往","footstep n. 脚步","echo n. 回声"],
  // 04 京都 · 秋叶古寺
  ["maple n. 枫树","fade v. 褪色","ancient adj. 古老的","preserve v. 保护","heritage n. 遗产","roof n. 屋顶","shelter v. 遮蔽","charm n. 魅力","tradition n. 传统","brilliant adj. 灿烂的","restore v. 修复","glow n. 柔和的光","faith n. 信仰"],
  // 05 河口湖 · 富士雪影
  ["reflection n. 倒影","volcano n. 火山","mirror v. 映照","melt v. 融化","surface n. 水面","symmetrical adj. 对称的","capture v. 捕捉","image n. 影像","outline n. 轮廓","distant adj. 遥远的","clarity n. 清晰","summit n. 山顶","shadow n. 倒影"],
  // 06 京都 · 枯山水
  ["tranquil adj. 宁静的","rake n. 耙子","courtyard n. 庭院","pattern n. 图案","harmony n. 和谐","simplicity n. 简约","arrange v. 布置","balance v. 使平衡","contemplate v. 沉思","peaceful adj. 宁静的","artistic adj. 艺术的","trim v. 修剪","reflect v. 沉思","focus v. 集中注意力"],
  // 07 岚山 · 雨后竹林
  ["stalk n. 茎","filter v. 透过","dense adj. 茂密的","sway v. 摇曳","moisture n. 湿气","refreshing adj. 清新的","narrow adj. 狭窄的","growth n. 生长","bend v. 弯曲","tunnel n. 隧道","vegetation n. 植被","flourish v. 繁茂","abundant adj. 丰富的","nurture v. 滋养"],
  // 08 熊野 · 杉林神社
  ["shelter n. 庇护所","trunk n. 树干","ray n. 光线","penetrate v. 穿透","wooden adj. 木制的","kneel v. 跪下","religion n. 宗教","remote adj. 偏远的","protect v. 保护","belief n. 信仰","awe n. 敬畏","sacred adj. 神圣的","worship v. 敬奉"],
  // 09 白川乡 · 冬夜雪村
  ["cottage n. 小屋","cozy adj. 温馨的","blanket n. 覆盖层","chimney n. 烟囱","bury v. 覆盖","steep adj. 陡峭的","settlement n. 聚落","warmth n. 温暖","rural adj. 乡村的","gather v. 聚集","household n. 住户","accommodation n. 住处","lodge n. 山间小屋","distant adj. 遥远的"],
  // 10 京都 · 雨夜二年坂
  ["lantern n. 灯笼","glitter v. 闪烁","dim adj. 昏暗的","tile n. 瓦片","illuminate v. 照亮","inn n. 客栈","stroll v. 漫步","historic adj. 历史悠久的","atmosphere n. 氛围","glow n. 柔和的光","pavement n. 铺砌的路面","linger v. 流连","lane n. 小巷","damp adj. 潮湿的","reflection n. 倒影"],
  // 11 奈良 · 银杏小鹿
  ["encounter n. 偶遇","deer n. 鹿","herd n. 兽群","gentle adj. 温顺的","sunlight n. 阳光","wildlife n. 野生动物","approach v. 靠近","habitat n. 栖息地","feed v. 觅食","curious adj. 好奇的","mammal n. 哺乳动物","pause v. 驻足","graze v. 吃草"],
  // 12 镰仓 · 湘南电车
  ["coast n. 海岸","railway n. 铁路","carriage n. 车厢","sunset n. 日落","marine adj. 海洋的","commute n. 通勤","travel v. 旅行","signal n. 信号","parallel adj. 平行的","track n. 铁轨","barrier n. 栏杆","crossing n. 道口","depart v. 出发"],
  // 13 旧金山 · 金门大桥
  ["suspension n. 悬吊","cable n. 缆索","steel n. 钢铁","strait n. 海峡","connect v. 连接","suspend v. 悬挂","structure n. 结构","link v. 连接","stretch v. 延伸","engineering n. 工程设计","bay n. 海湾","massive adj. 巨大的","remarkable adj. 非凡的","landmark n. 地标"],
  // 14 旧金山 · 叮当车
  ["journey n. 旅程","tram n. 有轨电车","descend v. 下行","fare n. 车费","board v. 上车","transport n. 交通运输","brake v. 刹车","traffic n. 交通","conductor n. 售票员","route n. 路线","urban adj. 城市的","neighborhood n. 街区","vehicle n. 车辆","destination n. 目的地"],
  // 15 纽约 · 布鲁克林大桥
  ["span n. 跨度","beam n. 横梁","support v. 支撑","brick n. 砖","construction n. 建造","impressive adj. 令人赞叹的","foundation n. 地基","extend v. 延伸","concrete adj. 混凝土制的","architecture n. 建筑风格","strength n. 强度","solid adj. 坚固的","deck n. 桥面"],
  // 16 黄石 · 大棱镜温泉
  ["spectrum n. 光谱","thermal adj. 热的","mineral n. 矿物质","steam n. 蒸汽","vivid adj. 鲜艳的","erupt v. 喷发","bacteria n. 细菌","rare adj. 罕见的","phenomenon n. 现象","natural adj. 天然的","boil v. 沸腾","basin n. 盆地","unusual adj. 不寻常的","release v. 释放"],
  // 17 亚利桑那 · 大峡谷
  ["erosion n. 侵蚀","carve v. 侵蚀","depth n. 深度","layer n. 岩层","vast adj. 广阔的","expose v. 显露","gap n. 峡谷间隙","enormous adj. 巨大的","formation n. 岩层","scale n. 规模","plunge v. 陡降","dramatic adj. 壮观的","geology n. 地质"],
  // 18 加州 · 优胜美地
  ["valley n. 山谷","cliff n. 悬崖","rise v. 耸立","meadow n. 草地","pine n. 松树","dominate v. 占据显著位置","scenery n. 风景","hike v. 徒步","giant adj. 巨大的","conservation n. 自然保护","soar v. 高耸","explore v. 探索","protect v. 保护","vast adj. 广阔的"],
  // 19 犹他 · 纪念碑谷
  ["monument n. 纪念碑","desert n. 沙漠","highway n. 公路","dust n. 尘土","barren adj. 荒芜的","endless adj. 无尽的","stretch n. 一段路程","frontier n. 边疆","distance n. 远方","adventure n. 冒险","direction n. 方向","horizon n. 地平线","vanish v. 消失","remote adj. 偏远的"],
  // 20 加州 · 一号公路
  ["highway n. 公路","curve n. 弯道","hug v. 紧贴","crash v. 猛烈撞击","bend n. 转弯处","coastal adj. 沿海的","wave n. 海浪","sharp adj. 急转的","navigate v. 行驶","arch n. 桥拱","route n. 路线","coast n. 海岸","rough adj. 波涛汹涌的","stretch v. 延伸"],
  // 21 缅因 · 海岬灯塔
  ["sailor n. 水手","warn v. 警示","vessel n. 船只","guide v. 引导","navigation n. 海上航行","reef n. 暗礁","safety n. 安全","flash v. 闪烁","hazard n. 危险","rough adj. 波涛汹涌的","reliable adj. 可靠的","rescue v. 救援","signal v. 发信号","coastal adj. 沿海的"],
  // 22 蒙大拿 · 冰川公园
  ["glacier n. 冰川","retreat v. 消退","climate n. 气候","pure adj. 纯净的","isolate v. 使隔绝","reserve n. 保护区","fragile adj. 脆弱的","freeze v. 结冰","background n. 背景","reflection n. 倒影","clarity n. 清晰","peak n. 山峰","melt v. 融化"],
  // 23 纽约 · 中央公园
  ["avenue n. 林荫道","recreation n. 休闲","escape v. 暂时远离","leisure n. 闲暇","relax v. 放松","resident n. 居民","central adj. 中心的","row v. 划船","bench n. 长椅","pond n. 池塘","pedestrian n. 行人","contrast v. 形成对比"],
  // 24 纽约 · 帝国大厦
  ["skyscraper n. 摩天大楼","empire n. 帝国","height n. 高度","design v. 设计","construct v. 建造","ambition n. 雄心","prominent adj. 显眼的","vertical adj. 垂直的","district n. 城区","observe v. 眺望","financial adj. 金融的","downtown n. 市中心","commercial adj. 商业的"],
  // 25 纽约 · 苏豪石板街
  ["pavement n. 铺砌的路面","pave v. 铺路","gallery n. 画廊","fashionable adj. 时尚的","retail n. 零售","iron n. 铁","display v. 陈列","exterior n. 建筑外部","slippery adj. 湿滑的","cafe n. 咖啡馆","damp adj. 潮湿的","reflection n. 倒影","stroll v. 漫步","lane n. 街巷"],
  // 26 旧金山 · 阿拉莫广场
  ["residence n. 住宅","residential adj. 住宅的","housing n. 住房","apartment n. 公寓","lawn n. 草坪","identical adj. 相同的","estate n. 地产","elegant adj. 典雅的","suburb n. 郊区","property n. 房产","decorate v. 装饰","typical adj. 典型的","row n. 一排","classic adj. 经典的","charming adj. 迷人的"],
  // 27 旧金山 · 双子峰夜景
  ["sparkle v. 闪耀","grid n. 网格","panorama n. 全景","numerous adj. 众多的","spread v. 铺开","viewpoint n. 观景点","electric adj. 电的","density n. 密度","expand v. 扩张","extensive adj. 广阔的","twinkle v. 闪烁","overlook v. 俯瞰"],
  // 28 冰岛 · 维克黑沙滩
  ["shore n. 海滨","sand n. 沙粒","foam n. 泡沫","gloomy adj. 阴沉的","harsh adj. 严酷的","strike v. 撞击","current n. 水流","dramatic adj. 壮观的","shape v. 塑造","wave n. 海浪","rock n. 岩石","tide n. 潮汐","rough adj. 波涛汹涌的","bleak adj. 荒凉的","erode v. 侵蚀"],
  // 29 挪威 · 盖朗厄尔峡湾
  ["steep adj. 陡峭的","narrow adj. 狭窄的","flow v. 流动","sheer adj. 陡峭的","waterfall n. 瀑布","carve v. 雕刻","divide v. 分隔","cruise v. 巡游","impressive adj. 令人赞叹的","remote adj. 偏远的","slope n. 斜坡","scenery n. 风景","descent n. 下降","channel n. 水道"],
  // 30 瑞士 · 劳特布龙嫩
  ["meadow n. 草地","pasture n. 牧场","graze v. 吃草","hut n. 小屋","fertile adj. 肥沃的","descend v. 下降","valley n. 山谷","surround v. 环绕","ideal adj. 理想的","charming adj. 迷人的","resort n. 度假胜地","rural adj. 乡村的","landscape n. 风景","agriculture n. 农业"],
  // 31 班夫 · 梦莲湖
  ["reflection n. 倒影","tranquil adj. 宁静的","steep adj. 陡峭的","remote adj. 偏远的","peak n. 山峰","pine n. 松树","reflect v. 映照","peaceful adj. 宁静的","splendid adj. 壮丽的","landscape n. 风景","magnificent adj. 壮丽的","shore n. 湖岸","embrace v. 环抱","shade n. 树荫","gaze v. 凝望"],
  // 32 意大利 · 多洛米蒂
  ["summit n. 山顶","golden adj. 金色的","ascend v. 攀登","trail n. 山径","altitude n. 海拔","conquer v. 征服","hike v. 徒步","trek n. 长途跋涉","mighty adj. 巍峨的","range n. 山脉","illuminate v. 照亮","steep adj. 陡峭的","landscape n. 风景","rise v. 耸立"],
  // 33 苏格兰 · 天空岛
  ["bleak adj. 荒凉的","stretch v. 延伸","exposed adj. 无遮蔽的","cling v. 紧贴","isolation n. 与世隔绝","dramatic adj. 壮观的","erode v. 侵蚀","ocean n. 海洋","edge n. 边缘","harsh adj. 严酷的","coastal adj. 沿海的","cliff n. 悬崖","wave n. 海浪","slope n. 斜坡","remote adj. 偏远的"],
  // 34 俄勒冈 · 海蚀柱
  ["tide n. 潮汐","stack n. 海蚀柱","recede v. 退去","reflection n. 倒影","withdraw v. 退去","shallow adj. 浅的","scatter v. 散布","remain v. 留存","solitary adj. 孤独的","gradual adj. 逐渐的","shore n. 海滨","sand n. 沙粒","reflect v. 映照"],
  // 35 温哥华岛 · 雨林
  ["drift v. 漂流","log n. 原木","damp adj. 潮湿的","mild adj. 温和的","dense adj. 茂密的","organic adj. 有机的","ecosystem n. 生态系统","thrive v. 茁壮生长","species n. 物种","decay v. 腐烂","abundant adj. 丰富的","ecology n. 生态","ecological adj. 生态的","moisture n. 湿气"],
  // 36 希腊 · 圣托里尼
  ["dome n. 圆顶","Greek adj. 希腊的","balcony n. 阳台","contrast v. 形成对比","distinctive adj. 独特的","overlook v. 俯瞰","romantic adj. 浪漫的","destination n. 目的地","coast n. 海岸","architecture n. 建筑风格","resort n. 度假胜地","paradise n. 天堂","horizon n. 地平线","scenery n. 风景","harbor n. 港湾","bay n. 海湾"],
  // 37 意大利 · 阿马尔菲
  ["cliff n. 悬崖","port n. 港口","steep adj. 陡峭的","descend v. 下行","harbor n. 港湾","narrow adj. 狭窄的","villa n. 别墅","cluster v. 聚集","vertical adj. 垂直的","cling v. 依附","charming adj. 迷人的","overlook v. 俯瞰","residence n. 住宅","coast n. 海岸"],
  // 38 冲绳 · 宫古岛
  ["crystal n. 水晶","transparent adj. 透明的","coral n. 珊瑚","reef n. 暗礁","tropical adj. 热带的","dive v. 潜水","sand n. 沙粒","shallow adj. 浅的","marine adj. 海洋的","float v. 漂浮","pure adj. 纯净的","paradise n. 天堂"],
  // 39 夏威夷 · 纳帕利
  ["ridge n. 山脊","plunge v. 陡然下降","carve v. 切割","stretch v. 延伸","steep adj. 陡峭的","dramatic adj. 壮观的","tropical adj. 热带的","spray n. 浪花","rise v. 耸立","powerful adj. 强劲的","erosion n. 侵蚀","preserve v. 保护"],
  // 40 诺曼底 · 象鼻山
  ["arch n. 拱门","chalk n. 白垩","opening n. 洞口","natural adj. 天然的","form v. 形成","shape n. 形状","hollow adj. 中空的","collapse v. 坍塌","vertical adj. 垂直的","pebble n. 卵石","rock n. 岩石","unique adj. 独特的","curve n. 弧线","resist v. 抵御","striking adj. 引人注目的"],
  // 41 平潭 · 蓝调海湾
  ["horizon n. 地平线","faint adj. 微弱的","merge v. 融为一体","distant adj. 遥远的","blur v. 变模糊","gentle adj. 柔和的","gaze v. 凝望","boundary n. 边界","disappear v. 消失","slight adj. 轻微的","mist n. 薄雾","dusk n. 黄昏","fade v. 隐去","coastal adj. 沿海的"],
  // 42 葡萄牙 · 阿尔加维
  ["cave n. 洞穴","shelter v. 遮挡","explore v. 探索","arch n. 拱门","sunlight n. 阳光","reveal v. 显露","golden adj. 金色的","sandy adj. 多沙的","enclose v. 围住","tide n. 潮汐","coast n. 海岸","shadow n. 阴影"],
  // 43 黄刀镇 · 冰湖极光
  ["polar adj. 极地的","magnetic adj. 磁场的","particle n. 粒子","northern adj. 北方的","glow n. 光辉","solar adj. 太阳的","mysterious adj. 神秘的","phenomenon n. 现象","witness v. 亲眼见证","shift v. 变换","wonder n. 奇观","rare adj. 罕见的"],
  // 44 挪威 · 罗弗敦极光
  ["arctic adj. 北极的","ribbon n. 缎带","curve v. 弯曲","vivid adj. 鲜艳的","reflect v. 映照","weave v. 穿梭","spectacular adj. 壮观的","brilliant adj. 灿烂的","surge v. 翻涌","intense adj. 强烈的","illuminate v. 照亮","sparkle v. 闪耀","glow n. 光辉","northern adj. 北方的"],
  // 45 犹他 · 银河拱门
  ["galaxy n. 星系","universe n. 宇宙","cosmic adj. 宇宙的","dust n. 星尘","orbit v. 环绕运行","astronomy n. 天文学","vast adj. 广阔的","observe v. 观测","distant adj. 遥远的","telescope n. 望远镜","span v. 跨越","extraordinary adj. 非凡的","imagination n. 想象力"],
  // 46 川西 · 雪山银河
  ["infinite adj. 无边无际的","endless adj. 无尽的","remote adj. 偏远的","eternal adj. 永恒的","scale n. 规模","sparkle v. 闪耀","extend v. 延伸","profound adj. 深邃的","visible adj. 可见的","depth n. 深邃","surround v. 环绕","galaxy n. 星系","cosmic adj. 宇宙的","observe v. 观测"],
  // 47 瑞士 · 马特洪峰
  ["peak n. 山峰","pyramid n. 金字塔","sharp adj. 尖削的","reflection n. 倒影","steep adj. 陡峭的","summit n. 山顶","distinct adj. 轮廓分明的","dawn n. 黎明","altitude n. 海拔","rise v. 耸立","mirror v. 映照","splendid adj. 壮丽的","outline n. 轮廓"],
  // 48 加拿大 · 气泡冰湖
  ["bubble n. 气泡","release v. 释放","gas n. 气体","freeze v. 结冰","layer n. 冰层","crack n. 裂缝","expand v. 膨胀","capture v. 困住","solid adj. 固态的","melt v. 融化","unusual adj. 不寻常的","transparent adj. 透明的","form v. 形成"],
  // 49 东京 · 涩谷夜景
  ["intersection n. 十字路口","pedestrian n. 行人","signal n. 信号","commute v. 通勤","traffic n. 交通","lane n. 车道","rush v. 匆忙赶路","complex adj. 复杂的","multiple adj. 多条的","junction n. 交汇处","converge v. 汇聚","dynamic adj. 充满活力的","crowd n. 人群","movement n. 流动","commerce n. 商业"],
  // 50 江南 · 古镇水巷
  ["canal n. 运河","flow v. 流动","narrow adj. 狭窄的","ancient adj. 古老的","brick n. 砖","reflect v. 映照","historic adj. 历史悠久的","transport n. 交通运输","preserve v. 保护","architecture n. 建筑风格","residence n. 住宅","household n. 住户","heritage n. 遗产","charm n. 魅力","reflection n. 倒影"],
  // 51 桂林 · 漓江晨雾
  ["mist n. 薄雾","veil v. 笼罩","float v. 漂浮","distant adj. 遥远的","emerge v. 浮现","fisherman n. 渔夫","paddle v. 划桨","solitary adj. 孤独的","fade v. 隐去","gentle adj. 平缓的","peaceful adj. 宁静的","drift v. 漂流"],
  // 52 黄山 · 云中古寺
  ["sacred adj. 神圣的","rise v. 耸立","pine n. 松树","conceal v. 遮掩","spiritual adj. 精神上的","steep adj. 陡峭的","mysterious adj. 神秘的","religion n. 宗教","retreat n. 清静之所","heaven n. 天空","remote adj. 偏远的","awe n. 敬畏","peak n. 山峰","wisdom n. 智慧"],
  // 53 杭州 · 西湖晓桥
  ["dawn n. 黎明","hang v. 垂下","pale adj. 淡淡的","graceful adj. 优美的","arch n. 桥拱","span n. 跨度","elegant adj. 典雅的","touch v. 轻触","fresh adj. 清新的","reflect v. 映照","harmony n. 和谐","mist n. 薄雾","mirror v. 映照","scenery n. 风景"],
  // 54 张家界 · 云雾峰林
  ["magnificent adj. 壮丽的","column n. 石柱","vertical adj. 垂直的","surround v. 环绕","steep adj. 陡峭的","emerge v. 浮现","peculiar adj. 奇特的","cluster n. 群","massive adj. 巨大的","form v. 形成","numerous adj. 众多的","impressive adj. 令人赞叹的"],
  // 55 云南 · 梅里金山
  ["glow n. 光辉","sunrise n. 日出","shine v. 照耀","golden adj. 金色的","cast v. 投射","brilliant adj. 灿烂的","contrast n. 对比","steep adj. 陡峭的","transform v. 使改观","brief adj. 短暂的","precious adj. 珍贵的","illuminate v. 照亮","peak n. 山峰"],
  // 56 东京 · 东京塔暮色
  ["signal v. 发信号","glow n. 柔和的光","urban adj. 城市的","familiar adj. 熟悉的","approach v. 临近","sunset n. 日落","dim adj. 昏暗的","broadcast n. 广播","landmark n. 地标","district n. 城区","height n. 高度","structure n. 结构","steel n. 钢铁","electrical adj. 与电有关的"],
  // 57 北海道 · 美瑛青池
  ["pond n. 池塘","bare adj. 光秃秃的","pale adj. 淡淡的","submerge v. 淹没","unusual adj. 不寻常的","mineral n. 矿物质","reflect v. 映照","bend v. 弯曲","trunk n. 树干","mist n. 薄雾","shadow n. 倒影","root n. 根","mysterious adj. 神秘的"],
  // 58 巴黎 · 铁塔晨雾
  ["landmark n. 地标","monument n. 纪念碑","frame v. 框住","perspective n. 视角","lean v. 倚靠","destination n. 目的地","attract v. 吸引","famous adj. 著名的","iron n. 铁","structure n. 结构","outline n. 轮廓","romantic adj. 浪漫的","mist n. 薄雾","admire v. 欣赏","architecture n. 建筑风格"],
  // 59 英国 · 复古书店
  ["literature n. 文学","novel n. 小说","volume n. 书卷","publish v. 出版","collection n. 藏书","literary adj. 文学的","fiction n. 小说","edition n. 版本","browse v. 浏览","classic adj. 经典的","academic adj. 学术的","intellectual adj. 智力的","wooden adj. 木制的","ancient adj. 古老的"],
  // 60 奥地利 · 哈尔施塔特
  ["rural adj. 乡村的","settle v. 定居","settlement n. 聚落","reflection n. 倒影","tranquil adj. 宁静的","overlook v. 俯瞰","remote adj. 偏远的","residential adj. 住宅的","slope n. 斜坡","peaceful adj. 宁静的","shore n. 湖岸","charm n. 魅力","scenery n. 风景","distant adj. 遥远的","romantic adj. 浪漫的","harbor n. 港湾"],
  // 61 加拿大 · 尼亚加拉
  ["waterfall n. 瀑布","roar v. 轰鸣","spray n. 浪花","plunge v. 急速落下","current n. 水流","force n. 力量","pour v. 倾泻","rush v. 奔涌","enormous adj. 巨大的","powerful adj. 强劲的","volume n. 水量","crash v. 轰然撞击","tremendous adj. 巨大的","spectacular adj. 壮观的","energy n. 能量","generate v. 产生","mighty adj. 巍峨的","overwhelming adj. 震撼的"],
  // 62 东京 · 六本木
  ["metropolitan adj. 大都市的","density n. 密度","urban adj. 城市的","commercial adj. 商业的","district n. 城区","overlook v. 俯瞰","skyscraper n. 摩天大楼","network n. 网络","financial adj. 金融的","business n. 商业","expand v. 扩张","electronic adj. 电子的","numerous adj. 众多的","prosperous adj. 繁华的","panorama n. 全景","rapid adj. 迅速的"],
  // 63 纽约 · 自由女神像
  ["liberty n. 自由","statue n. 雕像","freedom n. 自由","torch n. 火炬","symbol n. 象征","symbolic adj. 象征性的","monument n. 纪念碑","represent v. 代表","welcome v. 欢迎","harbor n. 港湾","crown n. 王冠","immigrant n. 移民","independent adj. 独立的","inspire v. 鼓舞","democracy n. 民主","sculpture n. 雕塑"],
  // 64 巴黎 · 晨光街角
  ["pavement n. 铺砌的路面","sunlight n. 阳光","wander v. 漫步","stroll v. 漫步","cafe n. 咖啡馆","elegant adj. 典雅的","shadow n. 阴影","charming adj. 迷人的","balcony n. 阳台","narrow adj. 狭窄的","residential adj. 住宅的","lane n. 街巷","architecture n. 建筑风格","curve n. 弯道"],
  // 65 伦敦 · 泰晤士河
  ["flow v. 流动","parliament n. 议会","historic adj. 历史悠久的","reflect v. 映照","political adj. 政治的","govern v. 治理","royal adj. 皇家的","imperial adj. 帝国的","illuminate v. 照亮","connect v. 连接","landmark n. 地标","heritage n. 遗产","damp adj. 潮湿的"],
  // 66 东京 · 秋叶原
  ["electronic adj. 电子的","technology n. 科技","electric adj. 电的","rail n. 铁轨","network n. 网络","transport v. 运输","accelerate v. 加速","commercial adj. 商业的","track n. 铁轨","depart v. 出发","vehicle n. 车辆","connect v. 连接","commute n. 通勤","parallel adj. 平行的","platform n. 站台","operate v. 运行","speed n. 速度","travel v. 旅行","industrial adj. 工业的"],
  // 67 威尼斯 · 晨雾运河
  ["float v. 漂浮","canal n. 运河","narrow adj. 狭窄的","row v. 划船","drift v. 漂流","sail v. 航行","historic adj. 历史悠久的","marine adj. 海洋的","navigate v. 行进","wooden adj. 木制的","reflect v. 映照","glide v. 滑行","gentle adj. 平缓的","destination n. 目的地","Italian adj. 意大利的","romantic adj. 浪漫的","channel n. 水道"],
  // 68 魁北克 · 老城初雪
  ["historic adj. 历史悠久的","ancient adj. 古老的","lantern n. 灯笼","freeze v. 结冰","cozy adj. 温馨的","steep adj. 陡峭的","slip v. 滑倒","chill n. 寒意","narrow adj. 狭窄的","slippery adj. 湿滑的","roof n. 屋顶","settle v. 落下","warmth n. 温暖","architecture n. 建筑风格","rural adj. 乡村的","glow n. 柔和的光"],
  // 69 德国 · 海德堡
  ["heritage n. 遗产","castle n. 城堡","medieval adj. 中世纪的","historic adj. 历史悠久的","preserve v. 保护","arch n. 桥拱","German adj. 德国的","restore v. 修复","ruin n. 遗迹","brick n. 砖","defend v. 保卫","ancient adj. 古老的","civilization n. 文明","span n. 跨度"],
  // 70 温哥华 · 暮雾海堤
  ["dusk n. 黄昏","distant adj. 遥远的","mist n. 薄雾","faint adj. 微弱的","urban adj. 城市的","coastal adj. 沿海的","pavement n. 铺砌的路面","curve n. 弯道","stroll v. 漫步","shore n. 海滨","recede v. 退去","solitary adj. 孤独的","overlook v. 俯瞰","peaceful adj. 宁静的","horizon n. 地平线","gloomy adj. 阴沉的","wander v. 漫步","outline n. 轮廓","dim adj. 昏暗的"],
  // 71 婺源 · 梯田花海
  ["crop n. 作物","harvest n. 收成","agriculture n. 农业","cultivate v. 耕种","soil n. 土壤","irrigate v. 灌溉","fertile adj. 肥沃的","rural adj. 乡村的","plant v. 种植","grain n. 谷物","golden adj. 金色的","pattern n. 图案","slope n. 斜坡","abundant adj. 丰富的","yield v. 出产","flourish v. 繁茂"],
  // 72 新西兰 · 蒂卡波湖
  ["bloom v. 开花","meadow n. 草地","delicate adj. 娇嫩的","blossom v. 开花","scatter v. 散布","distant adj. 遥远的","reflection n. 倒影","peak n. 山峰","tranquil adj. 宁静的","shore n. 湖岸","vivid adj. 鲜艳的","scenery n. 风景","fresh adj. 清新的","splendid adj. 壮丽的","fragrant adj. 芬芳的"],
  // 73 土耳其 · 热气球
  ["ascend v. 升空","balloon n. 气球","float v. 漂浮","soar v. 高飞","adventure n. 冒险","drift v. 飘浮","multiple adj. 多个的","launch v. 升空","rise v. 上升","altitude n. 海拔","lift v. 升起","descend v. 下降","flight n. 飞行","scatter v. 散布","spectacular adj. 壮观的","explore v. 探索","hover v. 盘旋"],
  // 74 东京 · 新宿御苑
  ["pond n. 池塘","shelter n. 遮蔽处","urban adj. 城市的","recreation n. 休闲","shade n. 树荫","relax v. 放松","peaceful adj. 宁静的","branch n. 树枝","reflect v. 映照","dense adj. 茂密的","leisure n. 闲暇","escape v. 暂时远离","wander v. 漫步","surround v. 环绕","central adj. 中心的","rest v. 休息"],
  // 75 魁北克 · 枫林镜湖
  ["mirror v. 映照","maple n. 枫树","reflection n. 倒影","golden adj. 金色的","change v. 变化","vivid adj. 鲜艳的","shore n. 湖岸","reflect v. 映照","tranquil adj. 宁静的","brilliant adj. 灿烂的","fade v. 褪色","glow n. 柔和的光","surface n. 水面","surround v. 环绕","distinct adj. 轮廓分明的","symmetrical adj. 对称的"],
  // 76 佛蒙特 · 深秋溪林
  ["stream n. 溪流","brook n. 小溪","flow v. 流动","damp adj. 潮湿的","rock n. 岩石","shallow adj. 浅的","rough adj. 粗糙的","drift v. 漂流","scatter v. 散布","decay v. 腐烂","narrow adj. 狭窄的","branch n. 树枝","twist v. 曲折延伸","gentle adj. 平缓的","current n. 水流","golden adj. 金色的","bend v. 转弯"],
  // 77 北海道 · 雪原孤树
  ["solitary adj. 孤独的","bare adj. 光秃秃的","blanket n. 覆盖层","vast adj. 广阔的","shade n. 阴影","pure adj. 纯净的","remote adj. 偏远的","horizon n. 地平线","endless adj. 无尽的","distant adj. 遥远的","pale adj. 淡淡的","minimal adj. 极简的","bleak adj. 荒凉的"],
  // 78 长野 · 上高地
  ["wilderness n. 荒野","hike v. 徒步","trail n. 山径","flow v. 流动","pure adj. 纯净的","stream n. 溪流","rock n. 岩石","explore v. 探索","remote adj. 偏远的","valley n. 山谷","range n. 山脉","peak n. 山峰","shallow adj. 浅的","reflection n. 倒影","refreshing adj. 清新的","conservation n. 自然保护"],
  // 79 东京 · 四谷阶梯
  ["staircase n. 石阶","descend v. 下行","rail n. 扶手","slope n. 斜坡","lead v. 通往","neighborhood n. 街区","residential adj. 住宅的","sunset n. 日落","steep adj. 陡峭的","narrow adj. 狭窄的","extend v. 延伸","direction n. 方向","district n. 城区","approach v. 走近","peaceful adj. 宁静的","lane n. 小巷"],
  // 80 山形 · 银山温泉
  ["lantern n. 灯笼","thermal adj. 热的","steam n. 蒸汽","wooden adj. 木制的","inn n. 客栈","glow n. 柔和的光","illuminate v. 照亮","historic adj. 历史悠久的","cozy adj. 温馨的","warmth n. 温暖","stream n. 溪流","lodge v. 住宿","freeze v. 结冰","charming adj. 迷人的","narrow adj. 狭窄的","resort n. 度假胜地","elegant adj. 典雅的"],
  // 81 青森 · 奥入濑溪
  ["brook n. 小溪","flow v. 流动","dense adj. 茂密的","refreshing adj. 清新的","moss n. 苔藓","branch n. 树枝","current n. 水流","rush v. 奔涌","rapid adj. 湍急的","damp adj. 潮湿的","filter v. 透过","shade n. 树荫","bend v. 转弯","rock n. 岩石","moisture n. 湿气","sunlight n. 阳光","shallow adj. 浅的","gentle adj. 平缓的","stream n. 溪流"],
  // 82 多摩 · 圣迹樱丘
  ["slope n. 斜坡","suburb n. 郊区","residential adj. 住宅的","distant adj. 遥远的","urban adj. 城市的","overlook v. 俯瞰","descend v. 下行","approach v. 走近","stretch v. 延伸","lane n. 车道","horizon n. 地平线","spread v. 铺开","neighborhood n. 街区","travel v. 旅行","downward adj. 向下的","familiar adj. 熟悉的","peaceful adj. 宁静的"],
  // 83 日本 · 樱花街道
  ["blossom n. 花朵","cherry n. 樱花树","branch n. 树枝","scatter v. 散布","bloom v. 开花","delicate adj. 娇嫩的","romantic adj. 浪漫的","flourish v. 繁茂","gentle adj. 轻柔的","avenue n. 林荫道","pale adj. 淡淡的","tunnel n. 隧道","charming adj. 迷人的","surround v. 环绕","wander v. 漫步"],
  // 84 日本 · 春日公园
  ["bench n. 长椅","leisure n. 闲暇","blossom n. 花朵","relax v. 放松","stroll v. 漫步","rest v. 休息","shade n. 树荫","branch n. 树枝","bloom v. 开花","escape v. 暂时远离","fresh adj. 清新的","peaceful adj. 宁静的","recreation n. 休闲","lawn n. 草坪","romantic adj. 浪漫的","wander v. 漫步"],
  // 85 日本 · 河畔花火
  ["sparkle v. 闪耀","explode v. 爆炸","burst v. 迸发","glitter v. 闪烁","shine v. 照耀","flash n. 闪光","scatter v. 散布","display n. 表演","brilliant adj. 灿烂的","illuminate v. 照亮","spectacular adj. 壮观的","spark n. 火花","reflection n. 倒影","excitement n. 兴奋"],
  // 86 东京 · 参宫桥
  ["crossing n. 道口","railway n. 铁路","track n. 铁轨","signal n. 信号","barrier n. 栏杆","commute n. 通勤","parallel adj. 平行的","branch n. 树枝","cherry n. 樱花树","urban adj. 城市的","vehicle n. 车辆","warning n. 警告","transport n. 交通运输","electric adj. 电的"],
  // 87 京都 · 古窗垂樱
  ["frame n. 窗框","courtyard n. 庭院","blossom n. 花朵","branch n. 树枝","wooden adj. 木制的","interior n. 室内","overlook v. 俯瞰","observe v. 观察","shadow n. 树影","sunlight n. 阳光","artistic adj. 艺术的","delicate adj. 娇嫩的","admire v. 欣赏","peaceful adj. 宁静的"],
  // 88 冰岛 · 红顶教堂
  ["faith n. 信仰","religion n. 宗教","roof n. 屋顶","rural adj. 乡村的","solitary adj. 孤独的","religious adj. 宗教的","worship v. 敬奉","lead v. 通往","meadow n. 草地","distant adj. 遥远的","remote adj. 偏远的","slope n. 斜坡","sacred adj. 神圣的","modest adj. 朴素的"],
  // 89 晴空 · 迎风斜树
  ["breeze n. 微风","bend v. 弯曲","lean v. 倾斜","gentle adj. 轻柔的","lawn n. 草坪","shade n. 树荫","sway v. 摇曳","resist v. 抵御","branch n. 树枝","sunlight n. 阳光","fresh adj. 清新的","shadow n. 树影","flexible adj. 柔韧的","blow v. 吹拂","spread v. 铺开","slight adj. 轻微的"],
  // 90 山梨 · 忠灵塔
  ["grace n. 优雅，风度","blossom n. 花朵","distant adj. 遥远的","overlook v. 俯瞰","peak n. 山峰","landscape n. 风景","cherry n. 樱花树","religious adj. 宗教的","rise v. 耸立","heritage n. 遗产","delicate adj. 娇嫩的","elegant adj. 典雅的","scenery n. 风景","architecture n. 建筑风格","sacred adj. 神圣的","outline n. 轮廓","romantic adj. 浪漫的","magnificent adj. 壮丽的"],
  // 91 日本 · 樱花石阶
  ["descend v. 下行","staircase n. 石阶","ancient adj. 古老的","wander v. 漫步","blossom n. 花朵","roof n. 屋顶","steep adj. 陡峭的","cherry n. 樱花树","narrow adj. 狭窄的","stroll v. 漫步","explore v. 探索","historic adj. 历史悠久的","gentle adj. 柔和的","lane n. 小巷","approach v. 走近","lead v. 通往"],
  // 92 河口湖 · 晴空富士
  ["reflection n. 倒影","distant adj. 遥远的","impressive adj. 令人赞叹的","graceful adj. 优美的","splendid adj. 壮丽的","volcano n. 火山","peak n. 山峰","rise v. 耸立","overlook v. 俯瞰","blossom n. 花朵","cherry n. 樱花树","surface n. 水面","pure adj. 纯净的","summit n. 山顶","vivid adj. 鲜艳的","striking adj. 引人注目的"]
];
