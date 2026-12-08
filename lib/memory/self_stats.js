import { localDateKey } from '../core/time.js';
const TODAY_SCAN = 500;
export function createSelfStats(deps) {
    const now = deps.now ?? Date.now;
    return () => {
        const at = now();
        const today = localDateKey(at);
        const learned = deps.knowledge.list(TODAY_SCAN);
        const entries = deps.mind.all();
        return {
            knowledgeTotal: deps.knowledge.count(),
            knowledgeToday: learned.filter((entry) => localDateKey(entry.at) === today).length,
            diaryTotal: deps.diary.count(),
            thoughtTotal: entries.filter((entry) => entry.kind !== 'imagine').length,
            imagineTotal: entries.filter((entry) => entry.kind === 'imagine').length,
        };
    };
}
