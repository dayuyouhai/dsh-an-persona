import { OWNER_SCOPE } from '../core/scope.js';
export function wireDiary(ctx, extra) {
    const { storage, settings: bundle, modules } = ctx;
    return {
        enabled: modules.enabled('diary'),
        dayMaterial: { session: storage.session, mind: extra.mind, people: extra.people, life: extra.life() },
        daySummary: {
            infer: ctx.infer(),
            events: { ...extra.people.log, all: () => extra.people.log.all(OWNER_SCOPE) },
            store: storage.day,
            enabled: () => bundle.wakeSettings.current().enabled,
            beforeWrite: extra.beforeWrite,
            weather: (date) => extra.weather.forDate(date),
            onProblem: ctx.note,
        },
        diary: {
            infer: ctx.infer(),
            mind: extra.mind,
            events: { readRecent: (limit) => extra.people.log.readRecent(limit, OWNER_SCOPE) },
            knowledge: storage.knowledge,
            chat: storage.chatLog,
            store: storage.diary,
            days: storage.day,
            settings: bundle.diarySettings,
            beforeWrite: extra.beforeWrite,
            weather: (date) => extra.weather.forDate(date),
            name: extra.name,
            ...(extra.observations === undefined ? {} : { observations: extra.observations }),
            ...(extra.adopt === undefined ? {} : { adopt: extra.adopt }),
            onProblem: ctx.note,
        },
    };
}
