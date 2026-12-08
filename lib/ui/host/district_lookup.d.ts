export interface DistrictHit {
    city: string;
    district: string;
    adcode: number;
    cityAdcode: number;
}
export interface DistrictLookup {
    locate(lat: number, lon: number, hintCity: string): Promise<DistrictHit | undefined>;
}
export declare function createDistrictLookup(options?: {
    root?: string;
}): DistrictLookup;
export declare function locateDistrict(lat: number, lon: number, hintCity: string): Promise<DistrictHit | undefined>;
