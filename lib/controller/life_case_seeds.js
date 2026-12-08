function short(text, max = 80) {
    const flat = text.replace(/\s+/gu, ' ').trim();
    return flat.length <= max ? flat : `${flat.slice(0, max)}…`;
}
export function selectLifeCaseCandidates(state, sources) {
    const candidates = [];
    const eligible = [];
    const scanned = [];
    const refs = new Set();
    const texts = new Set();
    const scan = (ref) => {
        if (ref === '' || scanned.includes(ref))
            return;
        scanned.push(ref);
    };
    const allow = (candidate) => {
        if (candidate.ref === '' || refs.has(candidate.ref))
            return;
        const key = candidate.text.replace(/\s+/gu, '').toLowerCase();
        if (key === '')
            return;
        refs.add(candidate.ref);
        eligible.push(candidate.ref);
        if (!texts.has(key)) {
            texts.add(key);
            candidates.push(candidate);
        }
    };
    const queue = sources.queue(state);
    for (const item of queue)
        scan(`queue:${item.id}`);
    for (const item of queue.slice(0, 6)) {
        allow({ ref: `queue:${item.id}`, source: 'queue', text: short(item.text), at: item.at, priority: 1 });
    }
    return { candidates, eligible, scanned };
}
