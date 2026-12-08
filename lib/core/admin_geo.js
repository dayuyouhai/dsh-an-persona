export function normalizeAdminName(name) {
    return name.replace(/\s+/gu, '').replace(/(?:特别行政区|自治州|地区|市|盟)$/u, '');
}
export function sameCityName(left, right) {
    const a = normalizeAdminName(left);
    const b = normalizeAdminName(right);
    return a !== '' && a === b;
}
export function shortCityName(name) {
    const trimmed = name.replace(/\s+/gu, '').trim();
    if (/自治州$/u.test(trimmed))
        return trimmed;
    return trimmed.replace(/(?:特别行政区|地区|市|盟)$/u, '');
}
function outOfChina(lat, lon) {
    return lon < 72.004 || lon > 137.8347 || lat < 0.8293 || lat > 55.8271;
}
function transformLat(x, y) {
    let value = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    value += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
    value += (20 * Math.sin(y * Math.PI) + 40 * Math.sin(y / 3 * Math.PI)) * 2 / 3;
    value += (160 * Math.sin(y / 12 * Math.PI) + 320 * Math.sin(y * Math.PI / 30)) * 2 / 3;
    return value;
}
function transformLon(x, y) {
    let value = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    value += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
    value += (20 * Math.sin(x * Math.PI) + 40 * Math.sin(x / 3 * Math.PI)) * 2 / 3;
    value += (150 * Math.sin(x / 12 * Math.PI) + 300 * Math.sin(x / 30 * Math.PI)) * 2 / 3;
    return value;
}
export function wgs84ToGcj02(lon, lat) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || outOfChina(lat, lon))
        return [lon, lat];
    const a = 6378245.0;
    const ee = 0.00669342162296594323;
    let dLat = transformLat(lon - 105, lat - 35);
    let dLon = transformLon(lon - 105, lat - 35);
    const radLat = lat / 180 * Math.PI;
    let magic = Math.sin(radLat);
    magic = 1 - ee * magic * magic;
    const sqrtMagic = Math.sqrt(magic);
    dLat = dLat * 180 / ((a * (1 - ee)) / (magic * sqrtMagic) * Math.PI);
    dLon = dLon * 180 / (a / sqrtMagic * Math.cos(radLat) * Math.PI);
    return [lon + dLon, lat + dLat];
}
export function bboxContains(bbox, lon, lat) {
    if (bbox === undefined)
        return false;
    return lon >= bbox[0] && lon <= bbox[2] && lat >= bbox[1] && lat <= bbox[3];
}
function pointOnSegment(point, start, end) {
    const cross = (point[1] - start[1]) * (end[0] - start[0]) - (point[0] - start[0]) * (end[1] - start[1]);
    if (Math.abs(cross) > 1e-9)
        return false;
    return point[0] >= Math.min(start[0], end[0]) - 1e-9
        && point[0] <= Math.max(start[0], end[0]) + 1e-9
        && point[1] >= Math.min(start[1], end[1]) - 1e-9
        && point[1] <= Math.max(start[1], end[1]) + 1e-9;
}
export function pointInRing(point, ring) {
    let inside = false;
    for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
        const start = ring[previous];
        const end = ring[index];
        if (pointOnSegment(point, start, end))
            return true;
        const intersects = (start[1] > point[1]) !== (end[1] > point[1])
            && point[0] < (end[0] - start[0]) * (point[1] - start[1]) / (end[1] - start[1] || Number.EPSILON) + start[0];
        if (intersects)
            inside = !inside;
    }
    return inside;
}
function pointInPolygon(point, rings) {
    if (rings.length === 0 || !pointInRing(point, rings[0]))
        return false;
    for (let index = 1; index < rings.length; index += 1) {
        if (pointInRing(point, rings[index]))
            return false;
    }
    return true;
}
export function featureBbox(feature) {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const visit = (value) => {
        if (!Array.isArray(value))
            return;
        if (typeof value[0] === 'number' && typeof value[1] === 'number') {
            box[0] = Math.min(box[0], value[0]);
            box[1] = Math.min(box[1], value[1]);
            box[2] = Math.max(box[2], value[0]);
            box[3] = Math.max(box[3], value[1]);
            return;
        }
        for (const child of value)
            visit(child);
    };
    visit(feature.geometry.coordinates);
    return box.every(Number.isFinite) ? box : undefined;
}
export function districtAt(features, lon, lat) {
    const point = [lon, lat];
    for (const feature of features) {
        const box = featureBbox(feature);
        if (!bboxContains(box, lon, lat))
            continue;
        const geometry = feature.geometry;
        const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
        if (polygons.some((rings) => pointInPolygon(point, rings)))
            return feature;
    }
    return undefined;
}
export function nearestDistrict(features, lon, lat) {
    let best;
    for (const feature of features) {
        const center = feature.properties.center;
        if (center === undefined)
            continue;
        const distance = (center[0] - lon) ** 2 + (center[1] - lat) ** 2;
        if (best === undefined || distance < best.distance)
            best = { feature, distance };
    }
    return best?.feature;
}
