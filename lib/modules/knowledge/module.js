import { createKnowledgeJobs } from './jobs.js';
export const knowledgeModule = {
    id: 'knowledge',
    name: '学问',
    order: 40,
    requires: ['memory'],
    panel: { title: '学问' },
    jobIds: ['knowledge.learn', 'knowledge.merge'],
    jobs: createKnowledgeJobs,
    promptIds: ['learn.context', 'learn.source', 'learn.focus', 'learn.questions', 'learn.prompt', 'learn_plan.context', 'learn_plan.prompt', 'learn_pick.list', 'learn_pick.prompt'],
};
