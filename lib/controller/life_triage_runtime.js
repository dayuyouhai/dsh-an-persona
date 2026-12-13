import { DECISION_LABEL, forcedDecision, isOpenState, nextReviewAfter } from '../core/life_triage.js';
import { buildTriageScene } from './life_triage_scene.js';
import { localClock, localDateKey } from '../core/time.js';
function atMs(value) {
    if (value === undefined)
        return undefined;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : undefined;
}
function quietNow(now, settings) {
    if (settings.quietFrom === settings.quietTo)
        return false;
    const date = new Date(now);
    const minutes = date.getHours() * 60 + date.getMinutes();
    const parse = (value) => {
        const [hour, minute] = value.split(':').map(Number);
        return (hour ?? 0) * 60 + (minute ?? 0);
    };
    const start = parse(settings.quietFrom);
    const end = parse(settings.quietTo);
    return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}
function quietResumeAt(now, settings) {
    if (!quietNow(now, settings))
        return undefined;
    const [hour, minute] = settings.quietTo.split(':').map(Number);
    const date = new Date(now);
    date.setHours(hour ?? 0, minute ?? 0, 0, 0);
    if (date.getTime() <= now)
        date.setDate(date.getDate() + 1);
    return date.getTime();
}
function gateNote(gate) {
    const at = gate.at === undefined ? '' : localClock(gate.at);
    switch (gate.code) {
        case 'off':
            return '生活接管已关，不取新 case。';
        case 'no-talk':
            return '还没有对话，生活接管不启动。';
        case 'no-case':
            return '现在没有到期的事；空着就是对的，不造一拍。';
        case 'quiet':
            return `现在是静默时段，${at} 后恢复，不取新 case。`;
        case 'talk-gap':
            return `刚聊过；${at} 后才起下一拍。`;
        case 'think-gap':
            return `下一拍在 ${at}。`;
        case 'schedule':
            return `最早一条要到 ${at} 才回看。`;
        case 'circuit':
            return `连续失败后暂停到 ${at}。`;
        case 'ready':
            return '';
    }
}
export function createLifeRuntime(deps) {
    const now = deps.now ?? (() => Date.now());
    let lastSync = 0;
    const sync = (state, at) => {
        if (at - lastSync < 5 * 60_000)
            return;
        lastSync = at;
        const selection = deps.candidates(state);
        deps.store.ensure(selection.candidates, at);
        const admitted = new Set(selection.eligible);
        const all = deps.store.cases();
        for (const item of all) {
            if (item.state !== 'done')
                continue;
            const dueAt = item.nextReviewAt === undefined ? Number.NaN : Date.parse(item.nextReviewAt);
            if (Number.isFinite(dueAt) && dueAt <= at) {
                deps.store.decide({
                    ref: item.ref,
                    decision: 'settle',
                    note: '完成已满 24 小时，归档',
                    now: at,
                });
            }
        }
        const open = all.filter((item) => isOpenState(item.state)).map((item) => item.ref);
        const stale = [...new Set([...selection.scanned, ...open])].filter((ref) => !admitted.has(ref));
        deps.store.retire(stale, '旧口径导入，不是待接管事项', at);
    };
    const gateOf = (at, settings, view) => {
        if (!settings.enabled)
            return { code: 'off' };
        const lastTalk = atMs(deps.lastTalkAt());
        if (lastTalk === undefined)
            return { code: 'no-talk' };
        const state = view?.state ?? deps.store.read();
        const open = view?.open ?? deps.store.cases().filter((item) => isOpenState(item.state));
        if (open.length === 0)
            return { code: 'no-case' };
        const gates = [{ code: 'talk-gap', at: lastTalk + 5 * 60_000 }];
        const lastThink = atMs(state?.lastThinkAt);
        if (lastThink !== undefined)
            gates.push({ code: 'think-gap', at: lastThink + settings.thinkMinutes * 60_000 });
        const until = atMs(state?.circuit.until);
        if (until !== undefined)
            gates.push({ code: 'circuit', at: until });
        const quietEnd = quietResumeAt(at, settings);
        if (quietEnd !== undefined)
            gates.push({ code: 'quiet', at: quietEnd });
        gates.push({ code: 'schedule', at: Math.min(...open.map((item) => atMs(item.nextReviewAt) ?? 0)) });
        const next = gates.reduce((a, b) => b.at > a.at ? b : a);
        if (next.at <= at)
            return { code: 'ready' };
        return { code: next.code, at: new Date(next.at).toISOString() };
    };
    const dueAt = () => {
        const settings = deps.settings();
        if (!settings.enabled)
            return undefined;
        const at = now();
        const state = deps.store.read();
        sync(state, at);
        const gate = gateOf(at, settings, { ...(state === undefined ? {} : { state }) });
        if (gate.code === 'ready')
            return at;
        return gate.at === undefined ? undefined : Date.parse(gate.at);
    };
    const due = () => {
        const at = dueAt();
        return at !== undefined && at <= now();
    };
    const fallback = (c, at, reason) => {
        deps.store.decide({
            ref: c.ref,
            decision: 'defer',
            note: reason,
            nextReviewAt: nextReviewAfter('defer', at),
            now: at,
        });
    };
    const apply = (c, intent, at, result) => {
        if (intent === undefined) {
            fallback(c, at, '模型没给处置；等下一次回看');
            return;
        }
        const note = intent.note ?? (result.why === undefined ? DECISION_LABEL[intent.decision] : result.why);
        if (intent.decision === 'advance' && (intent.next === undefined || intent.next.trim() === '')) {
            fallback(c, at, '推进没写下一步；等下一次回看');
            return;
        }
        if (intent.decision === 'verify' && (intent.query === undefined || intent.query.trim() === '')) {
            fallback(c, at, '查证没写问题；等下一次回看');
            return;
        }
        if (intent.decision === 'connect') {
            const target = deps.store.cases().find((item) => item.ref === intent.targetRef && item.ref !== c.ref);
            if (target === undefined) {
                fallback(c, at, '要并到的目标不存在；等下一次回看');
                return;
            }
            deps.store.decide({
                ref: c.ref,
                decision: 'connect',
                note,
                parentRef: target.ref,
                now: at,
            });
            return;
        }
        if (intent.decision === 'defer' && (intent.waitFor === undefined || intent.waitFor.trim() === '')) {
            fallback(c, at, '等待没写等什么；等下一次回看');
            return;
        }
        if (intent.decision === 'settle' && note.trim() === '') {
            fallback(c, at, '沉掉没写理由；等下一次回看');
            return;
        }
        if (intent.decision === 'complete' && note.trim() === '') {
            fallback(c, at, '做完没写理由；等下一次回看');
            return;
        }
        const nextReviewAt = nextReviewAfter(intent.decision, at, intent.nextAt);
        const evidenceRef = intent.decision === 'verify' ? `search:${intent.query ?? ''}` : undefined;
        deps.store.decide({
            ref: c.ref,
            decision: intent.decision,
            note,
            ...(nextReviewAt === undefined ? {} : { nextReviewAt }),
            ...(evidenceRef === undefined ? {} : { evidenceRef }),
            now: at,
        });
        if (intent.decision === 'verify' && intent.query !== undefined) {
            void search({ query: intent.query, why: note, keep: false }, c.ref);
        }
    };
    const search = async (intent, ref) => {
        if (deps.search === undefined)
            return;
        const settings = deps.settings();
        const outcome = await deps.search.run(intent, settings.maxSearchesPerDay, settings.maxKeepsPerDay);
        deps.store.noteEvidence(ref, outcome.ok ? outcome.titles : [], now());
    };
    const think = async () => {
        const settings = deps.settings();
        if (!settings.enabled)
            return 'skipped';
        const at = now();
        if (!due()) {
            deps.onTrace?.('life triage skipped: not-due');
            return 'skipped';
        }
        const c = deps.store.due(at);
        if (c === undefined)
            return 'skipped';
        const forced = forcedDecision(c, at);
        if (forced === 'settle') {
            deps.store.decide({
                ref: c.ref,
                decision: 'settle',
                note: c.reviewCount >= 3 && c.lastDecision === 'defer'
                    ? '连续多次没有推进，自动沉掉'
                    : '超过 7 天没有处置，自动沉掉',
                now: at,
            });
            deps.store.markThink(at);
            return 'ran';
        }
        const claimed = deps.store.claim(c.ref, at);
        if (claimed === undefined)
            return 'skipped';
        const targets = deps.store.cases().filter((item) => item.ref !== c.ref && (item.state === 'inbox' || item.state === 'active' || item.state === 'waiting')).slice(0, 5);
        const scene = buildTriageScene(claimed, at, targets);
        let result;
        try {
            result = await deps.feed({
                text: '',
                trigger: 'timer',
                wake: true,
                wakeContext: scene,
                inner: false,
                thinkOnly: 'triage',
            });
        }
        catch (error) {
            deps.store.fail(at);
            fallback(claimed, at, '推理失败；等下一次回看');
            deps.onTrace?.(`life triage threw: ${error instanceof Error ? error.message : String(error)}`);
            return 'ran';
        }
        apply(claimed, result.triage, at, result);
        deps.store.markThink(at);
        if (result.failure === true)
            deps.store.fail(at);
        if (result.messages !== undefined && result.messages > 0) {
            deps.onTrace?.(`life triage messages=${result.messages}（应为 0）`);
        }
        return 'ran';
    };
    const stats = () => {
        const at = now();
        const settings = deps.settings();
        const stored = deps.store.stats(at);
        const active = quietNow(at, settings);
        const trail = deps.store.stepsOn(localDateKey(at), 60).slice(-20);
        const open = stored.cases.filter((item) => isOpenState(item.state));
        const gate = gateOf(at, settings, {
            ...(stored.state === undefined ? {} : { state: stored.state }),
            open,
        });
        return {
            enabled: settings.enabled,
            thinkMinutes: settings.thinkMinutes,
            quiet: {
                active,
                from: settings.quietFrom,
                to: settings.quietTo,
                ...(active ? { resumeAt: settings.quietTo } : {}),
            },
            cases: stored.cases,
            summary: stored.summary,
            trail,
            problems: stored.problems,
            gate,
            ...(stored.state === undefined ? {} : { state: stored.state }),
            ...(deps.lifeState === undefined ? {} : { now: deps.lifeState.view(at) }),
        };
    };
    const dryRun = () => {
        const at = now();
        const settings = deps.settings();
        sync(deps.store.read(), at);
        const gate = gateOf(at, settings);
        if (gate.code !== 'ready')
            return { scene: [], note: gateNote(gate) };
        const c = deps.store.due(at);
        if (c === undefined)
            return { scene: [], note: '现在没有到期的事；空着就是对的，不造一拍。' };
        const targets = deps.store.cases().filter((item) => item.ref !== c.ref && (item.state === 'inbox' || item.state === 'active' || item.state === 'waiting')).slice(0, 5);
        return { scene: buildTriageScene(c, at, targets) };
    };
    const todayPrompt = (limit = 6) => {
        const at = now();
        const steps = deps.store.stepsOn(localDateKey(at), 400)
            .filter((step) => step.legacy !== true && step.decision !== '');
        if (steps.length === 0)
            return [];
        const clip = (text, max) => {
            const flat = text.replace(/\s+/gu, ' ').trim();
            return flat.length <= max ? flat : `${flat.slice(0, max)}…`;
        };
        const recent = steps.slice(-Math.max(1, Math.min(8, limit)));
        return [
            `【今天的处置】今天 ${steps.length} 条；下面是最近 ${recent.length} 条。`,
            ...recent.map((step) => {
                const note = step.note.trim() === '' ? '' : `（${clip(step.note, 28)}）`;
                const label = step.decision === '' ? '处置' : DECISION_LABEL[step.decision];
                return `- ${localClock(step.at)} ${label}：${clip(step.text, 36)}${note}`;
            }),
        ];
    };
    return {
        due,
        dueAt,
        think,
        board: () => deps.store.board(now()),
        noteInterrupt: (text) => deps.store.noteInterrupt(text, now()),
        dryRun,
        shift: (text) => deps.store.shift(text, now()),
        dropQueue: (id) => deps.store.dropQueue(id, now()),
        stats,
        todayPrompt,
        stateView: (atMs) => deps.lifeState?.view(atMs ?? now()) ?? { contacts: [] },
        statePrompt: (atMs) => deps.lifeState?.promptLines(atMs ?? now()) ?? [],
        stateApply: (patches, context) => deps.lifeState?.apply(patches, context) ?? { applied: [], dropped: [], problems: [] },
        stateProblems: () => deps.lifeState?.problems() ?? [],
    };
}
