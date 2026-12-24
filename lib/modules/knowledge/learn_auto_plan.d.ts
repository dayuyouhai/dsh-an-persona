import type { LearnAutoSource } from '../../core/learn_auto.js';
import type { LearnTopic, LearnTopicView } from '../../core/learn_topic.js';
import type { InferPort } from '../../llm/gateway.js';
export interface PendingThread {
    headId: string;
    text: string;
    question: string;
}
export interface AutoLearnPlanContext {
    summary?: string;
    days: string[];
    recentLearn: string[];
}
export interface AutoLearnNewTopic {
    label: string;
    question: string;
    series: string;
    domain: string;
    tags: string[];
    openQuestions: string[];
}
export interface AutoLearnPlan {
    source: LearnAutoSource;
    keyword?: string;
    focus?: string;
    model?: string;
    newTopic?: AutoLearnNewTopic;
    threadHeadId?: string;
}
export interface AutoLearnPlanInput extends AutoLearnPlanContext {
    sources: LearnAutoSource[];
    hints: string[];
    keyword?: string;
    folder: string;
    allowInvent: boolean;
    topic?: LearnTopicView;
    needTopic: boolean;
    activeTopics: LearnTopicView[];
    blockedDomains: string[];
    blockedSeries: string[];
    pendingThreads?: PendingThread[];
}
export declare function parseAutoLearnPlan(raw: string, sources: LearnAutoSource[], fallbackKeyword: string | undefined, allowInvent: boolean, needTopic?: boolean, options?: {
    allowedThreads?: ReadonlySet<string>;
}): AutoLearnPlan | undefined;
export declare function keywordFromTopic(topic: LearnTopic): string | undefined;
export declare function fallbackFocus(source: LearnAutoSource, keyword: string | undefined, topic: LearnTopic): string;
export declare function planAutoLearn(infer: InferPort, input: AutoLearnPlanInput, hasSearchModel?: boolean): Promise<AutoLearnPlan | undefined>;
