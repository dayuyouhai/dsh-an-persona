import { nearestCity } from '../../core/china_cities.js';
import { locateDistrict } from './district_lookup.js';
import { readJsonBody, sendJson } from './http.js';
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : {};
}
export async function handleWeatherWrite(req, res, deps) {
    let body;
    try {
        body = await readJsonBody(req, 8 * 1024);
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
        return;
    }
    const patch = { ...asRecord(body) };
    let locatedCity;
    let locatedDistrict;
    if (patch['mode'] === 'auto' && typeof patch['lat'] === 'number' && typeof patch['lon'] === 'number') {
        const near = nearestCity(patch['lat'], patch['lon']);
        if (near === undefined) {
            sendJson(res, 400, { ok: false, error: { code: 'locate-unavailable', message: '当前位置不在支持的城市范围内' } });
            return;
        }
        const district = deps.districtLocator === undefined
            ? await locateDistrict(patch['lat'], patch['lon'], near.name)
            : await deps.districtLocator.locate(patch['lat'], patch['lon'], near.name);
        const city = district?.city ?? near.name;
        patch['city'] = city;
        patch['district'] = district?.district ?? '';
        delete patch['lat'];
        delete patch['lon'];
        locatedCity = city;
        if ((district?.district ?? '') !== '')
            locatedDistrict = district?.district;
    }
    else if (patch['city'] !== undefined || patch['mode'] === 'manual' || patch['mode'] === 'auto') {
        patch['district'] = '';
    }
    const result = deps.weatherSettings.save(patch);
    if (result.ok) {
        await deps.weather?.refreshNow?.();
        sendJson(res, 200, {
            ok: true,
            weather: result.settings,
            ...(deps.weather === undefined ? {} : { status: deps.weather.status() }),
            ...(locatedCity === undefined ? {} : { locatedCity }),
            ...(locatedDistrict === undefined ? {} : { locatedDistrict }),
        });
        return;
    }
    if (result.error === 'no-valid-field') {
        sendJson(res, 200, {
            ok: true,
            weather: deps.weatherSettings.current(),
            unchanged: true,
            ...(deps.weather === undefined ? {} : { status: deps.weather.status() }),
            ...(locatedCity === undefined ? {} : { locatedCity }),
            ...(locatedDistrict === undefined ? {} : { locatedDistrict }),
        });
        return;
    }
    sendJson(res, 400, { ok: false, error: { code: result.error ?? 'weather-failed' } });
}
