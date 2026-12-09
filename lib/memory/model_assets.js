import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { unzipSync } from 'fflate';
import { modelDir, MODEL_KINDS } from './model_paths.js';
import { FACT_FILE, labelKind } from './fact_nli.js';
import { vectorSpaceOfDir } from './vector/space.js';
const MAX_UNZIP_BYTES = 700 * 1024 * 1024;
const FACT_PREFIX = 'fact_';
const VECTOR_FILES = new Set(['config.json', 'tokenizer.json', 'tokenizer_config.json', 'model_quantized.onnx']);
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
function validateVector(set) {
    const config = set.json('config.json');
    if (config === undefined)
        throw new Error('向量模型缺 config.json');
    const hidden = config['hidden_size'];
    if (typeof hidden !== 'number' || !Number.isInteger(hidden) || hidden <= 0 || hidden > 8192) {
        throw new Error('向量模型 config.json 的 hidden_size 不合法（必须是 1..8192 的整数）');
    }
    if (!set.has('tokenizer.json'))
        throw new Error('向量模型缺 tokenizer.json');
    if (!set.has('tokenizer_config.json'))
        throw new Error('向量模型缺 tokenizer_config.json');
    const model = pickOnnx(set, 'model_quantized.onnx');
    if (model === undefined)
        throw new Error('向量模型缺 .onnx 文件');
    if ((set.size(model) ?? 0) < 1024 * 1024)
        throw new Error('向量模型文件过小，疑似不是完整模型');
    return { model, hidden };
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
function normalizeVectorDir(dir, model) {
    if (model !== 'model_quantized.onnx')
        renameSync(join(dir, model), join(dir, 'model_quantized.onnx'));
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isFile() && VECTOR_FILES.has(entry.name))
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
function swapVector(staging, root) {
    const backup = join(root, `.old-vector-${process.pid}-${Date.now()}`);
    mkdirSync(backup, { recursive: true });
    const old = [];
    for (const entry of readdirSync(root, { withFileTypes: true })) {
        if (!entry.isFile())
            continue;
        if (entry.name.startsWith('.') || isFactFile(entry.name))
            continue;
        old.push(entry.name);
    }
    const moved = [];
    const installed = [];
    try {
        for (const name of old) {
            renameSync(join(root, name), join(backup, name));
            moved.push(name);
        }
        for (const entry of readdirSync(staging)) {
            renameSync(join(staging, entry), join(root, entry));
            installed.push(entry);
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
function previousDirOf(root) {
    return join(root, '.previous');
}
function vectorFileNames(dir) {
    return readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && !entry.name.startsWith('.') && !isFactFile(entry.name))
        .map((entry) => entry.name);
}
function retainPrevious(root, backup) {
    const previous = previousDirOf(root);
    removeDir(previous);
    const names = readdirSync(backup).filter((name) => !name.startsWith('.'));
    if (names.length === 0) {
        removeDir(backup);
        return;
    }
    mkdirSync(previous, { recursive: true });
    for (const name of names)
        renameSync(join(backup, name), join(previous, name));
    removeDir(backup);
}
function switchVector(root) {
    const previous = previousDirOf(root);
    if (!existsSync(previous))
        throw new Error('previous-model-missing');
    const tempCurrent = join(root, `.switch-current-${process.pid}-${Date.now()}`);
    const tempPrevious = join(root, `.switch-previous-${process.pid}-${Date.now()}`);
    const moved = [];
    const move = (from, to, name) => {
        renameSync(join(from, name), join(to, name));
        moved.push({ from, to, name });
    };
    try {
        mkdirSync(tempCurrent, { recursive: true });
        mkdirSync(tempPrevious, { recursive: true });
        for (const name of vectorFileNames(root))
            move(root, tempCurrent, name);
        for (const name of vectorFileNames(previous))
            move(previous, tempPrevious, name);
        removeDir(previous);
        mkdirSync(previous, { recursive: true });
        for (const name of vectorFileNames(tempPrevious))
            move(tempPrevious, root, name);
        for (const name of vectorFileNames(tempCurrent))
            move(tempCurrent, previous, name);
        removeDir(tempCurrent);
        removeDir(tempPrevious);
    }
    catch (error) {
        for (const item of moved.reverse()) {
            try {
                if (!existsSync(item.from))
                    mkdirSync(item.from, { recursive: true });
                renameSync(join(item.to, item.name), join(item.from, item.name));
            }
            catch {
            }
        }
        removeDir(tempCurrent);
        removeDir(tempPrevious);
        throw error;
    }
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
export function createModelAssets(deps) {
    const root = deps.root ?? modelDir();
    const vectorStatus = () => {
        const model = deps.vectors.status().model;
        const file = join(root, 'model_quantized.onnx');
        return {
            state: model.state,
            ...(model.reason === undefined ? {} : { reason: model.reason }),
            ...(existsSync(file) ? { model: model.model ?? `local-${model.dim || 512}/q8`, bytes: bytesOf(file) } : {}),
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
    async function installStaged(kind, dir) {
        if (kind === 'vector') {
            const checked = validateVector(dirFileSet(dir));
            if (deps.vectors.reloadModel === undefined)
                throw new Error('向量检索层不支持热重载模型');
            normalizeVectorDir(dir, checked.model);
            const swap = swapVector(dir, root);
            try {
                await deps.vectors.reloadModel();
                void Promise.resolve()
                    .then(() => deps.vectors.sync?.())
                    .catch(() => undefined);
                retainPrevious(root, swap.backup);
            }
            catch (error) {
                rollbackVector(swap, root);
                try {
                    await deps.vectors.reloadModel();
                }
                catch {
                }
                throw error;
            }
            return vectorStatus();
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
        status: () => ({ vector: vectorStatus(), fact: factStatus() }),
        async installFromDir(kind, dir) {
            if (!MODEL_KINDS.includes(kind))
                return { ok: false, error: 'bad-model-kind' };
            if (!existsSync(dir))
                return { ok: false, error: 'staging-missing' };
            try {
                return { ok: true, status: await installStaged(kind, dir) };
            }
            catch (error) {
                return { ok: false, error: error instanceof Error ? error.message : String(error) };
            }
        },
        async install(kind, bytes) {
            if (!MODEL_KINDS.includes(kind))
                return { ok: false, error: 'bad-model-kind' };
            if (bytes.byteLength === 0)
                return { ok: false, error: 'empty-file' };
            let staging;
            try {
                staging = writeStaging(safeEntries(bytes), kind, root);
                const status = await installStaged(kind, staging);
                staging = undefined;
                return { ok: true, status };
            }
            catch (error) {
                if (staging !== undefined)
                    removeDir(staging);
                return { ok: false, error: error instanceof Error ? error.message : String(error) };
            }
        },
        async activatePrevious(model) {
            const space = vectorSpaceOfDir(previousDirOf(root));
            if (space === undefined)
                return { ok: false, error: 'previous-model-missing' };
            if (space.model !== model)
                return { ok: false, error: `previous-model-mismatch:${space.model}` };
            if (deps.vectors.reloadModel === undefined || deps.vectors.activateRetired === undefined) {
                return { ok: false, error: 'retired-unavailable' };
            }
            try {
                switchVector(root);
            }
            catch (error) {
                return { ok: false, error: error instanceof Error ? error.message : String(error) };
            }
            try {
                const loaded = await deps.vectors.reloadModel();
                if (loaded.state === 'error')
                    throw new Error('model-reload-failed');
                if (loaded.dim !== space.dim)
                    throw new Error(`previous-model-dim-mismatch:${loaded.dim}`);
                const activated = await deps.vectors.activateRetired(space.model);
                return { ok: true, model: space.model, dim: space.dim, scopes: activated.scopes, points: activated.points, status: vectorStatus() };
            }
            catch (error) {
                try {
                    switchVector(root);
                    await deps.vectors.reloadModel();
                }
                catch {
                }
                return { ok: false, error: error instanceof Error ? error.message : String(error) };
            }
        },
    };
}
