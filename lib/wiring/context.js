export function requireWiringInfer(port) {
    if (port === undefined)
        throw new Error('wiring: infer before reasoner');
    return port;
}
