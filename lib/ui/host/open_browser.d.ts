import { spawn } from 'node:child_process';
export interface OpenCommand {
    command: string;
    args: string[];
}
export declare function browserCommand(platform: NodeJS.Platform, url: string): OpenCommand;
export interface ExecutableLookup {
    env?: NodeJS.ProcessEnv;
    exists?: (path: string) => boolean;
}
export declare function windowsShellPath(lookup?: ExecutableLookup): string;
export interface OpenBrowserDeps {
    platform?: NodeJS.Platform;
    spawn?: typeof spawn;
    lookup?: ExecutableLookup;
}
export declare function openInDefaultBrowser(url: string, deps?: OpenBrowserDeps): boolean;
export declare function fileOpenCommand(platform: NodeJS.Platform, path: string): OpenCommand;
export declare function openLocalPath(path: string, deps?: OpenBrowserDeps): boolean;
export declare function atlasExternalUrl(host: string | undefined): string | undefined;
