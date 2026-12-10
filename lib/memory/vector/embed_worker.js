import { parentPort, workerData } from 'node:worker_threads';
import { createInlineEmbedder } from './embedder.js';
const embedder = createInlineEmbedder((workerData ?? {}));
parentPort?.on('message', (message) => {
    void handle(message);
});
async function handle(message) {
    if (message.kind === 'warmup') {
        const status = await embedder.warmup();
        parentPort?.postMessage({ id: message.id, status });
        return;
    }
    const vector = await embedder.embed(message.text ?? '');
    parentPort?.postMessage({ id: message.id, ...(vector === undefined ? {} : { vector }) }, vector === undefined ? [] : [vector.buffer]);
}
