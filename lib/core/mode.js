const USER_TRIGGERS = new Set(['message', 'command']);
export function isAutonomousTrigger(trigger) {
    return !USER_TRIGGERS.has(trigger);
}
