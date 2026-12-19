import { mindKeywords } from '../memory/mind_keywords.js';
import { draftViews, todoViews } from '../memory/people_todo_view.js';
import { DAILY_DIARY_PAGE } from '../memory/daily_diary.js';
import { DAY_SUMMARY_PAGE } from '../memory/day_summary.js';
import { SESSION_SUMMARY_PAGE } from '../memory/session_summary.js';
import { OWNER_SCOPE } from '../core/scope.js';
export const MEMORY_CHAT_PAGE = 20;
const THINK_LOOKBACK_MS = 60_000;
const LEGACY_THINK_MS = 10_000;
const LEGACY_PREFIX = '（历史记录：这一轮只存到最后一轮思考）\n\n';
function thoughtsByTurn(reasoning, rows) {
    if (reasoning === undefined)
        return new Map();
    const first = rows[0];
    if (first === undefined)
        return new Map();
    const turns = new Set();
    const legacy = [];
    for (const row of rows) {
        if (row.kind !== 'action-taken')
            continue;
        const turnId = row.meta?.turnId;
        if (typeof turnId === 'string' && turnId !== '')
            turns.add(turnId);
        else
            legacy.push(row);
    }
    if (turns.size === 0 && legacy.length === 0)
        return new Map();
    const oldestAt = rows.reduce((min, row) => (row.at < min ? row.at : min), first.at);
    const newestAt = rows.reduce((max, row) => (row.at > max ? row.at : max), first.at);
    const earliest = Date.parse(oldestAt);
    const latest = Date.parse(newestAt);
    const since = Number.isNaN(earliest) ? undefined : new Date(earliest - THINK_LOOKBACK_MS).toISOString();
    const until = Number.isNaN(latest) ? undefined : new Date(latest + THINK_LOOKBACK_MS).toISOString();
    const entries = reasoning.rows({
        limit: 500,
        ...(since === undefined ? {} : { since }),
        ...(until === undefined ? {} : { until }),
    });
    const out = new Map();
    for (const entry of entries) {
        if (entry.turnId === undefined || !turns.has(entry.turnId))
            continue;
        const existing = out.get(entry.turnId);
        out.set(entry.turnId, existing === undefined ? entry.text : `${existing}\n\n${entry.text}`);
    }
    for (const row of legacy) {
        const actionAt = Date.parse(row.at);
        if (Number.isNaN(actionAt))
            continue;
        let bestText;
        let bestAt = -Infinity;
        for (const entry of entries) {
            if (entry.turnId !== undefined || entry.trigger !== row.source)
                continue;
            const at = Date.parse(entry.at);
            if (Number.isNaN(at) || at > actionAt || actionAt - at > LEGACY_THINK_MS)
                continue;
            if (at > bestAt) {
                bestAt = at;
                bestText = entry.text;
            }
        }
        if (bestText !== undefined)
            out.set(row.id, `${LEGACY_PREFIX}${bestText}`);
    }
    return out;
}
export function memorySnapshot(deps, chatPage = 0, diaryPage = 0, sessionPage = 0, dayPage = 0) {
    const total = deps.objective.count();
    const lastPage = Math.max(0, Math.ceil(total / MEMORY_CHAT_PAGE) - 1);
    const page = Math.min(Math.max(0, Math.floor(chatPage)), lastPage);
    const recent = deps.objective.readPage(page * MEMORY_CHAT_PAGE, MEMORY_CHAT_PAGE);
    const thoughts = thoughtsByTurn(deps.reasoning, recent);
    const diaryTotal = deps.diary?.count() ?? 0;
    const diaryLastPage = Math.max(0, Math.ceil(diaryTotal / DAILY_DIARY_PAGE) - 1);
    const diaryCurrent = Math.min(Math.max(0, Math.floor(diaryPage)), diaryLastPage);
    const dayPageData = deps.day?.page(DAY_SUMMARY_PAGE, Math.max(0, Math.floor(dayPage)) * DAY_SUMMARY_PAGE)
        ?? { rows: [], total: 0 };
    const dayTotal = dayPageData.total;
    const dayLastPage = Math.max(0, Math.ceil(dayTotal / DAY_SUMMARY_PAGE) - 1);
    const dayCurrent = Math.min(Math.max(0, Math.floor(dayPage)), dayLastPage);
    const daySections = dayCurrent === Math.max(0, Math.floor(dayPage))
        ? dayPageData
        : deps.day?.page(DAY_SUMMARY_PAGE, dayCurrent * DAY_SUMMARY_PAGE) ?? { rows: [], total: dayTotal };
    const sessionTotal = deps.session?.count() ?? 0;
    const sessionLastPage = Math.max(0, Math.ceil(sessionTotal / SESSION_SUMMARY_PAGE) - 1);
    const sessionCurrent = Math.min(Math.max(0, Math.floor(sessionPage)), sessionLastPage);
    return {
        objective: total,
        subjective: deps.subjective.keyCount(),
        recent: recent.map((row) => {
            const turnId = row.meta?.turnId;
            const think = typeof turnId === 'string' && turnId !== '' ? thoughts.get(turnId) : thoughts.get(row.id);
            return think === undefined ? row : { ...row, think };
        }),
        recentPage: page,
        recentTotal: total,
        recentLimit: MEMORY_CHAT_PAGE,
        subjectiveCurrent: Object.values(deps.subjective.current())
            .slice(0, 20)
            .map((record) => ({
            key: record.key,
            value: record.value,
            at: record.at,
        })),
        mind: deps.mind.snapshot(),
        ...(deps.mindStatus === undefined ? {} : { mindStatus: deps.mindStatus() }),
        todos: todoViews(deps.people.ownerCard().impressions),
        drafts: draftViews(deps.drafts?.() ?? [], deps.people.ownerCard().impressions),
        aliases: deps.aliases?.all() ?? [],
        diary: deps.diary?.list(DAILY_DIARY_PAGE, diaryCurrent * DAILY_DIARY_PAGE) ?? [],
        diaryDraft: deps.diary?.latestDraft() ?? null,
        diaryPage: diaryCurrent,
        diaryTotal,
        diaryLimit: DAILY_DIARY_PAGE,
        daySections: daySections.rows,
        dayPage: dayCurrent,
        dayTotal,
        dayLimit: DAY_SUMMARY_PAGE,
        sessions: deps.session?.list(SESSION_SUMMARY_PAGE, sessionCurrent * SESSION_SUMMARY_PAGE) ?? [],
        sessionPage: sessionCurrent,
        sessionTotal,
        sessionLimit: SESSION_SUMMARY_PAGE,
        live: deps.liveSession?.get(OWNER_SCOPE) ?? null,
    };
}
export function createMindRecall(deps) {
    return (entry) => {
        const words = mindKeywords(`${entry.text} ${entry.why}`).slice(0, 2);
        const lines = [];
        for (const scope of ['chat', 'events', 'mind']) {
            for (const word of words) {
                for (const hit of deps.lookup({ scope, query: word, limit: 2 })) {
                    const line = hit.text;
                    if (line.startsWith('（') || lines.includes(line))
                        continue;
                    lines.push(line);
                    if (lines.length >= 2)
                        return lines;
                }
            }
        }
        return lines;
    };
}
