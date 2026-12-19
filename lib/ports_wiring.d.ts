import type { PortRegistry } from './kernel/ports/registry.js';
import type { DiaryPort, InitiativePort, OpsPort } from './kernel/contracts/ports.js';
import type { MemoryPort } from './kernel/contracts/ports.js';
export interface RuntimePortDeps {
    wake: InitiativePort['wake'];
    diary: DiaryPort;
    day: DiaryPort;
    consolidation: {
        sweep(): Promise<void>;
    };
    liveSession: {
        closeDue(): number;
    };
    cardRepair?: MemoryPort['cardRepair'];
    cardBackfill?: MemoryPort['cardBackfill'];
    calibrationBackfill?: MemoryPort['calibrationBackfill'];
    mindEvolve?: MemoryPort['mindEvolve'];
    idle(): boolean;
    autoLearn?: {
        dueAt(): number | undefined;
        check(): Promise<unknown>;
    };
    learnMerge?: {
        dueAt(): number | undefined;
        run(): Promise<'ran' | 'skipped'>;
    };
    factGuard?: {
        runNow(): Promise<unknown>;
    };
}
export declare function createRuntimePorts(deps: RuntimePortDeps): PortRegistry;
export declare function registerOpsPort(ports: PortRegistry, port: OpsPort): void;
