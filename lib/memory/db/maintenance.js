import { LEDGER_KEYS } from './ledger.js';
import { localDay } from '../../core/time.js';
import { compactDb, compactNeed, spaceOf, vacuumRequested } from './compact.js';
import { isOwnedKind, NO_FTS_RECORD_KINDS } from '../record_kinds.js';
import { ORPHAN_FTS_KIND, sweepRedundantRecordFts } from './record_fts.js';
const REPORT_VERSION = 4;
const NO_FTS_KINDS = [...NO_FTS_RECORD_KINDS];
const NO_FTS_IN = NO_FTS_KINDS.map(() => '?').join(', ');
const RETRY_SWEEP_MS = 60 * 60_000;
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
    const read = () => {
        const report = ledger.read(LEDGER_KEYS.maintenance);
        return report?.v === REPORT_VERSION ? report : undefined;
    };
    const pressure = () => (handle === undefined ? 'none' : compactNeed(spaceOf(handle), vacuumRequested(handle)));
    const due = (now = Date.now()) => {
        if (handle === undefined)
            return false;
        if (pressure() !== 'none')
            return true;
        const previous = read();
        if (previous === undefined)
            return true;
        const at = Date.parse(previous.at);
        if ((previous.gap?.redundant ?? 0) > 0)
            return Number.isFinite(at) ? now - at >= RETRY_SWEEP_MS : true;
        return dayOf(at) !== dayOf(now);
    };
    const compress = () => {
        if (handle === undefined)
            return { need: 'none' };
        const result = compactDb(handle, { force: vacuumRequested(handle) });
        return { need: result.action, ...(result.error === undefined ? {} : { error: result.error }) };
    };
    const inspect = (source, now, optimize, sweep) => {
        const db = source.db;
        const derivedDb = indexHandle?.db ?? db;
        const problems = [];
        const notes = [];
        let records = 0;
        let indexed = 0;
        let vectors = 0;
        let gap;
        if (optimize) {
            try {
                db.exec('PRAGMA optimize=0x10002');
            }
            catch (error) {
                problems.push(`PRAGMA optimize 没跑成（${errorText(error)}）：查询规划器统计还是旧的`);
            }
        }
        try {
            const row = db
                .prepare(`SELECT (SELECT count(*) FROM records WHERE kind NOT IN (${NO_FTS_IN})) AS total,
                  (SELECT count(*) FROM records_fts) AS indexed`)
                .get(...NO_FTS_KINDS);
            records = numeric(row?.['total']);
            indexed = numeric(row?.['indexed']);
            if (records !== indexed) {
                const detail = db
                    .prepare(`SELECT (SELECT count(*) FROM records r WHERE r.kind NOT IN (${NO_FTS_IN})
                       AND NOT EXISTS (SELECT 1 FROM records_fts f WHERE f.rowid = r.rid)) AS missing,
                    (SELECT count(*) FROM records_fts f
                       WHERE NOT EXISTS (SELECT 1 FROM records r WHERE r.rid = f.rowid)) AS orphaned,
                    (SELECT count(*) FROM records_fts f JOIN records r ON r.rid = f.rowid
                       WHERE r.kind IN (${NO_FTS_IN})) AS stray`)
                    .get(...NO_FTS_KINDS, ...NO_FTS_KINDS);
                const missing = numeric(detail?.['missing']);
                const orphaned = numeric(detail?.['orphaned']);
                const stray = numeric(detail?.['stray']);
                const redundant = orphaned + stray;
                gap = { missing, redundant };
                if (missing > 0) {
                    problems.push(`记录 ${records} 条 / 检索索引 ${indexed} 条：其中 ${missing} 条没有检索索引，这几条搜不到；一次性缺口走外部修补，启动路径不补`);
                }
                if (redundant > 0) {
                    const why = [
                        orphaned > 0 ? `指向已删记录 ${orphaned} 行` : '',
                        stray > 0 ? `本不该建索引的 ${NO_FTS_KINDS.join('/')} ${stray} 行` : '',
                    ]
                        .filter((part) => part !== '')
                        .join('、');
                    const head = `检索索引比记录多 ${redundant} 行（${why}）：这些行检索时本来就取不到，不影响搜索`;
                    problems.push(sweep === undefined
                        ? `${head}；下一次日常维护会清掉`
                        : sweep.error !== undefined
                            ? `${head}；清扫没跑成（${sweep.error}），下次空闲再试`
                            : `${head}；清扫删了 ${sweep.removed} 行仍有剩余，下次空闲再清`);
                }
            }
            if (sweep !== undefined && sweep.removed > 0) {
                const parts = sweep.kinds.map((item) => `${item.kind === ORPHAN_FTS_KIND ? '无对应记录' : item.kind} ${item.rows}`);
                notes.push(`清掉了 ${sweep.removed} 行多余检索索引（${parts.join('、')}）：不影响检索，说明写入或删除路径曾漏删过`);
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
            const scopes = derivedDb
                .prepare(`SELECT m.scope AS scope, m.generation AS generation, m.points AS points,
                  (SELECT count(*) FROM vectors v
                    WHERE v.scope = m.scope AND v.generation = m.generation) AS rows,
                  (SELECT coalesce(max(v.idx) + 1, 0) FROM vectors v
                    WHERE v.scope = m.scope AND v.generation = m.generation) AS span,
                  (SELECT count(*) FROM vectors v
                    WHERE v.scope = m.scope AND v.generation <> m.generation) AS old
             FROM vector_meta m WHERE m.scope <> 'chunk'`)
                .all();
            let oldTotal = 0;
            const oldParts = [];
            for (const scope of scopes) {
                const name = text(scope['scope']);
                const generation = numeric(scope['generation']);
                const points = numeric(scope['points']);
                const rows = numeric(scope['rows']);
                const span = numeric(scope['span']);
                const old = numeric(scope['old']);
                vectors += rows;
                if (old > 0) {
                    oldTotal += old;
                    oldParts.push(`${name} ${old}`);
                }
                if (rows !== points) {
                    problems.push(`向量 ${name} 第 ${generation} 代行数与点数对不上（${rows} 行 / ${points} 点）：read() 不认这一代，检索已退回字面；重建索引即可`);
                }
                else if (span !== points) {
                    problems.push(`向量 ${name} 第 ${generation} 代有洞（${rows} 行占了 ${span} 个位置）：read() 会整份放弃，检索已退回字面；重建索引即可`);
                }
            }
            if (oldTotal > 0) {
                notes.push(`旧代索引 ${oldTotal} 行（${oldParts.join('、')}）：不影响检索，确认新来源没问题后可在模型页删除`);
            }
            const orphanScopes = derivedDb
                .prepare(`SELECT scope, count(*) AS c FROM vectors WHERE scope <> 'chunk'
             AND scope NOT IN (SELECT scope FROM vector_meta) GROUP BY scope`)
                .all();
            for (const scope of orphanScopes) {
                problems.push(`向量 ${text(scope['scope'])} 有 ${numeric(scope['c'])} 行但没有 vector_meta：这些行没有归属，检索不会读；重建索引会覆盖`);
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
                problems.push(`向量 chunk 仍有 ${chunkLegacy} 行留在旧 float 表：v23 后只读行表，这些行只会占体积，删除旧索引或重建会清掉`);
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
        return {
            v: REPORT_VERSION,
            at: new Date(now).toISOString(),
            problems,
            ...(notes.length === 0 ? {} : { notes }),
            records,
            indexed,
            vectors,
            ...(gap === undefined ? {} : { gap }),
        };
    };
    return {
        due,
        run(now = Date.now()) {
            if (handle === undefined || !due(now))
                return undefined;
            const swept = sweepRedundantRecordFts(handle.db, { kinds: NO_FTS_KINDS });
            const report = inspect(handle, now, true, swept);
            if (swept.removed > 0)
                report.swept = swept.removed;
            const compacted = compress();
            if (compacted.error !== undefined) {
                report.problems.push(`空间维护没跑成（${compacted.error}）：库暂时不会缩小，下次空闲再试`);
            }
            const space = spaceOf(handle);
            report.dbBytes = space.dbBytes;
            report.walBytes = space.walBytes;
            report.compact = compacted.need;
            ledger.update(LEDGER_KEYS.maintenance, () => report);
            return report;
        },
        refresh() {
            if (handle === undefined)
                return undefined;
            const report = inspect(handle, Date.now(), false);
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
