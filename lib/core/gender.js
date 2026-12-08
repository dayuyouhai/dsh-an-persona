export const PRONOUN = {
    male: '他',
    female: '她',
    none: 'Ta',
};
export const GENDER_VALUES = ['male', 'female', 'none'];
export function normalizeGender(value) {
    return value === 'male' || value === 'female' ? value : 'none';
}
export function pronounOf(value) {
    return PRONOUN[normalizeGender(value)];
}
export function genderFromText(value) {
    if (value === '男' || value === 'male')
        return 'male';
    if (value === '女' || value === 'female')
        return 'female';
    if (value === '无' || value === 'none')
        return 'none';
    return undefined;
}
