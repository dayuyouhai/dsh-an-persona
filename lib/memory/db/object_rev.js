import { bumpRecordRev, OBJECT_KEYWORD_REV } from './records_rev.js';
export { OBJECT_KEYWORD_REV };
export const OBJECT_KINDS = ['learn', 'diary', 'day', 'growth_snapshot'];
export const OBJECT_KEYWORDS = ['名字定下', '小名', '忘掉可能不是故障', '凌晨三点半的插件'];
export function hasObjectKeyword(body) {
    return OBJECT_KEYWORDS.some((word) => body.includes(word));
}
export function bumpObjectKeywordRev(db) {
    bumpRecordRev(db, OBJECT_KEYWORD_REV);
}
