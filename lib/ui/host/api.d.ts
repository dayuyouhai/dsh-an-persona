import type { HostAdmit, PluginContext } from '../../core/types.js';
import type { PersonaApiDeps, PersonaApiHandle } from './api_contract.js';
export type { DoctorCheck, FeedSummary, MemoryView, PersonaApiDeps, PersonaApiHandle, WakeStatsView, } from './api_contract.js';
export { runDoctor } from './doctor.js';
export declare function hostAdmitFrom(ctx: PluginContext): HostAdmit | undefined;
export declare function registerPersonaApi(ctx: PluginContext, deps: PersonaApiDeps): PersonaApiHandle;
