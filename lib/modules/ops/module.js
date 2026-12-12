import { createOpsJobs } from './jobs.js';
export const opsModule = {
    id: 'ops',
    name: '运维',
    order: 70,
    requires: [],
    panel: { title: '运维' },
    jobIds: ['ops.maintenance', 'ops.vectorDrain', 'ops.backup'],
    jobs: createOpsJobs,
};
