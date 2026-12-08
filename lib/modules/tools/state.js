const MAX_RENDER_CHARS = 1200;
function mindCount(records) {
    if (records === undefined)
        return 0;
    try {
        const rows = records.query('SELECT count(*) AS c FROM mind');
        const value = rows[0]?.c;
        return typeof value === 'number' ? value : 0;
    }
    catch {
        return 0;
    }
}
function buildSnapshot(deps) {
    const stats = deps.tracer.stats();
    const records = deps.records;
    const db = records?.stats();
    return {
        plugin: { name: 'dsh-an-persona', version: deps.version, stage: 'P0' },
        persona: {
            active: deps.active,
            stateVersion: deps.stateVersion(),
            profile: deps.profile(),
        },
        trace: {
            level: stats.level,
            size: stats.size,
            capacity: stats.capacity,
            dropped: stats.dropped,
            total: stats.total,
        },
        loop: deps.loop(),
        storage: {
            dataDir: deps.dataDir,
            dbBytes: db?.bytes ?? 0,
            counts: {
                chat: records?.count('chat') ?? 0,
                objective: records?.count('objective') ?? 0,
                subjective: records?.count('subjective') ?? 0,
                event: records?.count('event') ?? 0,
                mind: mindCount(records),
            },
        },
        config: { schemaLoaded: deps.schemaLoaded },
    };
}
export function createGetStateTool(deps) {
    return {
        name: 'persona_get_state',
        description: '读取人格插件的当前状态快照（只读）。何时用：需要知道人格是否激活、记忆存了多少、调试环缓冲区状态时。何时不用：想检索具体记忆内容请走聊天面的 lookup（输出 action:"lookup"）或 /persona recall 命令；想改人格请走 /persona set / evolve 或面板。',
        parameters: {
            type: 'object',
            properties: {},
            additionalProperties: false,
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    plugin: { type: 'object' },
                    persona: { type: 'object' },
                    trace: { type: 'object' },
                    loop: { type: 'object' },
                    storage: { type: 'object' },
                    config: { type: 'object' },
                },
                required: ['plugin', 'persona', 'trace', 'loop', 'storage', 'config'],
                additionalProperties: false,
            },
            render(_args, value) {
                const text = JSON.stringify(value, null, 2);
                if (text.length <= MAX_RENDER_CHARS)
                    return [{ type: 'text', text }];
                const kept = text.slice(0, MAX_RENDER_CHARS);
                return [{
                        type: 'text',
                        text: `${kept}\n…（已截断，原长 ${text.length} 字符；需要全量请看调试面板）`,
                    }];
            },
        },
        async execute() {
            return buildSnapshot(deps);
        },
    };
}
