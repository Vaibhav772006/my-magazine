/**
 * The Empire Insight — Static Article Generator (SSG)
 * Generates 100% pre-rendered, fast, SEO-targeted static HTML files for all articles in articles.json.
 *
 * Output targets:
 *   1. magazine/article/[slug]/index.html  -> Serves /article/:slug cleanly without JS
 *   2. magazine/articles/[slug].html       -> Serves /articles/:slug cleanly without JS
 *
 * Usage: node generate-articles.js
 */

const fs   = require('fs');
const path = require('path');

// ── Paths ────────────────────────────────────────────────────────────────────
const ROOT = fs.existsSync(path.join(__dirname, 'js', 'articles.json'))
  ? __dirname
  : (fs.existsSync(path.join(__dirname, 'magazine', 'js', 'articles.json'))
      ? path.join(__dirname, 'magazine')
      : __dirname);
const JSON_SRC   = path.join(ROOT, 'js', 'articles.json');
const MAG_SRC    = path.join(ROOT, 'js', 'magazines.json');
const FOOTER_SRC = path.join(ROOT, 'footer.html');
const SITE_URL   = 'https://www.theempireinsight.com';

// ── Helpers ──────────────────────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });
  } catch (e) { return dateStr; }
}

function escapeHtml(str) {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return (str || '').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function isArticlePublished(article, nowMs = Date.now()) {
  if (!article || article.visible === false) return false;
  const raw = article.publishAt ?? article.scheduledDate ?? article.visibleAfter;
  if (raw === undefined || raw === null) return true;
  const trimmed = String(raw).trim();
  if (!trimmed) return true;
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);
  if (!match) return false;
  const y = Number(match[1]), m = Number(match[2]), d = Number(match[3]);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() + 1 !== m || check.getUTCDate() !== d) {
    return false;
  }
  const todayStr = new Date(nowMs).toISOString().slice(0, 10);
  return todayStr >= `${match[1]}-${match[2]}-${match[3]}`;
}

// ── Read articles ─────────────────────────────────────────────────────────────
const articles    = JSON.parse(fs.readFileSync(JSON_SRC, 'utf8').replace(/^\uFEFF/, ''));
const visible     = articles.filter(a => isArticlePublished(a));
const unpublished = articles.filter(a => !isArticlePublished(a));

// ── Complete Scoped Stylesheet for Articles ────────────────────────────────────
const ARTICLE_CSS = `
/* CSS Reset & Editorial Canvas */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html { scroll-behavior: smooth; }
body.ed-article-page {
  padding-top: 76px !important;
  background-color: #F8F7F4 !important;
  color: #1A1A1A !important;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
  -webkit-font-smoothing: antialiased;
  line-height: 1.7;
}
@media (max-width: 768px) {
  body.ed-article-page {
    padding-top: 64px !important;
  }
}

/* ── Sticky Breadcrumb Nav ── */
.mag-breadcrumb-nav {
  background: #FFFFFF !important;
  border-bottom: 1px solid #EBE7DF !important;
  padding: 12px 0;
  position: sticky;
  top: 76px;
  z-index: 90;
}
@media (max-width: 768px) {
  .mag-breadcrumb-nav {
    top: 64px;
  }
}
.mag-breadcrumb-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.8rem;
  color: #767676;
  flex-wrap: wrap;
}
.mag-breadcrumb-container a { color: #767676; text-decoration: none; transition: color 0.2s; }
.mag-breadcrumb-container a:hover { color: #B5892A; }
.mag-breadcrumb-container .separator { color: #C4BFB5; }
.mag-breadcrumb-container .current { color: #0D0D0D; font-weight: 600; }

/* ── Dark Executive Header Banner ── */
.ed-article-header {
  background: #0D0D0D !important;
  background-image:
    radial-gradient(circle at 50% 0%, rgba(181,137,42,0.22) 0%, rgba(13,13,13,0.98) 75%),
    linear-gradient(180deg, #161616 0%, #0A0A0A 100%) !important;
  border-bottom: 2px solid #B5892A !important;
  padding: 64px 24px 56px !important;
  color: #FFFFFF !important;
  text-align: left;
}
.ed-article-header-inner { max-width: 960px; margin: 0 auto; }
.ed-article-meta-pill {
  display: flex; align-items: center; gap: 14px; margin-bottom: 20px; flex-wrap: wrap;
}
.ed-article-cat {
  font-family: 'Inter', sans-serif !important;
  font-size: 0.72rem !important; font-weight: 700 !important; letter-spacing: 2px !important; text-transform: uppercase !important;
  color: #0D0D0D !important; background: #B5892A !important; padding: 5px 14px !important; border-radius: 2px !important;
}
.ed-article-readtime {
  font-size: 0.8rem; color: #E0DBCF; display: flex; align-items: center; gap: 6px;
}
.ed-article-headline {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: clamp(2rem, 4.5vw, 3.2rem) !important;
  font-weight: 700 !important; color: #FFFFFF !important; line-height: 1.18 !important; margin-bottom: 18px !important;
}
.ed-article-sub {
  font-size: 1.1rem !important; color: rgba(255,255,255,0.78) !important; font-style: italic !important;
  max-width: 780px !important; line-height: 1.65 !important;
}

/* ── Layout Grid ── */
.ed-article-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 40px;
  max-width: 1200px;
  margin: 40px auto 80px;
  padding: 0 24px;
  align-items: start;
}
@media (max-width: 920px) {
  .ed-article-layout { grid-template-columns: 1fr; gap: 36px; margin: 24px auto 60px; }
}

/* ── Main Article Canvas ── */
.ed-article-main {
  background: #FFFFFF !important;
  border-radius: 4px;
  box-shadow: 0 2px 24px rgba(0,0,0,0.06);
  padding: 44px 50px;
}
@media (max-width: 640px) { .ed-article-main { padding: 24px 20px; } }

/* ── Vertical Cover Frame (Uncropped) ── */
.ed-article-cover-frame {
  margin-bottom: 36px;
  background: #F5F3EF !important;
  border: 1px solid #E8E3DA !important;
  border-radius: 4px;
  padding: 16px;
  text-align: center;
}
.ed-article-hero-img {
  width: 100%;
  max-height: 720px;
  object-fit: contain;
  display: block;
  margin: 0 auto;
  border-radius: 2px;
}
.ed-article-cover-badge {
  display: inline-flex; align-items: center; gap: 8px;
  margin-top: 14px;
  font-size: 0.72rem; font-weight: 700; letter-spacing: 1.5px;
  text-transform: uppercase; color: #B5892A;
}

/* ── Byline & Share Bar ── */
.ed-article-byline-bar {
  display: flex; align-items: center; justify-content: space-between;
  gap: 16px; flex-wrap: wrap;
  padding: 18px 0; border-top: 1px solid #EBE7DF; border-bottom: 1px solid #EBE7DF;
  margin-bottom: 36px;
}
.ed-byline-info strong { font-size: 0.95rem; color: #0D0D0D; display: block; margin-bottom: 3px; }
.ed-byline-info span   { font-size: 0.8rem; color: #767676; display: block; }
.ed-share-btn {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 9px 18px; font-size: 0.82rem; font-weight: 600;
  background: transparent; color: #0D0D0D;
  border: 1.5px solid #D8D3C9; border-radius: 3px; cursor: pointer;
  transition: all 0.2s;
}
.ed-share-btn:hover { background: #B5892A; color: #FFF; border-color: #B5892A; }

/* ── Article Typography & Content ── */
.ed-article-body { color: #1A1A1A !important; font-size: 1.08rem !important; line-height: 1.9 !important; }
.ed-article-body p { margin-bottom: 1.5em; }
.ed-article-body h2 {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: 1.7rem !important; font-weight: 700 !important; color: #0D0D0D !important;
  margin: 2.2em 0 0.9em !important; padding-bottom: 10px !important;
  border-bottom: 2px solid #B5892A !important;
}
.ed-article-body h3 {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: 1.35rem !important; font-weight: 700 !important; color: #0D0D0D !important;
  margin: 2em 0 0.8em !important; padding-bottom: 8px !important;
  border-bottom: 1.5px solid rgba(181, 137, 42, 0.4) !important;
}
.ed-article-body h4 {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: 1.15rem !important; font-weight: 700 !important; color: #0D0D0D !important;
  margin: 1.5em 0 0.6em !important;
}
.ed-article-body strong { color: #0D0D0D !important; font-weight: 700 !important; }
.ed-article-body em     { color: #333333 !important; font-style: italic !important; }
.ed-article-body ul, .ed-article-body ol {
  margin: 1em 0 1.5em 1.8em;
}
.ed-article-body li { margin-bottom: 0.6em; }

/* Lead Box */
.ed-article-lead-box {
  background: linear-gradient(135deg, #FFFBF2 0%, #FFF8E9 100%) !important;
  border-left: 4px solid #B5892A !important;
  border-radius: 0 4px 4px 0;
  padding: 24px 28px !important;
  margin-bottom: 2.2em !important;
}
.ed-article-kicker {
  display: inline-flex; align-items: center; gap: 7px;
  font-size: 0.7rem; font-weight: 700; letter-spacing: 2px;
  text-transform: uppercase; color: #B5892A;
  margin-bottom: 10px;
}
.ed-article-lead-text {
  font-size: 1.12rem !important; line-height: 1.85 !important; color: #1A1A1A !important;
  font-family: 'Playfair Display', Georgia, serif !important; font-style: italic !important;
}

/* Pull Quotes */
.ed-article-pullquote {
  position: relative !important;
  background: #FFFDF6 !important;
  border-left: 4px solid #B5892A !important;
  margin: 2.2em 0 !important;
  padding: 24px 30px 24px 54px !important;
  font-family: 'Playfair Display', Georgia, serif !important;
  font-style: italic !important; font-size: 1.25rem !important; color: #1A1A1A !important;
  line-height: 1.7 !important;
}
.ed-quote-mark {
  position: absolute; left: 14px; top: 12px;
  font-size: 3.2rem; color: #B5892A; font-family: Georgia, serif;
  line-height: 1;
}
.ed-article-pullquote cite {
  display: block; margin-top: 12px;
  font-size: 0.85rem; color: #767676; font-style: normal; font-weight: 600;
}

/* Inline Figures */
.ed-article-inline-figure {
  margin: 2.5em 0 !important;
  text-align: center;
}
.ed-article-inline-figure img {
  width: 100%; max-width: 680px; border-radius: 3px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.1);
  display: block; margin: 0 auto;
}
.ed-article-inline-figure figcaption {
  font-size: 0.82rem; color: #767676; margin-top: 10px;
  font-style: italic; display: flex; align-items: center;
  justify-content: center; gap: 7px;
}

/* Quotes Showcase */
.ed-article-quotes-showcase {
  background: #FAF8F5 !important;
  border: 1px solid #EBE7DF !important;
  border-radius: 4px;
  padding: 32px 28px !important;
  margin: 2.8em 0 !important;
}
.ed-article-quotes-showcase h4 {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: 1.15rem !important; color: #0D0D0D !important; font-weight: 700 !important;
  margin-bottom: 22px !important; padding-bottom: 12px !important;
  border-bottom: 2px solid #B5892A !important;
  display: flex; align-items: center; gap: 8px;
}
.ed-quotes-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}
.ed-quote-card {
  background: #FFFFFF !important;
  border-left: 3px solid #B5892A !important;
  border-radius: 3px;
  padding: 18px 20px !important;
  box-shadow: 0 1px 8px rgba(0,0,0,0.06);
}
.ed-quote-card p {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-style: italic !important; font-weight: 600 !important;
  font-size: 0.95rem !important; color: #0D0D0D !important;
  line-height: 1.6 !important; margin: 0 !important;
}
.ed-quote-card.highlight {
  border-left-color: #B5892A !important;
  background: #FFFDF8 !important;
}
.ed-quote-card.highlight p { color: #0D0D0D !important; }

/* Leader Dossier Card */
.ed-leader-dossier-card {
  background: #FFFFFF !important;
  border: 1px solid #EBE7DF !important;
  border-radius: 4px;
  padding: 32px 28px !important;
  margin: 2.8em 0 !important;
  color: #0D0D0D !important;
}
.ed-dossier-header {
  display: flex; align-items: center; gap: 20px; margin-bottom: 24px;
}
.ed-dossier-avatar {
  width: 62px; height: 62px; background: #FAF8F5;
  border: 2px solid #B5892A; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 1.5rem; color: #B5892A; flex-shrink: 0;
}
.ed-dossier-header h4 {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: 1.25rem !important; color: #0D0D0D !important; margin-bottom: 4px !important;
}
.ed-dossier-role {
  font-size: 0.85rem; color: #B5892A; font-weight: 600; display: block;
}
.ed-dossier-loc {
  font-size: 0.78rem; color: #767676;
  display: flex; align-items: center; gap: 6px; margin-top: 4px;
}
.ed-dossier-body {
  display: flex; gap: 20px; flex-wrap: wrap; margin-bottom: 22px;
}
.ed-dossier-stat { text-align: center; flex: 1; min-width: 90px; }
.stat-num {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: 1.6rem !important; font-weight: 700 !important; color: #B5892A !important; display: block;
}
.stat-lbl { font-size: 0.74rem; color: #767676; font-weight: 600; }
.ed-dossier-mantra { color: #444444; font-size: 0.92rem; line-height: 1.6; }
.ed-dossier-mantra strong { color: #0D0D0D; }

/* ── Tags Strip ── */
.ed-article-tags {
  display: flex; flex-wrap: wrap; gap: 8px; margin-top: 32px;
}
.ed-article-tag {
  font-size: 0.74rem; font-weight: 600; letter-spacing: 0.8px;
  text-transform: uppercase; color: #555555;
  background: #F2EFE9; border: 1px solid #E0DBCF;
  padding: 6px 14px; border-radius: 2px;
}

/* ── Bottom Navigation Buttons (High-Contrast Black) ── */
.ed-article-nav-bottom {
  display: flex; align-items: center; justify-content: space-between;
  gap: 16px; flex-wrap: wrap;
  margin-top: 48px; padding-top: 26px; border-top: 1px solid #EBE7DF;
}
.btn-ghost-ed, .btn-primary-ed {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 12px 24px; font-size: 0.85rem; font-weight: 700;
  background: #0D0D0D !important; color: #FFFFFF !important;
  text-decoration: none; border: 2px solid #0D0D0D;
  border-radius: 3px; letter-spacing: 0.5px; transition: all 0.2s;
}
.btn-ghost-ed:hover, .btn-primary-ed:hover {
  background: #B5892A !important; border-color: #B5892A !important; color: #FFFFFF !important;
}

/* ── Sidebar: More Stories ── */
.ed-article-sidebar { position: sticky; top: 120px; }
.ed-sidebar-box {
  background: #FFFFFF !important;
  border-radius: 4px;
  box-shadow: 0 2px 18px rgba(0,0,0,0.06);
  padding: 24px;
  margin-bottom: 24px;
}
.ed-sidebar-heading {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: 1.05rem !important; font-weight: 700 !important; color: #0D0D0D !important;
  margin-bottom: 18px !important; padding-bottom: 10px !important;
  border-bottom: 2px solid #B5892A !important;
}
.ed-sidebar-story {
  display: flex; gap: 14px; align-items: flex-start;
  padding: 12px 0; border-bottom: 1px solid #F0ECE4;
  text-decoration: none; transition: opacity 0.2s;
}
.ed-sidebar-story:last-child { border-bottom: none; }
.ed-sidebar-story:hover { opacity: 0.8; }
.ed-sidebar-story-img {
  width: 76px; height: 92px; object-fit: contain;
  border-radius: 2px; flex-shrink: 0;
  background: #F5F3EF; border: 1px solid #E8E3DA;
}
.ed-sidebar-story-cat {
  font-size: 0.68rem; font-weight: 700; letter-spacing: 1.5px;
  text-transform: uppercase; color: #B5892A; display: block; margin-bottom: 4px;
}
.ed-sidebar-story-title {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: 0.9rem !important; font-weight: 600 !important; color: #0D0D0D !important;
  line-height: 1.4 !important; margin: 0 !important;
}
.ed-sidebar-cta-box { background: #0D0D0D !important; color: #FFFFFF !important; }
.ed-sidebar-cta-box h4 {
  font-family: 'Playfair Display', Georgia, serif !important;
  font-size: 1.05rem !important; color: #FFFFFF !important; margin-bottom: 8px !important;
}
.ed-sidebar-cta-box p { font-size: 0.84rem; color: rgba(255,255,255,0.7); margin-bottom: 16px; line-height: 1.5; }
.ed-sidebar-btn {
  display: inline-block; padding: 10px 22px;
  background: #B5892A; color: #FFFFFF; text-decoration: none;
  font-size: 0.8rem; font-weight: 700; border-radius: 3px;
  letter-spacing: 0.5px; transition: background 0.2s;
}
.ed-sidebar-btn:hover { background: #9A7320; }

/* ── Floating Social (Right Side) ── */
.floating-social {
  position: fixed; right: 0; left: auto; top: 50%; transform: translateY(-50%);
  display: flex; flex-direction: column; z-index: 990;
  box-shadow: -2px 0 14px rgba(0,0,0,0.22);
}
.floating-social a {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px;
  font-size: 1rem; color: #FFFFFF; text-decoration: none;
  transition: width 0.22s ease, opacity 0.22s ease, filter 0.22s ease, transform 0.15s ease;
  position: relative; overflow: visible;
}
.floating-social a:first-child { border-radius: 6px 0 0 0; }
.floating-social a:last-child { border-radius: 0 0 0 6px; }
.floating-social a:hover { width: 52px; filter: brightness(1.15); z-index: 2; }
.fs-linkedin { background: #0A66C2 !important; }
.fs-twitter  { background: #000000 !important; }
.fs-instagram { background: linear-gradient(135deg,#f09433 0%,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888 100%) !important; }
.fs-facebook  { background: #1877F2 !important; }
@media (max-width: 768px) {
  .floating-social { right: 0; left: auto; top: 52%; }
  .floating-social a { width: 36px; height: 36px; font-size: 0.88rem; border-radius: 6px 0 0 6px !important; }
  .floating-social a:hover { width: 40px; }
}

/* ── Pre-rendered Footer ── */

/* ── High-Contrast Footer Styling for Article View Canvas ── */
body.ed-article-page footer.footer,
body.ed-article-page .footer-cta-strip,
footer.footer,
.footer-cta-strip {
  color: #FFFFFF !important;
}

body.ed-article-page .footer-cta-kicker,
.footer-cta-kicker {
  color: #B5892A !important;
}

body.ed-article-page .footer-cta-strip h2,
.footer-cta-strip h2 {
  color: #FFFFFF !important;
}

body.ed-article-page .footer-cta-strip p,
.footer-cta-strip p {
  color: rgba(255, 255, 255, 0.7) !important;
}

body.ed-article-page .footer-cta-btn-ghost,
.footer-cta-btn-ghost {
  color: #FFFFFF !important;
  border-color: rgba(255, 255, 255, 0.3) !important;
}

body.ed-article-page .footer-col-heading,
.footer-col-heading {
  color: #FFFFFF !important;
}

body.ed-article-page .footer-heading-kicker,
.footer-heading-kicker {
  color: #B5892A !important;
}

body.ed-article-page .footer-brand-desc,
.footer-brand-desc {
  color: rgba(255, 255, 255, 0.7) !important;
}

body.ed-article-page .footer-brand-desc strong,
.footer-brand-desc strong {
  color: #FFFFFF !important;
}

body.ed-article-page .footer-contact-lbl,
.footer-contact-lbl {
  color: #B5892A !important;
}

body.ed-article-page .footer-contact-link,
.footer-contact-link {
  color: #FFFFFF !important;
}

body.ed-article-page .footer-social-row a,
.footer-social-row a {
  color: rgba(255, 255, 255, 0.75) !important;
}

body.ed-article-page .footer-insight-time,
.footer-insight-time {
  color: rgba(255, 255, 255, 0.5) !important;
}

body.ed-article-page .footer-insight-title,
.footer-insight-title {
  color: #FFFFFF !important;
}

body.ed-article-page .footer-insight-arrow,
.footer-insight-arrow {
  color: rgba(255, 255, 255, 0.4) !important;
}

body.ed-article-page .footer-nav-list li a,
.footer-nav-list li a {
  color: rgba(255, 255, 255, 0.75) !important;
}

body.ed-article-page .footer-copy,
.footer-copy {
  color: rgba(255, 255, 255, 0.6) !important;
}

body.ed-article-page .footer-bottom-links a,
.footer-bottom-links a {
  color: rgba(255, 255, 255, 0.5) !important;
}

`;

// ── HTML Page Builder ─────────────────────────────────────────────────────────
const rawFooterTpl = fs.existsSync(FOOTER_SRC) ? fs.readFileSync(FOOTER_SRC, 'utf8') : '';
const magazinesList = fs.existsSync(MAG_SRC) ? JSON.parse(fs.readFileSync(MAG_SRC, 'utf8').replace(/^\uFEFF/, '')) : [];
const preMagItems = magazinesList.filter(m => m.visible !== false).slice(0, 4).map(mag => `
          <a class="footer-insight-item" href="/magazine/${encodeURIComponent(mag.id)}/read" aria-label="Read ${escapeAttr(mag.title || mag.id)}">
            <span class="footer-insight-meta">
              <span class="footer-insight-tag">${escapeHtml(mag.category || 'Featured')}</span>
              <span class="footer-insight-time">${escapeHtml(mag.edition || mag.issue || '')}</span>
            </span>
            <span class="footer-insight-title">${escapeHtml(mag.shortTitle || mag.title || mag.id)}</span>
            <i class="fas fa-arrow-right footer-insight-arrow" aria-hidden="true"></i>
          </a>`).join('\n');
const renderedFooterHtml = rawFooterTpl
  .replace(/src="images\/logo\.png"/g, 'src="/images/logo.png"')
  .replace(
    /<div class="footer-insights-list" id="footer-insights-list">[\s\S]*?<\/div>/,
    `<div class="footer-insights-list" id="footer-insights-list">\n${preMagItems}\n        </div>`
  );


// ── Universal Cover / Asset Resolution (Supports external URLs & local assets) ──
function resolveCover(cover, prefix = '') {
  if (!cover) {
    const fallback = 'images/articles/beyond-business/article1.jpg';
    return prefix ? `${prefix}${fallback}` : `/${fallback}`;
  }
  const trimmed = String(cover).trim();
  // Absolute external URL (http, https, //) or data URI
  if (/^(?:https?:)?\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  // Local asset path
  const clean = trimmed
    .replace(/^(\.\.\/)+/, '')
    .replace(/^\/+/, '')
    .replace(/^magazine\//, '')
    .replace(/article-pdf&cover/g, 'article-pdf%26cover');

  return prefix ? `${prefix}${clean}` : `/${clean}`;
}

function resolveAbsoluteCover(cover) {
  if (!cover) return `${SITE_URL}/images/articles/beyond-business/article1.jpg`;
  const trimmed = String(cover).trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  const clean = trimmed
    .replace(/^(\.\.\/)+/, '')
    .replace(/^\/+/, '')
    .replace(/^magazine\//, '')
    .replace(/article-pdf&cover/g, 'article-pdf%26cover');

  return `${SITE_URL}/${clean}`;
}

function buildPageHtml(article, allArticles, depth) {
  // depth: 2 for article/[slug]/index.html, 1 for articles/[slug].html
  const prefix = depth === 2 ? '../../' : '../';
  const coverSrc = resolveCover(article.cover, prefix);
  const safeAbsoluteCover = resolveAbsoluteCover(article.cover);

  const cat       = article.category || 'Executive Insight';
  const rawTitle = (article.seo && article.seo.metaTitle) ? article.seo.metaTitle : article.title;
  const pageTitle = rawTitle.includes('The Empire Insight') ? rawTitle : `${rawTitle} | The Empire Insight`;
  const metaDesc  = (article.seo && article.seo.metaDescription)
    ? article.seo.metaDescription
    : (article.subtitle || article.excerpt || '');
  const keywords  = (article.seo && article.seo.keywords)
    ? (Array.isArray(article.seo.keywords) ? article.seo.keywords.join(', ') : article.seo.keywords)
    : (article.tags || []).join(', ');
  const canonicalUrl = `${SITE_URL}/article/${article.slug}`;
  const pubDate      = formatDate(article.publishedDate);

  // Byline string
  const bylineParts = [];
  if (pubDate) bylineParts.push(pubDate);
  if (article.leader) bylineParts.push(`Spotlight: ${article.leader}${article.leaderRole ? ` (${article.leaderRole})` : ''}`);
  if (cat) bylineParts.push(cat);
  const bylineText = bylineParts.join(' &bull; ');

  // Content image paths adjustment
  let content = article.content || '<p>Content coming soon.</p>';
  content = content.replace(/src="images\//g, `src="${prefix}images/`);
  content = content.replace(/src="\.\.\/images\//g, `src="${prefix}images/`);
  content = content.replace(/src="\.\.\/\.\.\/images\//g, `src="${prefix}images/`);
  content = content.replace(/article-pdf&cover/g, 'article-pdf%26cover');

  // Sidebar stories HTML
  const others = allArticles.filter(a => a.id !== article.id).slice(0, 5);
  const sidebarStories = others.map(a => {
    const sCat   = a.category || 'Story';
    const sCover = resolveCover(a.cover, prefix);
    const sLink  = `/article/${encodeURIComponent(a.slug)}`;
    return `
      <a href="${sLink}" class="ed-sidebar-story">
        <img src="${sCover}" alt="${escapeAttr(a.title)}" class="ed-sidebar-story-img" loading="lazy" />
        <div class="ed-sidebar-story-body">
          <span class="ed-sidebar-story-cat">${sCat}</span>
          <p class="ed-sidebar-story-title">${escapeHtml(a.title)}</p>
        </div>
      </a>`;
  }).join('');

  // Tags HTML
  const tagsHtml = (article.tags && article.tags.length)
    ? `<div class="ed-article-tags" aria-label="Article tags">${
        article.tags.map(t => `<span class="ed-article-tag">${escapeHtml(t)}</span>`).join('')
      }</div>`
    : '';

  // Schema.org Article
  const schemaObj = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": article.title,
    "description": metaDesc,
    "image": safeAbsoluteCover,
    "datePublished": article.publishedDate || "2026-10-14",
    "dateModified": article.publishedDate || "2026-10-14",
    "author": {
      "@type": "Organization",
      "name": article.author || "The Empire Insight Editorial Board",
      "url": SITE_URL
    },
    "publisher": {
      "@type": "Organization",
      "name": "The Empire Insight",
      "url": SITE_URL,
      "logo": {
        "@type": "ImageObject",
        "url": `${SITE_URL}/images/logo.png`
      }
    },
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": canonicalUrl
    },
    "keywords": keywords
  };

  if (article.leader) {
    schemaObj["about"] = {
      "@type": "Person",
      "name": article.leader,
      "jobTitle": article.leaderRole || "",
      "description": article.excerpt || article.subtitle || ""
    };
  }

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
      { "@type": "ListItem", "position": 2, "name": (article.section === "beyond-business" || (!article.leader && article.section !== "featured-stories")) ? "Beyond Business" : "Featured Stories", "item": (article.section === "beyond-business" || (!article.leader && article.section !== "featured-stories")) ? `${SITE_URL}/beyond-business` : `${SITE_URL}/article` },
      { "@type": "ListItem", "position": 3, "name": article.shortTitle || article.title, "item": canonicalUrl }
    ]
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="google-site-verification" content="HI4F3xJNEMNANtPi0ggxT1XeK7OUKcplKlHCj5J67Gg" />

  <!-- ═══ SEO CORE ═══ -->
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeAttr(metaDesc)}" />
  <meta name="keywords" content="${escapeAttr(keywords)}" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
  <meta name="author" content="${escapeAttr(article.author || 'The Empire Insight Editorial Board')}" />
  <link rel="canonical" href="${canonicalUrl}" />

  <!-- ═══ OPEN GRAPH ═══ -->
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeAttr(pageTitle)}" />
  <meta property="og:description" content="${escapeAttr(metaDesc)}" />
  <meta property="og:image" content="${safeAbsoluteCover}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeAttr(article.title + ' Cover | The Empire Insight')}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:site_name" content="The Empire Insight" />
  <meta property="article:published_time" content="${article.publishedDate || '2026-10-14'}" />
  <meta property="article:author" content="${escapeAttr(article.author || 'The Empire Insight')}" />
  <meta property="article:section" content="${escapeAttr(cat)}" />
  ${(article.tags || []).map(t => `<meta property="article:tag" content="${escapeAttr(t)}" />`).join('\n  ')}

  <!-- ═══ TWITTER / X CARDS ═══ -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:site" content="@The_45Empire" />
  <meta name="twitter:title" content="${escapeAttr(pageTitle)}" />
  <meta name="twitter:description" content="${escapeAttr(metaDesc)}" />
  <meta name="twitter:image" content="${safeAbsoluteCover}" />
  <meta name="twitter:image:alt" content="${escapeAttr(article.title)}" />

  <!-- ═══ FAVICONS ═══ -->
  <link rel="icon" type="image/x-icon" href="/favicon.ico" />
  <link rel="icon" type="image/png" href="${prefix}images/favicon-48x48.png?v=3" sizes="48x48" />
  <link rel="icon" type="image/png" href="${prefix}images/favicon-32x32.png?v=3" sizes="32x32" />
  <link rel="icon" type="image/png" href="${prefix}images/favicon-192x192.png?v=3" sizes="192x192" />
  <link rel="icon" type="image/png" href="${prefix}images/favicon.png?v=3" sizes="512x512" />
  <link rel="shortcut icon" type="image/x-icon" href="/favicon.ico" />
  <link rel="apple-touch-icon" sizes="180x180" href="${prefix}images/apple-touch-icon.png?v=3" />

  <!-- ═══ FONTS & ICONS ═══ -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />

  <!-- ═══ PRE-RENDERED SCHEMA.ORG JSON-LD ═══ -->
  <script type="application/ld+json">
${JSON.stringify(schemaObj, null, 2)}
  </script>
  <script type="application/ld+json">
${JSON.stringify(breadcrumbSchema, null, 2)}
  </script>

  <!-- ═══ STYLES ═══ -->
  <link rel="stylesheet" href="${prefix}css/style.css" />
  <style>
${ARTICLE_CSS}
  </style>
</head>
<body class="ed-article-page">

  <!-- ═══ HEADER (Pre-rendered) ═══ -->
  <header class="site-header" id="site-header">
    <div class="header-main">
      <div class="header-main-inner">
        <div class="header-logo">
          <a href="${prefix}" title="The Empire Insight">
            <img src="${prefix}images/logo.png" alt="The Empire Insight" class="nav-logo-img" />
          </a>
        </div>
        <button class="nav-toggle" id="nav-toggle" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="primary-nav">
          <span></span>
          <span></span>
          <span></span>
        </button>
        <nav class="primary-nav" id="primary-nav" role="navigation" aria-label="Main navigation">
          <a href="${prefix}">Home</a>
          <a href="${prefix}magazine">Magazines</a>
          <a href="${prefix}article" class="active" aria-current="page">Featured Stories</a>
          <a href="${prefix}beyond-business">Beyond Business</a>
          <a href="${prefix}about">About</a>
          <a href="${prefix}contact" class="nav-subscribe">Contact</a>
        </nav>
      </div>
    </div>
  </header>

  <!-- ═══ FLOATING SOCIAL ═══ -->
  <div class="floating-social" aria-label="Follow us on social media">
    <a href="https://www.linkedin.com/company/the-empire-insights/" target="_blank" rel="noopener" aria-label="LinkedIn" data-label="LinkedIn" class="fs-linkedin" title="LinkedIn"><i class="fab fa-linkedin-in"></i></a>
    <a href="https://x.com/The_45Empire?t=alzRMjF1ebX5L0gDwQSacA&s=09" target="_blank" rel="noopener" aria-label="X / Twitter" data-label="Twitter" class="fs-twitter" title="X / Twitter"><i class="fab fa-x-twitter"></i></a>
    <a href="https://www.instagram.com/the_empire_insight/" target="_blank" rel="noopener" aria-label="Instagram" data-label="Instagram" class="fs-instagram" title="Instagram"><i class="fab fa-instagram"></i></a>
    <a href="https://www.facebook.com/profile.php?id=61578779788871" target="_blank" rel="noopener" aria-label="Facebook" data-label="Facebook" class="fs-facebook" title="Facebook"><i class="fab fa-facebook-f"></i></a>
  </div>

  <!-- ═══ BREADCRUMB (Pre-rendered) ═══ -->
  <nav class="mag-breadcrumb-nav" aria-label="Breadcrumb">
    <div class="mag-breadcrumb-container">
      <a href="${prefix}"><i class="fas fa-home" aria-hidden="true"></i> Home</a>
      <span class="separator" aria-hidden="true">/</span>
      <a href="${(article.section === 'beyond-business') ? prefix + 'beyond-business' : prefix + 'article'}">${(article.section === 'beyond-business') ? 'Beyond Business' : 'Featured Stories'}</a>
      <span class="separator" aria-hidden="true">/</span>
      <span class="current" aria-current="page">${escapeHtml(article.shortTitle || article.title)}</span>
    </div>
  </nav>

  <!-- ═══ ARTICLE HEADER BANNER (Pre-rendered) ═══ -->
  <section class="ed-article-header">
    <div class="ed-article-header-inner">
      <div class="ed-article-meta-pill">
        <span class="ed-article-cat">${escapeHtml(cat)}</span>
        <span class="ed-article-readtime">
          <i class="far fa-clock" aria-hidden="true"></i>
          ${escapeHtml(article.readingTime || '6 min read')}
        </span>
      </div>
      <h1 class="ed-article-headline">${escapeHtml(article.title)}</h1>
      ${article.subtitle ? `<p class="ed-article-sub">${escapeHtml(article.subtitle)}</p>` : ''}
    </div>
  </section>

  <!-- ═══ ARTICLE LAYOUT ═══ -->
  <div class="ed-article-layout">

    <!-- ── Main Content Column ── -->
    <main class="ed-article-main" id="main-content" role="main">

      <!-- Cover Image Frame (Uncropped) -->
      <div class="ed-article-cover-frame">
        <img
          src="${coverSrc}"
          alt="${escapeAttr(article.title + ' — The Empire Insight Official Cover')}"
          class="ed-article-hero-img"
          loading="eager"
          decoding="async"
        />
        <span class="ed-article-cover-badge">
          <i class="fas fa-award" aria-hidden="true"></i> The Empire Insight Official Cover Feature
        </span>
      </div>

      <!-- Byline & Share Bar -->
      <div class="ed-article-byline-bar">
        <div class="ed-byline-info">
          <strong>${escapeHtml(article.author || 'The Empire Insight Editorial Board')}</strong>
          <span>${bylineText}</span>
        </div>
        <div class="ed-byline-share">
          <button class="ed-share-btn" id="share-article-btn" aria-label="Share this article" title="Share article">
            <i class="fas fa-share-alt" aria-hidden="true"></i> Share Article
          </button>
        </div>
      </div>

      <!-- ═══ PRE-RENDERED ARTICLE CONTENT (100% HTML, Instant SEO Indexing) ═══ -->
      <article class="ed-article-body" itemscope itemtype="https://schema.org/Article">
        <meta itemprop="headline" content="${escapeAttr(article.title)}" />
        <meta itemprop="description" content="${escapeAttr(metaDesc)}" />
        <meta itemprop="datePublished" content="${article.publishedDate || ''}" />
        <meta itemprop="author" content="${escapeAttr(article.author || 'The Empire Insight')}" />
        ${content}
      </article>

      <!-- Tags Strip -->
      ${tagsHtml}

      <!-- Bottom Navigation Buttons -->
      <nav class="ed-article-nav-bottom" aria-label="Article navigation">
        <a href="${prefix}article" class="btn-ghost-ed">
          <i class="fas fa-arrow-left" aria-hidden="true"></i> Back to All Stories
        </a>
        <a href="${prefix}magazine" class="btn-primary-ed">
          Explore Magazine Archive <i class="fas fa-arrow-right" aria-hidden="true"></i>
        </a>
      </nav>
    </main>

    <!-- ── Sidebar Column ── -->
    <aside class="ed-article-sidebar" aria-label="More stories">
      <div class="ed-sidebar-box">
        <h3 class="ed-sidebar-heading">More Featured Stories</h3>
        <div class="ed-sidebar-list">
          ${sidebarStories}
        </div>
      </div>

      <div class="ed-sidebar-box ed-sidebar-cta-box">
        <h4>The Empire Insight</h4>
        <p>Curated executive intelligence delivered to modern leaders, innovators, and entrepreneurs.</p>
        <a href="${prefix}contact" class="ed-sidebar-btn">Subscribe / Connect</a>
      </div>
    </aside>
  </div>

  <!-- ═══ FOOTER (Pre-rendered Executive Footer) ═══ -->
  <div id="footer-placeholder">
${renderedFooterHtml}
  </div>
  <script defer src="/js/include-nav-footer.js"></script>

  <!-- ═══ MINIMAL CLIENT-SIDE INTERACTIONS (Share & Mobile Toggle) ═══ -->
  <script>
    (function() {
      // Mobile menu toggle
      var toggleBtn = document.getElementById('nav-toggle');
      var navMenu   = document.getElementById('primary-nav');
      if (toggleBtn && navMenu) {
        toggleBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          var isOpen = navMenu.classList.toggle('open');
          toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
        document.addEventListener('click', function(e) {
          if (!toggleBtn.contains(e.target) && !navMenu.contains(e.target)) {
            navMenu.classList.remove('open');
            toggleBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }

      // Share button
      var shareBtn = document.getElementById('share-article-btn');
      if (shareBtn) {
        shareBtn.addEventListener('click', function() {
          if (navigator.share) {
            navigator.share({
              title: ${JSON.stringify(article.title)},
              text: ${JSON.stringify(metaDesc)},
              url: window.location.href
            }).catch(function(){});
          } else {
            navigator.clipboard.writeText(window.location.href)
              .then(function() {
                var orig = shareBtn.innerHTML;
                shareBtn.innerHTML = '<i class="fas fa-check" style="color:#B5892A"></i> Link Copied!';
                setTimeout(function() { shareBtn.innerHTML = orig; }, 2000);
              }).catch(function(){});
          }
        });
      }
    })();
  </script>

</body>
</html>`;
}

// ── Run Generation ────────────────────────────────────────────────────────────
const ARTICLE_DIR  = path.join(ROOT, 'article');
const ARTICLES_DIR = path.join(ROOT, 'articles');

if (!fs.existsSync(ARTICLE_DIR))  fs.mkdirSync(ARTICLE_DIR, { recursive: true });
if (!fs.existsSync(ARTICLES_DIR)) fs.mkdirSync(ARTICLES_DIR, { recursive: true });

// Remove static pages for any hidden or future-scheduled articles so they aren't exposed early
unpublished.forEach(article => {
  if (!article.slug) return;
  const slugDir = path.join(ARTICLE_DIR, article.slug);
  const flatFile = path.join(ARTICLES_DIR, `${article.slug}.html`);
  if (fs.existsSync(slugDir)) {
    fs.rmSync(slugDir, { recursive: true, force: true });
    console.log(`  - Removed unpublished static dir [article/${article.slug}]`);
  }
  if (fs.existsSync(flatFile)) {
    fs.unlinkSync(flatFile);
    console.log(`  - Removed unpublished static file [articles/${article.slug}.html]`);
  }
});

console.log(`\nGenerating pre-rendered static HTML articles for ${visible.length} stories (${unpublished.length} hidden/scheduled)...`);

visible.forEach(article => {
  const slug = article.slug;

  // 1. Target: magazine/article/[slug]/index.html (depth: 2)
  const slugDir = path.join(ARTICLE_DIR, slug);
  if (!fs.existsSync(slugDir)) fs.mkdirSync(slugDir, { recursive: true });
  const htmlDepth2 = buildPageHtml(article, visible, 2);
  fs.writeFileSync(path.join(slugDir, 'index.html'), htmlDepth2, 'utf8');
  console.log(`  ✔ [article/${slug}/index.html] created`);

  // 2. Target: magazine/articles/[slug].html (depth: 1)
  const htmlDepth1 = buildPageHtml(article, visible, 1);
  fs.writeFileSync(path.join(ARTICLES_DIR, `${slug}.html`), htmlDepth1, 'utf8');
  console.log(`  ✔ [articles/${slug}.html] created`);
});

// ── Update Sitemaps ───────────────────────────────────────────────────────────
const today = new Date().toISOString().split('T')[0];
const targetSitemaps = [
  path.join(ROOT, 'sitemap.xml'),
  path.join(__dirname, 'sitemap.xml')
];

targetSitemaps.forEach(smPath => {
  if (!fs.existsSync(smPath)) return;
  let sm = fs.readFileSync(smPath, 'utf8');

  visible.forEach(a => {
    const canonical = `${SITE_URL}/article/${a.slug}`;
    if (!sm.includes(`<loc>${canonical}</loc>`)) {
      const entry = `  <url>\n    <loc>${canonical}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.85</priority>\n  </url>\n`;
      sm = sm.replace('</urlset>', entry + '</urlset>');
    }
  });

  // Remove any hidden or future-scheduled article URLs from sitemap
  unpublished.forEach(a => {
    if (!a.slug) return;
    const escapedSlug = a.slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const urlBlockRegex = new RegExp(`\\s*<url>\\s*<loc>https:\\/\\/www\\.theempireinsight\\.com\\/article\\/${escapedSlug}<\\/loc>[\\s\\S]*?<\\/url>`, 'g');
    sm = sm.replace(urlBlockRegex, '');
  });

  // Clean out any old unwanted non-canonical URLs like /magazine/articles/
  sm = sm.replace(/\s*<url>\s*<loc>https:\/\/www\.theempireinsight\.com\/magazine\/articles\/[^<]+<\/loc>[\s\S]*?<\/url>/g, '');

  fs.writeFileSync(smPath, sm, 'utf8');
  console.log(`  ✔ Cleaned & updated: ${path.relative(__dirname, smPath)}`);
});

console.log('\nAll article pages generated successfully with 100% pre-rendered HTML!');
