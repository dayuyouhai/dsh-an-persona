import { normalizeProfile } from './presets.js';
import { validateSelections } from './persona_compile.js';
const FIELD_LABEL = {
    name: '名字',
    gender: '性别',
    age: '年龄',
    must: '硬要求',
    forbid: '禁止',
};
function recordOf(input) {
    if (typeof input !== 'object' || input === null || Array.isArray(input))
        return null;
    return input;
}
function noteOf(input) {
    if (typeof input !== 'string')
        return undefined;
    const trimmed = input.trim();
    return trimmed === '' ? undefined : trimmed;
}
function ageError(record) {
    const raw = record['age'];
    if (raw === undefined || raw === null || raw === '')
        return undefined;
    if (typeof raw === 'number')
        return Number.isFinite(raw) ? undefined : 'invalid-age';
    if (typeof raw === 'string' && Number.isFinite(Number(raw)))
        return undefined;
    return 'invalid-age';
}
export function createProfileService(deps) {
    const commit = (next, reason, note) => {
        try {
            const written = deps.state.writeProfile({ profile: normalizeProfile(next), reason, ...(note === undefined ? {} : { note }) }, deps.version);
            deps.onWritten({ version: written.version, profile: written.profile });
            return { ok: true, version: written.version, profile: { ...written.profile } };
        }
        catch (error) {
            return { ok: false, error: error instanceof Error ? error.message : String(error) };
        }
    };
    const saveProfile = (input) => {
        const record = recordOf(input);
        if (record === null || Object.keys(record).length === 0)
            return { ok: false, error: 'empty-profile' };
        const invalidAge = ageError(record);
        if (invalidAge !== undefined)
            return { ok: false, error: invalidAge };
        const normalized = normalizeProfile(record);
        if (normalized.name === '')
            return { ok: false, error: 'name-required' };
        const checked = validateSelections(normalized.selections);
        if (!checked.ok)
            return { ok: false, error: checked.error };
        return commit(normalized, 'manual:profile', noteOf(record['note']));
    };
    const setField = (field, value) => {
        const next = normalizeProfile(deps.current());
        switch (field) {
            case 'name':
                if (value.trim() === '')
                    return '名字不能为空（保存路径要求有名字）';
                next.name = value;
                break;
            case 'gender': {
                if (value !== '男' && value !== '女' && value !== '无')
                    return '性别只接受：男 / 女 / 无';
                next.gender = value === '男' ? 'male' : value === '女' ? 'female' : 'none';
                break;
            }
            case 'age': {
                if (value.trim() === '') {
                    next.age = null;
                    break;
                }
                const age = Number(value);
                if (!Number.isFinite(age))
                    return '年龄需要一个有限数字（不设范围，空可清除）';
                next.age = age;
                break;
            }
            case 'must':
                next.must = value;
                break;
            case 'forbid':
                next.forbid = value;
                break;
            default:
                return `不认识的字段：${field}（可用 name / gender / age / must / forbid）`;
        }
        const result = commit(next, `manual:set:${field}`, noteOf(`${FIELD_LABEL[field] ?? field}：${value}`));
        if (!result.ok)
            return `保存失败：${result.error ?? 'unknown'}`;
        return `已保存 ${field} → 人格 v${result.version}`;
    };
    return { saveProfile, setField };
}
