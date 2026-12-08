export type GeoPoint = [number, number];
export interface GeoPolygon {
    type: 'Polygon';
    coordinates: GeoPoint[][];
}
export interface GeoMultiPolygon {
    type: 'MultiPolygon';
    coordinates: GeoPoint[][][];
}
export type GeoGeometry = GeoPolygon | GeoMultiPolygon;
export interface DistrictProperties {
    adcode: number;
    name: string;
    center?: GeoPoint;
}
export interface DistrictFeature {
    type: 'Feature';
    properties: DistrictProperties;
    geometry: GeoGeometry;
}
export interface CityIndexEntry {
    adcode: number;
    name: string;
    province: string;
    center?: GeoPoint;
    bbox?: [number, number, number, number];
    count: number;
}
export interface DistrictIndexFile {
    version: number;
    coordinate: string;
    source: string;
    cities: CityIndexEntry[];
}
export interface DistrictFile {
    type: 'FeatureCollection';
    properties: {
        adcode: number;
        name: string;
        province: string;
        coordinate: string;
        source: string;
    };
    features: DistrictFeature[];
}
export declare function normalizeAdminName(name: string): string;
export declare function sameCityName(left: string, right: string): boolean;
export declare function shortCityName(name: string): string;
export declare function wgs84ToGcj02(lon: number, lat: number): GeoPoint;
export declare function bboxContains(bbox: [number, number, number, number] | undefined, lon: number, lat: number): boolean;
export declare function pointInRing(point: GeoPoint, ring: GeoPoint[]): boolean;
export declare function featureBbox(feature: DistrictFeature): [number, number, number, number] | undefined;
export declare function districtAt(features: DistrictFeature[], lon: number, lat: number): DistrictFeature | undefined;
export declare function nearestDistrict(features: DistrictFeature[], lon: number, lat: number): DistrictFeature | undefined;
