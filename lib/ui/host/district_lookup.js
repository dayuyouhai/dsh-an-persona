import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dshHome } from '../../core/paths.js';
import { bboxContains, districtAt, nearestDistrict, sameCityName, shortCityName, wgs84ToGcj02, } from '../../core/admin_geo.js';
const CITY_REL = join('assets', 'geo', 'districts');
const SOURCE_BASE = 'https://geo.datav.aliyun.com/areas_v3/bound';
const FETCH_TIMEOUT_MS = 6000;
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
function featuresOf(value) {
    if (typeof value !== 'object' || value === null)
        return undefined;
    const features = value.features;
    if (!Array.isArray(features))
        return undefined;
    const usable = features.filter((feature) => {
        if (typeof feature !== 'object' || feature === null)
            return false;
        const geometry = feature.geometry;
        if (typeof geometry !== 'object' || geometry === null)
            return false;
        const type = geometry.type;
        return type === 'Polygon' || type === 'MultiPolygon';
    });
    return usable.length > 0 ? usable : undefined;
}
export function createDistrictLookup(options = {}) {
    const roots = options.root === undefined ? assetRoots() : [resolve(options.root)];
    const cacheRoot = options.cacheRoot === undefined
        ? join(dshHome(), 'cache', 'dsh-an-persona', 'districts')
        : resolve(options.cacheRoot);
    const fetchJson = options.fetchJson ?? ((url, init) => fetch(url, init));
    let indexPromise;
    let cachedAdcode;
    let cachedFeatures;
    const inflight = new Map();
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
    const remember = (adcode, features) => {
        cachedAdcode = adcode;
        cachedFeatures = features;
        return features;
    };
    const fetchCity = async (adcode) => {
        try {
            const response = await fetchJson(`${SOURCE_BASE}/${adcode}_full.json`, {
                signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            });
            if (!response.ok)
                return undefined;
            return await response.json();
        }
        catch {
            return undefined;
        }
    };
    const writeCache = (adcode, data) => {
        try {
            mkdirSync(cacheRoot, { recursive: true });
            const target = join(cacheRoot, `${adcode}.json`);
            const tmp = `${target}.${process.pid}.tmp`;
            writeFileSync(tmp, JSON.stringify(data), 'utf8');
            renameSync(tmp, target);
        }
        catch {
        }
    };
    const loadCity = (city) => {
        if (cachedAdcode === city.adcode && cachedFeatures !== undefined)
            return Promise.resolve(cachedFeatures);
        const pending = inflight.get(city.adcode);
        if (pending !== undefined)
            return pending;
        const task = (async () => {
            for (const root of roots) {
                const features = featuresOf(await readJson(join(root, `${city.adcode}.json`)));
                if (features !== undefined)
                    return remember(city.adcode, features);
            }
            const cached = featuresOf(await readJson(join(cacheRoot, `${city.adcode}.json`)));
            if (cached !== undefined)
                return remember(city.adcode, cached);
            const fetched = await fetchCity(city.adcode);
            const features = featuresOf(fetched);
            if (features === undefined)
                return undefined;
            writeCache(city.adcode, fetched);
            return remember(city.adcode, features);
        })().finally(() => inflight.delete(city.adcode));
        inflight.set(city.adcode, task);
        return task;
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
