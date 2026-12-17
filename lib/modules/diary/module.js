import { createDiaryJobs } from './jobs.js';
export const diaryModule = {
    id: 'diary',
    name: '日记',
    order: 60,
    requires: ['memory', 'persona'],
    setupRequires: ['memory', 'persona'],
    panel: { title: '日记' },
    jobIds: ['diary.day', 'diary.diary', 'diary.day_cues'],
    jobs: createDiaryJobs,
    promptIds: ['diary.material', 'diary.prompt', 'day.material', 'day.prompt', 'day.cues.system', 'day.cues.rewrite.system', 'day.fact_labels.system', 'day.cues.material', 'day.cues.rewrite.material', 'day.cues.prompt', 'day.cues.rewrite.prompt', 'day.fact_labels.prompt'],
};
