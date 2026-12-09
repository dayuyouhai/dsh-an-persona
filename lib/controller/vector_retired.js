export async function activateRetiredModel(store, model, running) {
    if (running !== undefined)
        await running;
    const result = store.activateModel(model);
    if (result.scopes === 0)
        throw new Error('retired-missing');
    return result;
}
