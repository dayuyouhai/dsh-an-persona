export function decide(input, options) {
    if (!options.active)
        return { passed: false, rule: 'inactive', reason: 'persona-inactive' };
    if (input.fromSelf)
        return { passed: false, rule: 'self', reason: 'echo' };
    if (input.wake === true)
        return { passed: true, rule: 'wake' };
    if (input.mentions)
        return { passed: true, rule: 'mention' };
    return { passed: false, rule: 'not-addressed', reason: 'not-mentioned' };
}
