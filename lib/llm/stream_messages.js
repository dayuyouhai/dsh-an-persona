function decode(raw) {
    try {
        return JSON.parse(`"${raw}"`);
    }
    catch {
        return undefined;
    }
}
export function createMessageScanner() {
    let buffer = '';
    let cursor = 0;
    let arrayStart = -1;
    let quoteAt = -1;
    let escaped = false;
    let closed = false;
    let actionSeen = false;
    let speak = false;
    const pending = [];
    const scanAction = () => {
        if (actionSeen)
            return;
        const matched = /"action"\s*:\s*"(silent|speak|lookup)"/u.exec(buffer);
        if (matched === null)
            return;
        actionSeen = true;
        speak = matched[1] !== 'silent';
    };
    const findArray = () => {
        if (arrayStart >= 0)
            return;
        const matched = /"messages"\s*:\s*\[/u.exec(buffer);
        if (matched === null)
            return;
        arrayStart = matched.index + matched[0].length;
        cursor = arrayStart;
    };
    const scan = () => {
        if (arrayStart < 0)
            return;
        while (!closed && cursor < buffer.length) {
            const ch = buffer[cursor];
            if (quoteAt < 0) {
                if (ch === ']') {
                    closed = true;
                    return;
                }
                if (ch === '"') {
                    quoteAt = cursor + 1;
                    escaped = false;
                }
                cursor += 1;
                continue;
            }
            if (escaped) {
                escaped = false;
                cursor += 1;
                continue;
            }
            if (ch === '\\') {
                escaped = true;
                cursor += 1;
                continue;
            }
            if (ch === '"') {
                const text = decode(buffer.slice(quoteAt, cursor));
                quoteAt = -1;
                cursor += 1;
                if (text !== undefined && text.trim() !== '')
                    pending.push(text);
                continue;
            }
            cursor += 1;
        }
    };
    const flush = () => {
        if (!speak)
            return [];
        return pending.splice(0, pending.length);
    };
    return {
        speaking: () => speak,
        push(chunk) {
            if (chunk === '')
                return [];
            buffer += chunk;
            scanAction();
            findArray();
            scan();
            return flush();
        },
    };
}
