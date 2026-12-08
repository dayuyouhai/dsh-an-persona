import { createDiaryJobs } from './jobs.js';
export const diaryModule = {
    id: 'diary',
    name: '日记',
    order: 60,
    requires: ['memory', 'persona'],
    setupRequires: ['memory', 'persona'],
    panel: { title: '日记' },
    jobIds: ['diary.day', 'diary.diary'],
    jobs: createDiaryJobs,
    promptIds: ['diary.material', 'diary.prompt', 'day.material', 'day.prompt'],
};
