export const SELF_FACT_KEYS = [
    'name_origin', 'nickname', 'birthday', 'address', 'appearance', 'voice',
    'temper', 'boundary', 'liking', 'dislike', 'fear',
];
export const SELF_FACT_LABELS = {
    name_origin: '名字典故 名字由来 名字出处 名字来历 来处 原始的来处 最早出处 取名原因 为什么叫这个名字 名字来源 名字怎么来 怎么起的名 取名由来 取名的由来',
    nickname: '小名 昵称 叫我什么',
    birthday: '生日 出生 哪天生的',
    address: '住在哪 住址 家在哪',
    appearance: '长相 样子 外貌 长什么样',
    voice: '声音 嗓音',
    temper: '脾气 性格 性子',
    boundary: '底线 禁忌 不能碰 不许',
    liking: '喜欢 喜好 爱',
    dislike: '讨厌 不喜欢 反感',
    fear: '怕 害怕 恐惧',
};
export const FACT_SLOT_LABELS = {
    name: '名字 姓名 叫什么 本名 名字出处 名字由来 典故 取名',
    city: '住哪 住在 住址 城市 家在哪',
    job: '工作 职业 做什么 上班',
    birthday: '生日 出生 哪天生的 年龄',
    allergy: '过敏 忌口 不能吃',
    diet: '饮食 吃什么 忌口 不吃 爱吃',
    pet: '宠物 养的动物 养的猫狗',
    family: '家人 家里 亲戚 父母 孩子',
    preference: '喜欢 喜好 爱好 偏爱',
};
const SLOT_KEYS = Object.keys(FACT_SLOT_LABELS);
const LEARNED_MAX = 24;
const BAD_CHAR = /[\s\p{P}\p{S}]/u;
function splitLabels(text) {
    return text.trim() === '' ? [] : text.trim().split(/\s+/).filter((item) => item !== '');
}
export function isFactLabelKey(key) {
    if (key.startsWith('self:'))
        return SELF_FACT_KEYS.includes(key.slice(5));
    if (key.startsWith('slot:'))
        return SLOT_KEYS.includes(key.slice(5));
    return false;
}
export function defaultLabelsFor(key) {
    if (key.startsWith('self:')) {
        const id = key.slice(5);
        return SELF_FACT_KEYS.includes(id)
            ? splitLabels(SELF_FACT_LABELS[id] ?? '')
            : [];
    }
    if (key.startsWith('slot:')) {
        const id = key.slice(5);
        return SLOT_KEYS.includes(id)
            ? splitLabels(FACT_SLOT_LABELS[id] ?? '')
            : [];
    }
    return [];
}
export const FACT_LABEL_DEFAULTS = (() => {
    const self = {};
    for (const key of SELF_FACT_KEYS)
        self[key] = defaultLabelsFor(`self:${key}`);
    const slot = {};
    for (const key of SLOT_KEYS)
        slot[key] = defaultLabelsFor(`slot:${key}`);
    return { self, slot };
})();
export function cleanFactLabels(value) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    const seen = new Set();
    for (const item of value) {
        if (typeof item !== 'string')
            continue;
        const text = item.trim();
        if (text === '' || seen.has(text) || BAD_CHAR.test(text))
            continue;
        const length = Array.from(text).length;
        if (length < 2 || length > 8)
            continue;
        seen.add(text);
        out.push(text);
        if (out.length >= LEARNED_MAX)
            break;
    }
    return out;
}
const DDL = `
CREATE TABLE IF NOT EXISTS fact_labels (
  key TEXT PRIMARY KEY,
  labels TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`;
export function createFactLabelStore(handle) {
    if (handle === undefined) {
        return {
            get: () => [],
            labelsFor: (key) => defaultLabelsFor(key),
            learned: () => [],
            learnedAll: () => [],
            merge: () => [],
            replace: () => false,
        };
    }
    handle.db.exec(DDL);
    const get = (key) => {
        if (!isFactLabelKey(key))
            return [];
        const row = handle.db.prepare('SELECT labels FROM fact_labels WHERE key = ?')
            .get(key);
        if (row === undefined)
            return [];
        try {
            return cleanFactLabels(JSON.parse(String(row['labels'] ?? '[]')));
        }
        catch {
            return [];
        }
    };
    const write = (key, labels) => {
        if (labels.length === 0) {
            handle.db.prepare('DELETE FROM fact_labels WHERE key = ?').run(key);
            return;
        }
        handle.db.prepare(`INSERT INTO fact_labels (key, labels, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET labels = excluded.labels, updated_at = excluded.updated_at`).run(key, JSON.stringify(labels), new Date().toISOString());
    };
    return {
        get,
        learned: get,
        labelsFor(key) {
            const merged = [...defaultLabelsFor(key)];
            const seen = new Set(merged);
            for (const label of get(key)) {
                if (seen.has(label))
                    continue;
                seen.add(label);
                merged.push(label);
            }
            return merged;
        },
        learnedAll() {
            const rows = handle.db.prepare('SELECT key, labels FROM fact_labels ORDER BY key')
                .all();
            const out = [];
            for (const row of rows) {
                const key = String(row['key'] ?? '');
                if (!isFactLabelKey(key))
                    continue;
                let labels = [];
                try {
                    labels = cleanFactLabels(JSON.parse(String(row['labels'] ?? '[]')));
                }
                catch {
                    labels = [];
                }
                out.push({ key, labels });
            }
            return out;
        },
        merge(key, labels) {
            if (!isFactLabelKey(key))
                return [];
            const fresh = cleanFactLabels(labels);
            const current = get(key);
            const merged = [...current];
            const seen = new Set(current);
            for (const label of fresh) {
                if (seen.has(label))
                    continue;
                seen.add(label);
                merged.push(label);
            }
            const next = merged.slice(0, LEARNED_MAX);
            const added = next.slice(current.length);
            if (added.length > 0)
                write(key, next);
            return added;
        },
        replace(key, labels) {
            if (!isFactLabelKey(key))
                return false;
            write(key, cleanFactLabels(labels));
            return true;
        },
    };
}
