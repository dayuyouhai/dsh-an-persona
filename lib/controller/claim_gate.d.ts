import type { Claim } from '../llm/claim.js';
export type ClaimBlockReason = 'claim-missing' | 'claim-speculation' | 'claim-unverified' | 'claim-bridge-missing' | 'claim-accusation';
export interface ClaimGateInput {
    required: boolean;
    claim?: Claim;
    said: string;
    evidenceTexts: string[];
}
export declare function claimGate(input: ClaimGateInput): ClaimBlockReason | undefined;
