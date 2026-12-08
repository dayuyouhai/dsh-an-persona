import { Config } from './config/schema.js';
import type { PluginContext } from './core/types.js';
export { Config };
export declare const name = "dsh-an-persona";
export declare const inject: string[];
export declare function apply(ctx: PluginContext, rawConfig: unknown): void;
