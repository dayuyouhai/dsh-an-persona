import { block } from '../../llm/prompt_blocks.js';
import { localDateKey } from '../../core/time.js';
import { DIARY_CHAT_WITH_DAY, DIARY_CHAT_WITHOUT_DAY, DIARY_EVENT_LIMIT, buildDailyDiaryPrompt, } from './daily_diary_prompt.js';
import { dayBounds } from './day_material.js';
const MAX_CHAT = 300;
const MAX_EVENTS = 200;
const MAX_LEARN = 200;
function adoptRefs(value) {
    if (!Array.isArray(value))
        return [];
    return value
        .map((item) => {
        if (typeof item === 'number')
            return item;
        if (typeof item === 'string' && /^\d+$/.test(item.trim()))
            return Number.parseInt(item.trim(), 10);
        return Number.NaN;
    })
        .filter((n) => Number.isInteger(n) && n >= 1);
}
function parseDiary(raw) {
    const cleaned = raw
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
    if (cleaned === '')
        return undefined;
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
        try {
            const parsed = JSON.parse(cleaned.slice(start, end + 1));
            const title = typeof parsed.title === 'string' ? parsed.title.trim() : '';
            const text = typeof parsed.text === 'string' ? parsed.text.trim() : '';
            if (text !== '')
                return { title, text, adopt: adoptRefs(parsed.adopt) };
            return undefined;
        }
        catch {
            if (cleaned.startsWith('{'))
                return undefined;
        }
    }
    if (cleaned.length < 40)
        return undefined;
    return { title: '', text: cleaned, adopt: [] };
}
export function createDiaryWriter(deps) {
    const now = deps.now ?? (() => new Date());
    const collect = (date) => {
        const mind = deps.mind.all().filter((entry) => localDateKey(entry.firstAt) === date);
        const events = deps.events.readRecent(MAX_EVENTS).filter((entry) => localDateKey(entry.at) === date);
        const learn = deps.knowledge.list(MAX_LEARN).filter((entry) => localDateKey(entry.at) === date);
        const chat = deps.chat.recent(MAX_CHAT).filter((entry) => localDateKey(entry.at) === date);
        const day = deps.days?.get(date);
        const weather = deps.weather?.(date);
        const bounds = dayBounds(date);
        const context = deps.context?.(bounds.from, bounds.to) ?? {};
        const diaryContext = {
            ...(context.session === undefined ? {} : { session: context.session }),
            ...(context.life === undefined ? {} : { life: context.life }),
            ...(context.island === undefined ? {} : { island: context.island }),
            ...(context.newPeople === undefined ? {} : { newPeople: context.newPeople }),
            ...(context.moments === undefined ? {} : { moments: context.moments }),
        };
        const chatLimit = day === undefined ? DIARY_CHAT_WITHOUT_DAY : DIARY_CHAT_WITH_DAY;
        const shownChat = chat.slice(-chatLimit);
        const observations = deps.observations?.() ?? [];
        const dayEventIds = day?.sections.flatMap((section) => section.eventIds) ?? [];
        const dayChatIds = day?.sections.flatMap((section) => section.chatIds ?? []) ?? [];
        const shownEventIds = day === undefined ? events.slice(0, DIARY_EVENT_LIMIT).map((entry) => entry.id) : [];
        const traceIds = (list) => [...new Set(list.filter((id) => typeof id === 'string' && id.trim() !== ''))];
        return {
            material: {
                date,
                today: localDateKey(now().getTime()),
                mind,
                events,
                learn,
                chat,
                ...(day === undefined ? {} : { day }),
                ...(weather === undefined || weather.trim() === '' ? {} : { weather }),
                ...(observations.length === 0 ? {} : { observations }),
                ...diaryContext,
            },
            sources: {
                mind: mind.length,
                events: events.length,
                learn: learn.length,
                chat: chat.length,
                ...(day === undefined ? {} : { sections: day.sections.length }),
            },
            trace: {
                ...(day === undefined ? {} : { dayId: day.id }),
                eventIds: traceIds([...dayEventIds, ...shownEventIds]),
                chatIds: traceIds([...dayChatIds, ...shownChat.map((entry) => entry.id)]),
            },
        };
    };
    return {
        async write(date, options) {
            const mode = options?.mode ?? 'final';
            const { material, sources, trace } = collect(date);
            const prompt = buildDailyDiaryPrompt(material, deps.name?.(), mode);
            if (!deps.infer.available('diary')) {
                return { kind: 'error', code: 'no-model', message: '没有可用的模型' };
            }
            let raw = '';
            let traced = false;
            let sentSystem = prompt.system;
            let sentUser = prompt.user;
            let modelName;
            const startedAt = Date.now();
            const emitTrace = () => {
                if (traced)
                    return;
                traced = true;
                try {
                    deps.onTrace?.({ date, system: sentSystem, user: sentUser, raw, ms: Date.now() - startedAt });
                }
                catch {
                }
            };
            try {
                const result = await deps.infer.run({
                    purpose: 'diary',
                    systemBlocks: [block('diary.system', prompt.system)],
                    blocks: [block('diary.material', prompt.material), block('diary.prompt', prompt.prompt)],
                    temperature: 0.55,
                    maxTokens: 2200,
                });
                sentSystem = result.system;
                sentUser = result.user;
                if (!result.ok) {
                    emitTrace();
                    const message = result.reason === 'no-model'
                        ? '没有可用的模型'
                        : result.reason === 'queue-full'
                            ? '模型队列已满，日记下次再写'
                            : `日记调用失败：${result.reason}`;
                    deps.onProblem?.(`diary:${message}`);
                    return {
                        kind: 'error',
                        code: result.reason === 'no-model' ? 'no-model' : 'model-failed',
                        message,
                    };
                }
                raw = result.text;
                modelName = result.model === '' ? undefined : result.model;
            }
            catch (error) {
                emitTrace();
                const message = `日记调用失败：${error instanceof Error ? error.message : String(error)}`;
                deps.onProblem?.(`diary:${message}`);
                return { kind: 'error', code: 'model-failed', message, ...(raw === '' ? {} : { raw }) };
            }
            emitTrace();
            const parsed = parseDiary(raw);
            if (parsed === undefined) {
                const message = '日记输出无法解析';
                deps.onProblem?.(`diary:${message}`);
                return { kind: 'error', code: 'unparseable', message, raw };
            }
            const entry = deps.store.put({
                date,
                at: now().toISOString(),
                ...(parsed.title === '' ? {} : { title: parsed.title }),
                text: parsed.text,
                sources,
                trace,
                status: mode,
                ...(modelName === undefined ? {} : { model: modelName }),
            });
            if (entry === undefined) {
                return { kind: 'error', code: 'store-failed', message: '日记落库失败（正文为空或日期不合法）', raw };
            }
            if (parsed.adopt.length > 0) {
                const pool = material.observations ?? [];
                for (const index of parsed.adopt) {
                    const text = pool[index - 1]?.text;
                    if (text === undefined)
                        continue;
                    const adopted = deps.adopt?.(text);
                    if (adopted !== undefined && adopted.ok !== true && adopted.error !== 'full') {
                        deps.onProblem?.(`diary:adopt-${adopted.error ?? 'failed'}`);
                    }
                }
            }
            return { kind: 'keep', entry, raw };
        },
    };
}
