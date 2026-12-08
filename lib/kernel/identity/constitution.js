export function renderLaw(lines) {
    return lines.map((text, index) => `${index + 1}. ${text}`).join('\n');
}
export function renderConstitution(parts) {
    return [
        parts.lawText,
        parts.must.trim() === '' ? '' : `【硬要求】${parts.must}`,
        parts.forbid.trim() === '' ? '' : `【禁止】${parts.forbid}`,
        ...parts.context,
        ...parts.personLines,
        ...parts.relation,
        `【我】 ${parts.self}${parts.active ? '' : '；停用'}。`,
        parts.kind === 'owner' ? parts.life ?? '' : '',
        parts.setting,
        parts.growth,
    ].filter((line) => line !== '').join('\n');
}
