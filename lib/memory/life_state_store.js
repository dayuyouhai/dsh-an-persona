import { LEDGER_KEYS } from './db/ledger.js';
import { emptyLifeFrame, normalizeLifeFrame } from '../core/life_state.js';
export function createLifeStateStore(ledger) {
    const problems = [];
    const read = () => {
        const raw = ledger.read(LEDGER_KEYS.lifeState);
        const frame = normalizeLifeFrame(raw);
        if (raw !== undefined && frame === undefined) {
            problems.push('生活状态 frame 版本或形状不认识；未覆盖，等内容主人处理');
            return undefined;
        }
        return frame;
    };
    return {
        read,
        update(work) {
            const result = ledger.update(LEDGER_KEYS.lifeState, (raw) => {
                const current = raw === undefined ? emptyLifeFrame() : normalizeLifeFrame(raw);
                if (current === undefined)
                    throw new Error('生活状态 frame 版本或形状不认识，拒绝覆盖');
                return work(current);
            });
            return result === undefined ? undefined : normalizeLifeFrame(result);
        },
        problems() {
            return [...problems, ...ledger.problems()];
        },
    };
}
