import { MAX_TEXT_CHARS, isTextFile, toStoredAttachment, } from '../core/attachment.js';
function normalizeMime(raw) {
    const mime = raw.trim().toLowerCase();
    if (mime === 'image/jpg' || mime === 'image/pjpeg' || mime === 'image/jpe')
        return 'image/jpeg';
    if (mime === 'image/x-png')
        return 'image/png';
    return mime === '' ? 'application/octet-stream' : mime;
}
export function createPlatformMediaIngest(deps) {
    return async (media) => {
        const mime = normalizeMime(media.mime);
        let file;
        try {
            file = await deps.files.put({ bytes: media.bytes, name: media.name, mime });
            if (media.context !== undefined && media.context.trim() !== '') {
                deps.files.annotate(file.id, { context: media.context.trim() });
            }
        }
        catch (error) {
            deps.note?.(`platform-media:store:${error instanceof Error ? error.message : String(error)}`);
            return undefined;
        }
        const stored = toStoredAttachment(file);
        let prompt;
        if (mime.startsWith('image/')) {
            const image = {
                kind: 'image',
                mime,
                name: media.name,
                dataUrl: `data:${mime};base64,${Buffer.from(media.bytes).toString('base64')}`,
            };
            try {
                const admitted = await deps.admitImages([image]);
                if (admitted.ok && admitted.value[0] !== undefined) {
                    prompt = { kind: 'image', name: media.name, ref: admitted.value[0] };
                }
                else if (!admitted.ok) {
                    deps.note?.(`platform-media:admit:${admitted.code}`);
                }
            }
            catch (error) {
                deps.note?.(`platform-media:admit:${error instanceof Error ? error.message : String(error)}`);
            }
        }
        else if (isTextFile(media.name, mime)) {
            try {
                const text = new TextDecoder('utf-8', { fatal: true }).decode(media.bytes).slice(0, MAX_TEXT_CHARS);
                if (text.trim() !== '')
                    prompt = { kind: 'text', name: media.name, text };
            }
            catch {
            }
        }
        return { stored, file, ...(prompt === undefined ? {} : { prompt }) };
    };
}
