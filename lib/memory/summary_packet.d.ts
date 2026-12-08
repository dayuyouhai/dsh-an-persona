import type { ChatRow, ChatSource } from './lookup_kernel.js';
import type { SummaryChat } from './summary_packet_quotes.js';
import type { SummaryIndex, SummaryNode } from './summary_index.js';
export type { SummaryChat } from './summary_packet_quotes.js';
export type SummaryPacketLevel = 'day' | 'section' | 'session' | 'window';
export type SummaryCoverage = 'full' | 'partial';
export interface SummaryPacketSection {
    key: string;
    from: string;
    to: string;
    title: string;
    text: string;
}
export interface SummaryPacketSession {
    key: string;
    from: string;
    to: string;
    text: string;
}
export interface SummaryPacket {
    key: string;
    level: SummaryPacketLevel;
    date: string;
    from: string;
    to: string;
    title: string;
    text: string;
    sections: SummaryPacketSection[];
    sessions: SummaryPacketSession[];
    chats: SummaryChat[];
    counts: {
        sessions: number;
        chats: number;
    };
    coverage: SummaryCoverage;
    focus: string;
    matchCount: number;
    pointers: string[];
    maxChars: number;
}
export interface SummaryPacketInput {
    index: SummaryIndex;
    chat?: ChatSource;
    chatById?: (id: string) => ChatRow | undefined;
    query?: string;
    since?: string;
    until?: string;
    limit?: number;
}
export declare function packetOfNode(node: SummaryNode, deps: Pick<SummaryPacketInput, 'index' | 'chat' | 'chatById'>): SummaryPacket;
export declare function buildSummaryPackets(input: SummaryPacketInput): SummaryPacket[];
