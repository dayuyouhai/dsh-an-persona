import { throwIfAborted } from '../core/run_signal.js';
function fail(message) {
    throw new Error(`module-jobs-invalid: ${message}`);
}
export function createModuleJobs(options) {
    const jobs = [];
    for (const manifest of options.modules) {
        if (!options.enabled(manifest.id))
            continue;
        const contribute = manifest.jobs;
        if (contribute === undefined) {
            if ((manifest.jobIds?.length ?? 0) > 0)
                fail(`${manifest.id} 声明了 jobIds 但没有 jobs()`);
            continue;
        }
        const declared = new Set(manifest.jobIds ?? []);
        if (declared.size === 0)
            fail(`${manifest.id} 有 jobs() 但没有 jobIds`);
        for (const job of contribute({
            id: manifest.id,
            clock: options.clock,
            ports: options.ports,
            effects: {
                onDispose: () => {
                    fail(`${manifest.id} 的 job 不能在 jobs() 里注册 effects.onDispose`);
                },
            },
        })) {
            if (!job.id.startsWith(`${manifest.id}.`))
                fail(`${job.id} 必须用 ${manifest.id}. 前缀`);
            if (job.module !== manifest.id)
                fail(`${job.id} 的 module=${job.module}，清单是 ${manifest.id}`);
            if (!declared.delete(job.id))
                fail(`${job.id} 未登记在 ${manifest.id}.jobIds`);
            jobs.push({
                ...job,
                run: async (signal) => {
                    throwIfAborted(signal);
                    const result = await job.run(signal);
                    throwIfAborted(signal);
                    return result;
                },
            });
        }
        if (declared.size > 0)
            fail(`${manifest.id} 的 jobIds 未产出：${[...declared].join(',')}`);
    }
    return jobs;
}
