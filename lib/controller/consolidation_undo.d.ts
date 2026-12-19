export interface GrowthRef {
    id: string;
    why: string;
}
export declare function buildGrowthBlock(list: GrowthRef[], limit?: number): string;
export interface TermRef {
    id: string;
    why: string;
}
export declare function buildTermBlock(list: TermRef[], ta?: string): string;
export declare function buildSelfTermBlock(list: TermRef[], ta?: string): string;
export declare function buildSelfRefBlock(list: TermRef[], ta?: string): string;
