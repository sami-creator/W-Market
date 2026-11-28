/** api/sitemap-ads.js — خريطة روابط الإعلانات بالصيغة الجديدة */
const { SITE_URL, sb, loadData, buildSlug } = require("./_lib");

module.exports = async (req, res) => {
  try {
    const [ads, data] = await Promise.all([
      sb("ads?select=id,category_id,subcategory_id,wilaya_id,created_at&status=eq.active&order=created_at.desc&limit=5000"),
      loadData(),
    ]);
    const urls = ads.map((a) =>
      `<url>\n<loc>${SITE_URL}/ad/${buildSlug(a, data)}</loc>\n<lastmod>${String(a.created_at || "").slice(0, 10)}</lastmod>\n<changefreq>weekly</changefreq>\n<priority>0.7</priority>\n</url>`
    ).join("\n");
    res.status(200);
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  } catch (_e) {
    res.status(502).send("sitemap unavailable");
  }
};
