import { createAuditJobs } from './jobs.js';
export const auditModule = {
    id: 'audit',
    name: '事实审核',
    order: 20,
    requires: [],
    panel: { title: '事实审核' },
    jobIds: ['audit.factcheck'],
    jobs: createAuditJobs,
    stop: (handle) => { handle.dispose(); },
};
