import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { unzipSync } from 'fflate';
import { customDir, modelDir, MODEL_KINDS } from './model_paths.js';
import { LEGACY_VECTOR_FILES, vectorFilesOf, vectorReleases } from './model_files.js';
import { DEFAULT_VECTOR_RELEASE } from './vector/source.js';
import { FACT_FILE, labelKind } from './fact_nli.js';
const MAX_UNZIP_BYTES = 700 * 1024 * 1024;
const MAX_HIDDEN_SIZE = 16_384;
const FACT_PREFIX = 'fact_';
const FACT_FILES = new Set(Object.values(FACT_FILE));
function isFactFile(name) {
    return name.startsWith(FACT_PREFIX);
}
function factDiskName(name) {
    if (name.endsWith('.onnx'))
        return FACT_FILE.model;
    if (name === 'config.json')
        return FACT_FILE.config;
    if (name === 'tokenizer.json')
        return FACT_FILE.tokenizer;
    if (name === 'tokenizer_config.json')
        return FACT_FILE.tokenizerConfig;
    if (name === 'label_mapping.json')
        return FACT_FILE.labelMapping;
    return `${FACT_PREFIX}${name}`;
}
function dirFileSet(dir) {
    const sizes = new Map();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isFile())
            continue;
        try {
            sizes.set(entry.name, statSync(join(dir, entry.name)).size);
        }
        catch {
        }
    }
    return {
        names: () => [...sizes.keys()],
        has: (name) => sizes.has(name),
        size: (name) => sizes.get(name),
        json: (name) => {
            try {
                return JSON.parse(readFileSync(join(dir, name), 'utf8'));
            }
            catch {
                return undefined;
            }
        },
    };
}
function safeEntries(bytes) {
    let unzipped;
    try {
        unzipped = unzipSync(bytes);
    }
    catch (error) {
        throw new Error(`zip 解压失败：${error instanceof Error ? error.message : String(error)}`);
    }
    const rows = Object.entries(unzipped).filter(([name]) => name !== '' && !name.endsWith('/'));
    if (rows.length === 0)
        throw new Error('zip 里没有文件');
    let total = 0;
    const out = new Map();
    for (const [rawName, data] of rows) {
        total += data.byteLength;
        if (total > MAX_UNZIP_BYTES)
            throw new Error('模型解压后超过 700MB');
        const name = basename(rawName);
        if (name === '' || name.startsWith('.'))
            continue;
        if (name.endsWith('.onnx.data'))
            throw new Error('ONNX 使用了外部权重（model.onnx.data）；请导出成单文件 model.onnx 再上传');
        if (!/^[A-Za-z0-9._-]+$/.test(name))
            throw new Error(`文件名不安全：${rawName}`);
        if (out.has(name))
            throw new Error(`zip 里有重名文件：${name}`);
        out.set(name, data);
    }
    return out;
}
function pickOnnx(set, preferred) {
    if (set.has(preferred))
        return preferred;
    return set.names().find((name) => name.endsWith('.onnx'));
}
function vectorRolesIn(set) {
    const names = set.names();
    const pick = (suffix) => names.find((name) => name === suffix || name.endsWith(`-${suffix}`));
    const onnx = names.filter((name) => name.endsWith('.onnx'));
    if (onnx.length === 0)
        throw new Error('向量模型缺 .onnx 文件');
    if (onnx.length > 1)
        throw new Error(`一个包只能装一个模型，当前有 ${onnx.length} 个 .onnx`);
    const config = pick('config.json');
    if (config === undefined)
        throw new Error('向量模型缺 config.json');
    const tokenizer = pick('tokenizer.json');
    if (tokenizer === undefined)
        throw new Error('向量模型缺 tokenizer.json');
    const tokenizerConfig = pick('tokenizer_config.json');
    if (tokenizerConfig === undefined)
        throw new Error('向量模型缺 tokenizer_config.json');
    return { model: onnx[0], config, tokenizer, tokenizerConfig };
}
function validateVector(set) {
    const roles = vectorRolesIn(set);
    const config = set.json(roles.config);
    if (config === undefined)
        throw new Error('向量模型缺 config.json');
    const hidden = config['hidden_size'];
    if (typeof hidden !== 'number' || !Number.isInteger(hidden) || hidden <= 0 || hidden > MAX_HIDDEN_SIZE) {
        throw new Error(`config.json 的 hidden_size 无效（${String(hidden)}）：必须是 BERT 类 encoder 的隐层维度`);
    }
    if ((set.size(roles.model) ?? 0) < 1024 * 1024)
        throw new Error('向量模型文件过小，疑似不是完整模型');
    return { roles, hidden };
}
function validateFact(set) {
    const config = set.json('config.json');
    if (config === undefined)
        throw new Error('事实 NLI 模型缺 config.json');
    if (!set.has('tokenizer.json'))
        throw new Error('事实 NLI 模型缺 tokenizer.json');
    const model = pickOnnx(set, 'model.onnx');
    if (model === undefined)
        throw new Error('事实 NLI 模型缺 .onnx 文件');
    if ((set.size(model) ?? 0) < 1024 * 1024)
        throw new Error('事实 NLI 模型文件过小，疑似不是完整模型');
    const labels = [];
    const id2 = typeof config['id2label'] === 'object' && config['id2label'] !== null
        ? config['id2label']
        : {};
    for (const value of Object.values(id2))
        if (typeof value === 'string')
            labels.push(value);
    if (labels.length < 3) {
        const map = set.json('label_mapping.json');
        if (map !== undefined)
            for (const key of Object.keys(map))
                labels.push(key);
    }
    if (labels.length < 3)
        throw new Error('事实 NLI 模型缺 3 标签映射（id2label 或 label_mapping.json）');
    const kinds = new Set(labels.map((label) => labelKind(label)));
    if (!kinds.has('supported') || !kinds.has('contradicted'))
        throw new Error('事实 NLI 标签必须包含 entailment 与 contradiction');
    return { model, config };
}
function stagingDir(parent, kind) {
    const stamp = `${process.pid}-${Date.now()}`;
    const dir = join(parent, `.upload-${kind}-${stamp}`);
    mkdirSync(dir, { recursive: true });
    return dir;
}
function writeStaging(files, kind, root) {
    const dir = stagingDir(root, kind);
    for (const [name, data] of files)
        writeFileSync(join(dir, name), data);
    return dir;
}
function removeDir(path) {
    if (existsSync(path))
        rmSync(path, { recursive: true, force: true });
}
function normalizeVectorDir(dir, roles, target) {
    const wanted = new Set(Object.values(target));
    for (const role of Object.keys(target)) {
        const from = roles[role];
        const to = target[role];
        if (from === to)
            continue;
        const dest = join(dir, to);
        if (existsSync(dest))
            rmSync(dest, { force: true });
        renameSync(join(dir, from), dest);
    }
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isFile() && wanted.has(entry.name))
            continue;
        rmSync(join(dir, entry.name), { recursive: true, force: true });
    }
}
function normalizeFactDir(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isFile()) {
            rmSync(join(dir, entry.name), { recursive: true, force: true });
            continue;
        }
        const disk = factDiskName(entry.name);
        if (!FACT_FILES.has(disk)) {
            rmSync(join(dir, entry.name), { force: true });
            continue;
        }
        if (disk === entry.name)
            continue;
        const target = join(dir, disk);
        if (existsSync(target))
            rmSync(join(dir, entry.name), { force: true });
        else
            renameSync(join(dir, entry.name), target);
    }
}
function upsertVector(staging, root) {
    mkdirSync(root, { recursive: true });
    const backup = join(root, `.old-vector-${process.pid}-${Date.now()}`);
    mkdirSync(backup, { recursive: true });
    const old = [];
    const installed = [];
    try {
        for (const name of readdirSync(staging)) {
            const dest = join(root, name);
            if (existsSync(dest)) {
                renameSync(dest, join(backup, name));
                old.push(name);
            }
            renameSync(join(staging, name), dest);
            installed.push(name);
        }
        removeDir(staging);
        return { backup, installed, old };
    }
    catch (error) {
        for (const name of installed) {
            try {
                rmSync(join(root, name), { force: true });
            }
            catch {
            }
        }
        for (const name of old) {
            try {
                renameSync(join(backup, name), join(root, name));
            }
            catch {
            }
        }
        removeDir(backup);
        throw error;
    }
}
function rollbackVector(swap, root) {
    for (const name of swap.installed) {
        try {
            rmSync(join(root, name), { force: true });
        }
        catch {
        }
    }
    for (const name of swap.old) {
        try {
            renameSync(join(swap.backup, name), join(root, name));
        }
        catch {
        }
    }
    removeDir(swap.backup);
}
function rollbackFact(backup, root) {
    for (const entry of readdirSync(root, { withFileTypes: true })) {
        if (!entry.isFile() || !isFactFile(entry.name))
            continue;
        try {
            rmSync(join(root, entry.name), { force: true });
        }
        catch {
        }
    }
    if (existsSync(backup)) {
        for (const name of readdirSync(backup)) {
            try {
                renameSync(join(backup, name), join(root, name));
            }
            catch {
            }
        }
        removeDir(backup);
    }
}
function swapFact(staging, root) {
    const backup = join(root, `.old-fact-${process.pid}-${Date.now()}`);
    mkdirSync(backup, { recursive: true });
    const moved = [];
    const installed = [];
    try {
        for (const entry of readdirSync(root, { withFileTypes: true })) {
            if (!entry.isFile() || !isFactFile(entry.name))
                continue;
            renameSync(join(root, entry.name), join(backup, entry.name));
            moved.push(entry.name);
        }
        for (const name of readdirSync(staging)) {
            renameSync(join(staging, name), join(root, name));
            installed.push(name);
        }
        removeDir(staging);
        return backup;
    }
    catch (error) {
        for (const name of installed) {
            try {
                rmSync(join(root, name), { force: true });
            }
            catch {
            }
        }
        for (const name of moved) {
            try {
                renameSync(join(backup, name), join(root, name));
            }
            catch {
            }
        }
        removeDir(backup);
        throw error;
    }
}
function bytesOf(path) {
    try {
        return statSync(path).size;
    }
    catch {
        return undefined;
    }
}
export function readCustomMeta(dir) {
    try {
        const raw = JSON.parse(readFileSync(join(dir, 'release.json'), 'utf8'));
        const dim = raw['dim'];
        if (typeof dim !== 'number' || dim <= 0)
            return undefined;
        return {
            releaseId: 'custom',
            dim,
            pooling: raw['pooling'] === 'mean' ? 'mean' : 'cls',
            label: typeof raw['label'] === 'string' ? raw['label'] : '自定义模型',
            installedAt: typeof raw['installedAt'] === 'string' ? raw['installedAt'] : '',
        };
    }
    catch {
        return undefined;
    }
}
export function createModelAssets(deps) {
    const root = deps.root ?? modelDir();
    const customRoot = deps.customRoot ?? customDir();
    const activeSourceId = deps.activeSourceId ?? (() => 'local:bge-small-zh-v1.5/q8');
    const releases = deps.releases ?? vectorReleases();
    const releaseOfStaged = async (dir, roles) => {
        const hash = createHash('sha256');
        for await (const chunk of createReadStream(join(dir, roles.model)))
            hash.update(chunk);
        const sha = hash.digest('hex');
        return releases.find((rel) => rel.files.some((file) => file.name.endsWith('.onnx') && file.sha256 === sha));
    };
    const activateSource = async (sourceId) => {
        if (activeSourceId() === sourceId) {
            await deps.vectors.reloadModel?.();
            void deps.vectors.rebuild().catch(() => undefined);
            return;
        }
        const select = deps.vectors.selectSource;
        if (select === undefined) {
            await deps.vectors.reloadModel?.();
            return;
        }
        const result = await select(sourceId, { confirmRebuild: true });
        if (!result.ok)
            throw new Error(`模型已装好但没切换成当前来源：${result.error}`);
    };
    const vectorStatus = () => {
        const model = deps.vectors.status().model;
        const sourceId = activeSourceId();
        const releaseId = sourceId.startsWith('local:') && sourceId !== 'local:custom'
            ? sourceId.slice('local:'.length)
            : DEFAULT_VECTOR_RELEASE;
        const files = vectorFilesOf(releaseId);
        const file = [join(root, files.model), join(root, LEGACY_VECTOR_FILES.model)]
            .find((path) => existsSync(path));
        const dim = model.dim || 512;
        return {
            state: model.state,
            ...(model.reason === undefined ? {} : { reason: model.reason }),
            ...(file === undefined ? {} : {
                model: sourceId === 'local:custom' ? `custom/${dim}` : `${releaseId} (${dim})`,
                bytes: bytesOf(file),
            }),
        };
    };
    const customStatus = () => {
        const meta = readCustomMeta(customRoot);
        if (meta === undefined)
            return undefined;
        const file = join(customRoot, 'model_quantized.onnx');
        return {
            state: existsSync(file) ? 'ready' : 'error',
            ...(existsSync(file) ? {} : { reason: '上传槽缺模型文件' }),
            model: `custom/${meta.dim}`,
            bytes: bytesOf(file),
        };
    };
    const factStatus = () => {
        const model = deps.factAudit?.status().model;
        if (model === undefined)
            return { state: 'missing-model', reason: '事实复核未接线' };
        const file = existsSync(join(root, FACT_FILE.model)) ? join(root, FACT_FILE.model) : join(root, FACT_FILE.modelAlt);
        return {
            state: model.state,
            ...(model.reason === undefined ? {} : { reason: model.reason }),
            ...(model.model === undefined ? {} : { model: model.model }),
            ...(existsSync(file) ? { bytes: bytesOf(file) } : {}),
        };
    };
    async function installStaged(kind, dir, target, releaseId) {
        if (kind === 'vector') {
            const checked = validateVector(dirFileSet(dir));
            if (deps.vectors.reloadModel === undefined)
                throw new Error('向量检索层不支持热重载模型');
            let slot = target;
            let id = releaseId ?? DEFAULT_VECTOR_RELEASE;
            if (slot === 'custom') {
                const matched = await releaseOfStaged(dir, checked.roles);
                if (matched !== undefined) {
                    slot = 'released';
                    id = matched.id;
                }
            }
            const installRoot = slot === 'custom' ? customRoot : root;
            const targetFiles = slot === 'custom' ? LEGACY_VECTOR_FILES : vectorFilesOf(id, releases);
            normalizeVectorDir(dir, checked.roles, targetFiles);
            const swap = upsertVector(dir, installRoot);
            const meta = {
                releaseId: 'custom',
                dim: checked.hidden,
                pooling: 'cls',
                label: '自定义模型（本机上传）',
                installedAt: new Date().toISOString(),
            };
            const sourceId = slot === 'custom' ? 'local:custom' : `local:${id}`;
            try {
                if (slot === 'custom') {
                    writeFileSync(join(installRoot, 'release.json'), JSON.stringify(meta, null, 2), 'utf8');
                }
                await activateSource(sourceId);
                removeDir(swap.backup);
            }
            catch (error) {
                rollbackVector(swap, installRoot);
                try {
                    await deps.vectors.reloadModel?.();
                }
                catch {
                }
                throw error;
            }
            if (slot === 'custom') {
                return {
                    state: 'ready',
                    model: `custom/${meta.dim}`,
                    bytes: bytesOf(join(installRoot, LEGACY_VECTOR_FILES.model)),
                    slot: 'custom',
                    releaseId: 'custom',
                };
            }
            return { ...vectorStatus(), slot: 'released', releaseId: id };
        }
        validateFact(dirFileSet(dir));
        if (deps.factAudit === undefined)
            throw new Error('事实复核未接线');
        normalizeFactDir(dir);
        const backup = swapFact(dir, root);
        try {
            const status = await deps.factAudit.reload();
            if (status.state === 'error') {
                rollbackFact(backup, root);
                await deps.factAudit.reload();
                throw new Error(status.reason ?? '事实判官加载失败');
            }
            removeDir(backup);
            return {
                state: status.state,
                ...(status.reason === undefined ? {} : { reason: status.reason }),
                ...(status.model === undefined ? {} : { model: status.model }),
                ...(existsSync(join(root, FACT_FILE.model)) ? { bytes: bytesOf(join(root, FACT_FILE.model)) } : {}),
            };
        }
        catch (error) {
            if (existsSync(backup))
                rollbackFact(backup, root);
            throw error;
        }
    }
    return {
        status: () => {
            const custom = customStatus();
            return { vector: vectorStatus(), fact: factStatus(), ...(custom === undefined ? {} : { custom }) };
        },
        async installFromDir(kind, dir, target = 'released', releaseId) {
            if (!MODEL_KINDS.includes(kind))
                return { ok: false, error: 'bad-model-kind' };
            if (!existsSync(dir))
                return { ok: false, error: 'staging-missing' };
            try {
                return { ok: true, status: await installStaged(kind, dir, target, releaseId) };
            }
            catch (error) {
                return { ok: false, error: error instanceof Error ? error.message : String(error) };
            }
        },
        async install(kind, bytes, target = 'released', releaseId) {
            if (!MODEL_KINDS.includes(kind))
                return { ok: false, error: 'bad-model-kind' };
            if (bytes.byteLength === 0)
                return { ok: false, error: 'empty-file' };
            let staging;
            try {
                staging = writeStaging(safeEntries(bytes), kind, target === 'custom' ? customRoot : root);
                const status = await installStaged(kind, staging, target, releaseId);
                staging = undefined;
                return { ok: true, status };
            }
            catch (error) {
                if (staging !== undefined)
                    removeDir(staging);
                return { ok: false, error: error instanceof Error ? error.message : String(error) };
            }
        },
    };
}
