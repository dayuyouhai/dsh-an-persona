import { localDateKey } from '../../core/time.js';
import { ZONE_META } from '../../core/world.js';
function within(value, fromMs, toMs) {
    const at = Date.parse(value);
    return Number.isFinite(at) && at >= fromMs && at <= toMs;
}
function personName(card) {
    const name = card.name.trim();
    return name === '' ? card.who : name;
}
export function createDayMaterialContext(deps) {
    return (from, to) => {
        const fromMs = Date.parse(from);
        const toMs = Date.parse(to);
        if (!Number.isFinite(fromMs) || !Number.isFinite(toMs))
            return {};
        const session = deps.session?.get()?.text.trim() ?? '';
        const mind = deps.mind.all()
            .filter((entry) => within(entry.firstAt, fromMs, toMs))
            .map((entry) => entry.text.trim())
            .filter((text) => text !== '')
            .slice(-8);
        const cards = deps.people.cards().filter((card) => !card.owner);
        const life = (deps.life?.stepsOn(localDateKey(fromMs), 80) ?? [])
            .filter((step) => within(step.at, fromMs, toMs))
            .map((step) => step.note.trim() || step.text.trim() || (step.activity ?? '').trim())
            .filter((text) => text !== '')
            .slice(-8);
        const dayKey = localDateKey(fromMs);
        const world = deps.life?.read?.()?.world;
        const island = world !== undefined && world.day === dayKey && world.clues.length > 0
            ? world.clues
                .slice()
                .sort((a, b) => Number(a.exploredAt === undefined) - Number(b.exploredAt === undefined))
                .map((clue) => `${clue.icon} ${ZONE_META[clue.zone].name}·${clue.label}「${clue.title}」——${clue.text}${clue.exploredAt === undefined ? '' : '（看过）'}`)
                .slice(0, 6)
            : [];
        const newPeople = cards
            .filter((card) => card.firstSeen !== '' && within(card.firstSeen, fromMs, toMs))
            .map((card) => `${personName(card)}${card.role === '' ? '' : `（${card.role}）`}`)
            .slice(0, 6);
        const moments = cards
            .filter((card) => card.lastAt !== '' && within(card.lastAt, fromMs, toMs))
            .flatMap((card) => card.arc.slice(-2).map((line) => `${personName(card)}：${line.trim()}`))
            .filter((line) => line.trim() !== '')
            .slice(-8);
        return {
            ...(session === '' ? {} : { session }),
            ...(mind.length === 0 ? {} : { mindLines: mind }),
            ...(life.length === 0 ? {} : { life }),
            ...(island.length === 0 ? {} : { island }),
            ...(newPeople.length === 0 ? {} : { newPeople }),
            ...(moments.length === 0 ? {} : { moments }),
        };
    };
}
export function dayBounds(date) {
    const start = Date.parse(`${date}T00:00:00`);
    if (!Number.isFinite(start) || localDateKey(start) !== date) {
        const now = Date.now();
        return { from: new Date(now - 12 * 60 * 60 * 1_000).toISOString(), to: new Date(now + 12 * 60 * 60 * 1_000).toISOString() };
    }
    return { from: new Date(start).toISOString(), to: new Date(start + 24 * 60 * 60 * 1_000 - 1).toISOString() };
}
