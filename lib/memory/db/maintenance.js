import { LEDGER_KEYS } from './ledger.js';
import { localDay } from '../../core/time.js';
import { compactDb, compactNeed, spaceOf, vacuumRequested } from './compact.js';
import { isOwnedKind } from '../record_kinds.js';
function text(value) {
    return typeof value === 'string' ? value : '';
}
function numeric(value) {
    if (typeof value === 'number')
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    return 0;
}
function errorText(error) {
    return error instanceof Error ? error.message : String(error);
}
export function createDbMaintenance(options) {
    const { handle, indexHandle, ledger } = options;
    const IDLE_FOR_COMPACT = 10 * 60_000;
    const dayOf = (ms) => Number.isFinite(ms) ? localDay(new Date(ms).toISOString(), ms) : '';
    const read = () => ledger.read(LEDGER_KEYS.maintenance);
    const pressure = () => (handle === undefined ? 'none' : compactNeed(spaceOf(handle), vacuumRequested(handle)));
    const due = (now = Date.now()) => {
        if (handle === undefined)
            return false;
        if (pressure() !== 'none')
            return true;
        const previous = read();
        if (previous === undefined)
            return true;
        return dayOf(Date.parse(previous.at)) !== dayOf(now);
    };
    const compress = () => {
        if (handle === undefined)
            return { need: 'none' };
        const result = compactDb(handle, { force: vacuumRequested(handle) });
        return { need: result.action, ...(result.error === undefined ? {} : { error: result.error }) };
    };
    return {
        due,
        run(now = Date.now()) {
            if (handle === undefined || !due(now))
                return undefined;
            const db = handle.db;
            const derivedDb = indexHandle?.db ?? db;
            const problems = [];
            let records = 0;
            let indexed = 0;
            let vectors = 0;
            try {
                db.exec('PRAGMA optimize=0x10002');
            }
            catch (error) {
                problems.push(`PRAGMA optimize 没跑成（${errorText(error)}）：查询规划器统计还是旧的`);
            }
            try {
                const row = db
                    .prepare(`SELECT (SELECT count(*) FROM records) AS total,
                    (SELECT count(*) FROM records_fts) AS indexed`)
                    .get();
                records = numeric(row?.['total']);
                indexed = numeric(row?.['indexed']);
                if (records !== indexed) {
                    problems.push(`记录 ${records} 条 / 检索索引 ${indexed} 条（差 ${Math.abs(records - indexed)}）：差的那些搜不到；一次性缺口走外部修补，启动路径不补`);
                }
                const chunkFts = derivedDb
                    .prepare(`SELECT (SELECT count(*) FROM memory_chunks WHERE kind IN ('message', 'episode')) AS total,
                    (SELECT count(*) FROM memory_chunks_fts) AS indexed`)
                    .get();
                const chunkTotal = numeric(chunkFts?.['total']);
                const chunkIndexed = numeric(chunkFts?.['indexed']);
                if (chunkTotal !== chunkIndexed) {
                    problems.push(`记忆块 ${chunkTotal} 条 / 检索索引 ${chunkIndexed} 条（差 ${Math.abs(chunkTotal - chunkIndexed)}）：这些块搜不到；一次性缺口走外部重建脚本，启动不重建`);
                }
                const dangling = db
                    .prepare(`SELECT count(*) AS c FROM records_fts f
             LEFT JOIN records r ON r.rid = f.rid WHERE r.rid IS NULL`)
                    .get();
                const orphaned = numeric(dangling?.['c']);
                if (orphaned > 0) {
                    problems.push(`检索索引里 ${orphaned} 行指向已删记录：检索时会 JOIN 滤掉，但说明删除路径漏了一处`);
                }
                const scopes = derivedDb
                    .prepare("SELECT scope, count(*) AS c, max(idx) + 1 AS need FROM vectors WHERE scope <> 'chunk' GROUP BY scope")
                    .all();
                for (const scope of scopes) {
                    const name = text(scope['scope']);
                    const count = numeric(scope['c']);
                    const need = numeric(scope['need']);
                    vectors += count;
                    if (count !== need) {
                        problems.push(`向量 ${name} 的 idx 有洞（${count} 行占了 ${need} 个位置）：这个 scope 的向量检索已退回字面，重新构建索引即可`);
                    }
                }
                const chunk = derivedDb
                    .prepare(`SELECT (SELECT points FROM vector_meta WHERE scope = 'chunk') AS points,
                    (SELECT count(*) FROM vector_chunk_rows WHERE scope = 'chunk') AS rows,
                    (SELECT count(*) FROM vectors WHERE scope = 'chunk') AS legacy`)
                    .get();
                const deadRow = derivedDb
                    .prepare("SELECT count(*) AS c FROM vector_dead WHERE scope = 'chunk'")
                    .get();
                const chunkRows = numeric(chunk?.['rows']);
                const chunkPoints = numeric(chunk?.['points']);
                vectors += chunkRows;
                if (chunkRows !== chunkPoints) {
                    problems.push(`向量 chunk 记录 ${chunkPoints} 点 / 行表 ${chunkRows} 行：面板会显示已建完但实际有洞，重新构建索引即可`);
                }
                const chunkLegacy = numeric(chunk?.['legacy']);
                if (chunkLegacy > 0) {
                    problems.push(`向量 chunk 仍有 ${chunkLegacy} 行留在旧 float 表：v23 后只读行表，这些行只会占体积，重建索引会清掉`);
                }
                const chunkDead = numeric(deadRow?.['c']);
                if (chunkDead > 0) {
                    problems.push(`向量 chunk 队列有 ${chunkDead} 条死信：这些 chunk 当前搜不到；重建索引可重试，死信内容会落盘保留`);
                }
            }
            catch (error) {
                problems.push(`体检没跑完（${errorText(error)}）：这次的不一致没查出来，下次唤醒再试`);
            }
            try {
                const rows = derivedDb
                    .prepare(`SELECT vkey FROM vectors WHERE scope = 'records'
             AND generation = (SELECT generation FROM vector_meta WHERE scope = 'records')`)
                    .all();
                let owned = 0;
                for (const row of rows) {
                    const key = text(row['vkey']);
                    if (!key.startsWith('r:'))
                        continue;
                    const kind = key.slice(2).split(':')[0] ?? '';
                    if (isOwnedKind(kind))
                        owned += 1;
                }
                if (owned > 0) {
                    problems.push(`向量 records 里还有 ${owned} 行专用 kind：后台同步按通用 kind 重算时会清掉，一直不变说明同步没跑完`);
                }
            }
            catch (error) {
                problems.push(`检查遗留向量时读失败（${errorText(error)}）：这不影响检索，下次再核`);
            }
            const compacted = compress();
            if (compacted.error !== undefined) {
                problems.push(`空间维护没跑成（${compacted.error}）：库暂时不会缩小，下次空闲再试`);
            }
            const space = handle === undefined ? undefined : spaceOf(handle);
            const report = {
                at: new Date(now).toISOString(),
                problems,
                records,
                indexed,
                vectors,
                ...(space === undefined ? {} : { dbBytes: space.dbBytes, walBytes: space.walBytes }),
                compact: compacted.need,
            };
            ledger.update(LEDGER_KEYS.maintenance, () => report);
            return report;
        },
        compact() {
            if (handle === undefined)
                return 'none';
            const idle = options.idleMs?.();
            if (idle !== undefined && idle < IDLE_FOR_COMPACT)
                return 'none';
            const result = compress();
            if (result.error !== undefined)
                return 'none';
            return result.need;
        },
        last: read,
    };
}
