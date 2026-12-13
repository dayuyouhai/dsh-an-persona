import { elapsedPhrase, localStamp } from '../core/time.js';
import { DECISION_LABEL, SOURCE_LABEL, STATE_LABEL } from '../core/life_triage.js';
export function buildTriageScene(c, now, targets = []) {
    const lines = [
        '【接管】',
        `  现在：${localStamp(new Date(now).toISOString())}。`,
        `  这一件：${SOURCE_LABEL[c.source]}${elapsedPhrase(c.openedAt, now)}：${c.text}`,
        `  状态：${STATE_LABEL[c.state]}；已回看 ${c.reviewCount} 次。`,
    ];
    if (c.lastDecision !== undefined) {
        const label = DECISION_LABEL[c.lastDecision];
        lines.push(`  上次处置：${label}${c.decisionNote === undefined ? '' : `——${c.decisionNote}`}`);
    }
    if (c.evidenceRef !== undefined)
        lines.push(`  已有证据：${c.evidenceRef}`);
    if (targets.length > 0) {
        lines.push('  可并到：');
        for (const target of targets.slice(0, 5)) {
            lines.push(`    ${target.ref}｜${SOURCE_LABEL[target.source]}｜${target.text.slice(0, 50)}`);
        }
    }
    lines.push('', '【这一拍只做一件事】给上面这一条一个明确处置；不要写手上的动作，不要写场景。', '  advance：推进出具体的下一步，必须写 next（下一拍能接着做、或他能看见的一句话）。', '  verify：这件事需要外面的事实才能判，写 query；查不到就转 settle，不许拿猜测填。', '  connect：它其实是另一条的同一件事，写 targetRef（只能从「可并到」里选）。', '  defer：现在判不了，写 waitFor（等他回话/等一个日期/等一个结果）；没有 waitFor 不许 defer。', '  complete：这件事做完了，写 note 说明做完的是什么；落 done，24 小时内上板，不再占回看。', '  settle：这件事到此为止，写 note 说明为什么可以沉；沉了就不再占下一次回看。', '  不许只写一条新念头当处置。处置必须改变这条 case 的状态。');
    return lines;
}
