function text(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed.slice(0, max);
}
export function parseLearnIntent(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const source = raw['source'];
    if (source !== 'attachment' && source !== 'url' && source !== 'text')
        return undefined;
    let intent = { source };
    if (source === 'url') {
        const url = text(raw['url'], 2000);
        if (url === undefined || !/^https?:\/\/\S+$/iu.test(url))
            return undefined;
        intent.url = url;
    }
    if (source === 'text') {
        const content = text(raw['text'], 4000);
        if (content === undefined)
            return undefined;
        intent.text = content;
    }
    const record = raw;
    const focus = text(record['focus'], 200);
    if (focus !== undefined)
        intent.focus = focus;
    if (record['target'] === 'tic') {
        intent.target = 'tic';
        const voice = text(record['voice'], 40);
        if (voice !== undefined)
            intent.voice = voice;
    }
    const whichRaw = record['which'];
    if (typeof whichRaw === 'number' && Number.isFinite(whichRaw)) {
        intent.which = Math.max(1, Math.min(9, Math.round(whichRaw)));
    }
    return intent;
}
