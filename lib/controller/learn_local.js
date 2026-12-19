import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join, relative, resolve } from 'node:path';
import { LEARN_ERROR } from '../core/learn.js';
import { isTextFile } from '../core/attachment.js';
import { LEDGER_KEYS } from '../memory/db/ledger.js';
import { pickLocalFiles } from './learn_local_pick.js';
const MAX_LOCAL_FILES = 200;
const MAX_LOCAL_DEPTH = 3;
const MAX_LOCAL_BYTES = 2 * 1024 * 1024;
const MAX_LOCAL_CHARS = 20_000;
const MAX_LOCAL_LEARN = 2;
const LOCAL_SKIP_DIRS = new Set(['node_modules', 'dist', 'build', 'coverage', '.git', '.svn', '.hg', '.cache']);
function readText(bytes) {
    try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n?/gu, '\n').trim();
        return text === '' ? undefined : text.slice(0, MAX_LOCAL_CHARS);
    }
    catch {
        return undefined;
    }
}
async function scanLocalFolder(root, seen) {
    const candidates = [];
    let scanned = 0;
    let skipped = 0;
    const walk = async (dir, depth) => {
        if (candidates.length >= MAX_LOCAL_FILES)
            return;
        let entries;
        try {
            entries = await readdir(dir, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            if (candidates.length >= MAX_LOCAL_FILES)
                return;
            if (entry.name.startsWith('.'))
                continue;
            if (entry.isSymbolicLink())
                continue;
            const full = join(dir, entry.name);
            if (entry.isDirectory()) {
                if (depth < MAX_LOCAL_DEPTH && !LOCAL_SKIP_DIRS.has(entry.name.toLowerCase()))
                    await walk(full, depth + 1);
                continue;
            }
            if (!entry.isFile() || !isTextFile(entry.name, ''))
                continue;
            scanned++;
            let info;
            try {
                info = await stat(full);
            }
            catch {
                continue;
            }
            if (!info.isFile() || info.size > MAX_LOCAL_BYTES)
                continue;
            if (seen[full] !== undefined && Math.abs(seen[full] - info.mtimeMs) < 1000) {
                skipped++;
                continue;
            }
            candidates.push({ path: full, label: relative(root, full), name: basename(full), mtimeMs: info.mtimeMs });
        }
    };
    await walk(root, 0);
    return { candidates, scanned, skipped };
}
function seenFiles(ledger) {
    const raw = ledger?.read(LEDGER_KEYS.learnLocal);
    if (typeof raw !== 'object' || raw === null)
        return {};
    const seen = {};
    for (const [path, mtime] of Object.entries(raw)) {
        if (typeof mtime === 'number' && Number.isFinite(mtime))
            seen[path] = mtime;
    }
    return seen;
}
function markSeen(ledger, files) {
    if (ledger === undefined || files.length === 0)
        return;
    ledger.update(LEDGER_KEYS.learnLocal, (current) => {
        const next = { ...(current ?? {}) };
        for (const file of files)
            next[file.path] = file.mtimeMs;
        const keys = Object.keys(next);
        for (const key of keys.slice(0, Math.max(0, keys.length - 500)))
            delete next[key];
        return next;
    });
}
export async function learnLocalFolder(deps, rawPath, rawFocus, learnOne) {
    const folder = rawPath.trim();
    if (folder === '')
        return { ok: false, code: LEARN_ERROR.badFolder, message: '没有选文件夹' };
    const root = resolve(folder);
    try {
        const info = await stat(root);
        if (!info.isDirectory())
            return { ok: false, code: LEARN_ERROR.badFolder, message: `「${folder}」不是文件夹` };
    }
    catch (error) {
        return {
            ok: false,
            code: LEARN_ERROR.badFolder,
            message: `读不了「${folder}」：${error instanceof Error ? error.message : String(error)}`,
        };
    }
    const seen = seenFiles(deps.ledger);
    const scan = await scanLocalFolder(root, seen);
    if (scan.candidates.length === 0) {
        return { ok: true, entries: [], scanned: scan.scanned, skipped: scan.skipped, selected: [] };
    }
    const recentLearn = deps.knowledge.list(5).map((entry) => entry.focus === undefined || entry.focus.trim() === '' ? entry.title : `${entry.title}（当时因为：${entry.focus}）`);
    const labels = scan.candidates.map((candidate) => candidate.label);
    const picker = deps.localPick ?? ((path, names, recent) => pickLocalFiles(deps.infer, path, names, recent, rawFocus));
    let picked;
    try {
        picked = await picker(root, labels, recentLearn);
    }
    catch {
        picked = undefined;
    }
    const seenFocus = (name) => `我想读《${name}》，看看里面有没有能接上最近在想的事`;
    const picks = picked === undefined || picked.length === 0
        ? labels.slice(0, MAX_LOCAL_LEARN).map((name) => ({ name, focus: seenFocus(name) }))
        : picked.slice(0, MAX_LOCAL_LEARN);
    let selected = picks
        .map((pick) => ({
        candidate: scan.candidates.find((candidate) => candidate.label === pick.name),
        focus: pick.focus,
    }))
        .filter((item) => item.candidate !== undefined);
    if (selected.length === 0) {
        selected = scan.candidates.slice(0, MAX_LOCAL_LEARN).map((candidate) => ({ candidate, focus: seenFocus(candidate.label) }));
    }
    const entries = [];
    let failure;
    const read = [];
    const answered = [];
    const newQuestions = [];
    let hasAnswered = false;
    let hasNewQuestions = false;
    for (const item of selected) {
        const { candidate } = item;
        let bytes;
        try {
            bytes = await readFile(candidate.path);
        }
        catch (error) {
            failure ??= { code: LEARN_ERROR.unreadableFile, message: `「${candidate.label}」读不出来：${error instanceof Error ? error.message : String(error)}` };
            continue;
        }
        const text = readText(bytes);
        if (text === undefined) {
            failure ??= { code: LEARN_ERROR.unreadableFile, message: `「${candidate.label}」不是 UTF-8 文本，跳过` };
            continue;
        }
        const material = {
            kind: 'local',
            name: candidate.name,
            text,
            path: candidate.path,
            source: {
                kind: 'local',
                name: candidate.name,
                path: candidate.path,
                at: new Date().toISOString(),
            },
        };
        const outcome = await learnOne(material, item.focus);
        if (outcome.ok) {
            entries.push(...outcome.entries);
            if (outcome.answered !== undefined) {
                hasAnswered = true;
                answered.push(...outcome.answered);
            }
            if (outcome.newQuestions !== undefined) {
                hasNewQuestions = true;
                newQuestions.push(...outcome.newQuestions);
            }
        }
        else
            failure ??= { code: outcome.code, message: outcome.message };
        read.push(candidate);
    }
    markSeen(deps.ledger, read);
    if (entries.length === 0 && failure !== undefined)
        return { ok: false, code: failure.code, message: failure.message };
    return {
        ok: true,
        entries,
        scanned: scan.scanned,
        skipped: scan.skipped,
        selected: selected.map((item) => item.candidate.label),
        ...(hasAnswered ? { answered: [...new Set(answered)] } : {}),
        ...(hasNewQuestions ? { newQuestions: [...new Set(newQuestions)].slice(0, 1) } : {}),
    };
}
