import { DatabaseSync } from 'node:sqlite';
import { statSync } from 'node:fs';
import { localDateKey } from '../core/time.js';
export function dateResidual(text, spans) {
    let residual = text;
    for (const span of [...spans, '日记', '日段', '日志', '那天', '的', '是', '哪', '一天']) {
        residual = residual.split(span).join('');
    }
    return residual.trim();
}
export class ObjectIndex {
    path;
    db;
    loadedMtime = 0;
    loadedDataMtime = 0;
    objects = new Map();
    aliases = [];
    byAlias = new Map();
    anchors = [];
    dateObjects = new Map();
    concepts = new Map();
    memberCache = new Map();
    constructor(path) {
        this.path = path;
    }
    ready() {
        try {
            this.open();
            return true;
        }
        catch {
            return false;
        }
    }
    meta() {
        this.open();
        const out = {};
        try {
            const rows = this.db?.prepare('select key,value from retrieval_meta').all();
            for (const row of rows ?? [])
                out[String(row.key)] = String(row.value);
        }
        catch {
            return {};
        }
        return out;
    }
    objectOf(objectId) {
        this.ensure();
        return this.objects.get(objectId);
    }
    membersOf(objectId) {
        this.ensure();
        const cached = this.memberCache.get(objectId);
        if (cached !== undefined)
            return cached;
        if (this.db === undefined)
            return [];
        try {
            const rows = this.db.prepare('select object_id,record_id,role,at,text from members where object_id=? order by at asc, role asc').all(objectId);
            this.memberCache.set(objectId, rows);
            return rows;
        }
        catch {
            return [];
        }
    }
    aliasSet(text) {
        this.ensure();
        const hits = [];
        for (const [alias, rows] of this.byAlias) {
            if (alias === text) {
                for (const row of rows)
                    hits.push({ ...row, len: alias.length });
            }
            else if (text.includes(alias) && (alias.length >= 3 || rows.some((row) => row.confidence >= 0.7))) {
                for (const row of rows)
                    hits.push({ ...row, len: alias.length });
            }
        }
        if (hits.length === 0)
            return new Set();
        const maxLen = Math.max(...hits.map((hit) => hit.len));
        const longest = hits.filter((hit) => hit.len === maxLen);
        const maxConf = Math.max(...longest.map((hit) => hit.confidence));
        return new Set(longest.filter((hit) => hit.confidence === maxConf).map((hit) => hit.object_id));
    }
    anchorSet(text) {
        this.ensure();
        if (text.length < 5)
            return new Set();
        const out = new Set();
        for (const row of this.anchors) {
            if (row.anchor === text || row.anchor.includes(text) || (row.anchor.length >= 5 && text.includes(row.anchor))) {
                out.add(row.object_id);
            }
        }
        return out;
    }
    conceptSet(text) {
        this.ensure();
        const out = new Set();
        for (const [term, rows] of this.concepts) {
            if (!text.includes(term))
                continue;
            for (const row of rows)
                out.add(row.object_id);
        }
        return out;
    }
    dateSet(text, now) {
        this.ensure();
        const dates = new Set();
        const spans = [];
        const add = (y, m, d) => {
            const date = new Date(y, m - 1, d);
            if (date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d) {
                dates.add(isoDay(date));
            }
        };
        for (const match of text.matchAll(/(\d{4})[-年/](\d{1,2})[-月/](\d{1,2})日?/gu)) {
            add(Number(match[1]), Number(match[2]), Number(match[3]));
            spans.push(match[0]);
        }
        for (const match of text.matchAll(/(?<!\d)(\d{1,2})月(\d{1,2})日/gu)) {
            const m = Number(match[1]);
            const d = Number(match[2]);
            for (const date of this.dateObjects.keys()) {
                const parsed = dateParts(date);
                if (parsed !== undefined && parsed.m === m && parsed.d === d)
                    dates.add(date);
            }
            spans.push(match[0]);
        }
        for (const match of text.matchAll(/(\d{4})-(\d{2})-(\d{2})/gu)) {
            add(Number(match[1]), Number(match[2]), Number(match[3]));
            spans.push(match[0]);
        }
        const today = new Date(now);
        if (text.includes('前天')) {
            dates.add(isoDay(addDays(today, -2)));
            spans.push('前天');
        }
        else if (text.includes('昨天')) {
            dates.add(isoDay(addDays(today, -1)));
            spans.push('昨天');
        }
        else if (text.includes('今天')) {
            dates.add(isoDay(today));
            spans.push('今天');
        }
        else if (text.includes('上周')) {
            const monday = addDays(today, -((today.getDay() + 6) % 7) - 7);
            for (let i = 0; i < 7; i += 1)
                dates.add(isoDay(addDays(monday, i)));
            spans.push('上周');
        }
        else if (text.includes('本周') || text.includes('这周')) {
            const monday = addDays(today, -((today.getDay() + 6) % 7));
            for (let i = 0; i < 7; i += 1)
                dates.add(isoDay(addDays(monday, i)));
            spans.push('本周', '这周');
        }
        if (dates.size === 0)
            return new Set();
        if (dateResidual(text, spans).length > 1)
            return new Set();
        const allowed = text.includes('日记') ? new Set(['diary']) : text.includes('日段') || text.includes('日志') ? new Set(['day']) : new Set(['diary', 'day']);
        const out = new Set();
        for (const date of dates) {
            for (const objectId of this.dateObjects.get(date) ?? []) {
                if (objectId.startsWith('obj:type:'))
                    continue;
                const type = this.objects.get(objectId)?.type;
                if (type !== undefined && allowed.has(type))
                    out.add(objectId);
            }
        }
        return out;
    }
    prevObjects(text) {
        this.ensure();
        const hits = [];
        for (const [alias, rows] of this.byAlias) {
            if (alias.length < 3 || !text.includes(alias))
                continue;
            for (const row of rows)
                hits.push({ ...row, len: alias.length });
        }
        for (const object of this.objects.values()) {
            if (object.canonical.length >= 3 && text.includes(object.canonical)) {
                hits.push({ object_id: object.id, confidence: 0.9, len: object.canonical.length });
            }
        }
        if (hits.length === 0)
            return new Set();
        const maxLen = Math.max(...hits.map((hit) => hit.len));
        const longest = hits.filter((hit) => hit.len === maxLen);
        const maxConf = Math.max(...longest.map((hit) => hit.confidence));
        return new Set(longest
            .filter((hit) => hit.confidence === maxConf)
            .map((hit) => hit.object_id)
            .filter((objectId) => this.objects.get(objectId)?.type !== 'person'));
    }
    orderCandidates(ids) {
        this.ensure();
        return [...ids].sort((left, right) => {
            const a = this.objects.get(left);
            const b = this.objects.get(right);
            return String(a?.type ?? 'z').localeCompare(String(b?.type ?? 'z')) || String(a?.at ?? '').localeCompare(String(b?.at ?? ''));
        });
    }
    candidateOf(objectId, reason, query) {
        const object = this.objectOf(objectId);
        if (object === undefined)
            return undefined;
        const members = this.membersOf(objectId)
            .filter((member) => member.text.trim() !== '')
            .sort((left, right) => roleRank(left.role) - roleRank(right.role) || right.at.localeCompare(left.at))
            .slice(0, 5);
        const label = object.type === 'person' && query !== undefined && query.length <= 8 && this.aliasSet(query).has(object.id)
            ? `${object.canonical || object.id}（${query}）`
            : object.canonical || object.id;
        const date = object.content_date || (object.at === '' ? '' : localDateKey(object.at));
        const prefix = date === '' ? '' : `【${dateLabel(date)}】`;
        const quote = [prefix + label, ...members.map((member) => member.text.trim())].join('\n---\n').slice(0, 900);
        return {
            object_id: object.id,
            canonical: object.canonical || object.id,
            type: object.type,
            date,
            confidence: object.confidence,
            quote,
            member_id: members[0]?.record_id ?? object.source_id,
            reason,
        };
    }
    open() {
        const mtime = mtimeOf(this.path);
        if (this.db !== undefined && mtime === this.loadedMtime)
            return;
        this.close();
        if (mtime === 0)
            throw new Error(`object index missing: ${this.path}`);
        const db = new DatabaseSync(this.path);
        db.exec('PRAGMA query_only = ON');
        this.db = db;
        this.loadedMtime = mtime;
    }
    ensure() {
        this.open();
        if (this.loadedDataMtime === this.loadedMtime)
            return;
        const db = this.db;
        if (db === undefined)
            throw new Error(`object index missing: ${this.path}`);
        this.memberCache.clear();
        this.objects = new Map();
        this.aliases = [];
        this.byAlias = new Map();
        this.anchors = [];
        this.dateObjects = new Map();
        this.concepts = new Map();
        for (const row of db.prepare('select * from objects').all()) {
            this.objects.set(row.id, { ...row, confidence: Number(row.confidence) || 0.7 });
        }
        for (const row of db.prepare('select alias,object_id,source,confidence from aliases').all()) {
            const alias = String(row.alias ?? '');
            if (alias.trim() === '')
                continue;
            const item = { ...row, alias, confidence: Number(row.confidence) || 0.7 };
            this.aliases.push(item);
            if (!this.byAlias.has(alias))
                this.byAlias.set(alias, []);
            this.byAlias.get(alias)?.push({ object_id: item.object_id, confidence: item.confidence });
        }
        for (const row of db.prepare('select anchor,object_id,kind,anchor_len from anchors').all()) {
            if (String(row.anchor ?? '').trim() === '')
                continue;
            this.anchors.push({ ...row, anchor: String(row.anchor), anchor_len: Number(row.anchor_len) || String(row.anchor).length });
        }
        for (const row of db.prepare('select content_date,object_id from content_dates cd join members m on m.record_id=cd.record_id').all()) {
            if (!this.dateObjects.has(row.content_date))
                this.dateObjects.set(row.content_date, new Set());
            this.dateObjects.get(row.content_date)?.add(row.object_id);
        }
        try {
            for (const row of db.prepare('select term,object_id,source,confidence,evidence from concept_terms').all()) {
                const term = String(row.term ?? '');
                if (term.trim() === '')
                    continue;
                if (!this.concepts.has(term))
                    this.concepts.set(term, []);
                this.concepts.get(term)?.push({ object_id: row.object_id, confidence: Number(row.confidence) || 0.9 });
                if (!this.byAlias.has(term))
                    this.byAlias.set(term, []);
                this.byAlias.get(term)?.push({ object_id: row.object_id, confidence: Number(row.confidence) || 0.9 });
            }
        }
        catch {
        }
        this.loadedDataMtime = this.loadedMtime;
    }
    close() {
        try {
            this.db?.close();
        }
        catch { }
        this.db = undefined;
        this.loadedMtime = 0;
        this.loadedDataMtime = 0;
    }
}
export function createObjectIndex(path) {
    return new ObjectIndex(path);
}
function mtimeOf(path) {
    try {
        return statSync(path).mtimeMs;
    }
    catch {
        return 0;
    }
}
function isoDay(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}
function addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}
function dateParts(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
    if (match === null)
        return undefined;
    return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}
function roleRank(role) {
    switch (role) {
        case 'anchor': return 0;
        case 'origin': return 1;
        case 'selected': return 2;
        case 'full': return 3;
        case 'card': return 4;
        case 'residual': return 5;
        default: return 6;
    }
}
function dateLabel(value) {
    const parts = dateParts(value);
    return parts === undefined ? value : `${parts.m}月${parts.d}日`;
}
