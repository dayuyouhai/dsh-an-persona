import { MAX_TEXT_CHARS, isTextFile, } from '../core/attachment.js';
const MAX_PICKUP_ROWS = 2;
function dataUrlOf(bytes, mime) {
    return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
}
function decodeText(bytes) {
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes).slice(0, MAX_TEXT_CHARS);
    }
    catch {
        return undefined;
    }
}
export function createAttachmentPickupFromRuntime(runtime) {
    return createAttachmentPickup({
        files: runtime.files,
        admit: runtime.llm.admitImages,
        enabled: () => runtime.vision.current().send.fetchOriginal,
    });
}
export function createAttachmentPickup(deps) {
    return async (rows) => {
        if (deps.enabled() !== true)
            return [];
        const out = [];
        for (const row of rows.slice(0, MAX_PICKUP_ROWS)) {
            const isImage = row.mime.startsWith('image/');
            if (!isImage && !isTextFile(row.name, row.mime))
                continue;
            const bytes = await deps.files.read(row.id);
            if (bytes === undefined)
                continue;
            if (isImage) {
                try {
                    const image = {
                        kind: 'image',
                        mime: row.mime,
                        name: row.name,
                        dataUrl: dataUrlOf(bytes, row.mime),
                    };
                    const admitted = await deps.admit([image]);
                    const ref = admitted.ok ? admitted.value[0] : undefined;
                    if (ref !== undefined)
                        out.push({ kind: 'image', name: row.name, ref });
                }
                catch {
                }
                continue;
            }
            if (!isTextFile(row.name, row.mime))
                continue;
            const text = decodeText(bytes);
            if (text !== undefined && text.trim() !== '')
                out.push({ kind: 'text', name: row.name, text });
        }
        return out;
    };
}
