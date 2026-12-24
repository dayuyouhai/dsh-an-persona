import { LEARN_ERROR } from '../core/learn.js';
export function intakeTopic(raw, deps) {
    const word = raw.trim();
    const seeded = word === '' ? undefined : deps.seed?.(word);
    if (seeded === undefined) {
        if (word !== '')
            deps.recordError(LEARN_ERROR.noTopic, `开不出题：${word}`);
        deps.tell(word === '' ? '学问开题没有题目，这一条先不学' : `学问开题失败：${word}`);
        return;
    }
    if (seeded.retired) {
        deps.tell(`「${seeded.label}」之前已经收口，没有重开`);
        return;
    }
    deps.tell(seeded.created ? `学问开题：${seeded.label}` : `学问里已有这题：${seeded.label}`);
}
