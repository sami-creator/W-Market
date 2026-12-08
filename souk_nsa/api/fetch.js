export const config = { runtime: 'edge' };

const RSS_SOURCES = [
  { id: 'arxiv',       name: 'arXiv AI',     url: 'https://arxiv.org/rss/cs.AI',                      color: '#7c3aed' },
  { id: 'techcrunch',  name: 'TechCrunch',   url: 'https://techcrunch.com/tag/ai/feed/',               color: '#e11d48' },
  { id: 'venturebeat', name: 'VentureBeat',  url: 'https://venturebeat.com/category/ai/feed/',         color: '#0891b2' },
  { id: 'theverge',    name: 'The Verge',    url: 'https://www.theverge.com/rss/index.xml',            color: '#7c3aed' },
  { id: 'google',      name: 'Google AI',    url: 'https://blog.google/technology/ai/rss/',             color: '#2563eb' },
  { id: 'openai',      name: 'OpenAI',       url: 'https://openai.com/blog/rss/',                      color: '#16a34a' },
  { id: 'anthropic',   name: 'Anthropic',    url: 'https://www.anthropic.com/news/rss',                color: '#d97706' },
  { id: 'huggingface', name: 'HuggingFace',  url: 'https://huggingface.co/blog/feed.xml',              color: '#ea580c' },
];

const REDDIT_SOURCES = [
  { id: 'r_artificial', name: 'r/artificial',      url: 'https://www.reddit.com/r/artificial/.json?limit=15',      color: '#ff4500' },
  { id: 'r_ml',         name: 'r/MachineLearning', url: 'https://www.reddit.com/r/MachineLearning/.json?limit=15', color: '#ff6534' },
  { id: 'r_llama',      name: 'r/LocalLLaMA',      url: 'https://www.reddit.com/r/LocalLLaMA/.json?limit=15',      color: '#ff8717' },
  { id: 'r_chatgpt',    name: 'r/ChatGPT',         url: 'https://www.reddit.com/r/ChatGPT/.json?limit=15',         color: '#ffaa00' },
];

function parseRSS(xml, source) {
  const items = [];
  const isAtom = xml.includes('<feed');
  const tag = isAtom ? 'entry' : 'item';
  const regex = new RegExp(`<${tag}[\\s\\S]*?<\\/${tag}>`, 'g');
  const matches = xml.match(regex) || [];

  for (const item of matches.slice(0, 15)) {
    const get = (tags) => {
      for (const t of Array.isArray(tags) ? tags : [tags]) {
        const m = item.match(new RegExp(`<${t}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${t}>|<${t}[^>]*>([\\s\\S]*?)<\\/${t}>`, 'i'));
        if (m) return (m[1] || m[2] || '').trim();
        const a = item.match(new RegExp(`<${t}[^>]+href=["']([^"']+)["']`, 'i'));
        if (a) return a[1].trim();
      }
      return '';
    };

    const title = get('title').replace(/<[^>]+>/g, '').trim();
    const link  = get(['link','guid','id']);
    if (!title || !link) continue;

    const rawDesc = get(['content:encoded','description','summary','content']);
    const desc = rawDesc.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 300);

    let img = '';
    const enc = item.match(/enclosure[^>]+type="image[^"]*"[^>]+url="([^"]+)"/i)
             || item.match(/enclosure[^>]+url="([^"]+)"[^>]+type="image[^"]*"/i);
    if (enc) img = enc[1];
    if (!img) { const m = item.match(/media:thumbnail[^>]+url="([^"]+)"/i); if (m) img = m[1]; }
    if (!img) { const m = item.match(/media:content[^>]+url="([^"]+)"/i);   if (m) img = m[1]; }
    if (!img) { const m = rawDesc.match(/<img[^>]+src=["']([^"']+)/i);      if (m) img = m[1]; }

    const date = get(['pubDate','published','updated','dc:date']);

    items.push({ title, link, desc, img, date, ...source });
  }
  return items;
}

function parseReddit(json, source) {
  try {
    const posts = json?.data?.children || [];
    return posts.slice(0, 15).map(({ data: d }) => ({
      title: d.title,
      link:  'https://reddit.com' + d.permalink,
      desc:  d.selftext?.slice(0, 300) || '',
      img:   (d.thumbnail?.startsWith('http') ? d.thumbnail : ''),
      date:  new Date(d.created_utc * 1000).toISOString(),
      score: d.score,
      ...source,
    })).filter(a => a.title);
  } catch { return []; }
}

async function fetchOne(src, type) {
  try {
    const r = await fetch(src.url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AI-News-Bot/1.0)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return { source: src.id, items: [], error: 'HTTP ' + r.status };

    if (type === 'rss') {
      const xml   = await r.text();
      const items = parseRSS(xml, { source: src.name, sourceId: src.id, color: src.color });
      return { source: src.id, items };
    }

    if (type === 'reddit') {
      const json  = await r.json();
      const items = parseReddit(json, { source: src.name, sourceId: src.id, color: src.color });
      return { source: src.id, items };
    }

    if (type === 'hn') {
      const ids   = (await r.json()).slice(0, 20);
      const items = await Promise.allSettled(
        ids.map(id =>
          fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)
            .then(r => r.json())
        )
      );
      return {
        source: 'hn',
        items: items
          .filter(r => r.status === 'fulfilled' && r.value?.title)
          .map(r => r.value)
          .map(d => ({
            title:    d.title,
            link:     d.url || `https://news.ycombinator.com/item?id=${d.id}`,
            desc:     '',
            img:      '',
            date:     new Date(d.time * 1000).toISOString(),
            score:    d.score,
            source:   'HackerNews',
            sourceId: 'hn',
            color:    '#f97316',
          })),
      };
    }
  } catch (e) {
    return { source: src?.id || 'unknown', items: [], error: e.message };
  }
}

export default async function handler(req) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'all';

  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 's-maxage=300, stale-while-revalidate=600',
  };

  try {
    let results = [];

    if (type === 'all' || type === 'rss') {
      const rss = await Promise.allSettled(RSS_SOURCES.map(s => fetchOne(s, 'rss')));
      results = [...results, ...rss.map(r => r.status === 'fulfilled' ? r.value : { items: [] })];
    }

    if (type === 'all' || type === 'reddit') {
      const reddit = await Promise.allSettled(REDDIT_SOURCES.map(s => fetchOne(s, 'reddit')));
      results = [...results, ...reddit.map(r => r.status === 'fulfilled' ? r.value : { items: [] })];
    }

    if (type === 'all' || type === 'hn') {
      const hn = await fetchOne({ url: 'https://hacker-news.firebaseio.com/v0/topstories.json' }, 'hn');
      results.push(hn);
    }

    const all = results.flatMap(r => r.items || [])
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    return new Response(JSON.stringify({ ok: true, count: all.length, items: all }), { headers });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: e.message }), { status: 500, headers });
  }
}
