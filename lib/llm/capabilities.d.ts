export interface CapabilityAction {
    name: string;
    description: string;
    parameters?: Record<string, string>;
}
export interface CapabilityInput {
    lookup: boolean;
    todo: boolean;
    learn: boolean;
    web?: boolean;
    actions?: CapabilityAction[];
}
export declare function capabilityLines(input: CapabilityInput): string[];
