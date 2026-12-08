function compact(name) {
    return name.replace(/\s+/gu, '').trim();
}
export function weatherPlaceForms(name) {
    const full = compact(name);
    if (full === '')
        return [];
    const withoutCity = full.replace(/(?:特别行政区|自治州|地区|盟|市)$/u, '');
    const withoutDistrict = full.replace(/(?:自治县|自治旗|特别行政区|市|区|县|旗)$/u, '');
    return [...new Set([full, withoutCity, withoutDistrict].filter((value) => value !== ''))];
}
function cityCodeOf(entry) {
    if (entry.code !== undefined && entry.code !== '')
        return entry.code;
    const districts = entry.districts ?? {};
    return districts[Object.keys(districts)[0] ?? ''];
}
export function resolveWeatherCode(index, city, district) {
    const cityEntry = weatherPlaceForms(city)
        .map((name) => index.cities[name])
        .find((entry) => entry !== undefined);
    if (cityEntry === undefined)
        return undefined;
    const cityCode = cityCodeOf(cityEntry);
    if (cityCode === undefined)
        return undefined;
    const districts = cityEntry.districts ?? {};
    for (const name of weatherPlaceForms(district)) {
        const code = districts[name];
        if (code !== undefined)
            return { code, cityCode, districtMatched: true };
    }
    return { code: cityCode, cityCode, districtMatched: false };
}
