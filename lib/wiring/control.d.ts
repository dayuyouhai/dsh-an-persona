import type { SettingsStore } from '../core/settings.js';
import type { Clock, TimerService } from '../core/clock.js';
import type { InferPort } from '../llm/gateway.js';
import type { OpsModule, OpsModuleDeps } from '../modules/ops/runtime.js';
import type { ModuleHost } from '../kernel/runtime.js';
import type { ModuleRegistry } from '../kernel/contracts/module.js';
import type { PortRegistry } from '../kernel/ports/registry.js';
import type { PanelRegistry } from '../kernel/contracts/panel.js';
import { type ScheduleKernel } from '../kernel/jobs/scheduler.js';
import type { DbHandle } from '../memory/db/connect.js';
import { type ControlApi, type ControlModelSlots } from '../controller/control.js';
import type { DiaryModule } from '../modules/diary/runtime.js';
export interface ControlRuntimeDeps {
    clock: Clock;
    timer: TimerService;
    settings: SettingsStore;
    modules: ModuleRegistry;
    panel?: PanelRegistry;
    infer: InferPort;
    models: () => ControlModelSlots;
    debug: (entry: {
        at: string;
        kind: 'wake';
        trigger: string;
        reason?: string;
    }) => void;
    ports: PortRegistry;
    host: ModuleHost;
    diary: DiaryModule['diary'];
    maintenance: {
        due: () => boolean;
        run: () => void;
        compact?: () => void;
    };
    vectors?: OpsModuleDeps['vectors'];
    dataDir: string;
    backupSettings: OpsModuleDeps['backupSettings'];
    db?: OpsModuleDeps['db'];
    jobDb?: DbHandle;
}
export interface ControlRuntime {
    control: ControlApi;
    schedule: ScheduleKernel;
    backup: OpsModule['backup'];
    modules: ModuleRegistry;
}
export declare function createControlRuntime(deps: ControlRuntimeDeps): ControlRuntime;
