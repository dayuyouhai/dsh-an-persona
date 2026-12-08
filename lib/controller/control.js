import { promptOrder } from '../llm/prompt_blocks.js';
import { promptSource } from '../llm/prompt_sources.js';
import { LOCKED_PROMPT_IDS } from '../kernel/prompt/admin.js';
export function createControlApi(deps) {
    const now = deps.now ?? (() => Date.now());
    const moduleOf = () => {
        const map = new Map();
        for (const module of deps.modules?.manifest() ?? []) {
            for (const id of module.promptIds ?? [])
                map.set(id, module.id);
        }
        return map;
    };
    const promptViews = (phase) => {
        const owners = moduleOf();
        return deps.blocks
            .filter((spec) => (spec.slot === 'system' ? 'system' : 'user') === phase)
            .map((spec) => ({
            ...spec,
            module: owners.get(spec.id) ?? 'kernel',
            phase,
            effectiveOrder: promptOrder(spec.id, phase),
            locked: spec.id.startsWith('kernel.') || LOCKED_PROMPT_IDS.includes(spec.id),
            source: promptSource(spec.id),
            enabled: deps.promptEnabled?.(spec.id) ?? (deps.modules?.enabledForPrompt(spec.id) ?? true),
            ...(deps.promptText?.(spec.id) === undefined ? {} : { text: deps.promptText(spec.id) }),
        }));
    };
    return {
        manifest: () => ({
            generatedAt: new Date(now()).toISOString(),
            purposes: [...deps.purposes],
            blocks: [...deps.blocks],
            modules: deps.modules?.manifest() ?? [],
            panel: deps.panel?.cards() ?? [],
            prompt: {
                system: promptViews('system'),
                user: promptViews('user'),
                overrides: deps.promptOverrides?.() ?? { system: {}, user: {} },
            },
            schedule: deps.schedule.manifest(),
            stats: deps.schedule.stats(),
            models: deps.models(),
            infer: { ...deps.infer.stats(), recent: deps.infer.recent(30), prompts: deps.infer.prompts?.(50) ?? [] },
            diary: deps.diary.view(),
        }),
        invoke: async (id) => {
            const fn = deps.functions.find((item) => item.id === id);
            if (fn === undefined)
                return { ok: false, id, reason: 'unknown-function' };
            const result = await deps.schedule.runNow(id);
            return {
                ok: result.ok,
                id,
                ...(result.reason === undefined ? {} : { reason: result.reason }),
            };
        },
        setEnabled: (id, enabled) => {
            if (!deps.functions.some((item) => item.id === id))
                return { ok: false, error: 'unknown-function' };
            return deps.setEnabled(id, enabled);
        },
        setModuleEnabled: (id, enabled, options) => {
            if (deps.modules === undefined)
                return { ok: false, error: 'unknown-module' };
            return deps.modules.setEnabled(id, enabled, options);
        },
        setModuleOrder: (order) => {
            if (deps.modules === undefined)
                return { ok: false, error: 'unknown-module' };
            return deps.modules.setOrder(order);
        },
        setPromptOrder: (phase, id, order) => {
            if (deps.prompt === undefined)
                return { ok: false, error: 'unknown-section' };
            return deps.prompt.setOrder(phase, id, order);
        },
        setPromptOrders: (phase, rows) => {
            if (deps.prompt === undefined)
                return { ok: false, error: 'unknown-section' };
            return deps.prompt.setOrders(phase, rows);
        },
        setPromptEnabled: (id, enabled) => {
            if (deps.prompt === undefined)
                return { ok: false, error: 'unknown-section' };
            return deps.prompt.setEnabled(id, enabled);
        },
        setPromptText: (id, text) => {
            if (deps.prompt === undefined)
                return { ok: false, error: 'unknown-section' };
            return deps.prompt.setText(id, text);
        },
        resetPromptText: (id) => {
            if (deps.prompt === undefined)
                return { ok: false, error: 'unknown-section' };
            return deps.prompt.resetText(id);
        },
        resetPrompt: (phase) => {
            if (deps.prompt === undefined)
                return { ok: false, error: 'unknown-section' };
            return deps.prompt.reset(phase);
        },
        repairDiary: async (date) => {
            const trimmed = date.trim();
            if (!/^\d{4}-\d{2}-\d{2}$/u.test(trimmed))
                return { ok: false, date: trimmed, reason: 'bad-date' };
            if (deps.modules?.enabled('diary') === false)
                return { ok: false, date: trimmed, reason: 'module-disabled' };
            try {
                await deps.diary.repair(trimmed);
                return { ok: true, date: trimmed };
            }
            catch (error) {
                return { ok: false, date: trimmed, reason: error instanceof Error ? error.message : String(error) };
            }
        },
    };
}
