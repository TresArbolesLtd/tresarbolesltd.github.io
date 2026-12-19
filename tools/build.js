// Builds every page of tresarbolesltd.com, in every available language.
//
//   node tools/build.js
//
// Sources:
//   content/pages.js                     page templates (structure)
//   content/strings/<lang>.json          all wording; en.json is the base
//   content/legal/<app>/<doc>.<lang>.md  privacy policies and terms
//
// A page exists in a language when its wording exists in that language:
// a strings file for ordinary pages, a markdown file for legal pages.
// English lives at the page's path; a translation at <path><code>/
// (for example /support/de/, and /de/ for the home page).
//
// Output is plain static HTML, committed and served by GitHub Pages.
// The build also rewrites sitemap.xml.

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const CONTENT = path.join(ROOT, "content");
const BASE = "https://tresarbolesltd.com";

const LANGS = [
  { code: "en", dir: "", lang: "en" },
  { code: "de", dir: "de", lang: "de" },
  { code: "es", dir: "es", lang: "es" },
  { code: "fr", dir: "fr", lang: "fr" },
  { code: "it", dir: "it", lang: "it" },
  { code: "ja", dir: "ja", lang: "ja" },
  { code: "ko", dir: "ko", lang: "ko" },
  { code: "pt-BR", dir: "pt-br", lang: "pt-BR" },
  { code: "pt-PT", dir: "pt-pt", lang: "pt-PT" },
  { code: "zh-Hans", dir: "zh-hans", lang: "zh-Hans" },
  { code: "nl", dir: "nl", lang: "nl" },
  { code: "sv", dir: "sv", lang: "sv" },
  { code: "fi", dir: "fi", lang: "fi" },
  { code: "el", dir: "el", lang: "el" },
  { code: "ru", dir: "ru", lang: "ru" },
  { code: "hi", dir: "hi", lang: "hi" },
  { code: "ar", dir: "ar", lang: "ar", rtl: true },
];
const EN = LANGS[0];

// Language names as shown in the menu, always in their own language.
const LABELS = {
  en: "English", de: "Deutsch", es: "Español", fr: "Français", it: "Italiano",
  ja: "日本語", ko: "한국어", "pt-BR": "Português (Brasil)", "pt-PT": "Português (Portugal)", "zh-Hans": "简体中文",
  nl: "Nederlands", sv: "Svenska", fi: "Suomi", el: "Ελληνικά", ru: "Русский", hi: "हिन्दी", ar: "العربية",
};
const OG_LOCALE = {
  en: "en_US", de: "de_DE", es: "es_ES", fr: "fr_FR", it: "it_IT",
  ja: "ja_JP", ko: "ko_KR", "pt-BR": "pt_BR", "pt-PT": "pt_PT", "zh-Hans": "zh_CN",
  nl: "nl_NL", sv: "sv_SE", fi: "fi_FI", el: "el_GR", ru: "ru_RU", hi: "hi_IN", ar: "ar_AR",
};

// French: no-break space before : and narrow no-break space before ? ! ; %
// and inside « », so punctuation never starts a new line.
const frenchSpacing = (s) => s.replace(/ :/g, " :").replace(/ ([?!;%])/g, " $1").replace(/« /g, "« ").replace(/ »/g, " »");
const mapStrings = (v, fn) => (typeof v === "string" ? fn(v) : Array.isArray(v) ? v.map((x) => mapStrings(x, fn)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapStrings(x, fn)])) : v);

// Right-to-left pages: a left-to-right mark after "Ltd." keeps the period
// attached to the company name, and one before "©" keeps "© 2026" in order,
// when Latin text sits inside Arabic.
const rtlMarks = (s) => s.replace(/Ltd\./g, "Ltd.‎").replace(/^©/, "‎©");

// ---------- strings ----------

function readJson(p) { return JSON.parse(fs.readFileSync(p, "utf8")); }
function merge(base, over) {
  if (Array.isArray(base) || typeof base !== "object" || base === null) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over || {})) out[k] = merge(base[k], over[k]);
  return out;
}
const enStrings = readJson(path.join(CONTENT, "strings", "en.json"));
const strings = {};
for (const l of LANGS) {
  const p = path.join(CONTENT, "strings", `${l.code}.json`);
  if (fs.existsSync(p)) strings[l.code] = l === EN ? enStrings : merge(enStrings, readJson(p));
  if (strings[l.code] && l.lang === "fr") strings[l.code] = mapStrings(strings[l.code], frenchSpacing);
  if (strings[l.code] && l.rtl) strings[l.code] = mapStrings(strings[l.code], rtlMarks);
}
const hasStrings = (l) => Boolean(strings[l.code]);
const stringsFor = (l) => strings[l.code] || enStrings;

// ---------- helpers ----------

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (s, map) => esc(s).replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));

const localPath = (p, l) => (p.endsWith("/") ? p + (l.dir ? l.dir + "/" : "") : p);

function rel(from, to) {
  const [toPath, hash] = to.split("#");
  let r = path.posix.relative(from, toPath);
  if (r === "") r = "./";
  else if (toPath.endsWith("/") && !r.endsWith("/")) r += "/";
  return hash !== undefined ? (r === "./" ? "" : r) + "#" + hash : r;
}

// ---------- legal markdown ----------

function legalFile(app, doc, l) { return path.join(CONTENT, "legal", app, `${doc}.${l.code}.md`); }

function typography(src, l) {
  if (l.lang === "fr") src = frenchSpacing(src);
  if (l.rtl) src = src.replace(/Ltd\./g, "Ltd.‎");
  if (l.lang === "ja" || l.lang === "zh-Hans") src = src.replace(/\*\*([^*]+?)：\*\* /g, "**$1**：");
  return src;
}

function parseMd(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  let title = null; const blocks = []; let para = []; let list = null;
  const flushPara = () => { if (para.length) blocks.push({ type: "p", text: para.join(" ") }); para = []; };
  const flush = () => { flushPara(); if (list) blocks.push({ type: "ul", items: list }); list = null; };
  for (const line of lines) {
    if (line.startsWith("# ")) { flush(); title = line.slice(2).trim(); }
    else if (line.startsWith("## ")) { flush(); blocks.push({ type: "h2", text: line.slice(3).trim() }); }
    else if (line.startsWith("- ")) { flushPara(); (list = list || []).push(line.slice(2).trim()); }
    else if (line.trim() === "") flush();
    else para.push(line.trim());
  }
  flush();
  return { title, blocks };
}

function inlineMd(text, linkMap) {
  let s = esc(text);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, url) => `<a href="${linkMap[url] !== undefined ? linkMap[url] : url}">${t}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  s = s.replace(/(^|[\s(（>])([\w.+-]+@tresarbolesltd\.com)/g, '$1<a href="mailto:$2">$2</a>');
  return s;
}

// ---------- page registry ----------

const { pages } = require(path.join(CONTENT, "pages.js"));

for (const page of pages) {
  page.langs = LANGS.filter((l) => {
    if (page.legal) return fs.existsSync(legalFile(page.legal.app, page.legal.doc, l));
    if (page.file) return l === EN;
    return hasStrings(l);
  });
}
const byPath = new Map(pages.map((p) => [p.path, p]));

// ---------- layout ----------

const GLOBE = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>`;

function langMenu(page, l, here, t) {
  if (page.langs.length < 2) return "";
  const items = page.langs.map((o) => {
    const cur = o === l ? ' aria-current="page"' : "";
    return `          <li><a href="${rel(here, localPath(page.path, o))}" lang="${o.lang}" hreflang="${o.lang}"${cur}>${LABELS[o.code]}</a></li>`;
  }).join("\n");
  return `
      <details class="lang-menu">
        <summary aria-label="${esc(t.chrome.language)}: ${LABELS[l.code]}">${GLOBE}<span>${LABELS[l.code]}</span></summary>
        <ul>
${items}
        </ul>
      </details>`;
}

function render(page, l) {
  const t = stringsFor(l);
  const here = page.file ? "/" : localPath(page.path, l);
  const pre = page.rootRelative ? "/" : rel(here, "/");
  const chromeLang = l !== EN && !hasStrings(l) ? ' lang="en"' : "";
  // English chrome inside a right-to-left page keeps left-to-right order.
  const chromeDir = chromeLang && l.rtl ? ' dir="ltr"' : "";

  const link = (target) => {
    const [p, hash] = target.split("#");
    const dest = byPath.get(p);
    const lp = dest && dest.langs.includes(l) ? localPath(p, l) : p;
    return rel(here, hash !== undefined ? `${lp}#${hash}` : lp);
  };
  const asset = (p) => pre + p;
  const ctx = { t, esc, fmt, link, asset, lang: l };

  ctx.pageHead = (h1, after = "") => {
    let crumb = "";
    if (page.crumbs) {
      const parts = page.crumbs(t).map(([label, href]) => (href ? `<a href="${link(href)}">${esc(label)}</a>` : esc(label)));
      crumb = `      <p class="crumb"${chromeLang}${chromeDir}>${parts.join(" / ")}</p>\n`;
    }
    return `    <div class="wrap page-head">
${crumb}      <h1>${h1}</h1>${after ? "\n" + after : ""}
    </div>`;
  };

  let title, description, main;
  if (page.legal) {
    ({ title, description, main } = renderLegal(page, l, ctx));
  } else {
    title = page.title(t);
    description = page.description ? page.description(t) : null;
    main = page.render(ctx);
  }

  const fullTitle = page.fullTitle ? esc(title) : `${esc(title)}${esc(t.chrome.titleSuffix)}`;
  const ogTitle = page.ogTitle ? esc(page.ogTitle(t)) : fullTitle;
  const url = BASE + (page.file ? page.path : here);

  const head = [];
  head.push(`  <meta charset="utf-8">`, `  <meta name="viewport" content="width=device-width, initial-scale=1">`, `  <title>${fullTitle}</title>`);
  if (description) head.push(`  <meta name="description" content="${esc(description)}">`);
  if (page.noindex) head.push(`  <meta name="robots" content="noindex">`);
  if (!page.bare) {
    head.push(`  <link rel="canonical" href="${url}">`);
    if (page.langs.length > 1) {
      for (const o of page.langs) head.push(`  <link rel="alternate" hreflang="${o.lang}" href="${BASE}${localPath(page.path, o)}">`);
      head.push(`  <link rel="alternate" hreflang="x-default" href="${BASE}${page.path}">`);
    }
    head.push(
      `  <meta property="og:type" content="website">`,
      `  <meta property="og:site_name" content="${esc(t.chrome.siteName)}">`,
      `  <meta property="og:locale" content="${OG_LOCALE[l.code]}">`,
      `  <meta property="og:title" content="${ogTitle}">`,
    );
    if (description) head.push(`  <meta property="og:description" content="${esc(description)}">`);
    head.push(
      `  <meta property="og:url" content="${url}">`,
      `  <meta property="og:image" content="${BASE}/assets/og-image.png">`,
      `  <meta property="og:image:width" content="1200">`,
      `  <meta property="og:image:height" content="630">`,
      `  <meta property="og:image:alt" content="${esc(t.chrome.ogImageAlt)}">`,
      `  <meta name="twitter:card" content="summary_large_image">`,
    );
  }
  head.push(
    `  <link rel="icon" href="${pre}assets/logo/tres-arboles-circle.svg" type="image/svg+xml">`,
    `  <link rel="icon" href="${pre}assets/favicon-32.png" type="image/png" sizes="32x32">`,
    `  <link rel="apple-touch-icon" href="${pre}assets/apple-touch-icon.png">`,
    `  <link rel="stylesheet" href="${pre}assets/site.css">`,
  );

  const nav = ["support", "privacy", "terms"].map((k) =>
    `        <a href="${link(`/${k}/`)}"${page.navCurrent === k ? ' aria-current="page"' : ""}>${esc(t.chrome[k])}</a>`);

  const header = page.bare ? "" : `  <header class="site-header">
    <div class="wrap">
      <a class="brand" href="${link("/")}" aria-label="${esc(t.chrome.brandAria)}">
        <img class="logo-light" src="${pre}assets/logo/tres-arboles-circle.svg" alt="" width="46" height="46">
        <img class="logo-dark" src="${pre}assets/logo/tres-arboles-circle-white.svg" alt="" width="46" height="46">
        <span>Tres Arboles</span>
      </a>
      <div class="header-end">
      <nav class="site-nav" aria-label="${esc(t.chrome.navMain)}"${chromeLang}${chromeDir}>
        <a href="${link("/#apps")}">${esc(t.chrome.apps)}</a>
${nav.join("\n")}
      </nav>${langMenu(page, l, here, t)}
      </div>
    </div>
  </header>

`;

  const footer = page.bare ? "" : `

  <footer class="site-footer">
    <div class="wrap">
      <div>
        <img src="${pre}assets/logo/tres-arboles-mark-white.svg" alt="" width="34" height="34">
        <p>${esc(t.chrome.copyright)}</p>
      </div>
      <nav aria-label="${esc(t.chrome.navFooter)}"${chromeLang}${chromeDir}>
${nav.map((n) => n.replace(/ aria-current="page"/, "")).join("\n")}
      </nav>
    </div>
  </footer>`;

  return `<!doctype html>
<html lang="${l.lang}"${l.rtl ? " dir=\"rtl\"" : ""}>
<head>
${head.join("\n")}
</head>
<body>
${header}  <main>
${main}
  </main>${footer}
</body>
</html>
`;
}

function renderLegal(page, l, ctx) {
  const { app, doc, lede: hasLede } = page.legal;
  const { title, blocks } = parseMd(typography(fs.readFileSync(legalFile(app, doc, l), "utf8"), l));
  if (!title) throw new Error(`no title in ${app}/${doc}.${l.code}.md`);

  // Placeholder links in the markdown: "../" is the English version of this
  // document; "../privacy/" is the privacy policy in the same language.
  const linkMap = {
    "../": rel(localPath(page.path, l), page.path),
    "../privacy/": ctx.link(`/${app}/privacy/`),
  };

  const body = blocks.slice();
  let note = null;
  if (l !== EN) {
    note = body.shift();
    if (!note || !/\]\(\.\.\/\)/.test(note.text)) throw new Error(`missing English-governs note in ${app}/${doc}.${l.code}.md`);
    note = note.text.replace(/^\*(.*)\*$/, "$1");
  }
  const lede = hasLede ? body.shift().text : null;
  const contact = body.pop();
  const updated = body.pop();
  if (!updated || !contact || updated.type !== "p" || contact.type !== "p") throw new Error(`bad ending in ${app}/${doc}.${l.code}.md`);

  const t = ctx.t;
  const fromStrings = hasStrings(l) && t.legal && t.legal[app] && t.legal[app][`${doc}Description`];
  const descSource = fromStrings || lede || (body.find((b) => b.type === "p") || {}).text || title;
  const description = descSource.replace(/\*\*|\*|\[|\]\([^)]*\)/g, "").slice(0, 200);

  const prose = body.map((b) => {
    if (b.type === "h2") return `      <h2>${inlineMd(b.text, linkMap)}</h2>`;
    if (b.type === "ul") return `      <ul>\n${b.items.map((i) => `        <li>${inlineMd(i, linkMap)}</li>`).join("\n")}\n      </ul>`;
    return `      <p>${inlineMd(b.text, linkMap)}</p>`;
  }).join("\n\n");

  const after = [
    note ? `      <p class="lang-note">${inlineMd(note, linkMap)}</p>` : "",
    lede ? `      <p class="lede">${inlineMd(lede, linkMap)}</p>` : "",
  ].filter(Boolean).join("\n");

  const main = `${ctx.pageHead(esc(title), after)}

    <div class="wrap prose">
${prose}

      <p class="updated">${inlineMd(updated.text, linkMap)}<br>${inlineMd(contact.text, linkMap)}</p>
    </div>`;
  return { title, description, main };
}

// ---------- write ----------

let count = 0;
const urls = [];
for (const page of pages) {
  for (const l of page.langs) {
    const rel = page.file ? page.file : path.join(localPath(page.path, l), "index.html");
    const out = path.join(ROOT, rel);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, render(page, l));
    if (!page.noindex) urls.push(BASE + localPath(page.path, l));
    count++;
  }
}

fs.writeFileSync(path.join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`);

const summary = pages.map((p) => `${p.id}: ${p.langs.map((l) => l.code).join(" ")}`).join("\n");
console.log(`built ${count} pages, ${urls.length} in sitemap\n${summary}`);
