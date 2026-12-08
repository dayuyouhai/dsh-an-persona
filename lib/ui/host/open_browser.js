import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
export function browserCommand(platform, url) {
    if (platform === 'win32')
        return { command: 'cmd.exe', args: ['/c', 'start', '', url] };
    if (platform === 'darwin')
        return { command: 'open', args: [url] };
    return { command: 'xdg-open', args: [url] };
}
function systemRoot(lookup) {
    const env = lookup.env ?? process.env;
    const root = env['SystemRoot'] ?? env['windir'];
    return typeof root === 'string' && root.trim() !== '' ? root : undefined;
}
export function windowsShellPath(lookup = {}) {
    const env = lookup.env ?? process.env;
    const exists = lookup.exists ?? existsSync;
    const comspec = env['ComSpec'] ?? env['COMSPEC'];
    if (typeof comspec === 'string' && comspec.trim() !== '' && exists(comspec))
        return comspec;
    const root = systemRoot(lookup);
    if (root !== undefined) {
        const candidate = join(root, 'System32', 'cmd.exe');
        if (exists(candidate))
            return candidate;
    }
    return 'cmd.exe';
}
function windowsSystemTool(name, lookup) {
    const root = systemRoot(lookup);
    if (root !== undefined) {
        const exists = lookup.exists ?? existsSync;
        const candidate = join(root, 'System32', `${name}.exe`);
        if (exists(candidate))
            return candidate;
    }
    return `${name}.exe`;
}
function launch(command, fallback, deps) {
    const run = deps.spawn ?? spawn;
    const candidates = fallback === undefined ? [command] : [command, fallback];
    let index = 0;
    let started = false;
    const attempt = () => {
        const candidate = candidates[index];
        if (candidate === undefined)
            return;
        index += 1;
        let child;
        try {
            child = run(candidate.command, candidate.args, { detached: true, stdio: 'ignore' });
        }
        catch {
            attempt();
            return;
        }
        started = true;
        if (typeof child.unref === 'function')
            child.unref();
        if (typeof child.once === 'function')
            child.once('error', () => { attempt(); });
    };
    attempt();
    return started;
}
function windowsFallback(kind, target, lookup) {
    if (kind === 'url') {
        return { command: windowsSystemTool('rundll32', lookup), args: ['url.dll,FileProtocolHandler', target] };
    }
    return { command: windowsSystemTool('explorer', lookup), args: [target] };
}
export function openInDefaultBrowser(url, deps = {}) {
    const platform = deps.platform ?? process.platform;
    const lookup = deps.lookup ?? {};
    const { command, args } = browserCommand(platform, url);
    const primary = platform === 'win32' ? { command: windowsShellPath(lookup), args } : { command, args };
    const fallback = platform === 'win32' ? windowsFallback('url', url, lookup) : undefined;
    return launch(primary, fallback, deps);
}
export function fileOpenCommand(platform, path) {
    if (platform === 'win32')
        return { command: 'cmd.exe', args: ['/c', 'start', '', path] };
    if (platform === 'darwin')
        return { command: 'open', args: [path] };
    return { command: 'xdg-open', args: [path] };
}
export function openLocalPath(path, deps = {}) {
    const platform = deps.platform ?? process.platform;
    const lookup = deps.lookup ?? {};
    const { command, args } = fileOpenCommand(platform, path);
    const primary = platform === 'win32' ? { command: windowsShellPath(lookup), args } : { command, args };
    const fallback = platform === 'win32' ? windowsFallback('file', path, lookup) : undefined;
    return launch(primary, fallback, deps);
}
const LOCAL_HOST = /^(?:127\.0\.0\.1|localhost|\[::1\]):([1-9]\d{0,4})$/;
export function atlasExternalUrl(host) {
    if (typeof host !== 'string')
        return undefined;
    const matched = LOCAL_HOST.exec(host);
    if (matched === null)
        return undefined;
    const port = Number.parseInt(matched[1], 10);
    if (!Number.isFinite(port) || port < 1 || port > 65535)
        return undefined;
    return `http://${host}/api/dsh-an-persona/atlas`;
}
