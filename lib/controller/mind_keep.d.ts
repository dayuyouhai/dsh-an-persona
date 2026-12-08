import type { MindService } from './mind_service.js';
interface GrowthSink {
    add(input: {
        text: string;
        why: string;
        refs: string[];
        source: 'mind';
    }): {
        ok: boolean;
        error?: string;
    };
}
export declare function keepMindAsGrowth(text: string, deps: {
    mind: Pick<MindService, 'all' | 'settle'>;
    growth: GrowthSink;
}): {
    ok: true;
    truncated: boolean;
} | {
    ok: false;
    code: string;
};
export {};
