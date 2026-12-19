const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const J1970 = 2440588;
const J2000 = 2451545;
const CST_MS = 8 * HOUR_MS;
const EARTH_TILT = RAD * 23.4397;
const SUN_HORIZON = RAD * -0.833;
const MOON_HORIZON = RAD * 0.133;
const sin = Math.sin;
const cos = Math.cos;
const tan = Math.tan;
const asin = Math.asin;
const acos = Math.acos;
const atan2 = Math.atan2;
function toDays(ms) {
    return ms / DAY_MS - 0.5 + J1970 - J2000;
}
function rightAscension(l, b) {
    return atan2(sin(l) * cos(EARTH_TILT) - tan(b) * sin(EARTH_TILT), cos(l));
}
function declination(l, b) {
    return asin(sin(b) * cos(EARTH_TILT) + cos(b) * sin(EARTH_TILT) * sin(l));
}
function altitude(H, phi, dec) {
    return asin(sin(phi) * sin(dec) + cos(phi) * cos(dec) * cos(H));
}
function solarMeanAnomaly(d) {
    return RAD * (357.5291 + 0.98560028 * d);
}
function eclipticLongitude(M) {
    const C = RAD * (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M));
    return M + C + RAD * 102.9372 + Math.PI;
}
function sunCoords(d) {
    const M = solarMeanAnomaly(d);
    const L = eclipticLongitude(M);
    return { dec: declination(L, 0), ra: rightAscension(L, 0) };
}
const J0 = 0.0009;
function julianCycle(d, lw) {
    return Math.round(d - J0 - lw / (2 * Math.PI));
}
function approxTransit(Ht, lw, n) {
    return J0 + (Ht + lw) / (2 * Math.PI) + n;
}
function solarTransitJ(ds, M, L) {
    return J2000 + ds + 0.0053 * sin(M) - 0.0069 * sin(2 * L);
}
function fromJulian(j) {
    return (j + 0.5 - J1970) * DAY_MS;
}
function localMidnight(at) {
    return Math.floor((at + CST_MS) / DAY_MS) * DAY_MS - CST_MS;
}
function sunTimes(at, lat, lon) {
    const d = toDays(localMidnight(at) + 12 * HOUR_MS);
    const lw = RAD * -lon;
    const phi = RAD * lat;
    const n = julianCycle(d, lw);
    const ds = approxTransit(0, lw, n);
    const M = solarMeanAnomaly(ds);
    const L = eclipticLongitude(M);
    const dec = declination(L, 0);
    const noonJ = solarTransitJ(ds, M, L);
    const cosW = (sin(SUN_HORIZON) - sin(phi) * sin(dec)) / (cos(phi) * cos(dec));
    if (!(cosW >= -1 && cosW <= 1))
        return {};
    const w = acos(cosW);
    const a = approxTransit(w, lw, n);
    const setJ = solarTransitJ(a, M, L);
    const riseJ = noonJ - (setJ - noonJ);
    return { sunrise: fromJulian(riseJ), sunset: fromJulian(setJ) };
}
function moonCoords(d) {
    const L = RAD * (218.316 + 13.176396 * d);
    const M = RAD * (134.963 + 13.064993 * d);
    const F = RAD * (93.272 + 13.229350 * d);
    const l = L + RAD * 6.289 * sin(M);
    const b = RAD * 5.128 * sin(F);
    const dist = 385001 - 20905 * cos(M);
    return { ra: rightAscension(l, b), dec: declination(l, b), dist };
}
function siderealTime(d, lw) {
    return RAD * (280.16 + 360.9856235 * d) - lw;
}
function moonAltitude(at, lat, lon) {
    const lw = RAD * -lon;
    const phi = RAD * lat;
    const d = toDays(at);
    const c = moonCoords(d);
    const H = siderealTime(d, lw) - c.ra;
    const h = altitude(H, phi, c.dec);
    const denom = h / RAD + 5.10;
    if (denom < 1)
        return h;
    return h + RAD * 0.017 / tan(h + RAD * 10.26 / denom);
}
function moonTimes(at, lat, lon) {
    const start = localMidnight(at);
    let h0 = moonAltitude(start, lat, lon) - MOON_HORIZON;
    let rise;
    let set;
    for (let i = 1; i <= 24; i += 2) {
        const h1 = moonAltitude(start + i * HOUR_MS, lat, lon) - MOON_HORIZON;
        const h2 = moonAltitude(start + (i + 1) * HOUR_MS, lat, lon) - MOON_HORIZON;
        const a = (h0 + h2) / 2 - h1;
        const b = (h2 - h0) / 2;
        const xe = -b / (2 * a);
        const ye = (a * xe + b) * xe + h1;
        const disc = b * b - 4 * a * h1;
        let roots = 0;
        let dx = 0;
        let x1 = 0;
        let x2 = 0;
        if (disc >= 0) {
            dx = Math.sqrt(disc) / (Math.abs(a) * 2);
            x1 = xe - dx;
            x2 = xe + dx;
            if (Math.abs(x1) <= 1)
                roots += 1;
            if (Math.abs(x2) <= 1)
                roots += 1;
            if (x1 < -1)
                x1 = x2;
        }
        if (roots === 1) {
            if (h0 < 0)
                rise = i + x1;
            else
                set = i + x1;
        }
        else if (roots === 2) {
            rise = i + (ye < 0 ? -dx : dx);
            set = i + (ye < 0 ? dx : -dx);
        }
        if (rise !== undefined && set !== undefined)
            break;
        h0 = h2;
    }
    return {
        ...(rise === undefined ? {} : { moonrise: start + rise * HOUR_MS }),
        ...(set === undefined ? {} : { moonset: start + set * HOUR_MS }),
    };
}
function phaseName(phase) {
    if (phase < 0.02 || phase >= 0.98)
        return '新月';
    if (phase < 0.23)
        return '娥眉月';
    if (phase < 0.27)
        return '上弦月';
    if (phase < 0.48)
        return '盈凸月';
    if (phase < 0.52)
        return '满月';
    if (phase < 0.73)
        return '亏凸月';
    if (phase < 0.77)
        return '下弦月';
    return '残月';
}
export function moonPhase(at) {
    const d = toDays(at);
    const s = sunCoords(d);
    const m = moonCoords(d);
    const sunDist = 149_598_000;
    const phi = acos(sin(s.dec) * sin(m.dec) + cos(s.dec) * cos(m.dec) * cos(s.ra - m.ra));
    const inc = atan2(sunDist * sin(phi), m.dist - sunDist * cos(phi));
    const angle = atan2(cos(s.dec) * sin(s.ra - m.ra), sin(s.dec) * cos(m.dec) - cos(s.dec) * sin(m.dec) * cos(s.ra - m.ra));
    const fraction = (1 + cos(inc)) / 2;
    const phase = 0.5 + 0.5 * inc * (angle < 0 ? -1 : 1) / Math.PI;
    return {
        name: phaseName(phase),
        illumination: Math.round(fraction * 100),
        ageDays: Math.round(phase * 29.53 * 10) / 10,
        fraction: phase,
    };
}
function clockOf(at) {
    const shifted = ((at + CST_MS) % DAY_MS + DAY_MS) % DAY_MS;
    const minutes = Math.round(shifted / 60_000) % 1440;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
export function skyOf(at, latitude, longitude) {
    const sun = sunTimes(at, latitude, longitude);
    const moon = moonTimes(at, latitude, longitude);
    const phase = moonPhase(at);
    return {
        ...(sun.sunrise === undefined ? {} : { sunrise: clockOf(sun.sunrise) }),
        ...(sun.sunset === undefined ? {} : { sunset: clockOf(sun.sunset) }),
        ...(moon.moonrise === undefined ? {} : { moonrise: clockOf(moon.moonrise) }),
        ...(moon.moonset === undefined ? {} : { moonset: clockOf(moon.moonset) }),
        phase: phase.name,
        illumination: phase.illumination,
        ageDays: phase.ageDays,
        phaseFraction: phase.fraction,
    };
}
export function skyLine(at, latitude, longitude) {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude))
        return '';
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)
        return '';
    const sky = skyOf(at, latitude, longitude);
    const parts = [];
    if (sky.sunrise !== undefined)
        parts.push(`日出 ${sky.sunrise}`);
    if (sky.sunset !== undefined)
        parts.push(`日落 ${sky.sunset}`);
    if (sky.moonrise !== undefined)
        parts.push(`月出 ${sky.moonrise}`);
    if (sky.moonset !== undefined)
        parts.push(`月落 ${sky.moonset}`);
    parts.push(`月相 ${sky.phase} ${sky.illumination}%`);
    return parts.join(' · ');
}
