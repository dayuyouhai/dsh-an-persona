import { dirname, join } from 'node:path';
import { ObjectIndexHealth } from '../memory/object_health.js';
export function objectRecallWiring(deps) {
    const objectHealth = deps.db === undefined
        ? undefined
        : new ObjectIndexHealth({
            source: deps.db.path,
            out: join(dirname(deps.db.path), 'object_index.db'),
            autoBuild: deps.objectAutoBuild === true,
        });
    return {
        ...(objectHealth === undefined ? {} : { objectIndex: objectHealth.index, objectHealth }),
        ...(deps.objectRouter === undefined ? {} : { objectRouter: deps.objectRouter }),
        traceObjectRoute: (route, context) => {
            try {
                deps.debug?.write({
                    at: new Date(context.at).toISOString(),
                    kind: 'recall',
                    traceId: `obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
                    input: context.text,
                    detail: JSON.stringify({
                        decision: route.decision,
                        reason: route.reason,
                        size: route.candidates.length,
                        candidates: route.candidates.map((candidate) => ({
                            object_id: candidate.object_id,
                            canonical: candidate.canonical,
                            type: candidate.type,
                            date: candidate.date,
                            confidence: candidate.confidence,
                            member_id: candidate.member_id,
                            reason: candidate.reason,
                            quote: candidate.quote,
                        })),
                        ...(route.cluster === undefined ? {} : { cluster: route.cluster }),
                        invariants: route.invariants,
                        ...(context.prevUserText === undefined ? {} : { prevUserText: context.prevUserText }),
                    }),
                });
            }
            catch {
            }
        },
    };
}
