import { dispositionEffect } from '../memory/disposition.js';
import { nowLine } from '../core/time.js';
import { scopeKind } from '../core/scope.js';
const MOOD_TTL_HOURS = 6;
const THOUGHT_TTL_HOURS = 24;
function fresh(record, hours, now) {
    if (record === undefined)
        return false;
    const at = Date.parse(record.at);
    if (Number.isNaN(at))
        return true;
    return now - at <= hours * 3_600_000;
}
function dispositionDirectiveLines(effect) {
    const lines = [];
    if (effect.warmth === 'hold')
        lines.push('先接住情绪，再说事。');
    else if (effect.warmth === 'soft')
        lines.push('先应一句，再给判断。');
    else
        lines.push('别绕，直接给判断。');
    if (effect.askMax === 0)
        lines.push('这轮少打听，先答完再说。');
    else if (effect.askMax === 1)
        lines.push('想问就问一句，问完就收。');
    else if (effect.askMax === 2)
        lines.push('想问就问，最多两句。');
    else
        lines.push('想知道的就问，别憋着。');
    return lines;
}
function moodLine(current, now) {
    const record = current['mood'];
    if (!fresh(record, MOOD_TTL_HOURS, now))
        return '';
    const value = typeof record?.value === 'string' ? record.value.trim() : '';
    return value === '' ? '' : `此刻状态：${value}。`;
}
function thoughtLine(current, now) {
    const record = current['thought'];
    if (!fresh(record, THOUGHT_TTL_HOURS, now))
        return '';
    const value = typeof record?.value === 'string' ? record.value.trim() : '';
    if (value === '')
        return '';
    const moodText = typeof current['mood']?.value === 'string' ? current['mood'].value.trim() : '';
    if (value === moodText)
        return '';
    return `我心里想的：${value}。`;
}
function ownLine(current, now) {
    const record = current['own'];
    if (!fresh(record, THOUGHT_TTL_HOURS, now))
        return '';
    const value = typeof record?.value === 'string' ? record.value.trim() : '';
    if (value === '')
        return '';
    const thoughtText = typeof current['thought']?.value === 'string' ? current['thought'].value.trim() : '';
    if (value === thoughtText)
        return '';
    return `我在琢磨：${value}。`;
}
function relationLine(current) {
    const record = current['relation'];
    const value = typeof record?.value === 'string' ? record.value.trim() : '';
    return value === '' ? '' : `我跟他的关系：${value}。`;
}
const STATE_LINE_LIMIT = 3;
const STATE_PRIORITY = ['mood', 'thought', 'own', 'tic', 'relation'];
const STATE_DISPLAY_ORDER = ['mood', 'thought', 'own', 'relation', 'tic'];
export function registerDynamicsContext(ctx, text, note) {
    try {
        ctx.systemPrompt.context({ name: 'dsh-persona.dynamics', order: 120, text });
    }
    catch (error) {
        note(`context:${error instanceof Error ? error.message : String(error)}`);
    }
}
export function createDynamics(deps) {
    return (inner = false) => {
        const now = deps.now?.() ?? Date.now();
        if (deps.includeState?.() === false)
            return nowLine(now);
        const current = deps.subjective.current();
        const effect = dispositionEffect(deps.disposition());
        const stateCandidates = [
            { kind: 'mood', text: moodLine(current, now) },
            ...(inner
                ? [
                    { kind: 'thought', text: thoughtLine(current, now) },
                    { kind: 'own', text: ownLine(current, now) },
                ]
                : []),
            { kind: 'relation', text: relationLine(current) },
            { kind: 'tic', text: deps.voice?.() ?? '' },
        ].filter((item) => item.text !== '');
        const priorityOf = (kind) => STATE_PRIORITY.indexOf(kind);
        const displayOf = (kind) => STATE_DISPLAY_ORDER.indexOf(kind);
        const kept = stateCandidates
            .slice()
            .sort((a, b) => priorityOf(a.kind) - priorityOf(b.kind))
            .slice(0, STATE_LINE_LIMIT)
            .sort((a, b) => displayOf(a.kind) - displayOf(b.kind));
        return [
            nowLine(now, deps.weather?.(), deps.sky?.()),
            ...dispositionDirectiveLines(effect),
            ...kept.map((item) => item.text),
        ].filter((line) => line !== '').join('\n');
    };
}
export function createMinimalDynamics(deps) {
    return createDynamics({ ...deps, includeState: () => false });
}
export function createBriefByScope(full, minimal) {
    return (scope, inner) => scopeKind(scope) === 'owner' ? full(inner) : minimal(inner);
}
