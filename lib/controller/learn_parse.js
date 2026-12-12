function jsonSlice(raw) {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    return start === -1 || end <= start ? undefined : raw.slice(start, end + 1);
}
function flat(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const text = value.replace(/\s+/gu, ' ').trim();
    return text === '' ? undefined : text.slice(0, max);
}
function tagsOf(value) {
    if (!Array.isArray(value))
        return [];
    return value
        .map((item) => flat(item, 12))
        .filter((item) => item !== undefined)
        .slice(0, 4);
}
function skipKindOf(value, why) {
    if (value === 'no-new' || value === 'low-value' || value === 'off-topic' || value === 'no-source' || value === 'other') {
        return value;
    }
    if (/0\s*条来源|没有来源|无来源|搜不到|没有可用.*搜索|没有联网搜索/u.test(why))
        return 'no-source';
    if (/没有新|无新|重复|已知|早就知道/u.test(why))
        return 'no-new';
    if (/价值|空泛|广告|寒暄|废话|不值得/u.test(why))
        return 'low-value';
    if (/无关|跑题|离题|不是同一/u.test(why))
        return 'off-topic';
    return 'other';
}
function looseSkip(slice) {
    if (!/["']?skip["']?\s*:\s*true/u.test(slice))
        return undefined;
    const tail = slice.match(/["']?why["']?\s*:\s*["']([\s\S]*)$/u)?.[1] ?? '';
    const why = tail.replace(/["'}\s]+$/u, '').replace(/\s+/gu, ' ').trim();
    const text = why === '' ? '这份材料没有可迁移的价值' : why.slice(0, 120);
    return { skipKind: skipKindOf(undefined, text), why: text };
}
export function parseDistilled(raw) {
    const slice = jsonSlice(raw);
    if (slice === undefined)
        return { kind: 'bad', message: '输出里没有 JSON 对象' };
    let data;
    try {
        data = JSON.parse(slice);
    }
    catch {
        const loose = looseSkip(slice);
        if (loose !== undefined)
            return { kind: 'skip', skipKind: loose.skipKind, why: loose.why };
        return { kind: 'bad', message: '模型输出不是合法 JSON（引号或换行未转义）' };
    }
    if (typeof data !== 'object' || data === null)
        return { kind: 'bad', message: '输出不是对象' };
    const record = data;
    if (record['skip'] === true) {
        const why = flat(record['why'], 120) ?? '这份材料没有可迁移的价值';
        return { kind: 'skip', skipKind: skipKindOf(record['kind'] ?? record['skipKind'], why), why };
    }
    const title = flat(record['title'], 60);
    const content = flat(record['content'], 800);
    if (title === undefined || content === undefined) {
        return { kind: 'bad', message: '缺 title 或 content' };
    }
    const insight = flat(record['insight'], 400);
    const idea = flat(record['idea'], 400);
    const usage = flat(record['usage'], 400);
    return {
        kind: 'keep',
        draft: {
            title,
            content,
            ...(insight === undefined ? {} : { insight }),
            ...(idea === undefined ? {} : { idea }),
            ...(usage === undefined ? {} : { usage }),
            tags: tagsOf(record['tags']),
        },
    };
}
