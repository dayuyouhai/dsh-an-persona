export interface TextBlock {
    type: 'text';
    text: string;
}
export interface ToolOutputDefinition {
    schema: Record<string, unknown>;
    render(args: unknown, value: unknown): TextBlock[];
}
export interface ToolDefinition {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    output: ToolOutputDefinition;
    execute(args: unknown, exec: unknown): Promise<unknown>;
}
export type Disposer = () => void;
export interface ToolService {
    register(definition: ToolDefinition): Disposer;
    schemas?(): Array<{
        name: string;
    }>;
}
export interface PromptSection {
    name: string;
    order: number;
    text: string | (() => string);
    interpolate?: boolean;
    complete?: boolean;
}
export interface PromptContext {
    name: string;
    order: number;
    text: string | (() => string);
    interpolate?: boolean;
}
export interface SystemPromptService {
    section(section: PromptSection): Disposer;
    context(context: PromptContext): Disposer;
}
export interface WebRoute {
    kind: 'exact' | 'prefix';
    path: string;
    auth?: 'anonymous' | 'required' | 'deny';
    handler: (req: HttpRequestLike, res: HttpResponseLike) => void | Promise<void>;
}
export interface HttpRequestLike {
    method?: string;
    url?: string;
    headers: Record<string, string | string[] | undefined>;
}
export type HostAdmit = (req: HttpRequestLike) => boolean;
export interface HttpResponseLike {
    statusCode: number;
    setHeader(name: string, value: string): void;
    end(chunk?: string | Uint8Array): void;
}
export interface WebServerService {
    register(route: WebRoute): Disposer;
    getOrigin(): string;
}
export interface CommandInvocation {
    rawInput: string;
    agent?: {
        id: string;
    };
    signal?: unknown;
}
export type CommandResult = {
    kind: 'success';
    text?: string;
} | {
    kind: 'error';
    text: string;
};
export interface CommandDefinition {
    name: string;
    description: string;
    input?: {
        hint: string;
    };
    handler(invocation: CommandInvocation): CommandResult | Promise<CommandResult>;
}
export interface CommandService {
    register(definition: CommandDefinition): Disposer;
}
export interface PluginContext {
    tools: ToolService;
    systemPrompt: SystemPromptService;
    get(name: string): unknown;
    inject(names: string[], callback: (ctx: PluginContext) => void | Promise<void>): Disposer;
    provide(name: string, value: unknown): Disposer;
    effect?(callback: () => Disposer, label?: string): Disposer;
    plugin?(plugin: unknown, config?: unknown): unknown;
}
export type EventPayload = Record<string, unknown>;
export interface MonthTotal {
    months: number;
    count: number;
    firstAt: string;
    lastAt: string;
}
