import { formatBytes, REVIEW_THRESHOLD } from '../../memory/db/retention.js';
import { localDateKey, localStamp } from '../../core/time.js';
function entry(name, label, level, detail) {
    return { name, label, level, ok: level === 'ok', detail };
}
function recordOf(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value
        : {};
}
function hasText(value) {
    return typeof value === 'string' ? value.trim() !== '' : value !== undefined && value !== null;
}
function platformEntriesOf(deps) {
    if (deps.subplugins === undefined)
        return undefined;
    try {
        return deps.subplugins.view().entries.filter((item) => item.qrLogin !== undefined);
    }
    catch {
        return undefined;
    }
}
function platformStateText(entries) {
    if (entries === undefined)
        return '平台子插件状态不可读';
    if (entries.length === 0)
        return '未安装平台接入子插件';
    const mounted = entries.filter((item) => item.enabled && item.state === 'mounted').length;
    const loading = entries.filter((item) => item.enabled && item.state === 'loading').length;
    const errored = entries.filter((item) => item.enabled && item.state === 'error').length;
    const disabled = entries.filter((item) => !item.enabled).length;
    const parts = [];
    if (mounted > 0)
        parts.push(`${mounted} 个平台子插件已挂载`);
    if (loading > 0)
        parts.push(`${loading} 个正在挂载`);
    if (errored > 0)
        parts.push(`${errored} 个加载失败`);
    if (disabled > 0)
        parts.push(`${disabled} 个已停用`);
    return parts.length === 0 ? '平台子插件状态未知' : parts.join('、');
}
function platformCredentialCheck(entries) {
    if (entries === undefined) {
        return { level: 'bad', detail: '平台凭证读数不可用：子插件登记表取不到' };
    }
    if (entries.length === 0) {
        return { level: 'ok', detail: '未安装平台接入子插件（只用面板时正常）' };
    }
    const bad = [];
    const warn = [];
    const good = [];
    for (const item of entries) {
        const title = item.title === '' ? item.id : item.title;
        if (!item.enabled) {
            good.push(`${title} 已停用`);
            continue;
        }
        if (item.state === 'error') {
            bad.push(`${title} 加载失败：${item.reason ?? '未知原因'}`);
            continue;
        }
        if (item.state !== 'mounted') {
            warn.push(`${title} ${item.state === 'loading' ? '正在挂载' : '未挂载'}`);
            continue;
        }
        const required = item.requiredAccountFields;
        if (required.length === 0) {
            warn.push(`${title} 未声明必填凭据字段`);
            continue;
        }
        const config = recordOf(item.config);
        const missing = required.filter((field) => !hasText(config[field]));
        if (missing.length > 0) {
            good.push(`${title} 待登录：未填 ${missing.join('、')}（插件会待机，不会连平台）`);
            continue;
        }
        good.push(`${title} 已配置（${required.join('、')} 已填）`);
    }
    return {
        level: bad.length > 0 ? 'bad' : warn.length > 0 ? 'warn' : 'ok',
        detail: [...bad, ...warn, ...good].join('；'),
    };
}
export function runDoctor(deps) {
    const checks = [];
    const stats = deps.tracer.stats();
    const stale = deps.buildStale;
    checks.push(entry('build', '构建产物', stale === undefined ? 'ok' : 'bad', stale === undefined
        ? '启动时一致：宿主加载的 lib 与 src 同批'
        : `启动时发现源码比产物新：${stale}。现在跑的是旧代码；重新构建后必须重启宿主，本项不会自行变绿`));
    const writeFailures = deps.chat.writeFailures();
    checks.push(entry('chatWrite', '聊天写入', writeFailures === 0 ? 'ok' : 'bad', writeFailures === 0
        ? '聊天记录写入正常'
        : `${writeFailures} 次写库失败：这些话没进唯一真源，刷新后就没了。检查磁盘空间与库是否被占用`));
    const loop = deps.loop();
    checks.push(entry('timer', '心跳计时器', loop.via === 'timer' ? 'ok' : 'bad', loop.via === 'timer'
        ? '宿主 timer 服务（std:timer / timer 任一）已接管心跳'
        : loop.via === 'fallback'
            ? '宿主 timer 服务未挂载（std:timer / timer 都没有）：退回原生 setInterval 有卸载残留风险，检查 cordis-plugin-timer'
            : '循环已停止：唤醒与做梦都不会再跑'));
    const wake = deps.wake();
    checks.push(entry('wake', '定时唤醒', wake.consecutiveFailures === 0 ? 'ok' : 'bad', wake.lastRunAt === null
        ? `还没执行过；已轮询 ${wake.checks} 次${wake.lastSkip === null ? '' : `，最近跳过：${wake.lastSkip}`}`
        : `上次执行 ${localStamp(wake.lastRunAt)}；轮询 ${wake.checks} 次、实际执行 ${wake.runs} 次${wake.failures === 0 ? '' : `、失败 ${wake.failures} 次（连续 ${wake.consecutiveFailures} 次，按调度内核 retryMs 重试）`}`));
    const consolidation = deps.consolidation?.();
    checks.push(entry('consolidation', '记忆整理', consolidation === undefined ? 'warn' : consolidation.problems.length === 0 ? 'ok' : 'bad', consolidation === undefined
        ? '整理读数不可用：水位与待整理标记取不到'
        : `水位：${consolidation.lastAt === '' ? '还没整理过' : localStamp(consolidation.lastAt)}；待整理标记 ${consolidation.pendingMarks} 条${consolidation.problems.length === 0 ? '' : `；${consolidation.problems.join('；')}`}`));
    const jobs = (() => {
        try {
            const m = deps.control?.manifest();
            return Array.isArray(m) ? m : [];
        }
        catch {
            return [];
        }
    })();
    const jobsStale = jobs.filter((row) => row['status'] === 'dead' && Date.now() - Date.parse(String(row['lastFinishedAt'] ?? '')) > 86_400_000);
    const detail = jobsStale.map((row) => `${String(row['name'] ?? row['id'])}（${localStamp(String(row['lastFinishedAt']))}，${String(row['lastError'] ?? '原因未记')}）`).join('；');
    checks.push(entry('jobs', '后台任务', jobsStale.length === 0 ? 'ok' : 'bad', jobs.length === 0 ? '调度状态不可读：任务表为空或控制面未接线' : jobsStale.length === 0 ? `${jobs.length} 个任务，没有停超过一天的` : `${jobsStale.length} 个任务停超过一天：${detail}。会按各自节奏再试`));
    const day = deps.day;
    const days = day?.count();
    const latest = day?.list(1)[0];
    const emptyLatest = latest !== undefined && latest.sections.length === 0;
    checks.push(entry('daySummary', '本日摘要', emptyLatest ? 'bad' : 'ok', days === undefined
        ? '本日摘要未接线：日记仍会回退到当天事件'
        : days === 0
            ? '还没有本日摘要：日记会回退到当天事件'
            : `共 ${days} 天；最近 ${latest?.date ?? '（读不到）'}：${latest?.headline ?? '（无概括）'}（${latest?.sections.length ?? 0} 段）` + ((cues) => cues === undefined ? '' : `；检索词缺口 ${cues.pendingCoverage} 段 / 待重写 ${cues.pendingAsks} / 进行中 ${cues.running}${cues.lastError === undefined ? '' : `；上次错误：${cues.lastError.slice(0, 80)}`}`)(deps.dayCues?.status())));
    const writable = deps.store.probeWritable(deps.dataDir);
    const dirNote = deps.notes?.find((note) => note.startsWith('data-dir:stale:') || note.startsWith('data-dir:fallback:'));
    checks.push(entry('dataDir', '数据目录', writable ? 'ok' : 'bad', `${deps.dataDir}${writable ? '（可写）' : '（不可写：检查权限与磁盘空间）'}${dirNote === undefined ? '' : `；${dirNote}`}`));
    const cold = deps.dbCold?.();
    const openNote = deps.notes?.find((note) => note.startsWith('db:open:'));
    checks.push(entry('storage', '记忆库', cold === undefined ? 'bad' : 'ok', cold === undefined
        ? `库不可用：${openNote ?? '条数与体积读不出来'}`
        : `${formatBytes(cold.bytes)} · 记录 ${cold.records} 条 · 全文索引 ${cold.indexed} 条 · 向量 ${cold.vectorRows} 行（覆盖全历史）· ${cold.kinds.length} 类 · 跨度 ${cold.spanDays} 天${cold.oldestAt === '' ? '' : `（${localDateKey(cold.oldestAt)} 起）`}`));
    checks.push(entry('retention', '库增长复核', cold === undefined ? 'bad' : cold.reviewDue ? 'warn' : 'ok', cold === undefined
        ? '随 storage 一起不可用'
        : cold.reviewDue
            ? `到复核线：${cold.records} / ${REVIEW_THRESHOLD.records} 条（${(cold.recordsRatio * 100).toFixed(0)}%）、${formatBytes(cold.bytes)} / ${formatBytes(REVIEW_THRESHOLD.bytes)}（${(cold.bytesRatio * 100).toFixed(0)}%）。只是提示看看，插件不自动删、不搬到文件、不裁索引`
            : `未到线：${cold.records} / ${REVIEW_THRESHOLD.records} 条（${(cold.recordsRatio * 100).toFixed(0)}%）、${formatBytes(cold.bytes)} / ${formatBytes(REVIEW_THRESHOLD.bytes)}（${(cold.bytesRatio * 100).toFixed(0)}%）。旧数据仍在库里、字面可查；只有向量索引限热窗口`));
    const attachments = deps.files.list();
    if (attachments.length > 0) {
        const bytes = attachments.reduce((sum, item) => sum + item.bytes, 0);
        checks.push(entry('attachmentBackup', '附件备份', 'ok', `${attachments.length} 个附件（${formatBytes(bytes)}）存在 ${deps.files.root}；备份范围包含 files/（memory / all 档），恢复时与 persona.db 同进同退；只备 settings 档时不含附件`));
        const sample = attachments.slice(0, 50);
        const orphans = sample.filter((item) => deps.files.absPath(item.id) === undefined);
        if (orphans.length > 0) {
            checks.push(entry('attachmentOrphans', '附件字节缺失', 'bad', `抽查前 ${sample.length} 条里有 ${orphans.length} 条找不到字节（例：${orphans.slice(0, 3).map((item) => item.name).join('、')}）。可能是恢复过不含 files/ 的旧备份、或手工删过 files/。这些在面板里会显示裂纹、点开回 410；确认字节确实没了再手工清理，插件不代删`));
        }
    }
    const maintenance = deps.dbMaintenance?.();
    if (maintenance === undefined) {
        checks.push(entry('dbMaintenance', '库日常维护', 'bad', '维护读数不可用：`PRAGMA optimize` 与一致性核对的结论取不到'));
    }
    else {
        const refreshed = maintenance.last === undefined ? maintenance.refresh?.() : undefined;
        const last = refreshed ?? maintenance.last;
        const due = maintenance.due && refreshed === undefined;
        const problems = last?.problems ?? [];
        const notes = last?.notes ?? [];
        const level = last === undefined
            ? 'warn'
            : problems.length > 0
                ? 'bad'
                : notes.length > 0 ? 'warn' : 'ok';
        const head = last === undefined
            ? '还没按当前判据核对过（唤醒侧每天做一次，等下一次静默重算；旧版结论不再采信）'
            : problems.length === 0
                ? `记录 ${last.records} 条 = 全文索引 ${last.indexed} 条，向量 ${last.vectors} 行，三处都对得上`
                : problems.join('；');
        const tail = last === undefined || notes.length === 0 ? '' : `；${notes.join('；')}`;
        const stamp = last === undefined
            ? ''
            : `——核对于 ${localStamp(last.at)}${due ? '，今天还没做' : '，今天已完成'}`;
        checks.push(entry('recordIndex', '记录与索引核对', level, `${head}${tail}${stamp}`));
    }
    const platforms = platformEntriesOf(deps);
    const ingress = deps.ingress?.();
    const mountedPlatforms = platforms?.filter((item) => item.enabled && item.state === 'mounted') ?? [];
    const enabledPlatforms = platforms?.filter((item) => item.enabled) ?? [];
    const brokenPlatforms = enabledPlatforms.filter((item) => item.state === 'error');
    const ingressLevel = ingress === undefined || !ingress.provided
        ? 'bad'
        : platforms === undefined
            ? 'warn'
            : brokenPlatforms.length > 0 && mountedPlatforms.length === 0
                ? 'bad'
                : enabledPlatforms.length > 0 && mountedPlatforms.length === 0
                    ? 'warn'
                    : 'ok';
    const laneText = ingress === undefined
        ? ''
        : ingress.lanes.length === 0
            ? '当前 0 条活跃线（线只在首条消息到达时建立）'
            : `当前 ${ingress.lanes.length} 条活跃线：${ingress.lanes.map((lane) => `${lane.scope}${lane.pending > 0 ? `(${lane.pending})` : ''}`).join(' ')}`;
    checks.push(entry('ingress', '对外入口', ingressLevel, ingress === undefined
        ? '入站服务面读数不可用：`persona.ingress` 的状态取不到'
        : !ingress.provided
            ? `未提供：${ingress.reason ?? '未知原因'}——平台适配器接不上`
            : `已提供；${platformStateText(platforms)}；${laneText}`));
    const credentials = platformCredentialCheck(platforms);
    checks.push(entry('platformCredentials', '平台凭证', credentials.level, credentials.detail));
    const index = deps.persona.state.readIndex();
    checks.push(entry('personaVersions', '人格版本', 'ok', index === undefined
        ? '还没有人格版本：首次写入时创建'
        : index.current === undefined
            ? `共 ${index.entries.length} 版；当前版本读不到`
            : `当前 v${index.current}，共 ${index.entries.length} 版`));
    checks.push(entry('schema', '配置校验', deps.schemaLoaded ? 'ok' : 'warn', deps.schemaLoaded
        ? '已加载：Config 由 Loader 校验'
        : '未加载：配置走内置默认值，--dump-config-schema 不覆盖本插件'));
    checks.push(entry('trace', '调试记录', stats.level !== 'off' ? 'ok' : 'warn', stats.level === 'off'
        ? '已关闭：调试页只能看自检，看不到最近记录'
        : `级别=${stats.level}，环形缓冲 ${stats.size}/${stats.capacity}，丢弃 ${stats.dropped}`));
    checks.push(entry('tools', '工具注册', deps.tools.length > 0 ? 'ok' : 'bad', deps.tools.length > 0 ? `已注册 ${deps.tools.length} 个：${deps.tools.join('、')}` : '一个工具都没注册：读写人格与记忆的能力不可用'));
    const learn = deps.learn?.status();
    if (learn !== undefined)
        checks.push(entry('learn', '学问库', learn.lastError === undefined ? 'ok' : 'warn', learn.lastError === undefined
            ? `${learn.count} 条学问`
            : `${learn.count} 条学问；上次失败 ${localStamp(learn.lastError.at)}：${learn.lastError.message.slice(0, 140)}`));
    const life = deps.life?.stats();
    if (life !== undefined) {
        const config = deps.lifeSettings?.current();
        const state = life.state;
        const counts = state?.counts;
        const circuitUntil = state?.circuit.until;
        const circuitOpen = circuitUntil !== undefined && Date.parse(circuitUntil) > Date.now();
        const level = config?.enabled !== true
            ? 'warn'
            : life.problems.length > 0 || circuitOpen
                ? 'warn'
                : 'ok';
        const parts = [];
        if (config?.enabled !== true)
            parts.push('已关：不会自己接管新的事');
        else {
            parts.push(`每 ${life.thinkMinutes} 分钟最多处置一条`);
            parts.push(`今天处置 ${life.summary.todayDecisions} / 到期 ${life.summary.due} / 待接管 ${life.summary.inbox} / 等回看 ${life.summary.waiting} / 已沉 ${life.summary.settled}`);
            parts.push(`队列 ${state?.queue.length ?? 0} 条`);
            const last = life.trail?.[life.trail.length - 1];
            parts.push(last === undefined ? '今天还没有处置' : `最近 ${last.decision}：${last.note || last.text}`);
            if (life.quiet?.active === true)
                parts.push(`静默中（${life.quiet.from}–${life.quiet.to}），${life.quiet.resumeAt ?? life.quiet.to} 后恢复`);
            if (circuitOpen && circuitUntil !== undefined)
                parts.push(`断路器到 ${localStamp(circuitUntil)}`);
            if (counts !== undefined)
                parts.push(`今日搜索 ${counts.searches}`);
            if (life.problems.length > 0)
                parts.push(`账本：${life.problems.join('；')}`);
        }
        checks.push(entry('life', '生活', level, parts.join('；')));
    }
    const api = deps.api();
    checks.push(entry('api', '面板路由', api.registered ? 'ok' : 'bad', api.registered
        ? '路由已注册'
        : `路由未注册（${api.reason ?? '未知原因'}）：面板取不到数据。若是路由前缀重复，重启 DSH 即恢复。`));
    const commands = deps.commands();
    checks.push(entry('commands', '斜杠命令', commands.registered ? 'ok' : 'warn', commands.registered
        ? `/${commands.name} 已注册`
        : commands.detail ?? 'commands 服务不可用：斜杠命令未注册，其余功能不受影响'));
    checks.push(entry('drift', '人格漂移', 'ok', '不单独判定：人格只由交流漂移触发；版本链见「人格版本」，这里不再重复报数'));
    checks.push(entry('reasoner', '推理模型', deps.reasoner === 'dsh-llm' ? 'ok' : 'warn', deps.reasoner === 'dsh-llm'
        ? '真模型：宿主 llm.stream，不可解析时自动回退规则桩'
        : `规则桩（${deps.reasoner}）：未取到 llm 或默认模型`));
    return checks;
}
