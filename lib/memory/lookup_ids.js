import { packetOfNode } from './summary_packet.js';
import { renderSummaryPacket } from './summary_packet_text.js';
export function normalizeHandle(raw) {
    const value = raw.trim().toLowerCase();
    if (value === '')
        return '';
    return value.startsWith('#') ? value : `#${value}`;
}
export function resolveExactHits(ids, deps) {
    const out = [];
    const seen = new Set();
    for (const raw of ids) {
        const value = raw.trim();
        if (value === '' || seen.has(value))
            continue;
        if (value.startsWith('chat:')) {
            const id = value.slice('chat:'.length).trim();
            const row = id === '' ? undefined : deps.chatById?.(id);
            if (row === undefined)
                continue;
            seen.add(value);
            out.push({
                kind: 'chat',
                id,
                sourceScope: '',
                personId: '',
                at: row.at,
                text: row.text,
                provenance: 'primary',
            });
            continue;
        }
        const key = value.startsWith('summary:') ? value.slice('summary:'.length) : value;
        if (!/^(day|section|session):/u.test(key))
            continue;
        if (deps.summary === undefined)
            continue;
        const node = deps.summary.node(key);
        if (node === undefined)
            continue;
        const packet = packetOfNode(node, {
            index: deps.summary,
            ...(deps.chatById === undefined ? {} : { chatById: deps.chatById }),
        });
        seen.add(value);
        out.push({
            kind: 'summary',
            id: node.key,
            sourceScope: '',
            personId: '',
            at: node.from,
            text: renderSummaryPacket(packet),
            provenance: 'derived',
            coverage: packet.coverage,
            children: packet.chats.map((chat) => ({
                kind: 'chat',
                id: chat.id,
                at: chat.at,
                text: chat.text,
                role: chat.role,
            })),
        });
    }
    return out;
}
export function resolveIdHits(ids, pointers, deps) {
    const exact = new Map();
    for (const raw of ids) {
        const value = raw.trim();
        if (!value.startsWith('chat:') && !value.startsWith('summary:') && !/^(day|section|session):/u.test(value))
            continue;
        for (const hit of resolveExactHits([value], deps))
            exact.set(value, hit);
    }
    const out = [];
    const seen = new Set();
    for (const raw of ids) {
        const value = raw.trim();
        if (value === '' || seen.has(value))
            continue;
        const hit = exact.get(value) ?? resolvePointerHits(pointers, [raw])[0];
        if (hit === undefined)
            continue;
        seen.add(value);
        out.push(hit);
    }
    return out;
}
export function resolvePointerHits(pointers, ids) {
    const byHandle = new Map(pointers.map((row) => [normalizeHandle(row.handle), row]));
    const out = [];
    const seen = new Set();
    for (const raw of ids) {
        const handle = normalizeHandle(raw);
        if (handle === '' || seen.has(handle))
            continue;
        const row = byHandle.get(handle);
        if (row === undefined)
            continue;
        seen.add(handle);
        out.push({
            kind: row.kind,
            id: row.id,
            sourceScope: '',
            personId: '',
            at: row.at,
            text: row.text,
            handle: row.handle,
        });
    }
    return out;
}
