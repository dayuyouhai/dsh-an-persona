export type ClaimType = 'fact' | 'inference' | 'state' | 'speculation';
export interface Claim {
    type: ClaimType;
    evidence?: string[];
    basedOn?: string[];
    bridge?: string;
}
export declare function parseClaim(raw: unknown): Claim | undefined;
