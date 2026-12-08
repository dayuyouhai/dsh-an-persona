import type { FusionChannel } from './fusion.js';
import type { ChatRow } from './lookup_kernel.js';
export declare function cueChannelsFor(needle: string, rows: readonly ChatRow[], ftsNeedles: readonly string[]): FusionChannel<ChatRow>[];
