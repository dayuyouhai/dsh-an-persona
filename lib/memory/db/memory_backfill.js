import { applyRecordLayers, asString, CONVERSATION_GAP_MS, gapMs, MEMORY_LAYERS_META_KEY, MEMORY_LAYERS_VERSION, newConversationId, parseBody, rebuildEpisodes, recordTextOf, repairArtifactCounts, scopeOfRaw, } from './memory_layers.js';
export function backfillMemoryLayers(truth, layersDb = truth) {
    const savepoint = 'memory_layers_backfill';
    layersDb.exec(`SAVEPOINT ${savepoint}`);
    truth.exec(`SAVEPOINT ${savepoint}`);
    try {
        const lastChat = new Map();
        const conversations = new Map();
        const rows = truth
            .prepare('SELECT rid, kind, id, at, body, scope, person_id FROM records ORDER BY at ASC, rid ASC')
            .iterate();
        let count = 0;
        for (const row of rows) {
            count += 1;
            const rid = typeof row['rid'] === 'number' ? row['rid'] : Number(row['rid']);
            const kind = asString(row['kind']);
            const id = asString(row['id']);
            const at = asString(row['at']);
            const scope = scopeOfRaw(row['scope']);
            const body = parseBody(row['body']);
            const text = recordTextOf(kind, body);
            let conversationId;
            if (kind === 'chat') {
                const previous = lastChat.get(scope);
                const gap = previous === undefined ? Number.NaN : gapMs(previous.at, at);
                conversationId =
                    previous !== undefined &&
                        previous.conversationId !== '' &&
                        gap >= 0 &&
                        gap <= CONVERSATION_GAP_MS
                        ? previous.conversationId
                        : newConversationId(scope, at, rid);
                lastChat.set(scope, { at, conversationId });
                conversations.set(conversationId, scope);
            }
            applyRecordLayers(truth, {
                rid,
                kind,
                id,
                at,
                scope,
                personId: asString(row['person_id']) || null,
                text,
                conversationId,
                rebuildEpisode: false,
            }, layersDb);
        }
        for (const [conversationId, scope] of conversations) {
            rebuildEpisodes(layersDb, scope, conversationId);
        }
        repairArtifactCounts(truth);
        truth.exec(`RELEASE ${savepoint}`);
        layersDb.exec(`RELEASE ${savepoint}`);
        return count;
    }
    catch (error) {
        try {
            truth.exec(`ROLLBACK TO ${savepoint}`);
            truth.exec(`RELEASE ${savepoint}`);
        }
        catch {
        }
        try {
            layersDb.exec(`ROLLBACK TO ${savepoint}`);
            layersDb.exec(`RELEASE ${savepoint}`);
        }
        catch {
        }
        throw error;
    }
}
export function ensureMemoryLayers(truth, layersDb = truth) {
    const row = layersDb
        .prepare('SELECT value FROM meta WHERE key = ?')
        .get(MEMORY_LAYERS_META_KEY);
    if (typeof row?.value === 'string' && row.value === MEMORY_LAYERS_VERSION)
        return 0;
    const count = backfillMemoryLayers(truth, layersDb);
    layersDb.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(MEMORY_LAYERS_META_KEY, MEMORY_LAYERS_VERSION);
    return count;
}
