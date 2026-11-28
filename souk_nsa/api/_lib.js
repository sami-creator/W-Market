/** api/_lib.js — مساعدات مشتركة (الملفات التي تبدأ بـ _ لا تُعرض كمسارات) */
const SITE_URL = "https://souknsa.com";
const SB_URL = process.env.SUPABASE_URL || "https://hbwkrpekqiouyeopgvpa.supabase.co";
const SB_KEY = process.env.SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhid2tycGVrcWlvdXllb3BndnBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA3NzI5NjcsImV4cCI6MjEwNjM0ODk2N30.3Mmj8Tstb7RE_qKMR27hW4EvhOliyBo2WZJ06cQDj2A";

async function sb(path) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
  });
  if (!r.ok) throw new Error("supabase " + r.status);
  return r.json();
}

// أسماء الأقسام والولايات بالفرنسية (من ملفات الموقع نفسه) مع تخزين مؤقت ساعة
let _data = null, _at = 0;
async function loadData() {
  if (_data && Date.now() - _at < 3600e3) return _data;
  const [cats, wils] = await Promise.all([
    fetch(`${SITE_URL}/data/categories.json`).then((r) => r.json()),
    fetch(`${SITE_URL}/data/wilayas.json`).then((r) => r.json()),
  ]);
  const main = {}, sub = {}, wil = {};
  for (const c of cats) {
    main[c.id] = c.fr;
    for (const s of c.sub || []) sub[`${c.id}/${s.id}`] = s.fr;
  }
  for (const w of wils) wil[w.id] = w.fr;
  _data = { main, sub, wil };
  _at = Date.now();
  return _data;
}

function slugify(s) {
  return String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// مثال: karakou-oran-02bbfd10
function buildSlug(ad, data) {
  const label = data.sub[`${ad.category_id}/${ad.subcategory_id}`] || data.main[ad.category_id] || "annonce";
  const base = [slugify(label), slugify(data.wil[ad.wilaya_id])].filter(Boolean).join("-").slice(0, 70).replace(/-+$/, "");
  return `${base}-${String(ad.id).slice(0, 8)}`;
}

module.exports = { SITE_URL, sb, loadData, slugify, buildSlug };
