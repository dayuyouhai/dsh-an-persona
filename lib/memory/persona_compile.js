import { hasSelection, GENDER_LABEL, TYPING_KEYS, } from './presets.js';
import { V6_CATALOG } from './persona_catalog_v6.js';
import { expressionLines } from './expression_bank.js';
import { accentLines, stanceLines } from './persona_extra_lines.js';
import { ticLine } from './tic.js';
const MAPS = {
    identity: new Map(V6_CATALOG.identity.map((entry) => [entry.id, entry])),
    personality: new Map(V6_CATALOG.personality.map((entry) => [entry.id, entry])),
    traits: new Map(V6_CATALOG.traits.map((entry) => [entry.id, entry])),
    voice: new Map(V6_CATALOG.voice.map((entry) => [entry.id, entry])),
    accent: new Map(V6_CATALOG.accent.map((entry) => [entry.id, entry])),
    stance: new Map(V6_CATALOG.stance.map((entry) => [entry.id, entry])),
    quirks: new Map(V6_CATALOG.quirks.map((entry) => [entry.id, entry])),
    typing: new Map(V6_CATALOG.typing.map((entry) => [entry.id, entry])),
    blind: new Map(V6_CATALOG.blind.map((entry) => [entry.id, entry])),
    relation: new Map(V6_CATALOG.relation.map((entry) => [entry.id, entry])),
    value: new Map(V6_CATALOG.values.map((entry) => [entry.id, entry])),
};
export function validateSelections(input) {
    for (const key of ['identity', 'relation', 'stance', 'personality', 'voice', 'accent', 'blind', 'value']) {
        const id = input[key];
        if (id !== null && !MAPS[key].has(id))
            return { ok: false, error: `unknown-option:${key}:${id}` };
    }
    const axes = new Set();
    for (const id of input.traits) {
        const entry = MAPS.traits.get(id);
        if (entry === undefined)
            return { ok: false, error: `unknown-option:traits:${id}` };
        if (axes.has(entry.family))
            return { ok: false, error: `duplicate-axis:${entry.family}` };
        axes.add(entry.family);
    }
    if (input.quirks.length > 5)
        return { ok: false, error: `too-many:quirks:${input.quirks.length}` };
    for (const id of input.quirks) {
        if (!MAPS.quirks.has(id))
            return { ok: false, error: `unknown-option:quirks:${id}` };
    }
    for (const key of TYPING_KEYS) {
        const id = input.typing[key];
        if (id === null)
            continue;
        const entry = MAPS.typing.get(id);
        if (entry === undefined)
            return { ok: false, error: `unknown-option:typing:${id}` };
        if (entry.family !== key)
            return { ok: false, error: `typing-family:${key}:${id}` };
    }
    return { ok: true };
}
function oneLine(values) {
    return values.map((value) => value.trim()).filter((value) => value !== '').join('；');
}
function identityLines(entry) {
    const facts = [
        `我在意什么：${entry.focus}`,
        `我拿手什么：${entry.competence}`,
        `我不碰什么：${entry.limits}`,
        `我以什么身份说：${entry.authority}`,
    ].filter((line) => line !== '');
    return [
        `【角色】${entry.label}——${entry.summary}。`,
        ...facts,
        `看得见的做法：${oneLine(entry.behaviors)}。`,
        `别演成：${entry.antiPattern}。`,
    ].filter((line) => line !== '');
}
function personalityLines(entry) {
    return [
        `【第一反应】${entry.label}——${entry.motive}；怕的是${entry.fear}。`,
        `压力下：${entry.defense}。`,
        `做决定：${entry.decision}。`,
        `起冲突：${entry.conflict}。`,
        `先注意：${entry.attention}。`,
        `可观察：${oneLine(entry.behaviors)}。`,
        `别演成：${entry.antiPattern}。`,
        `和相反的人接：${entry.bridge.replace(/。$/u, '')}。`,
    ].filter((line) => line !== '');
}
function traitLines(entries) {
    if (entries.length === 0)
        return [];
    const body = entries.map((entry) => `${entry.label}（${entry.behavior}；别过头：${entry.overuse}）`).join('；');
    return [`【旋钮】${body}。`];
}
function voiceLines(entry) {
    const facts = [
        `节奏：${entry.rhythm}`,
        `句长：${entry.sentenceLength}`,
        `词汇：${entry.vocabulary}`,
        `标点：${entry.punctuation}`,
        `称呼：${entry.address}`,
        `口头语：${entry.fillers}`,
        `禁忌：${entry.taboo}`,
    ].filter((line) => line !== '');
    return [`【说话】${entry.label}。`, ...facts];
}
function examplesOf(quirk, seed) {
    const list = quirk.examples.filter((item) => item.trim() !== '');
    if (list.length === 0)
        return [];
    const start = seed % list.length;
    const count = Math.min(2, list.length);
    const picked = [];
    for (let index = 0; index < count; index += 1) {
        const item = list[(start + index) % list.length];
        if (item !== undefined)
            picked.push(item);
    }
    return picked;
}
function quirkLines(entries, seed) {
    if (entries.length === 0)
        return [];
    return entries.map((entry) => {
        const examples = examplesOf(entry, seed);
        return `【口头禅 · ${entry.label}】${entry.usage}。什么时候用：${entry.trigger}。${examples.length === 0 ? '' : `常这么说：${examples.join(' / ')}`}`;
    });
}
function typingLines(typing) {
    const parts = [];
    for (const key of TYPING_KEYS) {
        const id = typing[key];
        if (id === null)
            continue;
        const entry = MAPS.typing.get(id);
        if (entry === undefined)
            continue;
        if (entry.family === 'emoji')
            parts.push(`${entry.label}（${entry.usage}）`);
        else
            parts.push(`${entry.label}（${entry.usage}；例：${entry.example}）`);
    }
    return parts.length === 0 ? [] : [`【打字】${parts.join('；')}。`];
}
function blindLines(entry) {
    return [`【雷点】${entry.label}：${entry.symptom}。怎么掰回来：${entry.correction}。`];
}
function relationLines(entry) {
    return [`【关系】${entry.label}：${entry.distance}；称呼${entry.address}。${entry.behavior}。边界：${entry.boundary}。`];
}
function valueLines(entry) {
    return [`【底线 · ${entry.label}】我认：${entry.must}；我不干：${entry.forbid}；两难时：${entry.tradeoff}。`];
}
function stableSeed(profile) {
    const ids = [
        profile.selections.identity ?? '',
        profile.selections.relation ?? '',
        profile.selections.stance ?? '',
        profile.selections.personality ?? '',
        ...profile.selections.traits,
        profile.selections.voice ?? '',
        profile.selections.accent ?? '',
        ...profile.selections.quirks,
        ...TYPING_KEYS.map((key) => profile.selections.typing[key] ?? ''),
        profile.selections.value ?? '',
        profile.selections.blind ?? '',
    ].join('|');
    let hash = 2166136261;
    for (let index = 0; index < ids.length; index += 1) {
        hash ^= ids.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}
function unknownIssue(key, id) {
    return { axis: key, id, reason: 'unknown-option' };
}
function conflictWarnings(identity, personality, traits, blind) {
    const warnings = [];
    const traitLabels = traits.map((entry) => entry.label);
    if (identity !== undefined) {
        for (const label of identity.incompatibleTraits) {
            if (traitLabels.includes(label))
                warnings.push(`${identity.label}与「${label}」可能互相拆台`);
        }
    }
    if (personality !== undefined) {
        for (const label of personality.incompatibleTraits) {
            if (traitLabels.includes(label))
                warnings.push(`${personality.label}与「${label}」可能互相拆台`);
        }
    }
    if (blind !== undefined && identity !== undefined && blind.suitableIdentities.length > 0) {
        if (!blind.suitableIdentities.includes(identity.id))
            warnings.push(`盲点「${blind.label}」和「${identity.label}」不太搭`);
    }
    if (blind !== undefined && personality !== undefined && blind.suitablePersonalities.length > 0) {
        if (!blind.suitablePersonalities.includes(personality.id))
            warnings.push(`盲点「${blind.label}」和「${personality.label}」不太搭`);
    }
    return warnings;
}
export function compilePersona(profile, context = 'owner', learnedTics = []) {
    const lines = [];
    const warnings = [];
    const issues = [];
    const selections = profile.selections;
    let selectedCount = 0;
    const identityId = selections.identity;
    const identity = identityId === null ? undefined : MAPS.identity.get(identityId);
    if (identityId !== null && identity === undefined)
        issues.push(unknownIssue('identity', identityId));
    if (identity !== undefined) {
        lines.push(...identityLines(identity));
        selectedCount += 1;
    }
    let relationSlot = false;
    const relationId = selections.relation;
    const relation = relationId === null ? undefined : MAPS.relation.get(relationId);
    if (relationId !== null && relation === undefined)
        issues.push(unknownIssue('relation', relationId));
    if (relation !== undefined && context === 'owner') {
        lines.push(...relationLines(relation));
        relationSlot = true;
    }
    const stanceId = selections.stance;
    const stance = stanceId === null ? undefined : MAPS.stance.get(stanceId);
    if (stanceId !== null && stance === undefined)
        issues.push(unknownIssue('stance', stanceId));
    if (stance !== undefined && context === 'owner') {
        lines.push(...stanceLines(stance));
        relationSlot = true;
    }
    if (relationSlot)
        selectedCount += 1;
    const personalityId = selections.personality;
    const personality = personalityId === null ? undefined : MAPS.personality.get(personalityId);
    if (personalityId !== null && personality === undefined)
        issues.push(unknownIssue('personality', personalityId));
    if (personality !== undefined) {
        lines.push(...personalityLines(personality));
        selectedCount += 1;
    }
    const traits = [];
    for (const id of selections.traits) {
        const entry = MAPS.traits.get(id);
        if (entry === undefined)
            issues.push(unknownIssue('traits', id));
        else
            traits.push(entry);
    }
    if (traits.length > 0) {
        lines.push(...traitLines(traits));
        selectedCount += 1;
    }
    let voiceSlot = false;
    const voiceId = selections.voice;
    const voice = voiceId === null ? undefined : MAPS.voice.get(voiceId);
    if (voiceId !== null && voice === undefined)
        issues.push(unknownIssue('voice', voiceId));
    if (voice !== undefined) {
        lines.push(...voiceLines(voice));
        voiceSlot = true;
    }
    const accentId = selections.accent;
    const accent = accentId === null ? undefined : MAPS.accent.get(accentId);
    if (accentId !== null && accent === undefined)
        issues.push(unknownIssue('accent', accentId));
    if (accent !== undefined) {
        lines.push(...accentLines(accent));
        voiceSlot = true;
    }
    if (voiceSlot)
        selectedCount += 1;
    const quirks = [];
    for (const id of selections.quirks) {
        const entry = MAPS.quirks.get(id);
        if (entry === undefined)
            issues.push(unknownIssue('quirks', id));
        else
            quirks.push(entry);
    }
    if (quirks.length > 0) {
        lines.push(...quirkLines(quirks, stableSeed(profile)));
        selectedCount += 1;
    }
    const learned = ticLine(learnedTics);
    if (learned !== '')
        lines.push(learned);
    const typing = typingLines(selections.typing);
    if (typing.length > 0) {
        lines.push(...typing);
        selectedCount += 1;
    }
    const expressions = expressionLines(selections.typing.emoji, voiceId);
    if (expressions.length > 0)
        lines.push(...expressions);
    for (const key of TYPING_KEYS) {
        const id = selections.typing[key];
        if (id !== null && !MAPS.typing.has(id))
            issues.push({ axis: 'typing', id, reason: 'unknown-option' });
    }
    const valueId = selections.value;
    const value = valueId === null ? undefined : MAPS.value.get(valueId);
    if (valueId !== null && value === undefined)
        issues.push(unknownIssue('value', valueId));
    if (value !== undefined) {
        lines.push(...valueLines(value));
        selectedCount += 1;
    }
    const blindId = selections.blind;
    const blind = blindId === null ? undefined : MAPS.blind.get(blindId);
    if (blindId !== null && blind === undefined)
        issues.push(unknownIssue('blind', blindId));
    if (blind !== undefined) {
        lines.push(...blindLines(blind));
        selectedCount += 1;
    }
    warnings.push(...conflictWarnings(identity, personality, traits, blind));
    return {
        text: lines.join('\n'),
        lines,
        warnings,
        issues,
        selectedCount,
    };
}
export function profileSettingLine(profile, context = 'owner', learnedTics = []) {
    return compilePersona(profile, context, learnedTics).text;
}
export function quirkExamplesOf(profile) {
    const examples = [];
    for (const id of profile.selections.quirks) {
        const entry = MAPS.quirks.get(id);
        if (entry === undefined)
            continue;
        examples.push(...entry.examples);
    }
    return examples.map((item) => item.trim()).filter((item) => item !== '');
}
function labelOf(key, id) {
    if (key === 'traits')
        return MAPS.traits.get(id)?.label ?? id;
    if (key === 'quirks')
        return MAPS.quirks.get(id)?.label ?? id;
    if (key === 'typing')
        return MAPS.typing.get(id)?.label ?? id;
    return MAPS[key].get(id)?.label ?? id;
}
export function profileCompositionLine(profile) {
    const s = profile.selections;
    const labels = [];
    let slots = 0;
    const addGroup = (group) => {
        if (!group.some(([, id]) => id !== null))
            return;
        slots += 1;
        for (const [key, id] of group)
            if (id !== null)
                labels.push(labelOf(key, id));
    };
    addGroup([['identity', s.identity]]);
    addGroup([['relation', s.relation], ['stance', s.stance]]);
    addGroup([['personality', s.personality]]);
    if (s.traits.length > 0) {
        labels.push(...s.traits.map((id) => labelOf('traits', id)));
        slots += 1;
    }
    addGroup([['voice', s.voice], ['accent', s.accent]]);
    if (s.quirks.length > 0) {
        labels.push(...s.quirks.map((id) => labelOf('quirks', id)));
        slots += 1;
    }
    const typing = TYPING_KEYS.map((key) => s.typing[key]).filter((id) => id !== null);
    if (typing.length > 0) {
        labels.push(...typing.map((id) => labelOf('typing', id)));
        slots += 1;
    }
    addGroup([['value', s.value]]);
    addGroup([['blind', s.blind]]);
    if (slots === 0)
        return '一样没选（只有名字和宪法底线）';
    return `${slots} 样：${labels.join('、')}`;
}
export function profileSummary(profile) {
    const selections = profile.selections;
    const AXIS_LABEL = {
        identity: '角色',
        relation: '关系',
        stance: '要法',
        personality: '第一反应',
        traits: '旋钮',
        voice: '说话',
        accent: '腔调',
        quirks: '口头禅',
        typing: '打字',
        value: '底线',
        blind: '雷点',
    };
    const lines = [
        `名字：${profile.name === '' ? '未设定' : profile.name} · 性别：${GENDER_LABEL[profile.gender]} · 年龄：${profile.age === null ? '未设定' : String(profile.age)}`,
    ];
    const singles = [
        ['identity', selections.identity],
        ['relation', selections.relation],
        ['stance', selections.stance],
        ['personality', selections.personality],
        ['voice', selections.voice],
        ['accent', selections.accent],
        ['value', selections.value],
        ['blind', selections.blind],
    ];
    for (const [key, id] of singles) {
        if (id !== null)
            lines.push(`${AXIS_LABEL[key]}：${labelOf(key, id)}`);
    }
    if (selections.traits.length > 0)
        lines.push(`${AXIS_LABEL.traits}：${selections.traits.map((id) => labelOf('traits', id)).join('、')}`);
    if (selections.quirks.length > 0)
        lines.push(`${AXIS_LABEL.quirks}：${selections.quirks.map((id) => labelOf('quirks', id)).join('、')}`);
    const typing = TYPING_KEYS.map((key) => selections.typing[key]).filter((id) => id !== null);
    if (typing.length > 0)
        lines.push(`${AXIS_LABEL.typing}：${typing.map((id) => labelOf('typing', id)).join('、')}`);
    lines.push(`硬要求：${profile.must === '' ? '（空）' : profile.must}`);
    lines.push(`禁止：${profile.forbid === '' ? '（空）' : profile.forbid}`);
    if (!hasSelection(selections))
        lines.push('人格：没选（只有名字和宪法底线）');
    return lines.join('\n');
}
