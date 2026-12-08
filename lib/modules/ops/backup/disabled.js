export function disabledBackupFacade() {
    const view = () => ({
        settings: { dir: '', autoDays: 0, keep: 0 },
        lastAutoAt: undefined,
        backups: [],
        nextAutoAt: '',
    });
    const off = () => { throw new Error('module-disabled: ops'); };
    return {
        view,
        save: () => ({ ok: false, error: 'module-disabled: ops' }),
        create: off,
        restore: off,
        verify: off,
        remove: off,
    };
}
