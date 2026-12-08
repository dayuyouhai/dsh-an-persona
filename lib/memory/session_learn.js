export const SESSION_LEARN_MAX = 3;
const QUERY_CHARS = 400;
const HISTORY_USER_TURNS = 2;
export function sessionLearnQuery(text, history = []) {
    const recent = history
        .filter((turn) => turn.role === 'user' && turn.text.trim() !== '')
        .slice(-HISTORY_USER_TURNS)
        .map((turn) => turn.text.trim());
    return [text.trim(), ...recent].filter((part) => part !== '').join(' ').slice(0, QUERY_CHARS);
}
function toItem(entry) {
    return {
        id: entry.id,
        title: entry.title,
        content: entry.content,
        ...(entry.insight === undefined ? {} : { insight: entry.insight }),
        ...(entry.idea === undefined ? {} : { idea: entry.idea }),
        ...(entry.usage === undefined ? {} : { usage: entry.usage }),
    };
}
export function createSessionLearn(deps) {
    return (input) => {
        const query = input.query.trim();
        if (query === '' || deps.knowledgeGet === undefined)
            return [];
        let hits;
        try {
            hits = deps.lookup({
                scope: 'learn',
                query,
                limit: SESSION_LEARN_MAX * 2,
                ...(input.vector === undefined ? {} : { vector: input.vector }),
            });
        }
        catch {
            return [];
        }
        const out = [];
        const seen = new Set();
        for (const hit of hits) {
            if (hit.kind !== 'learn' || hit.id === undefined || hit.id === '' || seen.has(hit.id))
                continue;
            const entry = deps.knowledgeGet?.(hit.id);
            if (entry === undefined)
                continue;
            if (out.some((item) => item.content === entry.content && item.title === entry.title))
                continue;
            seen.add(hit.id);
            out.push(toItem(entry));
            if (out.length >= SESSION_LEARN_MAX)
                break;
        }
        return out;
    };
}
