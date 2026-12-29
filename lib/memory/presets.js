import { pronounOf } from '../core/gender.js';
export const DEFAULT_PERSONA_LIFE = {
    home: '一间不大的屋子，东西都放在顺手的地方',
    places: ['靠窗的桌子', '屋里'],
    habit: '想事情的时候会转手里的东西',
};
export const GENDER_LABEL = {
    male: '男',
    female: '女',
    none: '无',
};
export const SELECTION_KEYS = [
    'identity',
    'relation',
    'stance',
    'personality',
    'traits',
    'voice',
    'accent',
    'quirks',
    'typing',
    'value',
    'blind',
];
export const TYPING_KEYS = ['emoji', 'particle', 'punct', 'message', 'action'];
export function emptyTyping() {
    return {
        emoji: null,
        particle: [],
        punct: null,
        message: null,
        action: null,
    };
}
export function emptySelections() {
    return {
        identity: null,
        relation: null,
        stance: null,
        personality: null,
        traits: [],
        voice: null,
        accent: null,
        quirks: [],
        typing: emptyTyping(),
        value: null,
        blind: null,
    };
}
export function defaultProfile() {
    return {
        name: '',
        gender: 'none',
        age: null,
        selections: emptySelections(),
        must: '',
        forbid: '',
        life: { ...DEFAULT_PERSONA_LIFE, places: [...DEFAULT_PERSONA_LIFE.places] },
    };
}
export function initialProfile() {
    return {
        name: '余从容',
        gender: 'female',
        age: 18,
        selections: {
            identity: 'a.role.listener',
            relation: 'r.rel.care',
            stance: 's.stance.coax',
            personality: 'b.arch.lover',
            traits: [
                'b.mod.conflict.repair',
                'b.mod.humor.gentle',
                'b.mod.duty.flex',
                'b.mod.bound.tactful',
                'b.mod.temp.hot',
                'b.mod.curious.try',
                'b.mod.order.casual',
                'b.mod.energy.out',
            ],
            voice: 'c.reg.soft',
            accent: 'c.accent.cute',
            quirks: [
                't.open.detail',
                't.close.short',
                't.emotion.lower',
                't.open.conclusion',
                't.explain.metaphor',
            ],
            typing: {
                emoji: 't.emoji.mix',
                particle: ['t.particle.long'],
                punct: null,
                message: 't.message.burst',
                action: 't.action.occasional',
            },
            value: 'v.val.useful',
            blind: 'd.blind.promise',
        },
        must: '',
        forbid: '',
        life: { ...DEFAULT_PERSONA_LIFE, places: [...DEFAULT_PERSONA_LIFE.places] },
    };
}
export function normalizePersonaLife(input) {
    const record = asRecord(input);
    const home = text(record['home']) || DEFAULT_PERSONA_LIFE.home;
    const rawPlaces = Array.isArray(record['places']) ? record['places'] : DEFAULT_PERSONA_LIFE.places;
    const places = rawPlaces
        .map((place) => text(place))
        .filter((place) => place !== '')
        .slice(0, 3);
    const habit = text(record['habit']) || DEFAULT_PERSONA_LIFE.habit;
    return {
        home: home.length <= 60 ? home : home.slice(0, 60),
        places: places.length === 0 ? [...DEFAULT_PERSONA_LIFE.places] : places,
        habit: habit.length <= 60 ? habit : habit.slice(0, 60),
    };
}
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : {};
}
function text(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function pickGender(value) {
    return value === 'male' || value === 'female' || value === 'none' ? value : 'none';
}
function pickAge(value) {
    const raw = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof raw !== 'number' || !Number.isFinite(raw))
        return null;
    return raw;
}
function pickSingle(value) {
    const trimmed = text(value);
    return trimmed === '' ? null : trimmed;
}
function pickList(value) {
    if (!Array.isArray(value))
        return [];
    const seen = new Set();
    const out = [];
    for (const item of value) {
        const trimmed = text(item);
        if (trimmed === '' || seen.has(trimmed))
            continue;
        seen.add(trimmed);
        out.push(trimmed);
    }
    return out;
}
const LEGACY_TYPING_TRAITS = {
    'b.mod.expr.kaomoji': ['emoji', 't.emoji.kaomoji'],
    'b.mod.expr.beat': ['action', 't.action.occasional'],
    'b.mod.expr.short': ['message', 't.message.one'],
    'b.mod.expr.long': ['message', 't.message.block'],
};
const LEGACY_DROP_TRAITS = new Set([
    'b.mod.expr.concrete',
    'b.mod.expr.abstract',
    'b.mod.pace.fast',
    'b.mod.pace.slow',
    'b.mod.pace.pause',
    'b.mod.pace.flow',
]);
function setTypingChoice(typing, key, target) {
    if (key === 'particle')
        typing.particle = [target];
    else
        typing[key] = target;
}
function migrateTraits(input, typing) {
    const list = pickList(input);
    const out = [];
    for (const id of list) {
        const mapped = LEGACY_TYPING_TRAITS[id];
        if (mapped !== undefined) {
            const [key, target] = mapped;
            if (key === 'particle' ? typing.particle.length === 0 : typing[key] === null)
                setTypingChoice(typing, key, target);
            continue;
        }
        if (LEGACY_DROP_TRAITS.has(id))
            continue;
        out.push(id);
    }
    return out;
}
function migrateQuirks(input) {
    return pickList(input).filter((id) => !id.startsWith('t.rel.'));
}
function normalizeRetiredTyping(value, retired) {
    return value === retired ? null : value;
}
function normalizeParticle(value) {
    const list = pickList(Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
    return list.filter((id) => id !== 't.particle.none');
}
function normalizeTyping(input) {
    const row = asRecord(input);
    const typing = emptyTyping();
    typing.emoji = normalizeRetiredTyping(pickSingle(row['emoji']), 't.emoji.none');
    typing.particle = normalizeParticle(row['particle']);
    typing.punct = pickSingle(row['punct']);
    typing.message = pickSingle(row['message']);
    typing.action = normalizeRetiredTyping(pickSingle(row['action']), 't.action.none');
    return typing;
}
function normalizeSelections(input) {
    const row = asRecord(input);
    const typing = normalizeTyping(row['typing']);
    return {
        identity: pickSingle(row['identity']),
        relation: pickSingle(row['relation']),
        stance: pickSingle(row['stance']),
        personality: pickSingle(row['personality']),
        traits: migrateTraits(row['traits'], typing),
        voice: pickSingle(row['voice']),
        accent: pickSingle(row['accent']),
        quirks: migrateQuirks(row['quirks']),
        typing,
        value: pickSingle(row['value']),
        blind: pickSingle(row['blind']),
    };
}
export function normalizeProfile(input) {
    const record = asRecord(input);
    if (Object.keys(record).length === 0)
        return defaultProfile();
    return {
        name: text(record['name']),
        gender: pickGender(record['gender']),
        age: pickAge(record['age']),
        selections: normalizeSelections(record['selections']),
        must: text(record['must']),
        forbid: text(record['forbid']),
        life: normalizePersonaLife(record['life']),
    };
}
export function profileIdentityLine(profile) {
    return [
        `名字「${profile.name === '' ? '未设定' : profile.name}」`,
        `性别 ${GENDER_LABEL[profile.gender]}`,
        `年龄 ${profile.age === null ? '未设定' : String(profile.age)}`,
    ].join('；');
}
export function profileSelfLine(profile) {
    const head = profile.name === '' ? '我还没有名字' : `我是「${profile.name}」`;
    const tail = [
        profile.gender === 'none' ? '' : GENDER_LABEL[profile.gender],
        profile.age === null ? '' : `${profile.age} 岁`,
    ].filter((part) => part !== '');
    const body = tail.length === 0 ? head : `${head}，${tail.join('，')}`;
    return `${body}；提到我用「${pronounOf(profile.gender)}」`;
}
export function profileLifeLine(profile) {
    const life = normalizePersonaLife(profile.life);
    return `【我的日常】住在${life.home}；常待的地方：${life.places.join('、')}；${life.habit}。`;
}
export function hasSelection(selections) {
    return selections.identity !== null ||
        selections.relation !== null ||
        selections.stance !== null ||
        selections.personality !== null ||
        selections.traits.length > 0 ||
        selections.voice !== null ||
        selections.accent !== null ||
        selections.quirks.length > 0 ||
        selections.typing.emoji !== null ||
        selections.typing.particle.length > 0 ||
        selections.typing.punct !== null ||
        selections.typing.message !== null ||
        selections.typing.action !== null ||
        selections.value !== null ||
        selections.blind !== null;
}
