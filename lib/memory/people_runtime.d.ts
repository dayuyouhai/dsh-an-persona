import type { RecordsDb } from './db/store.js';
import type { EventLog, EventRecord } from './events.js';
import type { PersonAccount } from './person_account.js';
import type { PeopleCard, RelationScore } from './people.js';
import { type DeleteCardResult } from './people_panel.js';
import { type FactQuote, type Impression, type ImpressionKind } from './people_belief.js';
import { type JudgmentApi } from './people_judgments.js';
import type { FactView } from './fact_view.js';
import { type TodoRef } from './people_todo.js';
import { type TodoDraft } from './todo_drafts.js';
import { type RemindPolicy } from './people_remind.js';
import type { PeopleStore } from './people_store.js';
export interface PeopleApplyInput {
    who?: string;
    relation?: RelationScore;
    impressions?: Array<{
        kind: ImpressionKind;
        text: string;
        why: string;
        weight: number;
        replaces?: string;
        quotes?: FactQuote[];
    }>;
    todoDrafts?: Array<{
        text: string;
        why: string;
        quote?: string;
        action?: string;
        done?: string;
    }>;
    closes?: string[];
    confirmed?: string[];
    terms: Array<{
        text: string;
        why: string;
        replaces?: string;
    }>;
    selfTerms?: Array<{
        text: string;
        why: string;
    }>;
    selfRefs?: Array<{
        text: string;
        why: string;
        replaces?: string;
    }>;
    dropTerms?: string[];
    dropSelfTerms?: string[];
    dropSelfRefs?: string[];
    basedOn: string[];
}
export interface PeopleRuntimeDeps {
    people?: PeopleStore;
    firstChatAt: () => string | undefined;
    records?: RecordsDb | undefined;
    remindPolicy?: () => RemindPolicy;
    labelFor?: (source: string) => string | undefined;
    accounts?: () => PersonAccount[];
    unlinkPerson?: (personId: string) => void;
    personOf?: (scope: string) => string;
    facts?: FactView;
}
export interface PeopleRuntime extends JudgmentApi {
    log: EventLog;
    all(): EventRecord[];
    ownerCard(): PeopleCard;
    cards(): PeopleCard[];
    cardFor(scope: string): PeopleCard | undefined;
    ensureCard(scope: string): PeopleCard | undefined;
    personLines(scope?: string): string[];
    retireImpression(who: string, id: string): boolean;
    reviseImpression(who: string, id: string, text: string): boolean;
    deleteCard(who: string): DeleteCardResult;
    personNote(scope?: string, focus?: string): string[];
    calls(): string[];
    selfCalls(): string[];
    noteCalls(said: string): number;
    noteSelfCalls(said: string): number;
    hasOpenPending(): boolean;
    openImpressionRefs(scope?: string): Array<{
        id: string;
        text: string;
        kind: string;
    }>;
    openFactRefs(scope?: string): Array<{
        id: string;
        text: string;
    }>;
    saveOwner(patch: unknown): {
        ok: boolean;
        error?: string;
        card?: PeopleCard;
    };
    todos(): TodoRef[];
    closeByIds(ids: string[]): number;
    confirmByIds(ids: string[]): number;
    markAskedByIds(ids: string[]): number;
    unasked(limit?: number): Array<{
        id: string;
        text: string;
    }>;
    proposeDrafts(entries: Array<{
        text: string;
        at?: string;
        why?: string;
        quote?: string;
        action?: string;
        done?: string;
    }>): number;
    drafts(): TodoDraft[];
    setDueByIds(entries: Array<{
        id: string;
        at: string;
    }>): number;
    markRemindedByIds(ids: string[], policy?: RemindPolicy): number;
    dueReminders(now?: number, policy?: RemindPolicy): Impression[];
    nextDueReminder(now?: number, policy?: RemindPolicy): {
        item: Impression;
        fireAt: number;
    } | undefined;
    settleReminded(now?: number): number;
    apply(input: PeopleApplyInput): string[];
    setTermPref(text: string): void;
    noteTermHeard(text: string): void;
    preferredTerm: () => string | undefined;
    verify(): string[];
}
export declare function createPeopleRuntime(deps: PeopleRuntimeDeps): PeopleRuntime;
