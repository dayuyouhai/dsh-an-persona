import { block } from '../llm/prompt_blocks.js';
const RELATABLE = new Set(['pattern', 'behavior', 'habit', 'preference']);
const MAX_GROUP = 5;
const MAX_WHY = 80;
export const RECONCILE_SYSTEM = [
    '你是我（人格记忆的整理者）。任务不是重新评价对方，而是找出我记重了的判断：同一件事被写成了两条。',
    '只有「换了个说法」或「一条比另一条说得更全」才算同一件事；同类、相关、因果、程度不同，都不算。',
    '宁可漏并，不许把两件事并成一件——并错了我就再也分不清它们的区别。',
    '只输出 JSON，不解释。',
].join('\n');
export function reconcileUser(items) {
    const list = items.map((item, index) => `${index + 1}. [${item.kind}] ${item.text}`).join('\n');
    return [
        '【我现在的判断】',
        list,
        '',
        '把说的是同一件事的编号合成一组。输出：',
        '{"same":[{"ids":[1,4],"why":"两句都在说对方……"}]}',
        '没有就输出 {"same":[]}。每组 2–5 条，同一条编号只能出现一次。',
    ].join('\n');
}
function objectOf(raw) {
    const start = raw.indexOf('{');
    if (start < 0)
        return undefined;
    let depth = 0;
    for (let index = start; index < raw.length; index += 1) {
        const char = raw[index];
        if (char === '{')
            depth += 1;
        else if (char === '}') {
            depth -= 1;
            if (depth === 0) {
                try {
                    const value = JSON.parse(raw.slice(start, index + 1));
                    return typeof value === 'object' && value !== null ? value : undefined;
                }
                catch {
                    return undefined;
                }
            }
        }
    }
    return undefined;
}
function idsOf(value, size) {
    if (!Array.isArray(value))
        return undefined;
    const ids = [];
    for (const entry of value) {
        const id = typeof entry === 'number'
            ? entry
            : typeof entry === 'string' && /^\d+$/.test(entry.trim())
                ? Number(entry.trim())
                : Number.NaN;
        if (!Number.isInteger(id) || id < 1 || id > size || ids.includes(id))
            return undefined;
        ids.push(id);
    }
    return ids.length === 0 ? undefined : ids;
}
export function parseSameGroups(raw, size) {
    const parsed = objectOf(raw);
    const rows = parsed?.['same'];
    if (!Array.isArray(rows))
        return [];
    const out = [];
    const used = new Set();
    for (const row of rows) {
        if (typeof row !== 'object' || row === null)
            continue;
        const record = row;
        const ids = idsOf(record['ids'], size);
        const why = typeof record['why'] === 'string' ? record['why'].trim().slice(0, MAX_WHY) : '';
        if (ids === undefined || ids.length < 2 || ids.length > MAX_GROUP || why === '')
            continue;
        if (ids.some((id) => used.has(id)))
            continue;
        for (const id of ids)
            used.add(id);
        out.push({ ids, why });
    }
    return out;
}
export function planMerges(groups, items) {
    const plans = [];
    for (const group of groups) {
        const members = group.ids.map((id) => items[id - 1]).filter((item) => item !== undefined);
        if (members.length !== group.ids.length || members.length < 2)
            continue;
        if (!members.every((item) => RELATABLE.has(item.kind)))
            continue;
        const sorted = [...members].sort((left, right) => right.hits - left.hits || left.firstAt.localeCompare(right.firstAt) || left.id.localeCompare(right.id));
        const keep = sorted[0];
        if (keep === undefined)
            continue;
        plans.push({ keepId: keep.id, mergeIds: sorted.slice(1).map((item) => item.id), why: group.why });
    }
    return plans;
}
export async function reconcileJudgments(deps) {
    const items = deps.items.slice(0, 60);
    let raw = '';
    try {
        const result = await deps.infer.run({
            purpose: 'reconcile',
            systemBlocks: [block('reconcile.system', RECONCILE_SYSTEM)],
            blocks: [block('reconcile.items', reconcileUser(items))],
            temperature: 0,
        });
        if (!result.ok)
            return { plans: [], reason: result.reason };
        raw = result.text;
    }
    catch (error) {
        return { plans: [], raw, reason: `error:${error instanceof Error ? error.message : String(error)}` };
    }
    const groups = parseSameGroups(raw, items.length);
    return {
        plans: planMerges(groups, items),
        raw,
        ...(groups.length === 0 ? { reason: 'nothing-same' } : {}),
    };
}
