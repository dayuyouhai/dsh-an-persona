export type PortId = 'initiative' | 'diary' | 'day' | 'memory' | 'audit' | 'knowledge' | 'ops' | 'dialogue';
export interface InitiativePort {
    wake: {
        poke(): Promise<'ran' | 'skipped'>;
        nextRemindAt(): number | undefined;
    };
}
export interface DiaryPort {
    due(): string | undefined;
    write(date: string): Promise<void>;
}
export interface MemoryPort {
    consolidation: {
        sweep(): Promise<void>;
    };
    liveSession: {
        closeDue(): number;
    };
}
export interface AuditPort {
    run(): Promise<unknown>;
}
export interface KnowledgePort {
    autoLearn?: {
        dueAt(): number | undefined;
        check(): Promise<unknown>;
    };
    learnMerge?: {
        dueAt(): number | undefined;
        run(): Promise<'ran' | 'skipped'>;
    };
}
export interface OpsPort {
    maintenance: {
        due(): boolean;
        run(): void;
        compact?(): void;
    };
    vectors?: {
        pending(): number;
        drain(limit?: number): Promise<{
            pending: number;
            processed: number;
            dead: number;
            error?: string;
        } | undefined>;
    };
    backup: {
        dueAt(): number | undefined;
        run(): void;
    };
}
export interface DialoguePort {
    idle(): boolean;
}
export interface PortMap {
    initiative: InitiativePort;
    diary: DiaryPort;
    day: DiaryPort;
    memory: MemoryPort;
    audit: AuditPort;
    knowledge: KnowledgePort;
    ops: OpsPort;
    dialogue: DialoguePort;
}
export interface PortsApi {
    get<K extends PortId>(id: K): PortMap[K];
}
