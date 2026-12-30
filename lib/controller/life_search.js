function flat(value) {
    return value.replace(/\s+/gu, ' ').trim();
}
export function createChatSearchPort(learn) {
    return {
        searchOnce: async (query) => {
            const cleaned = flat(query).slice(0, 120);
            try {
                const outcome = await learn.search(cleaned);
                if (!outcome.ok)
                    return { ok: false, code: 'search-failed', message: outcome.message };
                return { ok: true, query: cleaned, outcome };
            }
            catch (error) {
                return { ok: false, code: 'search-failed', message: error instanceof Error ? error.message : String(error) };
            }
        },
    };
}
function overlapsRecent(query, samples) {
    for (const sample of samples) {
        const text = flat(sample);
        if (text.length < 4)
            continue;
        if (text.length < 8) {
            if (query.includes(text))
                return true;
            continue;
        }
        for (let index = 0; index + 8 <= text.length; index += 1) {
            if (query.includes(text.slice(index, index + 8)))
                return true;
        }
    }
    return false;
}
export function createLifeSearch(deps) {
    const now = deps.now ?? (() => Date.now());
    const leakOf = (query) => {
        const text = flat(query);
        if (text === '')
            return 'empty';
        for (const term of deps.forbidden()) {
            const value = flat(term);
            if (value.length >= 2 && text.includes(value))
                return `owner-term:${value}`;
        }
        if (overlapsRecent(text, deps.recentUserTexts()))
            return 'owner-quote';
        if (/^(?:他|她|Ta|ta|你)|(?:他|她|Ta|ta|你)(?:说|讲|要|喜欢|上次|那次|在|的)/u.test(text))
            return 'owner-pronoun';
        return undefined;
    };
    const runOnce = async (intent, maxSearchesPerDay) => {
        const query = flat(intent.query);
        const leaked = leakOf(query);
        if (leaked !== undefined) {
            deps.trace?.(`life-search 丢弃：${leaked}：${query}`);
            return { ok: false, code: 'privacy', message: leaked };
        }
        if (deps.learn === undefined) {
            deps.trace?.('life-search 跳过：没有接搜索通道');
            return { ok: false, code: 'no-search' };
        }
        if (!deps.store.claimSearch(now(), maxSearchesPerDay)) {
            deps.trace?.(`life-search 跳过：预算或冷却（${query}）`);
            return { ok: false, code: 'budget' };
        }
        const at = now();
        try {
            const outcome = await deps.learn.search(query);
            if (!outcome.ok) {
                deps.store.noteResult(query, [], at, outcome.code);
                deps.trace?.(`life-search 失败：${outcome.code}：${outcome.message}`);
                return { ok: false, code: 'search-failed', message: outcome.message };
            }
            const titles = outcome.hits.map((hit) => hit.title).filter((title) => title.trim() !== '').slice(0, 3);
            deps.store.noteResult(query, titles, now());
            return { ok: true, query, outcome };
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            deps.store.noteResult(query, [], now(), 'search-failed');
            deps.trace?.(`life-search 异常：${message}`);
            return { ok: false, code: 'search-failed', message };
        }
    };
    const run = async (intent, maxSearchesPerDay, maxKeepsPerDay) => {
        const one = await runOnce(intent, maxSearchesPerDay);
        if (!one.ok)
            return { ok: false, code: one.code, ...(one.message === undefined ? {} : { message: one.message }) };
        const titles = one.outcome.hits.map((hit) => hit.title).filter((title) => title.trim() !== '').slice(0, 3);
        if (intent.keep === true && deps.learn !== undefined && deps.store.claimKeep(now(), maxKeepsPerDay)) {
            void deps.learn.learnNow({
                search: one.query,
                ...(intent.why === undefined ? {} : { focus: intent.why }),
                searchOutcome: one.outcome,
            }).catch((error) => {
                deps.trace?.(`life-search keep 失败：${error instanceof Error ? error.message : String(error)}`);
            });
        }
        return { ok: true, titles };
    };
    return { leakOf, run, runOnce };
}
