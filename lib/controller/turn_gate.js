export const DOCK_MERGE_WINDOW_MS = 2000;
export const DOCK_TYPING_MAX_HOLD_MS = 20_000;
const defaultSchedule = (run, ms) => setTimeout(run, ms);
const defaultCancel = (handle) => {
    clearTimeout(handle);
};
export function createTurnGate(inner, options = {}) {
    const rawMergeWindow = options.mergeWindowMs ?? 0;
    const mergeWindowMs = () => Math.max(0, typeof rawMergeWindow === 'function' ? rawMergeWindow() : rawMergeWindow);
    const typingMaxHoldMs = Math.max(0, options.typingMaxHoldMs ?? 0);
    const schedule = options.schedule ?? defaultSchedule;
    const cancel = options.cancel ?? defaultCancel;
    const queue = [];
    let running = false;
    let active;
    let typing = false;
    let heldSince;
    const now = options.now ?? (() => Date.now());
    let windowTimer = undefined;
    let windowWaiter;
    let typingWaiter;
    let typingHoldTimer = undefined;
    const settle = (turn, result) => {
        for (const waiter of turn.waiters)
            waiter.resolve(result);
    };
    const skippedResult = () => ({
        passed: true,
        gatingRule: 'mention',
        fsm: 'idle',
        plan: { kind: 'silent', segments: [], totalChars: 0, reason: 'superseded-by-newer-message' },
        rejections: [],
        objectiveIds: [],
        skipped: true,
    });
    const armWindow = () => {
        const ms = mergeWindowMs();
        if (ms <= 0) {
            if (windowTimer !== undefined) {
                cancel(windowTimer);
                windowTimer = undefined;
            }
            const wake = windowWaiter;
            windowWaiter = undefined;
            if (wake !== undefined)
                wake();
            return;
        }
        if (typing)
            return;
        if (windowTimer !== undefined)
            cancel(windowTimer);
        windowTimer = schedule(() => {
            windowTimer = undefined;
            const wake = windowWaiter;
            windowWaiter = undefined;
            if (wake !== undefined)
                wake();
        }, ms);
    };
    const awaitWindow = () => {
        if (windowTimer === undefined)
            return undefined;
        return new Promise((resolve) => {
            windowWaiter = resolve;
        });
    };
    const awaitTypingDone = () => {
        if (!typing)
            return undefined;
        const remaining = typingMaxHoldMs > 0 && heldSince !== undefined
            ? typingMaxHoldMs - (now() - heldSince)
            : undefined;
        if (remaining !== undefined && remaining <= 0)
            return undefined;
        return new Promise((resolve) => {
            typingWaiter = resolve;
            if (remaining !== undefined) {
                typingHoldTimer = schedule(() => {
                    typingHoldTimer = undefined;
                    const wake = typingWaiter;
                    typingWaiter = undefined;
                    if (wake !== undefined)
                        wake();
                }, remaining);
            }
        });
    };
    const pickRunner = (batch) => batch.length - 1;
    const mergeUpTo = (batch, runner) => {
        const runnerInput = batch[runner].input;
        const texts = [];
        const attachments = [];
        const files = [];
        let mentions = false;
        let from;
        for (let index = 0; index <= runner; index += 1) {
            const input = batch[index]?.input;
            if (input === undefined)
                continue;
            if (input.text.trim() !== '')
                texts.push(input.text);
            if (input.attachments !== undefined)
                attachments.push(...input.attachments);
            if (input.files !== undefined)
                files.push(...input.files);
            if (input.mentions)
                mentions = true;
            if (input.from !== undefined)
                from = input.from;
        }
        return {
            text: texts.length === 0 ? runnerInput.text : texts.join('\n'),
            mentions: mentions || runnerInput.mentions,
            ...(from === undefined ? {} : { from }),
            ...(runnerInput.deferCommit === true ? { deferCommit: true } : {}),
            ...(attachments.length === 0 ? {} : { attachments }),
            ...(files.length === 0 ? {} : { files }),
        };
    };
    const pump = async () => {
        if (running)
            return;
        running = true;
        try {
            while (queue.length > 0) {
                const hold = awaitTypingDone();
                if (hold !== undefined) {
                    await hold;
                    if (queue.length === 0)
                        break;
                }
                const wait = awaitWindow();
                if (wait !== undefined)
                    await wait;
                if (queue.length === 0)
                    break;
                const batch = [];
                while (queue.length > 0)
                    batch.push(queue.shift());
                const runner = pickRunner(batch);
                for (const turn of batch)
                    turn.input.record?.();
                for (let index = 0; index < batch.length; index += 1) {
                    if (index !== runner)
                        settle(batch[index], skippedResult());
                }
                const runTurn = batch[runner];
                active = runTurn;
                const merged = mergeUpTo(batch, runner);
                const hooks = runTurn.hooks.length === 0
                    ? undefined
                    : {
                        onMessage: (text, index) => {
                            for (const hook of runTurn.hooks)
                                hook.onMessage?.(text, index);
                            runTurn.forwarded.push(text);
                        },
                    };
                let result;
                try {
                    result = await inner(merged, hooks);
                }
                catch (error) {
                    active = undefined;
                    for (const waiter of runTurn.waiters)
                        waiter.reject(error);
                    continue;
                }
                active = undefined;
                settle(runTurn, {
                    ...result,
                    ...(runTurn.hooks.length > 0 ? { spokenToUser: [...runTurn.forwarded] } : {}),
                });
            }
        }
        finally {
            running = false;
            active = undefined;
        }
    };
    return {
        feed(input, hooks) {
            const turn = {
                input: {
                    text: input.text,
                    mentions: input.mentions,
                    ...(input.attachments === undefined ? {} : { attachments: input.attachments }),
                    ...(input.files === undefined ? {} : { files: input.files }),
                    ...(input.from === undefined ? {} : { from: input.from }),
                    ...(input.record === undefined ? {} : { record: input.record }),
                    ...(input.deferCommit === true ? { deferCommit: true } : {}),
                },
                hooks: hooks === undefined ? [] : [hooks],
                waiters: [],
                forwarded: [],
            };
            return new Promise((resolve, reject) => {
                turn.waiters.push({ resolve, reject });
                queue.push(turn);
                if (heldSince === undefined)
                    heldSince = now();
                armWindow();
                void pump();
            });
        },
        setTyping(next) {
            if (next === typing)
                return;
            typing = next;
            if (typingHoldTimer !== undefined) {
                cancel(typingHoldTimer);
                typingHoldTimer = undefined;
            }
            if (next) {
                if (windowTimer !== undefined) {
                    cancel(windowTimer);
                    windowTimer = undefined;
                }
                return;
            }
            heldSince = queue.length === 0 ? undefined : now();
            armWindow();
            const wake = typingWaiter;
            typingWaiter = undefined;
            if (wake !== undefined)
                wake();
        },
        pending: () => queue.length + (active === undefined ? 0 : 1),
        idle: async () => {
            while (running || queue.length > 0 || windowTimer !== undefined || typingWaiter !== undefined) {
                await new Promise((resolve) => setTimeout(resolve, 5));
            }
        },
    };
}
