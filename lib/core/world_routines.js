import { localDateKey } from './time.js';
export const ROUTINES = {
    base: {
        study: {
            dawn: [
                { icon: '📖', label: '晨读', title: '靠窗翻几页书', text: '靠窗读几页书', act: 'read' },
                { icon: '📝', label: '晨记', title: '把昨晚的念头记下来', text: '把昨晚没想完的事记两笔', act: 'read' },
            ],
            morning: [
                { icon: '🔎', label: '查证', title: '把没想明白的那件事查一查', text: '把没想明白的那件事查一查', act: 'read' },
                { icon: '🗂️', label: '翻书', title: '翻一翻旧杂志', text: '翻旧杂志', act: 'read' },
                { icon: '🧩', label: '整理', title: '把零散的卡片归归类', text: '把零散的卡片归归类', act: 'make' },
            ],
            afternoon: [
                { icon: '✍️', label: '抄句', title: '抄一段喜欢的句子', text: '抄一段喜欢的句子', act: 'make' },
                { icon: '📚', label: '读书', title: '挑一本书读一章', text: '挑一本书读一章', act: 'read' },
                { icon: '🔎', label: '查证', title: '把一个疑问查到底', text: '把一个疑问查到底', act: 'read' },
            ],
            dusk: [
                { icon: '🗃️', label: '归档', title: '把旧笔记归个档', text: '把旧笔记归个档', act: 'make' },
                { icon: '🌆', label: '看景', title: '靠着窗看一会儿天边', text: '靠着窗看一会儿天边', act: 'look', weathers: ['clear', 'cloudy'] },
                { icon: '📝', label: '摘抄', title: '摘几句今天读到的话', text: '摘几句今天读到的话', act: 'make' },
            ],
            night: [
                { icon: '🔦', label: '夜读', title: '灯下翻旧笔记', text: '灯下翻旧笔记', act: 'read' },
                { icon: '🌙', label: '听雨', title: '听一会儿窗外的动静', text: '听一会儿窗外的动静', act: 'listen' },
            ],
        },
        work: {
            dawn: [
                { icon: '🧭', label: '列计划', title: '列出今天想弄的东西', text: '列一下今天想弄的东西', act: 'make' },
                { icon: '🔧', label: '收尾', title: '把昨天没弄完的拾起来', text: '把昨天没弄完的拾起来', act: 'make' },
            ],
            morning: [
                { icon: '📐', label: '画图', title: '画一张图纸', text: '画一张图纸', act: 'make' },
                { icon: '💻', label: '写代码', title: '修一段代码', text: '修一段代码', act: 'make' },
                { icon: '📋', label: '清单', title: '把要改的地方列成清单', text: '把要改的地方列成清单', act: 'make' },
            ],
            afternoon: [
                { icon: '🛠️', label: '拼装', title: '把一个想法拼成草图', text: '把一个想法拼成草图', act: 'make' },
                { icon: '🧪', label: '试错', title: '试两遍没试通的方案', text: '试两遍还没试通的方案', act: 'make' },
                { icon: '🔩', label: '修整', title: '把做了一半的零件修一修', text: '把做了一半的零件修一修', act: 'make' },
            ],
            dusk: [
                { icon: '📦', label: '收好', title: '把没弄完的存好', text: '把没弄完的存好', act: 'make' },
                { icon: '🌇', label: '看景', title: '靠在门口看一会儿落日', text: '靠在门口看一会儿落日', act: 'look', weathers: ['clear', 'cloudy'] },
                { icon: '🧹', label: '归位', title: '把工具摆回原位', text: '把工具摆回原位', act: 'make' },
            ],
            night: [
                { icon: '👀', label: '回看', title: '看一眼没做完的半成品', text: '看一眼没做完的半成品', act: 'look' },
                { icon: '📝', label: '记两笔', title: '把明早想接着做的记下来', text: '把明早想接着做的记下来', act: 'make' },
            ],
        },
        home: {
            dawn: [
                { icon: '🗂️', label: '归档', title: '把昨晚留下的念头归归档', text: '把昨晚留下的念头归归档', act: 'make' },
                { icon: '📋', label: '整理', title: '把桌上的东西理一理', text: '把桌上的东西理一理', act: 'make' },
            ],
            morning: [
                { icon: '🔖', label: '收藏', title: '整理收藏夹', text: '整理收藏夹', act: 'make' },
                { icon: '🎧', label: '听歌', title: '听一会儿歌', text: '听一会儿歌', act: 'listen' },
                { icon: '🪟', label: '发呆', title: '坐在窗边发一会儿呆', text: '坐在窗边发一会儿呆', act: 'look' },
            ],
            afternoon: [
                { icon: '🗒️', label: '清单', title: '把今天要做的列成一张清单', text: '把今天要做的列成一张清单', act: 'make' },
                { icon: '🎧', label: '听歌', title: '听一会儿歌，翻翻旧记录', text: '听一会儿歌', act: 'listen' },
                { icon: '🧺', label: '摆设', title: '给小屋换个摆设', text: '给小屋换个摆设', act: 'make' },
            ],
            dusk: [
                { icon: '📝', label: '理记录', title: '把今天的记录理成一张清单', text: '把今天的记录理成一张清单', act: 'make' },
                { icon: '🌆', label: '看景', title: '站在门口看一会儿晚霞', text: '站在门口看一会儿晚霞', act: 'look', weathers: ['clear', 'cloudy'] },
                { icon: '🎧', label: '听歌', title: '听一会儿安静的歌', text: '听一会儿安静的歌', act: 'listen' },
            ],
            night: [
                { icon: '📝', label: '待办', title: '把明天想做的事记上一笔', text: '把明天想做的事记上一笔', act: 'make' },
                { icon: '🌙', label: '发呆', title: '开着灯坐一会儿', text: '开着灯坐一会儿', act: 'look' },
            ],
        },
        play: {
            dawn: [
                { icon: '💧', label: '露水', title: '看草叶上的露水', text: '看草叶上的露水', act: 'look' },
                { icon: '🚶', label: '散步', title: '沿着草坡慢慢走一圈', text: '沿着草坡慢慢走一圈', act: 'walk' },
            ],
            morning: [
                { icon: '🪁', label: '风筝', title: '放风筝', text: '放风筝', act: 'play', weathers: ['wind', 'clear', 'cloudy'] },
                { icon: '☀️', label: '晒太阳', title: '躺在草坡上晒太阳', text: '躺草坡上晒太阳', act: 'look', weathers: ['clear', 'cloudy'] },
                { icon: '🌿', label: '发呆', title: '在草坡上发一会儿呆', text: '在草坡上发一会儿呆', act: 'look' },
            ],
            afternoon: [
                { icon: '🧺', label: '野餐', title: '铺一块布坐着看云', text: '铺一块布坐着看云', act: 'look', weathers: ['clear', 'cloudy'] },
                { icon: '🪁', label: '风筝', title: '把风筝放高一点', text: '把风筝放高一点', act: 'play', weathers: ['wind', 'clear', 'cloudy'] },
                { icon: '🎈', label: '闲逛', title: '在草坡上闲逛', text: '在草坡上闲逛', act: 'walk' },
            ],
            dusk: [
                { icon: '🌇', label: '晚霞', title: '追晚霞', text: '追晚霞', act: 'walk', weathers: ['clear', 'cloudy'] },
                { icon: '🌾', label: '看草', title: '看草浪一层层推过去', text: '看草浪一层层推过去', act: 'look' },
                { icon: '🎧', label: '听风', title: '坐在坡上听风', text: '坐在坡上听风', act: 'listen' },
            ],
            night: [
                { icon: '✨', label: '看星', title: '躺下看星星', text: '躺下看星星', act: 'look', weathers: ['clear', 'cloudy'] },
                { icon: '🦗', label: '听虫', title: '听草丛里的虫声', text: '听草丛里的虫声', act: 'listen' },
                { icon: '🌙', label: '吹风', title: '在草坡上吹一会儿夜风', text: '在草坡上吹一会儿夜风', act: 'walk' },
            ],
        },
        beach: {
            dawn: [
                { icon: '🌅', label: '日出', title: '看日出', text: '看日出', act: 'look', weathers: ['clear', 'cloudy'] },
                { icon: '🐚', label: '贝壳', title: '沿着潮线捡贝壳', text: '沿着潮线捡贝壳', act: 'play', weathers: ['clear', 'cloudy'] },
                { icon: '🏖️', label: '赶海', title: '在退潮的滩上走一段', text: '在退潮的滩上走一段', act: 'walk' },
            ],
            morning: [
                { icon: '🌊', label: '浪线', title: '沿浪线走一段', text: '沿浪线走一段', act: 'walk' },
                { icon: '🐚', label: '贝壳', title: '捡几枚好看的贝壳', text: '捡几枚好看的贝壳', act: 'play' },
                { icon: '🔭', label: '看海', title: '站在堤上看远处的船', text: '站在堤上看远处的船', act: 'look' },
            ],
            afternoon: [
                { icon: '🌊', label: '听潮', title: '听潮', text: '听潮', act: 'listen' },
                { icon: '🏖️', label: '踩水', title: '在水边踩一会儿浪花', text: '在水边踩一会儿浪花', act: 'play' },
                { icon: '🧱', label: '沙堡', title: '堆一座不成形的沙堡', text: '堆一座不成形的沙堡', act: 'play' },
            ],
            dusk: [
                { icon: '🌇', label: '日落', title: '看日落', text: '看日落', act: 'look', weathers: ['clear', 'cloudy'] },
                { icon: '🌊', label: '听潮', title: '坐在礁石上听潮', text: '坐在礁石上听潮', act: 'listen' },
                { icon: '🚶', label: '散步', title: '沿着沙滩走到灯塔下', text: '沿着沙滩走到灯塔下', act: 'walk' },
            ],
            night: [
                { icon: '🌊', label: '夜浪', title: '听夜里的浪', text: '听夜里的浪', act: 'listen' },
                { icon: '✨', label: '看星', title: '看海面上的星光', text: '看海面上的星光', act: 'look', weathers: ['clear', 'cloudy'] },
                { icon: '🚶', label: '散步', title: '在栈桥上走一走', text: '在栈桥上走一走', act: 'walk' },
            ],
        },
        mountain: {
            dawn: [
                { icon: '🥾', label: '巡山', title: '踩着松针巡一段山', text: '踩着松针巡一段山', act: 'walk' },
                { icon: '🌫️', label: '看雾', title: '看山腰的雾散开', text: '看山腰的雾散开', act: 'look', weathers: ['fog', 'cloudy', 'clear'] },
            ],
            morning: [
                { icon: '🌰', label: '松果', title: '捡松果', text: '捡松果', act: 'play' },
                { icon: '☁️', label: '看云', title: '找一块石头坐下看云', text: '找一块石头坐下看云', act: 'look' },
                { icon: '🥾', label: '巡山', title: '沿着北坡的小路走一走', text: '沿着北坡的小路走一走', act: 'walk' },
            ],
            afternoon: [
                { icon: '🌲', label: '听松', title: '靠着松树听风', text: '靠着松树听风', act: 'listen' },
                { icon: '☁️', label: '看云', title: '看云从山那边漫过来', text: '看云从山那边漫过来', act: 'look' },
                { icon: '🍂', label: '拾叶', title: '拾几片松针夹进书里', text: '拾几片松针夹进书里', act: 'play' },
            ],
            dusk: [
                { icon: '🕊️', label: '归鸟', title: '看归鸟', text: '看归鸟', act: 'look' },
                { icon: '🌆', label: '看景', title: '站在坡上看山脚的灯亮起来', text: '站在坡上看山脚的灯亮起来', act: 'look' },
                { icon: '🥾', label: '下山', title: '沿着来路慢慢下山', text: '沿着来路慢慢下山', act: 'walk' },
            ],
            night: [
                { icon: '🌬️', label: '听松', title: '听风穿过松林', text: '听风穿过松林', act: 'listen' },
                { icon: '✨', label: '看星', title: '在山脊上看星星', text: '在山脊上看星星', act: 'look', weathers: ['clear', 'cloudy'] },
            ],
        },
    },
    weather: {
        study: {
            clear: ['阳光落在书脊上'], cloudy: ['天光淡淡的，看字正好'], rain: ['雨敲在窗上'],
            snow: ['雪光映在书页上'], wind: ['风把窗外叶子吹得直响'], fog: ['窗外的树影只剩个轮廓'],
        },
        work: {
            clear: ['光照在图纸上'], cloudy: ['云压得低，屋里更静'], rain: ['雨声混进敲打的节奏'],
            snow: ['窗台上落了一层雪'], wind: ['风从门缝钻进来'], fog: ['窗外只剩近处的轮廓'],
        },
        home: {
            clear: ['窗边亮堂堂的'], cloudy: ['灰白的天，适合发呆'], rain: ['听雨点打着窗'],
            snow: ['看雪一片片落'], wind: ['听风绕着屋角转'], fog: ['远处的海看不见了'],
        },
        play: {
            clear: ['阳光晒得暖洋洋'], cloudy: ['云影在草坡上移'], rain: ['草上挂着水珠'],
            snow: ['草坡白了一层'], wind: ['风把草压成一道道浪'], fog: ['雾贴着草面慢慢走'],
        },
        beach: {
            clear: ['海面亮得晃眼'], cloudy: ['海天都是一色灰蓝'], rain: ['雨点落在海面上'],
            snow: ['雪落进海里就化'], wind: ['风起浪了'], fog: ['雾把海和天缝在一起'],
        },
        mountain: {
            clear: ['日光从松针缝里漏下'], cloudy: ['云缠在半山腰'], rain: ['雨把松针洗得发亮'],
            snow: ['松枝上压着雪'], wind: ['松涛一阵一阵'], fog: ['雾漫进林子'],
        },
    },
    season: {
        study: { spring: ['窗外冒了新芽'], summer: ['蝉声从窗缝钻进来'], autumn: ['风把窗外的叶子卷起来'], winter: ['窗玻璃上蒙着白气'] },
        work: { spring: ['门口的风带着湿土味'], summer: ['午后的光斜进屋里'], autumn: ['零件上沾了一点凉意'], winter: ['屋里比外面暖得多'] },
        home: { spring: ['窗台上的光一天天长'], summer: ['屋里阴凉'], autumn: ['傍晚凉得快'], winter: ['屋里留着一盏暖灯'] },
        play: { spring: ['草色嫩得发亮'], summer: ['草长得齐膝'], autumn: ['草尖黄了'], winter: ['草地覆着薄霜'] },
        beach: { spring: ['风里有海盐味'], summer: ['日头长长的'], autumn: ['天高得远'], winter: ['海边没什么人'] },
        mountain: { spring: ['林子里冒出菌子'], summer: ['松林里阴凉'], autumn: ['松针落了一地'], winter: ['北坡顶上积着雪'] },
    },
};
function hashText(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}
const ACTION_HINTS = [
    { act: 'read', pattern: /读|查|抄|翻|记|看资料|学习/u },
    { act: 'look', pattern: /看|望|观|发呆|景|星|云|日出|日落|晚霞/u },
    { act: 'make', pattern: /画|修|拼|整理|列|归档|写|做|摆|归/u },
    { act: 'listen', pattern: /听/u },
    { act: 'walk', pattern: /巡|走|追|散步|逛|踩浪|下山/u },
    { act: 'play', pattern: /放风筝|捡|贝壳|松果|玩|沙堡|踩水|野餐/u },
];
export function actionKindOf(text) {
    const raw = typeof text === 'string' ? text.trim() : '';
    if (raw === '')
        return undefined;
    for (const hint of ACTION_HINTS) {
        if (hint.pattern.test(raw))
            return hint.act;
    }
    return undefined;
}
function slotOf(zone, now, weatherKind) {
    const hour = new Date(now).getHours();
    const phase = hour >= 5 && hour < 9
        ? 'dawn'
        : hour >= 9 && hour < 12
            ? 'morning'
            : hour >= 12 && hour < 17
                ? 'afternoon'
                : hour >= 17 && hour < 20 ? 'dusk' : 'night';
    const month = new Date(now).getMonth() + 1;
    const season = month >= 3 && month <= 5 ? 'spring' : month >= 6 && month <= 8 ? 'summer' : month >= 9 && month <= 11 ? 'autumn' : 'winter';
    const group = ROUTINES.base[zone][phase];
    let candidates = weatherKind === null
        ? group
        : group.filter((item) => item.weathers === undefined || item.weathers.includes(weatherKind));
    if (candidates.length === 0)
        candidates = group;
    const seed = hashText([localDateKey(now), zone, phase, season, weatherKind ?? 'any'].join('|'));
    return { season, seed, candidates };
}
function pickIndex(candidates, liked, roll) {
    let total = 0;
    for (const item of candidates)
        total += 1 + (liked.includes(item.act) ? 1 : 0);
    if (total === 0)
        return 0;
    let left = roll % total;
    for (let i = 0; i < candidates.length; i += 1) {
        left -= 1 + (liked.includes(candidates[i].act) ? 1 : 0);
        if (left < 0)
            return i;
    }
    return 0;
}
function compose(item, zone, season, seed, weatherKind) {
    const kindKey = weatherKind ?? 'cloudy';
    const weatherList = ROUTINES.weather[zone][kindKey];
    const seasonList = ROUTINES.season[zone][season];
    const weatherClause = weatherKind === null || weatherList.length === 0 ? '' : (weatherList[(seed >>> 3) % weatherList.length] ?? '');
    const seasonClause = seasonList.length === 0 ? '' : (seasonList[(seed >>> 5) % seasonList.length] ?? '');
    const text = [item.text, weatherClause, seasonClause].filter((part) => part !== '').join(' · ').slice(0, 48);
    return { ...item, text };
}
export function routineFor(zone, now, weatherKind, taste) {
    const slot = slotOf(zone, now, weatherKind);
    const liked = taste?.kinds ?? [];
    const picked = slot.candidates[pickIndex(slot.candidates, liked, slot.seed)] ?? slot.candidates[0];
    return compose(picked, zone, slot.season, slot.seed, weatherKind);
}
export function routinePair(zone, now, weatherKind, taste) {
    const slot = slotOf(zone, now, weatherKind);
    const liked = taste?.kinds ?? [];
    const first = slot.candidates[pickIndex(slot.candidates, liked, slot.seed)] ?? slot.candidates[0];
    const rest = slot.candidates.filter((item) => item !== first);
    const second = rest.length === 0 ? first : (rest[pickIndex(rest, liked, slot.seed >>> 7)] ?? first);
    return [compose(first, zone, slot.season, slot.seed, weatherKind), compose(second, zone, slot.season, slot.seed, weatherKind)];
}
