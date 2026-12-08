import { canonicalize, dateTokens } from './fact_rules.js';
export const FACT_PREDICATE_IDS = [
    'fact',
    'residence',
    'name',
    'birthday',
    'occupation',
    'allergy',
    'diet',
    'pet',
    'family',
    'preference',
];
const PRE = '(?:对|吃|碰|沾|喝)';
const REACTION = '(?:过敏|疹子|痒|肿)';
const RESIDENCE = /(?:住在|家住|定居|家在|生活在|待在|待的地方|我住|搬去|搬到)/u;
const NAME = /(?:我叫|叫我|名字是|姓名是)/u;
const BIRTHDAY = /生日/u;
const OCCUPATION = /(?:我是做|我在做|职业是|工作是|我是(?:一?名|一?个)?(?:老师|医生|律师|工程师|护士|警察|司机|厨师|记者|作家|演员|歌手|设计师|程序员|学生|会计|老板|公务员|军人|农民|工人))/u;
const DIET = /(?:不吃|忌口|不能吃|不爱吃|讨厌吃)/u;
const PET = /(?:养了|养着|有一只|(?:我家|家里)有(?:一?只|猫|狗|鸟|鱼|兔|仓鼠))/u;
const FAMILY = /(?:我爸|我妈|我哥|我姐|我弟|我妹|我儿子|我女儿|我老婆|我老公)/u;
const PREFERENCE_POS = /(?:喜欢|爱吃|爱喝|爱玩|爱看|爱听|爱用|爱去|爱穿|爱好)/u;
const PREFERENCE_NEG = /(?:不喜欢|不爱吃|不爱喝|不爱玩|不爱看|不爱听|不爱用|不爱去|不爱穿|讨厌)/u;
const ALLERGY_POS = new RegExp(`${PRE}[^。！？]{0,24}${REACTION}`, 'u');
const ALLERGY_NEG = /(?:不过敏|没过敏|不会过敏|从不过敏)/u;
const SPECS = {
    fact: {
        kind: 'text',
        positive: [],
        allowNegative: false,
        render: (object) => object,
        nli: false,
    },
    residence: {
        slot: 'city',
        kind: 'text',
        positive: [RESIDENCE],
        allowNegative: false,
        render: (object, _polarity, pronoun) => `${pronoun}住在${object}`,
    },
    name: {
        slot: 'name',
        kind: 'text',
        positive: [NAME],
        allowNegative: false,
        render: (object, _polarity, pronoun) => `${pronoun}叫${object}`,
    },
    birthday: {
        slot: 'birthday',
        kind: 'date',
        positive: [BIRTHDAY],
        allowNegative: false,
        render: (object, _polarity, pronoun) => `${pronoun}的生日是${object}`,
    },
    occupation: {
        slot: 'job',
        kind: 'text',
        positive: [OCCUPATION],
        allowNegative: false,
        render: (object, _polarity, pronoun) => `${pronoun}的工作是${object}`,
    },
    allergy: {
        slot: 'allergy',
        kind: 'text',
        positive: [ALLERGY_POS],
        negative: ALLERGY_NEG,
        allowNegative: true,
        render: (object, polarity, pronoun) => polarity === 'negative' ? `${pronoun}对${object}不过敏` : `${pronoun}对${object}过敏`,
    },
    diet: {
        slot: 'diet',
        kind: 'text',
        positive: [DIET],
        allowNegative: false,
        render: (object, _polarity, pronoun) => `${pronoun}不吃${object}`,
    },
    pet: {
        slot: 'pet',
        kind: 'text',
        positive: [PET],
        allowNegative: false,
        render: (object, _polarity, pronoun) => `${pronoun}养了${object}`,
    },
    family: {
        slot: 'family',
        kind: 'text',
        positive: [FAMILY],
        allowNegative: false,
        render: (object, _polarity, pronoun) => `${pronoun}家里有${object}`,
    },
    preference: {
        slot: 'preference',
        kind: 'text',
        positive: [PREFERENCE_POS],
        negative: PREFERENCE_NEG,
        allowNegative: true,
        render: (object, polarity, pronoun) => polarity === 'negative' ? `${pronoun}不喜欢${object}` : `${pronoun}喜欢${object}`,
    },
};
const SINGLE_VALUE_SLOTS = new Set(['city', 'name', 'birthday', 'job']);
export function slotIsSingle(slot) {
    return SINGLE_VALUE_SLOTS.has(slot);
}
const POSSIBLE = /(?:可能|也许|好像|大概|说不定|似乎)/u;
const CONDITIONAL = /(?:如果|要是|假如|一旦|万一|若)/u;
const QUOTED = /(?:听说|他说|她说|Ta说|ta说|别人说|据说)/u;
function isPredicate(value) {
    return FACT_PREDICATE_IDS.includes(value);
}
function isPolarity(value) {
    return value === 'positive' || value === 'negative';
}
function isModality(value) {
    return value === 'asserted' || value === 'possible' || value === 'conditional' || value === 'quoted';
}
function evidenceHasText(evidence, object) {
    return canonicalize(evidence).includes(canonicalize(object));
}
function evidenceHasDate(evidence, object) {
    const dates = dateTokens(evidence);
    const objectDates = dateTokens(object);
    const candidate = objectDates[0] ?? (/^\d{1,2}-\d{1,2}$/u.test(object) ? object : '');
    if (candidate === '' || !dates.includes(candidate))
        return undefined;
    return candidate;
}
const NOMINAL_PRONOUN = /[我你他她它咱]/u;
const NOMINAL_PUNCT = /[，。！？、；：""''（）()「」『』…—·]/u;
const NOMINAL_CASUAL = /[就都也还又才呗啊吧呢嘛呀哦]/u;
function factObjectOk(object) {
    const text = object.trim();
    if (text.length < 2 || text.length > 20)
        return false;
    if (NOMINAL_PRONOUN.test(text) || NOMINAL_PUNCT.test(text) || NOMINAL_CASUAL.test(text))
        return false;
    return !/的$/u.test(text);
}
function echoOf(object, quote) {
    const strip = (value) => canonicalize(value).replace(/[\s，。！？、；：""''（）()]/gu, '');
    const piece = strip(object);
    const whole = strip(quote);
    if (piece === '' || whole === '')
        return false;
    return whole === piece || (whole.includes(piece) && whole.length - piece.length <= 1);
}
function cueOf(spec, polarity, evidence) {
    const negative = spec.negative?.test(evidence) ?? false;
    if (polarity === 'negative')
        return negative;
    if (negative)
        return false;
    if (spec.positive.length === 0)
        return true;
    return spec.positive.some((cue) => cue.test(evidence));
}
function renderWithModality(base, modality) {
    if (modality === 'asserted')
        return base;
    if (modality === 'possible')
        return base.replace(/^他/u, '他可能');
    if (modality === 'quoted')
        return `听说${base}`;
    return `若条件成立，${base}`;
}
export function parseFactExpr(raw) {
    const predicate = typeof raw['predicate'] === 'string' ? raw['predicate'].trim() : '';
    if (!isPredicate(predicate))
        return undefined;
    const object = typeof raw['object'] === 'string' ? raw['object'].trim().slice(0, 30) : '';
    const polarity = typeof raw['polarity'] === 'string' ? raw['polarity'].trim() : '';
    const modality = typeof raw['modality'] === 'string' ? raw['modality'].trim() : '';
    const evidence = typeof raw['evidence'] === 'string' ? raw['evidence'].trim().slice(0, 60) : '';
    if (object === '' || evidence === '' || !isPolarity(polarity) || !isModality(modality))
        return undefined;
    return { predicate, object, polarity, modality, evidence };
}
export function parseFactExprJson(raw) {
    if (raw.trim() === '')
        return undefined;
    try {
        const parsed = JSON.parse(raw);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
            return undefined;
        return parseFactExpr(parsed);
    }
    catch {
        return undefined;
    }
}
export function validateFactExpr(expr, quote, pronoun = '他') {
    const evidence = expr.evidence.trim();
    const object = expr.object.trim();
    if (evidence === '' || quote.trim() === '' || !quote.includes(evidence)) {
        return { ok: false, reason: 'expr_evidence_outside_quote' };
    }
    const spec = SPECS[expr.predicate];
    if (expr.polarity === 'negative' && !spec.allowNegative) {
        return { ok: false, reason: 'expr_polarity' };
    }
    const normalizedObject = spec.kind === 'date'
        ? evidenceHasDate(evidence, object)
        : evidenceHasText(evidence, object) ? object : undefined;
    if (normalizedObject === undefined) {
        return { ok: false, reason: 'expr_object_not_in_evidence' };
    }
    if (expr.predicate === 'fact') {
        if (!factObjectOk(normalizedObject))
            return { ok: false, reason: 'fact_not_nominal' };
        if (echoOf(normalizedObject, quote))
            return { ok: false, reason: 'expr_echo' };
    }
    if (!cueOf(spec, expr.polarity, evidence)) {
        return { ok: false, reason: 'expr_cue_missing' };
    }
    if (expr.modality === 'asserted') {
        if (POSSIBLE.test(evidence) || CONDITIONAL.test(evidence) || QUOTED.test(evidence)) {
            return { ok: false, reason: 'expr_modality' };
        }
    }
    else {
        const cue = expr.modality === 'possible' ? POSSIBLE : expr.modality === 'conditional' ? CONDITIONAL : QUOTED;
        if (!cue.test(evidence))
            return { ok: false, reason: 'expr_modality' };
    }
    const normalized = { ...expr, object: normalizedObject };
    return {
        ok: true,
        expr: normalized,
        claim: renderWithModality(spec.render(normalizedObject, expr.polarity, pronoun), expr.modality),
        ...(spec.slot === undefined ? {} : { slot: { slot: spec.slot, value: expr.polarity === 'negative' ? `!${normalizedObject}` : normalizedObject } }),
    };
}
export function renderFactExpr(expr, pronoun = '他') {
    const spec = SPECS[expr.predicate];
    return renderWithModality(spec.render(expr.object, expr.polarity, pronoun), expr.modality);
}
export function needsNli(expr, claim, quote) {
    if (SPECS[expr.predicate].nli === false)
        return false;
    return !canonicalize(quote).includes(canonicalize(claim));
}
