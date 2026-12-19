import { createMemoryJobs } from './jobs.js';
export const memoryModule = {
    id: 'memory',
    name: '记忆',
    order: 30,
    requires: ['persona'],
    setupRequires: ['persona'],
    optional: ['audit'],
    panel: { title: '记忆' },
    jobIds: ['memory.consolidate', 'memory.liveSession', 'memory.answer_cards', 'memory.calibration_backfill', 'memory.mind_evolve'],
    jobs: createMemoryJobs,
    promptIds: ['chat.stats', 'chat.sessionLearn', 'chat.carried', 'chat.todayTimeline', 'chat.dayDigest', 'chat.lookupPack', 'chat.evidence', 'chat.ownWords', 'search.query', 'consolidate.dialogue', 'consolidate.observations', 'consolidate.known', 'consolidate.pending', 'consolidate.judgments', 'consolidate.facts', 'consolidate.growth', 'consolidate.terms', 'consolidate.selfTerms', 'consolidate.selfRefs', 'consolidate.footer', 'reconcile.items', 'mind.evolve.system', 'mind.evolve.material', 'mind.evolve.prompt'],
};
