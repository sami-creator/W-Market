/**
 * supabase/functions/ad-meta/index.ts
 *
 * تجلب صفحة التطبيق الحقيقية (قالب HTML) وتحقن فيها meta + OG + JSON-LD لكل إعلان،
 * فيحصل الزاحف على الوسوم كاملة، ويحصل المستخدم على التطبيق كاملًا.
 * لا تتطلب مصادقة — مفتوحة للزواحف والمستخدمين
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

// ─── ثوابت ───────────────────────────────────────────────────────────────────
const SITE_URL     = "https://souknsa.com";
const SITE_NAME    = "سوق نسا";
const DEFAULT_IMG  = `${SITE_URL}/landing/og.jpeg`;
const CDN          = "https://ik.imagekit.io/6injqmphyw";
// القالب = نسخة من ad-details.html لا يشملها rewrite (وإلا تحدث حلقة لا نهائية)
const TEMPLATE_URL = `${SITE_URL}/ad-template.html`;

// ─── الدالة الرئيسية ──────────────────────────────────────────────────────────
Deno.serve(async (req: Request) => {

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  if (req.method !== "GET") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const url = new URL(req.url);
  const id  = url.searchParams.get("id")?.trim();

  // ─── جلب القالب (صفحة التطبيق الحقيقية) ────────────────────────────────────
  let template: string;
  try {
    const tplRes = await fetch(TEMPLATE_URL);
    if (!tplRes.ok) throw new Error(`template ${tplRes.status}`);
    template = await tplRes.text();
  } catch (_e) {
    return new Response("Template unavailable", { status: 502 });
  }

  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return htmlResponse(inject(template, `<meta name="robots" content="noindex">`, ""), 404);
  }

  // ─── جلب بيانات الإعلان من Supabase ────────────────────────────────────────
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!
  );

  const { data: ad, error } = await supabase
    .from("ads")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !ad || ad.status === "deleted" || ad.status === "banned") {
    return htmlResponse(inject(template, `<meta name="robots" content="noindex">`, ""), 404);
  }

  // ─── جلب أول صورة ───────────────────────────────────────────────────────────
  const { data: images } = await supabase
    .from("ad_images")
    .select("path_medium")
    .eq("ad_id", id)
    .order("position")
    .limit(1);

  const rawImg = images?.[0]?.path_medium;
  const imgUrl = rawImg
    ? `${CDN}/tr:w-1200,h-630,fo-auto/${rawImg}`
    : DEFAULT_IMG;

  // ─── بناء النصوص ─────────────────────────────────────────────────────────────
  const title    = `${ad.title} — ${SITE_NAME}`;
  const priceVal = ad.price ? Number(ad.price) : null;
  let desc = (ad.description || "").replace(/\s+/g, " ").trim();
  if (!desc) desc = `${ad.title}${priceVal !== null ? ` — ${priceVal} دج` : ""} على ${SITE_NAME}`;
  const description = desc.length > 155
    ? desc.slice(0, Math.max(desc.lastIndexOf(" ", 155), 100)) + "…"
    : desc;
  const pageUrl  = `${SITE_URL}/ad-details.html?id=${ad.id}`;
  const imageAlt = `${ad.title} — ${SITE_NAME}`;

  // ─── JSON-LD ──────────────────────────────────────────────────────────────────
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": ad.title,
    "description": description,
    "url": pageUrl,
    "image": imgUrl,
    "offers": {
      "@type": "Offer",
      "priceCurrency": "DZD",
      "availability": "https://schema.org/InStock",
      "url": pageUrl,
      ...(priceVal !== null ? { "price": priceVal } : {}),
      ...(ad.user_name ? { "seller": { "@type": "Person", "name": ad.user_name } } : {}),
    },
  };

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": SITE_NAME, "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": ad.title, "item": pageUrl },
    ],
  };

  const ld = (o: unknown) =>
    `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

  // ─── الوسوم المحقونة ─────────────────────────────────────────────────────────
  const head = `
<title>${escHtml(title)}</title>
<meta name="description" content="${escHtml(description)}">
<link rel="canonical" href="${escHtml(pageUrl)}">
<link rel="alternate" hreflang="ar" href="${escHtml(pageUrl)}">
<link rel="alternate" hreflang="x-default" href="${escHtml(pageUrl)}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${escHtml(title)}">
<meta property="og:description" content="${escHtml(description)}">
<meta property="og:image" content="${escHtml(imgUrl)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escHtml(imageAlt)}">
<meta property="og:url" content="${escHtml(pageUrl)}">
<meta property="og:locale" content="ar_DZ">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escHtml(title)}">
<meta name="twitter:description" content="${escHtml(description)}">
<meta name="twitter:image" content="${escHtml(imgUrl)}">
<meta name="twitter:image:alt" content="${escHtml(imageAlt)}">
${ld(schema)}
${ld(breadcrumb)}`;

  // محتوى للزواحف التي لا تنفّذ JS
  const noscript = `<noscript><h1>${escHtml(ad.title)}</h1>${
    priceVal !== null ? `<p><strong>السعر:</strong> ${priceVal} دج</p>` : ""
  }<p>${escHtml(description)}</p><img src="${escHtml(imgUrl)}" alt="${escHtml(imageAlt)}" width="600"></noscript>`;

  return htmlResponse(inject(template, head, noscript), 200);
});

// ─── مساعد: حقن الوسوم في القالب بعد حذف الوسوم الفارغة ────────────────────────
function inject(html: string, head: string, noscript: string): string {
  const out = html
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name="description"[^>]*>/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>/gi, "")
    .replace(/<link\s+rel="alternate"\s+hreflang[^>]*>/gi, "")
    .replace(/<meta\s+property="og:[^>]*>/gi, "")
    .replace(/<meta\s+name="twitter:[^>]*>/gi, "")
    .replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace("</head>", `${head}\n</head>`);
  return noscript
    ? out.replace(/<body[^>]*>/i, (m) => `${m}\n${noscript}`)
    : out;
}

function htmlResponse(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=600, stale-while-revalidate=86400",
      "X-Robots-Tag": status === 200 ? "index, follow" : "noindex",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

// ─── مساعد: تهريب HTML ────────────────────────────────────────────────────────
function escHtml(str: string): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
