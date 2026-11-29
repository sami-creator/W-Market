/**
 * api/ad.js — صفحة الإعلان (HTML حقيقي مع وسوم SEO كاملة)
 * يخدم: /ad/<slug>-<uuid>  و  /ad-details.html?id=<uuid> (القديم)
 */
const { SITE_URL, sb, loadData, buildSlug } = require("./_lib");

const SITE_NAME    = "سوق نسا";
const DEFAULT_IMG  = `${SITE_URL}/assets/images/og.jpeg`;
const CDN          = "https://ik.imagekit.io/6injqmphyw";
const TEMPLATE_URL = `${SITE_URL}/ad-template.html`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOINDEX = `<meta name="robots" content="noindex">`;

// ══ خريطة الفئات والفئات الفرعية بالعربية ══
const CAT_AR = {
  clothes_wedding: "ملابس الأعراس",
  clothes_work:    "ملابس العمل",
  clothes_beach:   "ملابس البحر",
  clothes_evening: "ملابس السهرات",
  clothes_girls:   "ملابس البنات",
  shoes:           "أحذية نسائية",
  products:        "منتجات نسائية",
  services:        "خدمات",
};

const SUB_AR = {
  // ملابس الأعراس
  "clothes_wedding/karakou":             "كراكو",
  "clothes_wedding/gandoura_thakila":    "قندورة ثقيلة",
  "clothes_wedding/gandoura_constantine":"قندورة قسنطينية",
  "clothes_wedding/chedda":             "شدة تلمسانية",
  "clothes_wedding/takchita":           "تكشيطة",
  "clothes_wedding/bridal":             "فستان زفاف",
  "clothes_wedding/caftan":             "قفطان",
  "clothes_wedding/wedding_top":        "بلوزة عرس",
  "clothes_wedding/jabador":            "جابادور",
  "clothes_wedding/melhfa":             "ملحفة",
  "clothes_wedding/flower_girl":        "فستان عروس صغيرة",
  "clothes_wedding/wedding_accessories":"إكسسوارات عرس",
  // ملابس العمل
  "clothes_work/suit":        "بدلة",
  "clothes_work/shirt":       "قميص",
  "clothes_work/abaya":       "عباءة",
  "clothes_work/pants":       "بنطلون",
  "clothes_work/skirt":       "جيبة",
  "clothes_work/jacket":      "جاكيت",
  "clothes_work/blouse":      "بلوزة",
  "clothes_work/uniform":     "زي موحد",
  "clothes_work/medical_wear":"ملابس طبية",
  // ملابس البحر
  "clothes_beach/swim":          "ملابس سباحة",
  "clothes_beach/burkini":       "بوركيني",
  "clothes_beach/cover":         "ملابس شاطئ",
  "clothes_beach/bikini":        "بيكيني",
  "clothes_beach/one_piece":     "مايوه قطعة واحدة",
  "clothes_beach/swim_shorts":   "شورت سباحة",
  "clothes_beach/beach_robe":    "روب شاطئ",
  "clothes_beach/beach_sandals": "صندل شاطئ",
  "clothes_beach/beach_hat":     "قبعة شاطئ",
  // ملابس السهرات
  "clothes_evening/dress":           "فستان سهرة",
  "clothes_evening/jump":            "جمبسوت",
  "clothes_evening/evening_skirt":   "تنورة سهرة",
  "clothes_evening/evening_top":     "بلوزة سهرة",
  "clothes_evening/evening_suit":    "بدلة سهرة",
  "clothes_evening/evening_abaya":   "عباءة سهرة",
  "clothes_evening/evening_cardigan":"كارديجان سهرة",
  // ملابس البنات
  "clothes_girls/g_dress":            "فستان بنات",
  "clothes_girls/g_set":              "طقم بنات",
  "clothes_girls/g_skirt":            "تنورة بنات",
  "clothes_girls/g_pants":            "بنطلون بنات",
  "clothes_girls/g_shirt":            "قميص بنات",
  "clothes_girls/g_jacket":           "جاكيت بنات",
  "clothes_girls/g_sport":            "ملابس رياضية بنات",
  "clothes_girls/g_pyjamas":          "ملابس نوم بنات",
  "clothes_girls/g_underwear":        "ملابس داخلية بنات",
  "clothes_girls/g_shoes":            "أحذية بنات",
  "clothes_girls/g_hair_accessories": "إكسسوارات شعر بنات",
  // أحذية
  "shoes/heels":        "كعب عالي",
  "shoes/flats":        "أحذية مسطحة",
  "shoes/sneakers":     "أحذية رياضية",
  "shoes/wedding_shoes":"أحذية أعراس",
  "shoes/sandals":      "صنادل",
  "shoes/boots":        "بوت",
  "shoes/ankle_boots":  "بوت قصير",
  "shoes/mules":        "مول",
  "shoes/flat_sneakers":"أحذية رياضية مسطحة",
  "shoes/medical_shoes":"أحذية طبية",
  "shoes/slippers":     "شباشب",
  // منتجات
  "products/face_wash":        "غسول الوجه",
  "products/shampoo":          "شامبوان",
  "products/makeup_p":         "مستحضرات تجميل",
  "products/hair_dye":         "صبغة شعر",
  "products/wig":              "شعر مستعار",
  "products/nails_p":          "أظافر اصطناعية",
  "products/face_cream":       "كريم وجه",
  "products/serum":            "سيروم",
  "products/sunscreen":        "واقي شمس",
  "products/deodorant":        "مزيل عرق",
  "products/perfume":          "عطور",
  "products/hair_oils":        "زيوت شعر",
  "products/hair_masks":       "ماسكات شعر",
  "products/makeup_tools":     "أدوات تجميل",
  "products/makeup_brushes":   "فرش مكياج",
  "products/nail_polish":      "طلاء أظافر",
  "products/nail_remover":     "مزيل طلاء أظافر",
  "products/contact_lenses":   "عدسات لاصقة",
  "products/intimate_products":"منتجات نسائية حميمة",
  // خدمات
  "services/haircut":          "قص شعر",
  "services/nails":            "أظافر",
  "services/care":             "عناية",
  "services/makeup":           "مكياج",
  "services/dj":               "DJ وفرق نسائية",
  "services/cooking":          "طبخ منزلي",
  "services/events":           "تنظيم حفلات",
  "services/rental":           "كراء فساتين وإكسسوارات",
  "services/sweets":           "حلويات منزلية",
  "services/hair_coloring":    "صبغة شعر",
  "services/hair_straightening":"تمليس شعر",
  "services/hair_curling":     "تجعيد شعر",
  "services/hair_extensions":  "تركيب شعر",
  "services/waxing":           "حلاقة",
  "services/skincare":         "عناية بالبشرة",
  "services/massage":          "مساج",
  "services/hammam":           "حمام مغربي",
  "services/photography":      "تصوير فوتوغرافي",
  "services/videography":      "تصوير فيديو",
  "services/hall_decoration":  "ديكور قاعات",
  "services/chair_table_rental":"تأجير كراسي وطاولات",
  "services/waitstaff":        "خدمة تقديم",
  "services/bridal_transport": "نقل عرائس",
  "services/tailoring":        "خياطة وتعديل",
};

// ══ توليد العنوان الغني ══
function buildTitle(ad, wilayaAr) {
  const subKey = `${ad.category_id}/${ad.subcategory_id}`;
  const subAr  = SUB_AR[subKey] || CAT_AR[ad.category_id] || ad.title;
  const attrs  = ad.attrs || {};
  const deal   = attrs.deal;

  let dealLabel = "للبيع";
  if (deal === "rent")      dealLabel = "للكراء";
  else if (deal === "both") dealLabel = "للبيع والكراء";

  // الخدمات لا تحتاج "للبيع"
  if (ad.category_id === "services") {
    const parts = [subAr];
    if (wilayaAr) parts.push(`في ${wilayaAr}`);
    parts.push(`| ${SITE_NAME}`);
    return parts.join(" ").slice(0, 65);
  }

  const parts = [subAr, dealLabel];
  if (wilayaAr) parts.push(`في ${wilayaAr}`);
  parts.push(`| ${SITE_NAME}`);
  return parts.join(" ").slice(0, 65);
}

// ══ تنظيف قيم attrs (تحويل "/أحمر/أبيض/" إلى "أحمر، أبيض") ══
function cleanAttr(val) {
  if (!val) return null;
  const s = String(val).replace(/^\/|\/$/g, "").replace(/\//g, "، ");
  return s || null;
}

// ══ توليد الوصف الغني ══
function buildDescription(ad, wilayaAr, dairaAr, communeAr, data) {
  // نستخدم وصف البائعة فقط إذا كان أطول من 80 حرف وبالعربية
  const rawDesc = String(ad.description || "").replace(/\s+/g, " ").trim();
  const isArabic = /[\u0600-\u06FF]/.test(rawDesc);
  if (rawDesc.length >= 80 && isArabic) {
    return rawDesc.length > 155
      ? rawDesc.slice(0, Math.max(rawDesc.lastIndexOf(" ", 155), 100)) + "…"
      : rawDesc;
  }

  const attrs      = ad.attrs || {};
  const priceVal   = ad.price ? Number(ad.price) : null;
  const rentPrice  = attrs.rent_price ? Number(attrs.rent_price) : null;
  const deal       = attrs.deal;
  const negotiable = ad.negotiable;
  const delivery   = ad.delivery;
  const discount   = ad.discount_pct ? Number(ad.discount_pct) : 0;
  const condition  = attrs.condition || null;
  const color      = cleanAttr(attrs.color);
  const size       = cleanAttr(attrs.size);
  const shoeSize   = cleanAttr(attrs.shoe_size);
  const fabric     = attrs.fabric || null;
  const age        = attrs.age || null;
  const mobility   = attrs.mobility || null;
  const experience = attrs.experience || null;
  const priceType  = attrs.price_type || null;

  const subKey = `${ad.category_id}/${ad.subcategory_id}`;
  const subAr  = SUB_AR[subKey] || CAT_AR[ad.category_id] || ad.title;

  const parts = [];

  // ── خدمات ──
  if (ad.category_id === "services") {
    parts.push(`خدمة ${subAr}`);
    if (wilayaAr) parts.push(`في ${wilayaAr}`);
    if (communeAr) parts.push(`(${communeAr})`);
    if (experience) parts.push(`خبرة ${experience}`);
    if (mobility)   parts.push(mobility);
    if (priceVal !== null) {
      const label = priceType ? `${priceType}:` : "السعر:";
      parts.push(`${label} ${priceVal} دج`);
    }
    if (discount > 0) parts.push(`خصم ${discount}%`);
    parts.push(`على ${SITE_NAME}.`);
    return trim(parts.join(". "));
  }

  // ── منتجات ──
  if (ad.category_id === "products") {
    parts.push(`${subAr} للبيع`);
    if (color) parts.push(`لون ${color}`);
    if (priceVal !== null) parts.push(`بسعر ${priceVal} دج`);
    if (discount > 0) parts.push(`(خصم ${discount}%)`);
    if (negotiable) parts.push("قابل للتفاوض");
    else            parts.push("سعر ثابت");
    if (delivery) parts.push("التوصيل متاح");
    if (wilayaAr) parts.push(`في ${wilayaAr}`);
    parts.push(`على ${SITE_NAME}.`);
    return trim(parts.join(". "));
  }

  // ── ملابس وأحذية ──
  let dealLabel = "للبيع";
  if (deal === "rent")      dealLabel = "للكراء";
  else if (deal === "both") dealLabel = "للبيع والكراء";

  parts.push(`${subAr} ${dealLabel}`);

  // السعر
  if (priceVal !== null) {
    let priceStr = `بسعر ${priceVal} دج`;
    if (discount > 0) priceStr += ` (خصم ${discount}%)`;
    parts.push(priceStr);
  }
  // سعر الكراء إذا كان deal=both أو rent
  if (rentPrice && (deal === "rent" || deal === "both")) {
    parts.push(`كراء: ${rentPrice} دج`);
  }

  // المواصفات
  const specs = [];
  if (size)     specs.push(`مقاس ${size}`);
  if (shoeSize) specs.push(`مقاس ${shoeSize}`);
  if (age)      specs.push(`عمر ${age} سنوات`);
  if (color)    specs.push(`لون ${color}`);
  if (fabric)   specs.push(`قماش ${fabric}`);
  if (condition)specs.push(`حالة ${condition}`);
  if (specs.length) parts.push(specs.join("، "));

  // السعر والتوصيل والموقع
  if (negotiable) parts.push("قابل للتفاوض");
  else            parts.push("سعر ثابت");
  if (delivery)   parts.push("التوصيل متاح لجميع الولايات");
  else            parts.push("بدون توصيل");

  const loc = [wilayaAr, communeAr || dairaAr].filter(Boolean).join("، ");
  if (loc) parts.push(`في ${loc}`);

  parts.push(`على ${SITE_NAME}.`);
  return trim(parts.join(". "));
}

// ── اقتصار الوصف على 155 حرفاً ──
function trim(s) {
  if (s.length <= 155) return s;
  const cut = s.lastIndexOf(" ", 155);
  return s.slice(0, cut > 100 ? cut : 155) + "…";
}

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
      const m = slugParam.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
      if (m) rows = await sb(`ads?id=eq.${m[1].toLowerCase()}&select=*&limit=1`);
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
  if (slugParam && slugParam !== slug) {
    res.status(301);
    res.setHeader("Location", path);
    res.setHeader("Cache-Control", "public, s-maxage=600");
    return res.end();
  }

  // 3) جلب أسماء الولاية والدائرة والبلدية بالعربية
  let wilayaAr = null, dairaAr = null, communeAr = null;
  try {
    if (ad.wilaya_id) {
      const wils = await fetch(`${SITE_URL}/data/wilayas.json`).then(r => r.json());
      const w = wils.find(x => x.id === ad.wilaya_id);
      wilayaAr = w ? w.ar : null;
    }
    if (ad.daira_id) {
      const dairas = await fetch(`${SITE_URL}/data/dairas.json`).then(r => r.json());
      const d = dairas.find(x => x.id === ad.daira_id);
      dairaAr = d ? d.ar : null;
    }
    if (ad.commune_id) {
      const communes = await fetch(`${SITE_URL}/data/communes.json`).then(r => r.json());
      const c = communes.find(x => x.id === ad.commune_id);
      communeAr = c ? c.ar : null;
    }
  } catch (_e) { console.error("GEO ERROR:", _e.message); }

  // 4) بناء العنوان والوصف
  const imgUrl     = ogImage(rawImg);
  const title      = buildTitle(ad, wilayaAr);
  const description= buildDescription(ad, wilayaAr, dairaAr, communeAr, data);
  const imageAlt   = `${ad.title} — ${SITE_NAME}`;
  const priceVal   = ad.price ? Number(ad.price) : null;

  // 5) Schema.org
  const isService = ad.category_id === "services";
  const schema = isService
    ? {
        "@context": "https://schema.org",
        "@type": "Service",
        "name": ad.title,
        "description": description,
        "url": pageUrl,
        "image": imgUrl,
        "areaServed": wilayaAr || "الجزائر",
        "provider": { "@type": "Organization", "name": SITE_NAME, "url": SITE_URL },
        ...(priceVal !== null ? {
          "offers": {
            "@type": "Offer",
            "priceCurrency": "DZD",
            "price": priceVal,
            "url": pageUrl,
          }
        } : {}),
      }
    : {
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
      { "@type": "ListItem", "position": 2, "name": CAT_AR[ad.category_id] || ad.category_id, "item": `${SITE_URL}/category/${ad.category_id}.html` },
      { "@type": "ListItem", "position": 3, "name": ad.title, "item": pageUrl },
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
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
