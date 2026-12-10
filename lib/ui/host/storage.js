import { createJsonlStore } from '../../memory/store.js';
import { createStatementStore } from '../../memory/db/statement_store.js';
import { createDbBrowser } from '../../memory/db/browse.js';
import { createPersonAccountStore } from '../../memory/person_account.js';
import { installPersonaDb } from '../../memory/db/setup.js';
import { createLedger } from '../../memory/db/ledger.js';
import { createDbMaintenance } from '../../memory/db/maintenance.js';
import { createChatLog } from './chat_log.js';
import { createFileStore } from '../../memory/attachment_files.js';
import { createMindStore } from '../../memory/mind_store.js';
import { createPeopleStore } from '../../memory/people_store.js';
import { createReasoningLog } from '../../memory/reasoning.js';
import { createKnowledgeStore } from '../../memory/knowledge.js';
import { createDailyDiaryStore } from '../../memory/daily_diary.js';
import { createDaySummaryStore } from '../../memory/day_summary.js';
import { createSessionSummaryStore } from '../../memory/session_summary.js';
import { ensureSummaryKeys } from '../../memory/summary_keys.js';
import { createWeatherStore } from '../../memory/weather.js';
import { createLiveSessionStore } from '../../memory/live_session.js';
import { createSelfStats } from '../../memory/self_stats.js';
import { backfillStatements, writeStatement } from '../../memory/statement_ledger.js';
import { OWNER_SCOPE } from '../../core/scope.js';
export function createStorage(ctx, dataDir, note, chatHub) {
    const db = installPersonaDb(ctx, dataDir, note);
    const records = db?.records;
    const accounts = db?.accounts ?? createPersonAccountStore(undefined);
    const store = createJsonlStore();
    const handle = db?.handle;
    const indexHandle = db?.indexHandle;
    const statements = handle === undefined ? undefined : createStatementStore(handle);
    const dbBrowse = handle === undefined ? undefined : createDbBrowser(handle);
    const ledger = createLedger(handle);
    const liveSession = createLiveSessionStore(records);
    const broadcast = (scope, entry) => {
        chatHub?.publish({
            id: entry.id, at: entry.at, role: entry.role, text: entry.text, scope,
            ...(entry.src === 'wake' ? { src: 'wake' } : {}),
            ...(entry.source === undefined ? {} : { source: entry.source }),
        });
    };
    const afterAppend = (scope, entry) => {
        if (entry.src !== 'wake') {
            try {
                liveSession.touch({ sourceScope: scope, personId: accounts.personOf(scope), at: entry.at });
            }
            catch (error) {
                note(`live-session:${error instanceof Error ? error.message : String(error)}`);
            }
        }
        try {
            writeStatement(statements, scope, entry);
        }
        catch (error) {
            note(`statement:${error instanceof Error ? error.message : String(error)}`);
        }
        broadcast(scope, entry);
    };
    const chatLog = createChatLog(records, {
        onAppend: (entry) => afterAppend(OWNER_SCOPE, entry),
    });
    if (statements !== undefined && !statements.hasBackfill()) {
        try {
            const entries = chatLog.all();
            backfillStatements(statements, entries, OWNER_SCOPE);
        }
        catch (error) {
            note(`statement-backfill:${error instanceof Error ? error.message : String(error)}`);
        }
    }
    const maintenance = createDbMaintenance({
        ...(handle === undefined ? {} : { handle }),
        ...(indexHandle === undefined ? {} : { indexHandle }),
        ledger,
        idleMs: () => {
            const last = chatLog.recent(1)[0];
            return last === undefined ? undefined : Date.now() - Date.parse(last.at);
        },
    });
    const chatOf = (scope) => createChatLog(records, {
        scope,
        onAppend: (entry) => afterAppend(scope, entry),
    });
    const chatScopes = (limit = 12) => {
        if (records === undefined)
            return [OWNER_SCOPE];
        try {
            const rows = records.query('SELECT scope, max(at) AS last FROM records WHERE kind = ? GROUP BY scope ORDER BY last DESC LIMIT ?', ['chat', Math.max(1, Math.min(50, limit))]);
            return [...new Set([OWNER_SCOPE, ...rows.map((row) => row.scope).filter((scope) => scope !== '')])];
        }
        catch {
            return [OWNER_SCOPE];
        }
    };
    const mindStore = createMindStore(handle);
    const peopleStore = createPeopleStore(handle);
    const fileStore = createFileStore(records, dataDir);
    const knowledge = createKnowledgeStore(records);
    const diary = createDailyDiaryStore(records);
    const day = createDaySummaryStore(records);
    const session = createSessionSummaryStore(records);
    if (records !== undefined)
        ensureSummaryKeys(records);
    const weather = createWeatherStore(records);
    const selfStats = createSelfStats({ knowledge, diary, mind: mindStore });
    const reasoning = createReasoningLog(records, {
        scope: OWNER_SCOPE,
        onFailure: (error) => note(`reasoning:write:${error instanceof Error ? error.message : String(error)}`),
    });
    return { records, handle, indexHandle, statements, dbBrowse, accounts, ledger, maintenance, chatLog, chatOf, chatScopes, mindStore, peopleStore, store, fileStore, reasoning, knowledge, diary, day, session, weather, liveSession, selfStats };
}
