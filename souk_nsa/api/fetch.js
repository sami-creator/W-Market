export const config = { runtime: 'edge' };

const RSS_SOURCES = [
  { id: 'arxiv',       name: 'arXiv AI',     url: 'https://arxiv.org/rss/cs.AI',                  color: '#7c3aed' },
  { id: 'techcrunch',  name: 'TechCrunch',   url: 'https://techcrunch.com/tag/ai/feed/',           color: '#e11d48' },
  { id: 'venturebeat', name: 'VentureBeat',  url: 'https://venturebeat.com/category/ai/feed/',     color: '#0891b2' },
  { id: 'theverge',    name: 'The Verge',    url: 'https://www.theverge.com/rss/index.xml',        color: '#7c3aed' },
  { id: 'google',      name: 'Google AI',    url: 'https://blog.google/technology/ai/rss/',         color: '#2563eb' },
  { id: 'openai',      name: 'OpenAI',       url: 'https://openai.com/blog/rss/',                  color: '#16a34a' },
  { id: 'anthropic',   name: 'Anthropic',    url: 'https://www.anthropic.com/news/rss',            color: '#d97706' },
  { id: 'huggingface', name: 'HuggingFace',  url: 'https://huggingface.co/blog/feed.xml',          color: '#ea580c' },
];

const REDDIT_SOURCES = [
  { id: 'r_artificial', name: 'r/artificial',      url: 'https://www.reddit.com/r/artificial/.json?limit=15',      color: '#ff4500' },
  { id: 'r_ml',         name: 'r/MachineLearning', url: 'https://www.reddit.com/r/MachineLearning/.json?limit=15', color: '#ff6534' },
  { id: 'r_llama',      name: 'r/LocalLLaMA',      url: 'https://www.reddit.com/r/LocalLLaMA/.json?limit=15',      color: '#ff8717' },
  { id: 'r_chatgpt',    name: 'r/ChatGPT',         url: 'https://www.reddit.com/r/ChatGPT/.json?limit=15',         color: '#ffaa00' },
];

/* ── scrape full article text ── */
async function scrapeFullText(url) {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36' },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return '';
    const html = await r.text();

    /* pick the richest content block */
    const body =
      html.match(/<article[^>]*>([\s\S]*?)<\/article>/i)?.[1] ||
      html.match(/<div[^>]+class="[^"]*(?:article|post|content|entry|story)[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1] ||
      html.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] ||
      html;

    return body
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<figcaption[\s\S]*?<\/figcaption>/gi, '')
      .replace(/<nav[\s\S]*?<\/nav>/gi, '')
      .replace(/<header[\s\S]*?<\/header>/gi, '')
      .replace(/<footer[\s\S]*?<\/footer>/gi, '')
      .replace(/<aside[\s\S]*?<\/aside>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  } catch {
    return '';
  }
}

/* ── parse RSS / Atom ── */
function parseRSS(xml, source) {
  const isAtom = xml.includes('<feed');
  const tag    = isAtom ? 'entry' : 'item';
  const matches = xml.match(new RegExp(`<${tag}[\\s\\S]*?<\\/${tag}>`, 'g')) || [];

  return matches.slice(0, 15).map(item => {
    const get = (...tags) => {
      for (const t of tags) {
        const m = item.match(new RegExp(
          `<${t}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${t}>|<${t}[^>]*>([\\s\\S]*?)<\\/${t}>`, 'i'
        ));
        if (m) return (m[1] || m[2] || '').trim();
        const a = item.match(new RegExp(`<${t}[^>]+href=["']([^"']+)["']`, 'i'));
        if (a) return a[1].trim();
      }
      return '';
    };

    const title = get('title').replace(/<[^>]+>/g, '').trim();
    const link  = get('link', 'guid', 'id');
    if (!title || !link) return null;

    let img = '';
    const enc = item.match(/enclosure[^>]+type="image[^"]*"[^>]+url="([^"]+)"/i)
             || item.match(/enclosure[^>]+url="([^"]+)"[^>]+type="image[^"]*"/i);
    if (enc) img = enc[1];
    if (!img) { const m = item.match(/media:thumbnail[^>]+url="([^"]+)"/i); if (m) img = m[1]; }
    if (!img) { const m = item.match(/media:content[^>]+url="([^"]+)"/i);   if (m) img = m[1]; }

    const rawDesc = get('content:encoded', 'description', 'summary', 'content');
    if (!img) { const m = rawDesc.match(/<img[^>]+src=["']([^"']+)/i); if (m) img = m[1]; }

    const desc = rawDesc.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

    return {
      title,
      link,
      desc,
      img,
      date:     get('pubDate', 'published', 'updated', 'dc:date'),
      source:   source.name,
      sourceId: source.id,
      color:    source.color,
    };
  }).filter(Boolean);
}

/* ── parse Reddit ── */
function parseReddit(json, source) {
  try {
    return (json?.data?.children || []).slice(0, 15).map(({ data: d }) => ({
      title:    d.title,
      link:     'https://reddit.com' + d.permalink,
      desc:     d.selftext || '',
      img:      d.thumbnail?.startsWith('http') ? d.thumbnail : '',
      date:     new Date(d.created_utc * 1000).toISOString(),
      score:    d.score,
      source:   source.name,
      sourceId: source.id,
      color:    source.color,
    })).filter(a => a.title);
  } catch { return []; }
}

/* ── fetch + scrape one RSS source ── */
async function fetchRSS(src) {
  try {
    const r = await fetch(src.url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Bot/1.0)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return [];
    const xml   = await r.text();
    const items = parseRSS(xml, src);

    /* scrape full text for each article in parallel */
    await Promise.allSettled(items.map(async item => {
      item.fullText = await scrapeFullText(item.link);
    }));

    return items;
  } catch { return []; }
}

/* ── fetch Reddit ── */
async function fetchReddit(src) {
  try {
    const r = await fetch(src.url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Bot/1.0)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return [];
    const json  = await r.json();
    const items = parseReddit(json, src);

    await Promise.allSettled(items.map(async item => {
      if (item.link.includes('reddit.com')) {
        /* Reddit selftext already in desc — scrape external links only */
        if (!item.desc) item.fullText = await scrapeFullText(item.link);
        else item.fullText = item.desc;
      }
    }));

    return items;
  } catch { return []; }
}

/* ── fetch HackerNews ── */
async function fetchHN() {
  try {
    const r    = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json', { signal: AbortSignal.timeout(8000) });
    const ids  = (await r.json()).slice(0, 20);
    const items = (await Promise.allSettled(
      ids.map(id => fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then(r => r.json()))
    )).filter(r => r.status === 'fulfilled' && r.value?.title).map(r => r.value);

    const articles = items.map(d => ({
      title:    d.title,
      link:     d.url || `https://news.ycombinator.com/item?id=${d.id}`,
      desc:     '',
      img:      '',
      date:     new Date(d.time * 1000).toISOString(),
      score:    d.score,
      source:   'HackerNews',
      sourceId: 'hn',
      color:    '#f97316',
    }));

    await Promise.allSettled(articles.map(async item => {
      if (item.link && !item.link.includes('ycombinator')) {
        item.fullText = await scrapeFullText(item.link);
      }
    }));

    return articles;
  } catch { return []; }
}

/* ── handler ── */
export default async function handler(req) {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 's-maxage=300, stale-while-revalidate=600',
  };

  try {
    const [rssResults, redditResults, hn] = await Promise.allSettled([
      Promise.all(RSS_SOURCES.map(fetchRSS)),
      Promise.all(REDDIT_SOURCES.map(fetchReddit)),
      fetchHN(),
    ]);

    const all = [
      ...(rssResults.status    === 'fulfilled' ? rssResults.value.flat()    : []),
      ...(redditResults.status === 'fulfilled' ? redditResults.value.flat() : []),
      ...(hn.status            === 'fulfilled' ? hn.value                   : []),
    ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    return new Response(JSON.stringify({ ok: true, count: all.length, items: all }), { headers });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: e.message }), { status: 500, headers });
  }
}
