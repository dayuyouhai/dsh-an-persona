import type { DatabaseSync } from 'node:sqlite';
import { OBJECT_KEYWORD_REV } from './records_rev.js';
export { OBJECT_KEYWORD_REV };
export declare const OBJECT_KINDS: readonly ["learn", "diary", "day", "growth_snapshot"];
export declare const OBJECT_KEYWORDS: readonly ["名字定下", "小名", "忘掉可能不是故障", "凌晨三点半的插件"];
export declare function hasObjectKeyword(body: string): boolean;
export declare function bumpObjectKeywordRev(db: DatabaseSync): void;
