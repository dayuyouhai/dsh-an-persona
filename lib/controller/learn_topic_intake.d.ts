export interface TopicSeedView {
    label: string;
    created: boolean;
    retired: boolean;
}
export interface TopicIntakeDeps {
    seed?: (word: string) => TopicSeedView | undefined;
    tell: (text: string) => void;
    recordError: (code: string, message: string) => void;
}
export declare function intakeTopic(raw: string, deps: TopicIntakeDeps): void;
