import { createPersonaRuntime, } from '../../memory/persona_runtime.js';
import { createPeopleRuntime, } from '../../memory/people_runtime.js';
import { createDriftRuntime, observationPanel, } from '../../controller/drift_apply.js';
import { createPersonaSource } from './source.js';
export function setupPersonaModule(deps) {
    const { drift, growth } = createDriftRuntime(deps.drift);
    const persona = createPersonaRuntime({
        ...deps.runtime,
        growth,
        observations: () => drift.observing(),
    });
    const people = createPeopleRuntime(deps.people);
    const source = createPersonaSource({
        core: persona.core,
        profile: persona.profile,
        growth: () => growth.line(),
        personLines: people.personLines,
        ...deps.source,
    });
    return {
        source,
        persona,
        people,
        drift,
        growth,
        observation: observationPanel(drift),
    };
}
