export function webPackOf(query, outcome) {
    const items = outcome.hits.slice(0, 5).map((hit, index) => ({
        title: hit.title,
        url: hit.url,
        ...(hit.snippet === undefined ? {} : { snippet: hit.snippet }),
        ...(hit.quote === undefined ? {} : { quote: hit.quote }),
        ...(hit.publishedAt === undefined ? {} : { publishedAt: hit.publishedAt }),
        ...(hit.site === undefined ? {} : { site: hit.site }),
        handle: `web:${index + 1}`,
    }));
    return {
        query,
        model: outcome.model,
        status: items.length === 0 ? 'empty' : 'ok',
        items,
    };
}
