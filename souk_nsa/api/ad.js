/**
 * api/ad.js — صفحة الإعلان (HTML حقيقي مع وسوم SEO كاملة)
 * يخدم: /ad/<slug>-<id8>  و  /ad-details.html?id=<uuid> (القديم)
 */
const { SITE_URL, sb, loadData, buildSlug } = require("./_lib");

const SITE_NAME    = "سوق نسا";
const DEFAULT_IMG  = `${SITE_URL}/landing/og.jpeg`;
const CDN          = "https://ik.imagekit.io/6injqmphyw";
const TEMPLATE_URL = `${SITE_URL}/ad-template.html`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOINDEX = `<meta name="robots" content="noindex">`;

module.exports = async (req, res) => {
  const q = req.query || {};
  const idParam   = String(q.id || "").trim();
  const slugParam = String(q.slug || "").trim();

  let template;
  try {
    const r = await fetch(TEMPLATE_URL);
    if (!r.ok) throw new Error("template " + r.status);
    template = await r.text();
  } catch (_e) {
    res.status(502).send("Template unavailable");
    return;
  }

  // 1) إيجاد الإعلان
  let ad = null, rawImg = null, data;
  try {
    let rows = [];
    if (UUID.test(idParam))        rows = await sb(`ads?id=eq.${idParam}&select=*&limit=1`);
    else if (UUID.test(slugParam)) rows = await sb(`ads?id=eq.${slugParam}&select=*&limit=1`);
    else {
      const m = slugParam.match(/-([0-9a-f]{8})$/i);
      if (m) {
        const p = m[1].toLowerCase();
        rows = await sb(`ads?id=gte.${p}-0000-0000-0000-000000000000&id=lte.${p}-ffff-ffff-ffff-ffffffffffff&select=*&limit=1`);
      }
    }
    ad = rows && rows[0];
    if (ad) {
      const imgs = await sb(`ad_images?ad_id=eq.${ad.id}&select=path_medium&order=position.asc&limit=1`);
      rawImg = imgs && imgs[0] && imgs[0].path_medium;
      data = await loadData();
    }
  } catch (_e) {
    return send(res, 404, inject(template, NOINDEX, ""));
  }

  if (!ad || ad.status === "deleted" || ad.status === "banned") {
    return send(res, 404, inject(template, NOINDEX, ""));
  }

  // 2) الرابط القياسي
  const slug = buildSlug(ad, data);
  const path = `/ad/${slug}`;
  const pageUrl = SITE_URL + path;
  if (slugParam && slugParam !== slug) {          // رابط /ad/... غير مطابق → 301 إلى الصحيح
    res.status(301);
    res.setHeader("Location", path);
    res.setHeader("Cache-Control", "public, s-maxage=600");
    return res.end();
  }

  // 3) النصوص
  const imgUrl   = ogImage(rawImg);
  const title    = `${ad.title} — ${SITE_NAME}`;
  const priceVal = ad.price ? Number(ad.price) : null;
  let desc = String(ad.description || "").replace(/\s+/g, " ").trim();
  if (!desc) desc = `${ad.title}${priceVal !== null ? ` — ${priceVal} دج` : ""} على ${SITE_NAME}`;
  const description = desc.length > 155 ? desc.slice(0, Math.max(desc.lastIndexOf(" ", 155), 100)) + "…" : desc;
  const imageAlt = `${ad.title} — ${SITE_NAME}`;

  const schema = {
    "@context": "https://schema.org", "@type": "Product",
    "name": ad.title, "description": description, "url": pageUrl, "image": imgUrl,
    "offers": Object.assign({
      "@type": "Offer", "priceCurrency": "DZD",
      "availability": "https://schema.org/InStock", "url": pageUrl,
    }, priceVal !== null ? { price: priceVal } : {}),
  };
  const breadcrumb = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": SITE_NAME, "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": ad.title, "item": pageUrl },
    ],
  };
  const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

  const head = `
<script>window.__AD_ID__=${JSON.stringify(ad.id)};window.__AD_URL__=${JSON.stringify(pageUrl)};</script>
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
    .replace(/<head[^>]*>/i, (m) => `${m}\n<base href="/">`)   // ليعمل المسار /ad/... مع الملفات النسبية
    .replace("</head>", () => `${head}\n</head>`);
  return noscript ? out.replace(/<body[^>]*>/i, (m) => `${m}\n${noscript}`) : out;
}

function send(res, status, body) {
  res.status(status);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", status === 200 ? "public, s-maxage=600, stale-while-revalidate=86400" : "public, s-maxage=60");
  res.setHeader("X-Robots-Tag", status === 200 ? "index, follow" : "noindex");
  res.send(body);
}

function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
