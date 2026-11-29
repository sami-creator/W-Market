/**
 * js/prerender.js
 * يُشغَّل مرة واحدة عند كل deploy (buildCommand في vercel.json)
 * يجلب آخر 50 إعلاناً من Supabase ويحقنها كـ HTML ثابت مخفي داخل index.html
 * الهدف: جعل الإعلانات مرئية لـ Google دون أي تأثير على تجربة المستخدم
 */

const fs   = require('fs');
const path = require('path');

// ── الإعدادات ────────────────────────────────────────────────
const SUPABASE_URL     = process.env.SUPABASE_URL     || 'https://hbwkrpekqiouyeopgvpa.supabase.co';
const SUPABASE_ANON_KEY= process.env.SUPABASE_ANON_KEY|| 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhid2tycGVrcWlvdXllb3BndnBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA3NzI5NjcsImV4cCI6MjEwNjM0ODk2N30.3Mmj8Tstb7RE_qKMR27hW4EvhOliyBo2WZJ06cQDj2A';
const IMAGE_CDN        = 'https://ik.imagekit.io/6injqmphyw';
const INDEX_PATH       = path.join(__dirname, '..', 'index.html');
const LIMIT            = 50;
const PLACEHOLDER      = '<!-- __PRERENDER_GRID__ -->'; // علامة الحقن في index.html

// ── جلب الإعلانات ────────────────────────────────────────────
async function fetchAds() {
  const url = `${SUPABASE_URL}/rest/v1/ads`
    + `?select=id,title,price,wilaya_id,category_id,slug,thumb_url,created_at`
    + `&status=eq.active`
    + `&order=created_at.desc`
    + `&limit=${LIMIT}`;

  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  });

  if (!res.ok) throw new Error(`Supabase error: ${res.status} ${res.statusText}`);
  return res.json(); // مصفوفة (قد تكون فارغة أو أقل من 50)
}

// ── بناء HTML بطاقة واحدة ────────────────────────────────────
function buildCard(ad) {
  const href  = ad.slug ? `/ad/${ad.slug}` : `/ad-details.html?id=${ad.id}`;
  const thumb = ad.thumb_url
    ? `${IMAGE_CDN}/tr:w-300,h-300,fo-auto/${ad.thumb_url}`
    : 'assets/images/placeholder.svg';
  const price = ad.price ? `${Number(ad.price).toLocaleString('ar-DZ')} دج` : '';
  const title = (ad.title || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `<article class="card" data-static="1">
  <a href="${href}" aria-label="${title}">
    <img src="${thumb}" alt="${title}" width="300" height="300" loading="lazy" decoding="async">
    <div class="card-body">
      <h3 class="card-title">${title}</h3>
      ${price ? `<span class="card-price">${price}</span>` : ''}
    </div>
  </a>
</article>`;
}

// ── الحقن في index.html ───────────────────────────────────────
function inject(ads) {
  if (!fs.existsSync(INDEX_PATH)) {
    console.error('[prerender] index.html غير موجود:', INDEX_PATH);
    process.exit(1);
  }

  let html = fs.readFileSync(INDEX_PATH, 'utf8');

  if (!html.includes(PLACEHOLDER)) {
    console.warn('[prerender] العلامة <!-- __PRERENDER_GRID__ --> غير موجودة في index.html — تخطي.');
    return;
  }

  // إذا لم تكن هناك إعلانات نترك مكان العلامة فارغاً بدون خطأ
  const cards = ads.length === 0
    ? '<!-- prerender: no ads found -->'
    : ads.map(buildCard).join('\n');

  const block = `<div id="seo-grid" aria-hidden="true" style="display:none">\n${cards}\n</div>`;
  html = html.replace(PLACEHOLDER, block);

  fs.writeFileSync(INDEX_PATH, html, 'utf8');
  console.log(`[prerender] ✅ حُقن ${ads.length} إعلان في index.html`);
}

// ── التنفيذ ───────────────────────────────────────────────────
(async () => {
  try {
    const ads = await fetchAds();
    inject(ads);
  } catch (err) {
    // لا نوقف البناء — نطبع تحذيراً فقط
    console.warn('[prerender] ⚠️ فشل الجلب، index.html لم يُعدَّل:', err.message);
  }
})();
