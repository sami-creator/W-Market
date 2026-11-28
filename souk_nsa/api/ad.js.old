/**
 * api/ad.js — دالة Vercel تحل محل دالة Supabase ad-meta
 * تجلب القالب (ad-template.html) + بيانات الإعلان، وتحقن الوسوم، وتعيد HTML حقيقياً.
 */

const SITE_URL     = "https://souknsa.com";
const SITE_NAME    = "سوق نسا";
const DEFAULT_IMG  = `${SITE_URL}/landing/og.jpeg`;
const CDN          = "https://ik.imagekit.io/6injqmphyw";
const TEMPLATE_URL = `${SITE_URL}/ad-template.html`;

// مفتاح anon عام بطبيعته (حمايته الحقيقية RLS). يمكن وضعهما في Vercel Environment Variables.
const SB_URL = process.env.SUPABASE_URL || "https://hbwkrpekqiouyeopgvpa.supabase.co";
const SB_KEY = process.env.SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhid2tycGVrcWlvdXllb3BndnBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA3NzI5NjcsImV4cCI6MjEwNjM0ODk2N30.3Mmj8Tstb7RE_qKMR27hW4EvhOliyBo2WZJ06cQDj2A";

const NOINDEX = `<meta name="robots" content="noindex">`;

module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || "").trim();

  // 1) القالب
  let template;
  try {
    const r = await fetch(TEMPLATE_URL);
    if (!r.ok) throw new Error("template " + r.status);
    template = await r.text();
  } catch (_e) {
    res.status(502).send("Template unavailable");
    return;
  }

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return send(res, 404, inject(template, NOINDEX, ""));
  }

  // 2) بيانات الإعلان
  let ad = null;
  let rawImg = null;
  try {
    const ads = await sb(`ads?id=eq.${id}&select=*&limit=1`);
    ad = ads && ads[0];
    if (ad) {
      const imgs = await sb(`ad_images?ad_id=eq.${id}&select=path_medium&order=position.asc&limit=1`);
      rawImg = imgs && imgs[0] && imgs[0].path_medium;
    }
  } catch (_e) {
    return send(res, 404, inject(template, NOINDEX, ""));
  }

  if (!ad || ad.status === "deleted" || ad.status === "banned") {
    return send(res, 404, inject(template, NOINDEX, ""));
  }

  // 3) النصوص
  const imgUrl   = ogImage(rawImg);
  const title    = `${ad.title} — ${SITE_NAME}`;
  const priceVal = ad.price ? Number(ad.price) : null;
  let desc = String(ad.description || "").replace(/\s+/g, " ").trim();
  if (!desc) desc = `${ad.title}${priceVal !== null ? ` — ${priceVal} دج` : ""} على ${SITE_NAME}`;
  const description = desc.length > 155
    ? desc.slice(0, Math.max(desc.lastIndexOf(" ", 155), 100)) + "…"
    : desc;
  const pageUrl  = `${SITE_URL}/ad-details.html?id=${ad.id}`;
  const imageAlt = `${ad.title} — ${SITE_NAME}`;

  // 4) JSON-LD
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": ad.title,
    "description": description,
    "url": pageUrl,
    "image": imgUrl,
    "offers": Object.assign({
      "@type": "Offer",
      "priceCurrency": "DZD",
      "availability": "https://schema.org/InStock",
      "url": pageUrl,
    }, priceVal !== null ? { price: priceVal } : {}),
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": SITE_NAME, "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": ad.title, "item": pageUrl },
    ],
  };
  const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

  const head = `
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(pageUrl)}">
<link rel="alternate" hreflang="ar" href="${esc(pageUrl)}">
<link rel="alternate" hreflang="x-default" href="${esc(pageUrl)}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(imgUrl)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(imageAlt)}">
<meta property="og:url" content="${esc(pageUrl)}">
<meta property="og:locale" content="ar_DZ">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(imgUrl)}">
<meta name="twitter:image:alt" content="${esc(imageAlt)}">
${ld(schema)}
${ld(breadcrumb)}`;

  const noscript = `<noscript><h1>${esc(ad.title)}</h1>${
    priceVal !== null ? `<p><strong>السعر:</strong> ${priceVal} دج</p>` : ""
  }<p>${esc(description)}</p><img src="${esc(imgUrl)}" alt="${esc(imageAlt)}" width="600"></noscript>`;

  return send(res, 200, inject(template, head, noscript));
};

// ─── مساعدات ──────────────────────────────────────────────────────────────────
async function sb(path) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
  });
  if (!r.ok) throw new Error("supabase " + r.status);
  return r.json();
}

function ogImage(raw) {
  if (!raw) return DEFAULT_IMG;
  if (raw.startsWith(CDN + "/")) return `${CDN}/tr:w-1200,h-630,fo-auto/${raw.slice(CDN.length + 1)}`;
  if (/^https?:/i.test(raw)) return raw;
  return `${CDN}/tr:w-1200,h-630,fo-auto/${raw.replace(/^\//, "")}`;
}

function inject(html, head, noscript) {
  const out = html
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name="description"[^>]*>/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>/gi, "")
    .replace(/<link\s+rel="alternate"\s+hreflang[^>]*>/gi, "")
    .replace(/<meta\s+property="og:[^>]*>/gi, "")
    .replace(/<meta\s+name="twitter:[^>]*>/gi, "")
    .replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace("</head>", () => `${head}\n</head>`);
  return noscript ? out.replace(/<body[^>]*>/i, (m) => `${m}\n${noscript}`) : out;
}

function send(res, status, body) {
  res.status(status);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", status === 200
    ? "public, s-maxage=600, stale-while-revalidate=86400"
    : "public, s-maxage=60");
  res.setHeader("X-Robots-Tag", status === 200 ? "index, follow" : "noindex");
  res.send(body);
}

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/"/g, "&quot;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
