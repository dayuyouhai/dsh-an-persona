import { OWNER_SCOPE } from '../core/scope.js';
function hasLabel(labels, id) {
    return labels instanceof Set ? labels.has(id) : labels.has(id);
}
function verdictOf(labels, id) {
    return labels instanceof Set ? undefined : labels.get(id);
}
function stableHash(value) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < value.length; i += 1) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
}
function shuffled(options, sampleId, salt) {
    return options.slice().sort((left, right) => {
        const leftKey = `${stableHash(`${sampleId}:${salt}:${left.key}`)}:${left.key}`;
        const rightKey = `${stableHash(`${sampleId}:${salt}:${right.key}`)}:${right.key}`;
        return leftKey.localeCompare(rightKey);
    });
}
function validOptions(sample) {
    const options = [];
    for (const item of sample.options) {
        if (typeof item.key !== 'string' || item.key.trim() === '')
            continue;
        if (typeof item.text !== 'string' || item.text.trim() === '')
            continue;
        const role = item.role === 'user' || item.role === 'persona' ? item.role : 'unknown';
        options.push({ key: item.key, text: item.text, at: typeof item.at === 'string' ? item.at : '', role });
        if (options.length >= 5)
            break;
    }
    return options.length < 2 ? [] : options;
}
export function buildCalibrationQuestions(samples, labels) {
    const questions = [];
    for (const sample of samples) {
        if (sample.scope !== OWNER_SCOPE)
            continue;
        const options = validOptions(sample);
        if (options.length === 0)
            continue;
        const origin = sample.origin === 'backfill' ? 'backfill' : 'live';
        const aid = `a:${sample.id}`;
        if (!hasLabel(labels, aid)) {
            questions.push({
                id: aid, kind: 'A', query: sample.query, queryAt: sample.at, queryHash: sample.queryHash, origin,
                options: shuffled(options, sample.id, 'a'),
            });
        }
        if (hasLabel(labels, aid) && verdictOf(labels, aid) === 'none')
            continue;
        const first = options[0];
        const second = options[1];
        if (first === undefined || second === undefined)
            continue;
        const bid = `b:${sample.id}:${first.key}:${second.key}`;
        if (!hasLabel(labels, bid)) {
            questions.push({
                id: bid, kind: 'B', query: sample.query, queryAt: sample.at, queryHash: sample.queryHash, origin,
                options: shuffled([first, second], sample.id, 'b'),
            });
        }
    }
    return questions;
}
