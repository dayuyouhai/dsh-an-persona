import { block } from '../../llm/prompt_blocks.js';
import { daySummaryFinal } from '../../memory/day_summary.js';
import { CUES_VERSION } from '../../memory/day_cues.js';
import { localDateKey } from '../../core/time.js';
import { buildDaySectionPrompt, buildDaySummaryPrompt, } from './day_summary_prompt.js';
import { buildEntry, buildSection, parseRaw, parseSection } from './day_summary_text.js';
const MAX_TOKENS = 16_000;
export function createDaySummaryWriter(deps) {
    const now = deps.now ?? (() => new Date());
    const collect = (date) => {
        const events = deps.events.all().filter((event) => localDateKey(event.at) === date);
        return events.sort((left, right) => left.at.localeCompare(right.at) || left.id.localeCompare(right.id));
    };
    const collectByIds = (date, ids) => {
        const wanted = new Set(ids.map((id) => id.trim()).filter((id) => id !== ''));
        if (wanted.size === 0)
            return [];
        return deps.events.all()
            .filter((event) => localDateKey(event.at) === date && wanted.has(event.id))
            .sort((left, right) => left.at.localeCompare(right.at) || left.id.localeCompare(right.id));
    };
    const stream = async (prompt, date, kind) => {
        if (!deps.infer.available('day')) {
            return { error: { kind: 'error', code: 'no-model', message: '没有可用的模型' } };
        }
        let raw = '';
        let traced = false;
        let sentSystem = prompt.system;
        let sentUser = prompt.user;
        let model;
        const startedAt = Date.now();
        const emitTrace = () => {
            if (traced)
                return;
            traced = true;
            try {
                deps.onTrace?.({ date, kind, system: sentSystem, user: sentUser, raw, ms: Date.now() - startedAt });
            }
            catch {
            }
        };
        try {
            const result = await deps.infer.run({
                purpose: 'day',
                systemBlocks: [block('day.system', prompt.system)],
                blocks: [block('day.material', prompt.material), block('day.prompt', prompt.prompt)],
                temperature: 0.3,
                maxTokens: MAX_TOKENS,
            });
            sentSystem = result.system;
            sentUser = result.user;
            if (!result.ok) {
                emitTrace();
                const message = result.reason === 'no-model'
                    ? '没有可用的模型'
                    : result.reason === 'queue-full'
                        ? '模型队列已满，本日摘要下次再写'
                        : `本日摘要调用失败：${result.reason}`;
                deps.onProblem?.(`day:${message}`);
                return {
                    error: {
                        kind: 'error',
                        code: result.reason === 'no-model' ? 'no-model' : 'model-failed',
                        message,
                    },
                };
            }
            raw = result.text;
            model = result.model === '' ? undefined : result.model;
        }
        catch (error) {
            emitTrace();
            const message = `本日摘要调用失败：${error instanceof Error ? error.message : String(error)}`;
            deps.onProblem?.(`day:${message}`);
            return { error: { kind: 'error', code: 'model-failed', message, ...(raw === '' ? {} : { raw }) } };
        }
        emitTrace();
        return { raw, ...(model === undefined ? {} : { model }) };
    };
    const contextOf = (from, to) => deps.context?.(from, to) ?? {};
    const writeFull = async (date) => {
        const events = collect(date);
        if (events.length === 0)
            return { kind: 'empty' };
        const first = events[0];
        const last = events[events.length - 1];
        const context = contextOf(first.from === '' ? first.at : first.from, last.to === '' ? last.at : last.to);
        const material = {
            date,
            today: localDateKey(now().getTime()),
            events,
            ...(deps.weather?.(date) === undefined ? {} : { weather: deps.weather(date) }),
            ...(context.session === undefined ? {} : { session: context.session }),
            ...(context.mindLines === undefined ? {} : { mind: context.mindLines }),
            ...(context.newPeople === undefined ? {} : { newPeople: context.newPeople }),
            ...(context.moments === undefined ? {} : { moments: context.moments }),
            ...(context.life === undefined ? {} : { life: context.life }),
            ...(context.island === undefined ? {} : { island: context.island }),
        };
        const prompt = buildDaySummaryPrompt(material);
        const streamed = await stream(prompt, date, 'day');
        if ('error' in streamed)
            return streamed.error;
        const parsed = parseRaw(streamed.raw);
        if (parsed === undefined) {
            const message = '本日摘要输出无法解析';
            deps.onProblem?.(`day:${message}`);
            return { kind: 'error', code: 'unparseable', message, raw: streamed.raw };
        }
        const writtenAt = now().toISOString();
        const modelName = streamed.model;
        const built = buildEntry(parsed, events);
        const entry = deps.store.put({
            date,
            at: writtenAt,
            headline: built.headline,
            sections: built.sections,
            sources: { events: events.length, sections: built.sections.length },
            status: 'final',
            finalAt: writtenAt,
            ...(modelName === undefined ? {} : { model: modelName }),
        });
        if (entry === undefined) {
            return { kind: 'error', code: 'store-failed', message: '本日摘要落库失败（没有有效日段或日期不合法）', raw: streamed.raw };
        }
        return { kind: 'keep', entry, raw: streamed.raw };
    };
    const writer = {
        write: writeFull,
        async writeSection(input) {
            const existing = deps.store.get(input.date);
            if (daySummaryFinal(existing)) {
                return existing === undefined ? { kind: 'empty' } : { kind: 'keep', entry: existing, raw: '' };
            }
            const events = collectByIds(input.date, input.eventIds);
            if (events.length === 0)
                return { kind: 'empty' };
            const context = contextOf(input.from, input.to);
            const mind = input.mind ?? context.mindLines;
            const session = input.session ?? context.session;
            const newPeople = input.newPeople ?? context.newPeople;
            const moments = input.moments ?? context.moments;
            const life = input.life ?? context.life;
            const island = input.island ?? context.island;
            const material = {
                date: input.date,
                today: localDateKey(now().getTime()),
                from: input.from,
                to: input.to,
                events,
                ...(deps.weather?.(input.date) === undefined ? {} : { weather: deps.weather(input.date) }),
                ...(mind === undefined || mind.length === 0 ? {} : { mind }),
                ...(session === undefined || session.trim() === '' ? {} : { session }),
                ...(newPeople === undefined || newPeople.length === 0 ? {} : { newPeople }),
                ...(moments === undefined || moments.length === 0 ? {} : { moments }),
                ...(life === undefined || life.length === 0 ? {} : { life }),
                ...(island === undefined || island.length === 0 ? {} : { island }),
            };
            const prompt = buildDaySectionPrompt(material);
            const streamed = await stream(prompt, input.date, 'section');
            if ('error' in streamed)
                return streamed.error;
            const parsed = parseSection(streamed.raw);
            if (parsed === undefined) {
                const message = '本日摘要段输出无法解析';
                deps.onProblem?.(`day:${message}`);
                return { kind: 'error', code: 'unparseable', message, raw: streamed.raw };
            }
            const writtenAt = now().toISOString();
            const built = buildSection(parsed, events, input.from, input.to);
            const previous = existing?.sections ?? [];
            const modelName = streamed.model;
            const sections = [
                ...previous.map((section) => ({
                    from: section.from,
                    to: section.to,
                    title: section.title,
                    summary: section.summary,
                    eventIds: section.eventIds,
                    ...(section.chatIds === undefined ? {} : { chatIds: section.chatIds }),
                    weight: section.weight,
                    ...(section.cues === undefined || section.cues.length === 0 ? {} : { cues: section.cues }),
                    ...(section.cuesVersion === undefined ? {} : { cuesVersion: section.cuesVersion }),
                })),
                {
                    from: built.from,
                    to: built.to,
                    title: built.title,
                    summary: built.summary,
                    eventIds: built.eventIds,
                    ...(built.chatIds.length === 0 ? {} : { chatIds: built.chatIds }),
                    weight: built.weight,
                    ...(built.cues.length === 0 ? {} : { cues: built.cues, cuesVersion: built.cuesVersion ?? CUES_VERSION }),
                },
            ];
            const entry = deps.store.put({
                date: input.date,
                at: writtenAt,
                headline: existing?.headline ?? built.title,
                sections,
                sources: { events: new Set(sections.flatMap((section) => section.eventIds)).size, sections: sections.length },
                status: 'draft',
                ...(modelName === undefined ? {} : { model: modelName }),
            });
            if (entry === undefined) {
                return { kind: 'error', code: 'store-failed', message: '本日摘要段落库失败（没有有效日段或日期不合法）', raw: streamed.raw };
            }
            return { kind: 'keep', entry, raw: streamed.raw };
        },
        async writeFinal(date) {
            const existing = deps.store.get(date);
            if (daySummaryFinal(existing)) {
                return existing === undefined ? { kind: 'empty' } : { kind: 'keep', entry: existing, raw: '' };
            }
            const events = collect(date);
            if (existing === undefined || existing.sections.length === 0) {
                if (events.length === 0)
                    return { kind: 'empty' };
                return writeFull(date);
            }
            if (events.length > 0) {
                const covered = new Set(existing.sections.flatMap((section) => section.eventIds));
                const remaining = events.filter((event) => !covered.has(event.id));
                if (remaining.length > 0) {
                    const first = remaining[0];
                    const last = remaining[remaining.length - 1];
                    const result = await writer.writeSection({
                        date,
                        from: first.from === '' ? first.at : first.from,
                        to: last.to === '' ? last.at : last.to,
                        eventIds: remaining.map((event) => event.id),
                    });
                    if (result.kind !== 'keep')
                        return result;
                }
            }
            const current = deps.store.get(date);
            if (current === undefined || current.sections.length === 0) {
                return { kind: 'error', code: 'store-failed', message: '封口时没有找到可用的日段' };
            }
            const writtenAt = now().toISOString();
            const finalized = deps.store.put({
                date,
                at: writtenAt,
                headline: current.headline,
                sections: current.sections,
                sources: {
                    events: new Set(current.sections.flatMap((section) => section.eventIds)).size,
                    sections: current.sections.length,
                },
                status: 'final',
                finalAt: writtenAt,
                ...(current.model === undefined ? {} : { model: current.model }),
            });
            if (finalized === undefined) {
                return { kind: 'error', code: 'store-failed', message: '本日摘要封口落库失败' };
            }
            return { kind: 'keep', entry: finalized, raw: '' };
        },
    };
    return writer;
}
