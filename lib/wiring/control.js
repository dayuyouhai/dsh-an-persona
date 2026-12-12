import { INFER_PURPOSES } from '../llm/purposes.js';
import { PROMPT_BLOCKS } from '../llm/prompt_blocks.js';
import { setupControlModules } from './modules.js';
import { createModuleJobs } from '../modules/jobs.js';
import { registerOpsPort } from '../ports_wiring.js';
import { MODULES } from '../modules/manifests.js';
import { createScheduleKernel } from '../kernel/jobs/scheduler.js';
import { createJobStateStore } from '../memory/db/job_state.js';
import { createPromptAdmin } from '../kernel/prompt/admin.js';
import { createPromptControl } from '../kernel/prompt/control.js';
import { createControlApi } from '../controller/control.js';
import { createControlSettings } from '../ui/host/control_settings.js';
export function createControlRuntime(deps) {
    const controlSettings = createControlSettings(deps.settings);
    const modules = deps.modules;
    const { ops } = setupControlModules(deps.host, {
        ops: {
            enabled: modules.enabled('ops'),
            dataDir: deps.dataDir,
            backupSettings: deps.backupSettings,
            ...(deps.db === undefined ? {} : { db: deps.db }),
            maintenance: deps.maintenance,
            ...(deps.vectors === undefined ? {} : { vectors: deps.vectors }),
        },
    });
    registerOpsPort(deps.ports, ops.port);
    const functions = createModuleJobs({
        clock: deps.clock,
        ports: deps.ports,
        modules: MODULES,
        enabled: (id) => modules.enabled(id),
    });
    const enabled = (id) => controlSettings.enabled(id) && modules.enabledForJob(id);
    const schedule = createScheduleKernel({
        clock: deps.clock,
        timer: deps.timer,
        functions,
        state: createJobStateStore(deps.jobDb),
        enabled,
        onTrace: (entry) => {
            if (entry.kind === 'skip')
                return;
            deps.debug({
                at: entry.at,
                kind: 'wake',
                trigger: entry.id ?? 'schedule',
                ...(entry.reason === undefined ? {} : { reason: entry.reason }),
            });
        },
    });
    const promptControl = createPromptControl(deps.settings, modules);
    const control = createControlApi({
        functions,
        purposes: Object.values(INFER_PURPOSES),
        blocks: PROMPT_BLOCKS,
        modules,
        ...(deps.panel === undefined ? {} : { panel: deps.panel }),
        prompt: createPromptAdmin(deps.settings, PROMPT_BLOCKS),
        promptEnabled: promptControl.enabled,
        promptOverrides: promptControl.overrides,
        promptText: promptControl.text,
        models: deps.models,
        schedule,
        enabled,
        setEnabled: controlSettings.setEnabled,
        infer: deps.infer,
        diary: {
            view: () => deps.diary.status(),
            repair: deps.diary.finalize,
        },
    });
    modules.freeze();
    return { control, schedule, backup: ops.backup, modules };
}
