import { matches, lineHits } from './lookup_kernel.js';
import { localTime } from '../core/time.js';
import { factTextOf, factVisible, factsFromCard } from './people_facts.js';
import { readStatements } from './statement_ledger.js';
import { IDENTITY } from './context_plan.js';
export function renderPerson(ctx) {
    const { deps, query, needles, limit, since, until, audience, sourceScope } = ctx;
    const now = deps.now?.() ?? Date.now();
    const card = deps.person?.();
    const out = [];
    if (card !== undefined && IDENTITY.test(query)) {
        const name = (card.name ?? '').trim();
        const role = (card.role ?? '').trim();
        const terms = card.terms.map((item) => item.text).join('、');
        const selfRefs = (Array.isArray(card.selfRefs) ? card.selfRefs : [])
            .filter((item) => item.supersededBy === undefined)
            .map((item) => item.text)
            .join('、');
        const alive = [...card.impressions].filter((item) => item.kind !== 'fact' && item.closed !== true);
        const top = alive.slice(0, 8);
        const recent = [...alive].sort((left, right) => right.lastAt.localeCompare(left.lastAt)).slice(0, 8);
        const pending = alive
            .filter((item) => item.kind === 'pending')
            .sort((left, right) => right.lastAt.localeCompare(left.lastAt))
            .slice(0, 6);
        const picked = [...top];
        for (const item of [...recent, ...pending])
            if (!picked.includes(item))
                picked.push(item);
        const impressions = picked
            .slice(0, 16)
            .map((item) => item.text)
            .join('；');
        const head = name === '' ? '他' : `他叫${name}`;
        const line = [
            role === '' ? head : `${head}，${role}`,
            terms === '' ? '' : `我叫他：${terms}`,
            selfRefs === '' ? '' : `我自称：${selfRefs}`,
            impressions === '' ? '' : `印象：${impressions}`,
        ].filter((part) => part !== '').join('；');
        return lineHits(ctx, [{ text: line, id: 'card', at: new Date(now).toISOString(), focus: line, trusted: true }]);
    }
    const statements = readStatements(deps.statements, {
        query,
        needles,
        limit: Math.min(10, Math.max(1, limit)),
        ...(since === undefined ? {} : { since }),
        ...(until === undefined ? {} : { until }),
        ...(audience === 'owner' ? {} : { scope: sourceScope }),
    });
    for (const row of statements) {
        out.push({
            text: `事实：${row.quote}`,
            id: row.id,
            at: row.at,
            evidence: [row.chatId],
            focus: row.quote,
            trusted: true,
            provenance: 'statement',
        });
    }
    if (card !== undefined) {
        const byId = new Map();
        for (const event of deps.events()) {
            if (typeof event.id === 'string' && event.id !== '')
                byId.set(event.id, event);
        }
        const dayOf = (iso) => {
            const date = new Date(iso);
            return Number.isNaN(date.getTime()) ? '' : `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
        };
        const sourceOf = (ids) => {
            for (const id of ids) {
                const event = byId.get(id);
                if (event !== undefined)
                    return `${event.title} · ${localTime(event.at, now)}`;
            }
            return '';
        };
        const rank = (left, right) => {
            const leftRetired = left.supersededBy !== undefined || left.forgottenAt !== undefined ? 1 : 0;
            const rightRetired = right.supersededBy !== undefined || right.forgottenAt !== undefined ? 1 : 0;
            return leftRetired - rightRetired || right.lastAt.localeCompare(left.lastAt);
        };
        const detail = (why, basedOn) => {
            const source = sourceOf(basedOn);
            return [why === '' ? '' : `因为：${why}`, source === '' ? '' : `来自：${source}`]
                .filter((part) => part !== '')
                .join(' · ');
        };
        const rel = card.relation;
        const relText = [
            `关系：${rel.stage}（熟悉 ${rel.familiarity.toFixed(2)} / 亲近 ${rel.closeness.toFixed(2)} / 信任 ${rel.trust.toFixed(2)} / 张力 ${rel.tension.toFixed(2)}）`,
            rel.why === '' ? '' : `  依据：${rel.why}`,
        ].filter((part) => part !== '').join('\n');
        out.push({ text: relText, at: rel.at });
        const facts = factsFromCard(card)
            .filter((item) => item.closed !== true)
            .filter(factVisible)
            .filter((item) => matches(item.text, needles) ||
            matches(item.why, needles) ||
            matches(item.audit?.claim ?? '', needles) ||
            (item.quotes ?? []).some((quote) => matches(quote.quote, needles)))
            .sort(rank)
            .slice(0, Math.min(limit, 8));
        for (const item of facts) {
            out.push({
                text: `事实：${factTextOf(item)}`,
                id: item.id,
                at: item.lastAt,
                evidence: (item.quotes ?? []).map((quote) => quote.chatId),
                trusted: true,
            });
        }
        const impressions = [...card.impressions]
            .filter((item) => item.kind !== 'fact')
            .filter((item) => item.closed !== true)
            .filter((item) => matches(item.text, needles) ||
            matches(item.why, needles) ||
            (item.quotes ?? []).some((quote) => matches(quote.quote, needles)))
            .sort(rank)
            .slice(0, Math.min(limit, 5));
        for (const item of impressions) {
            const since = dayOf(item.firstAt);
            const until = dayOf(item.lastAt);
            const retired = item.supersededBy !== undefined ? '已沉底' : item.forgottenAt !== undefined ? '已淡忘' : '';
            const span = retired === ''
                ? [since === '' ? '' : `${since} 起`, `确认 ${item.hits} 次`].filter((part) => part !== '').join('，')
                : [[since, until].filter((part) => part !== '').join(' ~ '), retired]
                    .filter((part) => part !== '')
                    .join('，');
            const label = item.kind === 'dislike' ? '不喜欢' : '判断';
            const text = span === '' ? `${label}：${item.text}` : `${label}：${item.text}（${span}）`;
            const tail = detail(item.why, item.basedOn);
            const viaQuote = (item.quotes ?? []).some((quote) => matches(quote.quote, needles));
            out.push({
                text: tail === '' ? text : `${text}\n  ${tail}`,
                id: item.id,
                at: item.lastAt,
                evidence: item.basedOn,
                ...(viaQuote ? { trusted: true } : {}),
            });
        }
        const terms = card.terms.filter((item) => matches(item.text, needles) || matches(item.why, needles)).sort(rank).slice(0, Math.min(limit, 3));
        const termText = new Map(card.terms.map((item) => [item.id, item.text]));
        for (const item of terms) {
            const since = dayOf(item.firstAt);
            const supersededBy = item.supersededBy === undefined ? '' : (termText.get(item.supersededBy) ?? item.supersededBy);
            const retired = supersededBy === '' ? '' : `已不用（改成「${supersededBy}」）`;
            const span = [since === '' ? '' : `${since} 起`, retired].filter((part) => part !== '').join('，');
            const text = span === '' ? `叫法：${item.text}` : `叫法：${item.text}（${span}）`;
            const tail = detail(item.why, item.basedOn);
            out.push({ text: tail === '' ? text : `${text}\n  ${tail}`, id: item.id, at: item.lastAt, evidence: item.basedOn });
        }
        const selfRows = (Array.isArray(card.selfTerms) ? card.selfTerms : [])
            .filter((item) => matches(item.text, needles) || matches(item.why, needles))
            .sort(rank)
            .slice(0, Math.min(limit, 3));
        for (const item of selfRows) {
            const since = dayOf(item.firstAt);
            const text = since === '' ? `Ta对我的称呼：${item.text}` : `Ta对我的称呼：${item.text}（${since} 起）`;
            const tail = detail(item.why, item.basedOn);
            out.push({ text: tail === '' ? text : `${text}\n  ${tail}`, id: item.id, at: item.lastAt, evidence: item.basedOn });
        }
        const selfRefRows = (Array.isArray(card.selfRefs) ? card.selfRefs : [])
            .filter((item) => matches(item.text, needles) || matches(item.why, needles))
            .sort(rank)
            .slice(0, Math.min(limit, 3));
        for (const item of selfRefRows) {
            const since = dayOf(item.firstAt);
            const text = since === '' ? `我自称：${item.text}` : `我自称：${item.text}（${since} 起）`;
            const tail = detail(item.why, item.basedOn);
            out.push({ text: tail === '' ? text : `${text}\n  ${tail}`, id: item.id, at: item.lastAt, evidence: item.basedOn });
        }
    }
    if (card !== undefined && query !== '' && out.length === 1)
        return [];
    return lineHits(ctx, out);
}
