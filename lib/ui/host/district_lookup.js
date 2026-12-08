import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bboxContains, districtAt, nearestDistrict, sameCityName, shortCityName, wgs84ToGcj02, } from '../../core/admin_geo.js';
const CITY_REL = join('assets', 'geo', 'districts');
function ancestors(start) {
    const list = [];
    let cursor = resolve(start);
    for (let depth = 0; depth < 8; depth += 1) {
        list.push(cursor);
        const parent = dirname(cursor);
        if (parent === cursor)
            break;
        cursor = parent;
    }
    return list;
}
function assetRoots() {
    const starts = [];
    try {
        starts.push(dirname(fileURLToPath(import.meta.url)));
    }
    catch {
    }
    if (typeof process.argv[1] === 'string' && process.argv[1] !== '')
        starts.push(dirname(process.argv[1]));
    const home = process.env['DSH_HOME'];
    const profile = process.env['DSH_PROFILE'];
    if (typeof home === 'string' && typeof profile === 'string') {
        starts.push(join(home, 'profiles', profile, 'node_modules', 'dsh-an-persona'));
    }
    const roots = starts.flatMap(ancestors);
    return [...new Set(roots)]
        .map((root) => join(root, CITY_REL))
        .filter((root) => existsSync(join(root, 'index.json')));
}
function centerDistance(city, lon, lat) {
    const center = city.center;
    if (center === undefined)
        return Number.POSITIVE_INFINITY;
    return (center[0] - lon) ** 2 + (center[1] - lat) ** 2;
}
function nearestCityAt(cities, lon, lat) {
    let best;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const city of cities) {
        const distance = centerDistance(city, lon, lat);
        if (distance < bestDistance) {
            best = city;
            bestDistance = distance;
        }
    }
    return best;
}
export function createDistrictLookup(options = {}) {
    const roots = options.root === undefined ? assetRoots() : [resolve(options.root)];
    let indexPromise;
    let cachedAdcode;
    let cachedFeatures;
    const readJson = async (file) => {
        try {
            return JSON.parse(await readFile(file, 'utf8'));
        }
        catch {
            return undefined;
        }
    };
    const loadIndex = () => {
        if (indexPromise === undefined) {
            indexPromise = (async () => {
                for (const root of roots) {
                    const data = await readJson(join(root, 'index.json'));
                    if (data !== undefined && Array.isArray(data.cities))
                        return data;
                }
                return undefined;
            })();
        }
        return indexPromise;
    };
    const loadCity = async (city) => {
        if (cachedAdcode === city.adcode && cachedFeatures !== undefined)
            return cachedFeatures;
        let data;
        for (const root of roots) {
            data = await readJson(join(root, `${city.adcode}.json`));
            if (data !== undefined)
                break;
        }
        if (data === undefined || !Array.isArray(data.features)) {
            return undefined;
        }
        cachedAdcode = city.adcode;
        cachedFeatures = data.features;
        return cachedFeatures;
    };
    return {
        async locate(lat, lon, hintCity) {
            if (!Number.isFinite(lat) || !Number.isFinite(lon))
                return undefined;
            const index = await loadIndex();
            if (index === undefined || index.cities.length === 0)
                return undefined;
            const [gcjLon, gcjLat] = wgs84ToGcj02(lon, lat);
            const containing = index.cities.filter((city) => bboxContains(city.bbox, gcjLon, gcjLat));
            const city = containing.length > 0
                ? nearestCityAt(containing, gcjLon, gcjLat)
                : index.cities.find((item) => sameCityName(item.name, hintCity));
            if (city === undefined)
                return undefined;
            const features = await loadCity(city);
            if (features === undefined)
                return undefined;
            const hit = districtAt(features, gcjLon, gcjLat)
                ?? (bboxContains(city.bbox, gcjLon, gcjLat) ? nearestDistrict(features, gcjLon, gcjLat) : undefined);
            if (hit === undefined)
                return undefined;
            const cityName = sameCityName(city.name, hintCity) ? hintCity : shortCityName(city.name);
            const district = sameCityName(hit.properties.name, cityName) ? '' : hit.properties.name;
            return {
                city: cityName,
                district,
                adcode: hit.properties.adcode,
                cityAdcode: city.adcode,
            };
        },
    };
}
const defaultLookup = createDistrictLookup();
export function locateDistrict(lat, lon, hintCity) {
    return defaultLookup.locate(lat, lon, hintCity);
}
