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
function integerOf(value) {
    if (typeof value === 'number' && Number.isInteger(value))
        return value;
    if (typeof value === 'string' && /^\d+$/u.test(value.trim()))
        return Number(value.trim());
    return undefined;
}
function sourceIdsOf(value, sourceCount) {
    if (!Array.isArray(value) || value.length === 0 || sourceCount < 1)
        return undefined;
    const ids = [];
    for (const item of value) {
        const id = integerOf(item);
        if (id === undefined || id < 1 || id > sourceCount)
            return undefined;
        if (!ids.includes(id))
            ids.push(id);
    }
    return ids.length === 0 ? undefined : ids;
}
function claimsOf(value, sourceCount) {
    if (!Array.isArray(value) || value.length === 0 || value.length > 12)
        return undefined;
    const claims = [];
    for (const item of value) {
        if (typeof item !== 'object' || item === null)
            return undefined;
        const row = item;
        const text = flat(row['text'], 300);
        const sourceIds = sourceIdsOf(row['sourceIds'], sourceCount);
        if (text === undefined || sourceIds === undefined)
            return undefined;
        claims.push({ text, sourceIds });
    }
    return claims;
}
function draftOf(record, content, title) {
    const insight = flat(record['insight'], 400);
    const idea = flat(record['idea'], 400);
    const usage = flat(record['usage'], 400);
    return {
        title,
        content,
        ...(insight === undefined ? {} : { insight }),
        ...(idea === undefined ? {} : { idea }),
        ...(usage === undefined ? {} : { usage }),
        tags: tagsOf(record['tags']),
    };
}
function answersOf(value, max) {
    if (!Array.isArray(value))
        return undefined;
    const out = [];
    for (const item of value) {
        const line = flat(item, 80);
        if (line === undefined || out.includes(line))
            continue;
        out.push(line);
        if (out.length >= max)
            break;
    }
    return out;
}
export function parseDistilled(raw, options = {}) {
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
    if (title === undefined)
        return { kind: 'bad', message: '缺 title' };
    const answered = answersOf(record['answered'], 3);
    const newQuestions = answersOf(record['newQuestions'], 1);
    const answers = {
        ...(answered === undefined ? {} : { answered }),
        ...(newQuestions === undefined ? {} : { newQuestions }),
    };
    if (options.requireClaims === true) {
        const sourceCount = options.sourceCount ?? 0;
        if (sourceCount < 1) {
            return { kind: 'bad', code: 'unsupported-claim', message: '搜索材料没有来源编号，拒绝蒸馏' };
        }
        const claims = claimsOf(record['claims'], sourceCount);
        if (claims === undefined) {
            return {
                kind: 'bad',
                code: 'unsupported-claim',
                message: '搜索材料必须用 claims，且每条事实都要带 1..来源数的 sourceIds',
            };
        }
        const content = flat(claims.map((claim) => claim.text).join('\n'), 800);
        if (content === undefined) {
            return { kind: 'bad', code: 'unsupported-claim', message: 'claims 没有可用的事实文本' };
        }
        return { kind: 'keep', draft: draftOf(record, content, title), ...answers };
    }
    const content = flat(record['content'], 800);
    if (content === undefined) {
        return { kind: 'bad', message: '缺 content' };
    }
    return { kind: 'keep', draft: draftOf(record, content, title), ...answers };
}
