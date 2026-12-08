import { spawn } from 'node:child_process';
import { isAbsolute } from 'node:path';
import { sendJson } from './http.js';
function winScript(title) {
    const safe = title.replace(/'/gu, "''");
    return [
        'Add-Type -AssemblyName System.Windows.Forms',
        '$d = New-Object System.Windows.Forms.FolderBrowserDialog',
        `$d.Description = '${safe}'`,
        '$d.ShowNewFolderButton = $true',
        "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($d.SelectedPath) }",
    ].join('; ');
}
function encodePowerShell(script) {
    return Buffer.from(script, 'utf16le').toString('base64');
}
export function folderPickerCommands(platform, title = '选择备份目录') {
    if (platform === 'win32') {
        return [{
                command: 'powershell.exe',
                args: ['-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand', encodePowerShell(winScript(title))],
            }];
    }
    if (platform === 'darwin') {
        return [{
                command: 'osascript',
                args: ['-e', `POSIX path of (choose folder with prompt "${title.replace(/"/gu, '\\"')}")`],
            }];
    }
    return [
        { command: 'zenity', args: ['--file-selection', '--directory', `--title=${title}`] },
        { command: 'kdialog', args: ['--getexistingdirectory', '.', '--title', title] },
    ];
}
function runCommand(command, timeoutMs) {
    return new Promise((done) => {
        let child;
        try {
            child = spawn(command.command, command.args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
        }
        catch {
            done({ code: null, stdout: '', missing: true });
            return;
        }
        let stdout = '';
        let settled = false;
        const finish = (result) => {
            if (settled)
                return;
            settled = true;
            clearTimeout(timer);
            done(result);
        };
        const timer = setTimeout(() => {
            try {
                child.kill();
            }
            catch {
            }
            finish({ code: null, stdout: '', timedOut: true });
        }, timeoutMs);
        child.on('error', (error) => {
            finish({ code: null, stdout: '', missing: error.code === 'ENOENT' });
        });
        child.stdout?.on('data', (chunk) => {
            stdout += chunk.toString('utf8');
        });
        child.on('close', (code) => finish({ code, stdout }));
    });
}
let picking = false;
export async function handlePickDir(res, deps, title = '选择备份目录') {
    const picked = deps.pickFolder === undefined ? await pickFolder({ title }) : await deps.pickFolder(title);
    if (picked.dir !== undefined) {
        sendJson(res, 200, { ok: true, dir: picked.dir });
        return;
    }
    if (picked.reason === 'cancelled') {
        sendJson(res, 200, { ok: true, dir: '' });
        return;
    }
    const messages = {
        busy: '已经有一个目录选择窗口开着，先把它处理掉',
        unavailable: '这台机器上没有可用的目录选择窗口（Windows 需要 PowerShell，Linux 需要 zenity 或 kdialog）',
        timeout: '等太久没有选择，窗口已经关掉了',
    };
    sendJson(res, 501, {
        ok: false,
        error: { code: picked.reason ?? 'picker-failed', message: messages[picked.reason ?? ''] ?? '目录选择失败，可以手动粘贴路径' },
    });
}
export async function pickFolder(deps = {}) {
    if (picking)
        return { reason: 'busy' };
    picking = true;
    const platform = deps.platform ?? process.platform;
    const run = deps.run ?? runCommand;
    const timeoutMs = deps.timeoutMs ?? 120_000;
    try {
        for (const candidate of folderPickerCommands(platform, deps.title)) {
            const result = await run(candidate, timeoutMs);
            if (result.timedOut === true)
                return { reason: 'timeout' };
            if (result.missing === true)
                continue;
            const dir = result.stdout.replace(/[\r\n]+/gu, '').trim();
            if (dir === '')
                return { reason: 'cancelled' };
            return isAbsolute(dir) ? { dir } : { reason: 'failed' };
        }
        return { reason: 'unavailable' };
    }
    finally {
        picking = false;
    }
}
