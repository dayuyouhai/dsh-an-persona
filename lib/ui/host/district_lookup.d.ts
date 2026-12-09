type FetchJson = (url: string, init?: {
    signal?: AbortSignal;
}) => Promise<{
    ok: boolean;
    status?: number;
    json(): Promise<unknown>;
}>;
export interface DistrictHit {
    city: string;
    district: string;
    adcode: number;
    cityAdcode: number;
}
export interface DistrictLookup {
    locate(lat: number, lon: number, hintCity: string): Promise<DistrictHit | undefined>;
}
export interface DistrictLookupOptions {
    root?: string;
    cacheRoot?: string;
    fetchJson?: FetchJson;
}
export declare function createDistrictLookup(options?: DistrictLookupOptions): DistrictLookup;
export declare function locateDistrict(lat: number, lon: number, hintCity: string): Promise<DistrictHit | undefined>;
export {};
