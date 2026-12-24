import { LEARN_ERROR } from '../core/learn.js';
import { isTextFile } from '../core/attachment.js';
import { LEDGER_KEYS } from '../memory/db/ledger.js';
import { distillMaterial } from './learn_distill.js';
import { intakeTopic } from './learn_topic_intake.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { fetchPageText } from './learn_fetch.js';
import { learnLocalFolder } from './learn_local.js';
const MAX_PER_INTENT = 2;
const MAX_PENDING = 3;
const MAX_ATTACHMENT_CHARS = 20_000;
const fail = (code, message, sourceKind, searchModel) => ({
    ok: false, code, message,
    ...(sourceKind === undefined ? {} : { sourceKind }),
    ...(searchModel === undefined ? {} : { searchModel }),
});
export const EMPTY_LEARN_API = {
    list: () => [],
    get: () => undefined,
    remove: () => false,
    learnNow: async () => ({ ok: false, code: LEARN_ERROR.noModel, message: '这条线没有学习器' }),
    learnFolder: async () => ({ ok: false, code: LEARN_ERROR.noModel, message: '这条线没有学习器' }),
    status: () => ({ count: 0 }),
};
function readText(bytes) {
    try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n?/gu, '\n').trim();
        return text === '' ? undefined : text.slice(0, MAX_ATTACHMENT_CHARS);
    }
    catch {
        return undefined;
    }
}
async function attachmentMaterial(files, file) {
    const base = { kind: 'attachment', name: file.name, ref: file.id, at: file.at };
    if (isTextFile(file.name, file.mime)) {
        const bytes = await files.read(file.id);
        const text = bytes === undefined ? undefined : readText(bytes);
        if (text === undefined)
            return { error: LEARN_ERROR.unreadableFile, message: `「${file.name}」读不出正文` };
        return { kind: 'attachment', name: file.name, text, source: base };
    }
    if (file.mime.startsWith('image/')) {
        const caption = (file.caption ?? '').trim();
        if (caption === '')
            return { error: LEARN_ERROR.noCaption, message: `「${file.name}」没有可学的描述` };
        return { kind: 'attachment', name: file.name, text: `（图片）${caption}`, source: base };
    }
    return { error: LEARN_ERROR.unsupportedFile, message: `「${file.name}」不是能读的文本或图片` };
}
async function attachmentMaterials(files, input) {
    const all = input.files ?? [];
    if (all.length === 0)
        return { error: LEARN_ERROR.noAttachment, message: '这一轮没有附件可学' };
    const chosen = input.which === undefined ? all.slice(0, MAX_PER_INTENT) : all.slice(input.which - 1, input.which);
    if (chosen.length === 0)
        return { error: LEARN_ERROR.noAttachment, message: `没有第 ${input.which ?? 0} 个附件` };
    const materials = [];
    let firstError;
    for (const file of chosen) {
        const result = await attachmentMaterial(files, file);
        if ('error' in result) {
            firstError ??= result;
            continue;
        }
        materials.push(result);
    }
    return materials.length === 0 && firstError !== undefined ? firstError : materials;
}
async function searchMaterial(search, raw, preset) {
    const keyword = raw.replace(/\s+/gu, ' ').trim().slice(0, 120);
    if (keyword === '')
        return { error: LEARN_ERROR.noText, message: '没有可搜的关键字', sourceKind: 'config' };
    const outcome = preset ?? (search === undefined ? undefined : await search(keyword));
    if (outcome === undefined) {
        return { error: LEARN_ERROR.noSearch, message: '没有接搜索口；先在通用页指定搜索模型，或打开官方 DeepSeek 搜索', sourceKind: 'config' };
    }
    if (!outcome.ok) {
        return { error: outcome.code, message: outcome.message, sourceKind: outcome.kind };
    }
    if (outcome.hits.length === 0) {
        return { error: LEARN_ERROR.emptyPage, message: `「${keyword}」没有可核验的来源，本次不蒸馏`, sourceKind: 'miss' };
    }
    const sources = outcome.hits.map((hit) => ({ title: hit.title, url: hit.url }));
    const blocks = outcome.hits.map((hit, index) => {
        const quote = hit.quote === undefined ? '' : `\n引文：${hit.quote}`;
        const snippet = hit.snippet === undefined ? '' : `\n摘要：${hit.snippet}`;
        return `[来源 ${index + 1}] ${hit.title}\n${hit.url}${quote}${snippet}`;
    });
    if (outcome.content !== undefined && outcome.content.trim() !== '') {
        blocks.push(`[搜索结果里已拼好的内容]\n${outcome.content.trim()}`);
    }
    const text = [
        `关键词：${keyword}`,
        `搜到 ${sources.length} 条来源。每条来源都有编号；正文只能引用这些编号。`,
        '',
        ...blocks,
    ].join('\n');
    return {
        kind: 'search',
        name: keyword,
        text,
        sourceCount: sources.length,
        searchModel: outcome.model,
        source: { kind: 'search', name: keyword, keyword, sources, at: new Date().toISOString() },
    };
}
function uploadMaterial(files, upload) {
    const name = upload.name.trim() === '' ? '附件' : upload.name.trim();
    const source = { kind: 'attachment', name };
    if (!isTextFile(name, upload.mime)) {
        return { error: LEARN_ERROR.unsupportedFile, message: `「${name}」不是能直接读的文本；先发到聊天里看图，再学` };
    }
    const text = readText(upload.bytes);
    if (text === undefined)
        return { error: LEARN_ERROR.unreadableFile, message: `「${name}」读不出正文` };
    return {
        kind: 'attachment',
        name,
        text,
        source,
        persist: () => files.put({ bytes: upload.bytes, name, mime: upload.mime }),
    };
}
async function materialsOf(files, intent) {
    if (intent.source === 'attachment')
        return attachmentMaterials(files, { files: intent.files, which: intent.which });
    if (intent.source === 'text') {
        const text = (intent.text ?? '').trim();
        if (text === '')
            return { error: LEARN_ERROR.noText, message: '没有可学的正文' };
        return [{ kind: 'text', name: '一段话', text, source: { kind: 'text', name: '一段话' } }];
    }
    const page = await fetchPageText(intent.url ?? '');
    if ('error' in page)
        return page;
    return [{
            kind: 'url',
            name: page.title,
            text: page.text,
            url: page.url,
            source: { kind: 'url', name: page.title, url: page.url, at: new Date().toISOString() },
        }];
}
function linkAttachment(files, source, entry) {
    if (source.kind !== 'attachment' || source.ref === undefined)
        return;
    try {
        const meta = files.meta(source.ref);
        const learned = [...(meta?.learned ?? []), { id: entry.id, title: entry.title, at: entry.at }].slice(-8);
        files.annotate(source.ref, { learned });
    }
    catch {
    }
}
export async function resolveMaterials(deps, input) {
    const search = (input.search ?? '').trim();
    if (search !== '') {
        const one = await searchMaterial(deps.search, search, input.searchOutcome);
        return 'error' in one ? one : [one];
    }
    if (input.files !== undefined && input.files.length > 0) {
        return attachmentMaterials(deps.files, { files: input.files });
    }
    if (input.upload !== undefined) {
        const one = uploadMaterial(deps.files, input.upload);
        return 'error' in one ? one : [one];
    }
    if (input.file !== undefined && input.file.trim() !== '') {
        const meta = deps.files.meta(input.file.trim());
        return meta === undefined
            ? { error: LEARN_ERROR.noAttachment, message: '找不到这个附件（可能已被清理）' }
            : await attachmentMaterials(deps.files, { files: [meta] });
    }
    return materialsOf(deps.files, input.url === undefined
        ? { source: 'text', text: input.text ?? '' }
        : { source: 'url', url: input.url });
}
export function createLearnRuntime(deps) {
    let pending = 0;
    let lastError;
    const tell = (text) => {
        try {
            deps.note(text);
        }
        catch {
        }
    };
    const recordError = (code, message) => {
        lastError = { at: new Date().toISOString(), message: `${code}：${message}` };
        tell(`学习失败（${code}）：${message}`);
    };
    const learnOne = async (material, focus, topic) => {
        const days = deps.days?.() ?? [];
        const recentLearn = deps.recentLearn?.() ?? [];
        const context = {
            ...(deps.summary === undefined ? {} : { summary: deps.summary() }),
            ...(days.length === 0 ? {} : { days }),
            ...(recentLearn.length === 0 ? {} : { recentLearn }),
            ...(deps.lifeState === undefined ? {} : { life: deps.lifeState() }),
            ...(topic?.openQuestions === undefined || topic.openQuestions.length === 0 ? {} : { openQuestions: topic.openQuestions }),
        };
        const requireClaims = material.kind === 'search';
        const sourceCount = material.sourceCount ?? material.source.sources?.length ?? 0;
        const distilled = await distillMaterial(deps.infer, OWNER_SCOPE, { ...material, ...(focus === undefined ? {} : { focus }) }, deps.trace, context, material.kind === 'search' && deps.hasSearchModel?.() === true ? 'search' : undefined, requireClaims ? { requireClaims: true, sourceCount } : undefined);
        if (distilled.kind === 'error') {
            recordError(distilled.code, distilled.message);
            return fail(distilled.code, distilled.message, undefined, material.searchModel);
        }
        if (distilled.kind === 'skip') {
            tell(`没学「${material.name}」：${distilled.why}`);
            return {
                ok: true,
                entries: [],
                skip: { kind: distilled.skipKind, why: distilled.why },
                ...(material.searchModel === undefined ? {} : { searchModel: material.searchModel }),
            };
        }
        if (material.source.kind === 'search' && sourceCount === 0) {
            const message = '搜索材料没有可核验来源，拒绝入库';
            recordError(LEARN_ERROR.emptyPage, message);
            return fail(LEARN_ERROR.emptyPage, message, 'miss', material.searchModel);
        }
        if (material.persist !== undefined) {
            try {
                const stored = await material.persist();
                material.source = { kind: 'attachment', name: stored.name, ref: stored.id, at: stored.at };
            }
            catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                recordError(LEARN_ERROR.storeUnavailable, `附件存不进附件库：${message}`);
                return fail(LEARN_ERROR.storeUnavailable, `附件存不进附件库：${message}`, undefined, material.searchModel);
            }
        }
        const entry = deps.knowledge.put({
            ...distilled.draft,
            ...(topic === undefined
                ? {}
                : {
                    topicId: topic.topicId,
                    topicLabel: topic.topicLabel,
                    seriesId: topic.seriesId,
                    seriesLabel: topic.seriesLabel,
                    domain: topic.domain,
                    tags: [...topic.tags, ...distilled.draft.tags],
                }),
            source: material.source,
            ...(focus === undefined ? {} : { focus }),
            distilledBy: distilled.model ?? 'host',
        });
        if (entry === undefined) {
            recordError(LEARN_ERROR.storeUnavailable, '学问库不可用');
            return fail(LEARN_ERROR.storeUnavailable, '学问库不可用', undefined, material.searchModel);
        }
        tell(`学到「${entry.title}」`);
        linkAttachment(deps.files, material.source, entry);
        try {
            deps.syncVectors?.();
        }
        catch {
        }
        return {
            ok: true,
            entries: [entry],
            ...(material.searchModel === undefined ? {} : { searchModel: material.searchModel }),
            ...(distilled.answered === undefined ? {} : { answered: distilled.answered }),
            ...(distilled.newQuestions === undefined ? {} : { newQuestions: distilled.newQuestions }),
        };
    };
    const learnMany = async (materials, focus, topic) => {
        const entries = [];
        let failure;
        let skip;
        let searchModel;
        const answered = [];
        const newQuestions = [];
        const seen = { answered: false, newQuestions: false };
        for (const material of materials) {
            const outcome = await learnOne(material, focus, topic);
            if (outcome.searchModel !== undefined)
                searchModel ??= outcome.searchModel;
            if (outcome.ok) {
                entries.push(...outcome.entries);
                skip ??= outcome.skip;
                if (outcome.answered !== undefined) {
                    seen.answered = true;
                    answered.push(...outcome.answered);
                }
                if (outcome.newQuestions !== undefined) {
                    seen.newQuestions = true;
                    newQuestions.push(...outcome.newQuestions);
                }
            }
            else
                failure ??= { code: outcome.code, message: outcome.message, sourceKind: outcome.sourceKind, searchModel: outcome.searchModel };
        }
        if (entries.length === 0 && failure !== undefined) {
            return fail(failure.code, failure.message, failure.sourceKind, failure.searchModel ?? searchModel);
        }
        return {
            ok: true,
            entries,
            ...(entries.length === 0 && skip !== undefined ? { skip } : {}),
            ...(searchModel === undefined ? {} : { searchModel }),
            ...(seen.answered ? { answered: [...new Set(answered)] } : {}),
            ...(seen.newQuestions ? { newQuestions: [...new Set(newQuestions)].slice(0, 1) } : {}),
        };
    };
    const resolveRequest = async (input) => {
        const trimmed = input.focus?.trim();
        const search = (input.search ?? '').trim();
        let focus = trimmed === undefined || trimmed === '' ? undefined : trimmed;
        if (search !== '' && focus === undefined) {
            focus = `我想看看「${search}」上有什么新东西，补上最近在这上面的空白`;
        }
        const seeded = input.topic === undefined && search !== '' && input.target !== 'tic' ? deps.topicSeed?.(search) : undefined;
        const topic = input.topic ?? (seeded !== undefined && !seeded.retired ? seeded.tag : undefined);
        const materials = await resolveMaterials(deps, input);
        if ('error' in materials) {
            recordError(materials.error, materials.message);
            return fail(materials.error, materials.message, materials.sourceKind);
        }
        return learnMany(materials, focus, topic);
    };
    return {
        list: (limit) => deps.knowledge.list(limit),
        get: (id) => deps.knowledge.get(id),
        remove: (id) => deps.knowledge.remove(id),
        learnNow: (input) => resolveRequest(input),
        topics: () => deps.topicBoard?.() ?? [],
        search: async (query) => {
            if (deps.search === undefined) {
                return { ok: false, code: LEARN_ERROR.noSearch, message: '没有接搜索通道', kind: 'config' };
            }
            return deps.search(query);
        },
        learnFolder: (path, focus, topic) => learnLocalFolder({
            knowledge: deps.knowledge,
            infer: deps.infer,
            ledger: deps.ledger,
            ...(deps.localPick === undefined ? {} : { localPick: deps.localPick }),
        }, path, focus, (material, itemFocus) => learnOne(material, itemFocus, topic)),
        status: () => {
            const merge = deps.ledger?.read(LEDGER_KEYS.learnMerge);
            return {
                count: deps.knowledge.count(),
                ...(lastError === undefined ? {} : { lastError }),
                ...(merge?.recent === undefined ? {} : { recentMerges: merge.recent }),
            };
        },
        queue({ intent, files, searchOutcome }) {
            if (intent.target === 'tic') {
                if (deps.ticQueue === undefined) {
                    tell('口头禅学习还没接上，这一条先不学');
                    return;
                }
                deps.ticQueue({ intent, ...(files === undefined ? {} : { files }) });
                return;
            }
            if (intent.source === 'topic') {
                intakeTopic(intent.text ?? '', { ...(deps.topicSeed === undefined ? {} : { seed: deps.topicSeed }), tell, recordError });
                return;
            }
            if (intent.source === 'search' && searchOutcome === undefined) {
                tell('这一轮没搜到可用的网页，先不写进学问');
                return;
            }
            if (pending >= MAX_PENDING) {
                tell(`学习排队已满，这一条先不学：${intent.source}`);
                return;
            }
            pending++;
            void (async () => {
                try {
                    const materials = intent.source === 'search' ? await resolveMaterials(deps, { ...intent, ...(files === undefined ? {} : { files }), ...(searchOutcome === undefined ? {} : { searchOutcome }) }) : await materialsOf(deps.files, { ...intent, ...(files === undefined ? {} : { files }) });
                    if ('error' in materials) {
                        recordError(materials.error, materials.message);
                        return;
                    }
                    await learnMany(materials, intent.focus);
                }
                catch (error) {
                    recordError(LEARN_ERROR.storeUnavailable, error instanceof Error ? error.message : String(error));
                }
                finally {
                    pending--;
                }
            })();
        },
    };
}
