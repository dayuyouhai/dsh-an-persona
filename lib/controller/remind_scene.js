import { elapsedPhrase, localTime, nowLine } from '../core/time.js';
export function buildRemindScene(input) {
    const { due, now } = input;
    if (due.length === 0)
        return [];
    const lines = due.map((item, index) => {
        const at = item.dueAt === undefined ? '' : localTime(item.dueAt, now);
        const since = elapsedPhrase(item.firstAt, now);
        const when = at === '' ? '' : `（说好 ${at}${since === '' ? '' : `，${since.trim()}说的`}）`;
        return `  ${index + 1}. ${item.text}${when}`;
    });
    return [
        nowLine(now),
        '【这是我说过要提的事】有几件事到了我们说好的时候：',
        ...lines,
        '【怎么办】提一句就行，说清是哪件事——别铺开讲，也不用替我出主意。',
        '【这是谁的时间】这一轮没有谁在等我回话，是我自己记着这件事，到点了说一句。',
        '提过就算了，不要追问、不要连着催第二遍；他要是回了我再接着说。',
    ];
}
