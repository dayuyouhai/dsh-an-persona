import { createInitiativeJobs } from './jobs.js';
export const initiativeModule = {
    id: 'initiative',
    name: '提醒',
    order: 80,
    requires: ['memory', 'persona'],
    setupRequires: ['memory', 'persona'],
    panel: { title: '提醒' },
    jobIds: ['initiative.remind'],
    jobs: createInitiativeJobs,
    promptIds: ['chat.todo', 'chat.scene'],
};
