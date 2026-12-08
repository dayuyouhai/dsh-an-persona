import type { JobSpec } from '../kernel/contracts/jobs.js';
import type { ModuleId, ModuleManifest } from '../kernel/contracts/module.js';
import type { PortsApi } from '../kernel/contracts/ports.js';
import type { Clock } from '../core/clock.js';
export interface ModuleJobsOptions {
    clock: Clock;
    ports: PortsApi;
    modules: readonly ModuleManifest[];
    enabled: (id: ModuleId) => boolean;
}
export declare function createModuleJobs(options: ModuleJobsOptions): readonly JobSpec[];
