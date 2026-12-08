import type { Clock } from '../../core/clock.js';
import type { ModuleId } from './module.js';
import type { PortsApi } from './ports.js';
export interface EffectsApi {
    onDispose(effect: () => void): void;
}
export interface ModuleContext {
    id: ModuleId;
    clock: Clock;
    ports: PortsApi;
    effects: EffectsApi;
}
