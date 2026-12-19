// Builds the Said & Done privacy policy and terms pages, in every language,
// from the markdown sources in content/said-and-done/.
//
//   node tools/build-said-and-done-legal.js
//
// Output (committed and served as plain static HTML):
//   said-and-done/privacy/index.html          English
//   said-and-done/privacy/<code>/index.html   translations
//   said-and-done/terms/...                   same pattern
// It also adds any missing translation URLs to sitemap.xml.
//
// Source format: a small subset of markdown. "# " title, "## " headings,
// "- " list items, **bold**, *italic*, [text](link), blank lines between
// blocks. The last two paragraphs are "Last updated" and the contact line.
// In translations, the first paragraph after the title is the
// "English version governs" note; its "../" link is rewritten to the
// English page, and the terms' "../privacy/" link to the same-language
// privacy policy.

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "content", "said-and-done");
const BASE = "https://tresarbolesltd.com";

const LANGS = [
  { file: "en", dir: "", lang: "en", label: "English", og: "en_US" },
  { file: "de", dir: "de", lang: "de", label: "Deutsch", og: "de_DE" },
  { file: "es", dir: "es", lang: "es", label: "Español", og: "es_ES" },
  { file: "fr", dir: "fr", lang: "fr", label: "Français", og: "fr_FR" },
  { file: "it", dir: "it", lang: "it", label: "Italiano", og: "it_IT" },
  { file: "ja", dir: "ja", lang: "ja", label: "日本語", og: "ja_JP" },
  { file: "ko", dir: "ko", lang: "ko", label: "한국어", og: "ko_KR" },
  { file: "pt-BR", dir: "pt-br", lang: "pt-BR", label: "Português (Brasil)", og: "pt_BR" },
  { file: "pt-PT", dir: "pt-pt", lang: "pt-PT", label: "Português (Portugal)", og: "pt_PT" },
  { file: "zh-Hans", dir: "zh-hans", lang: "zh-Hans", label: "简体中文", og: "zh_CN" },
];

const DOCS = [
  { key: "privacy", crumb: "Privacy", lede: true },
  { key: "terms", crumb: "Terms", lede: false },
];

// Site path of a page, e.g. "/said-and-done/privacy/de/".
const pagePath = (doc, l) => `/said-and-done/${doc}/${l.dir ? l.dir + "/" : ""}`;

// Relative link between two site paths that both end in "/".
function rel(from, to) {
  let r = path.posix.relative(from, to);
  if (r === "") return "./";
  return r.endsWith("/") ? r : r + "/";
}

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(text, linkMap) {
  let s = esc(text);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, url) => {
    const href = linkMap[url] !== undefined ? linkMap[url] : url;
    return `<a href="${href}">${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  s = s.replace(/(^|[\s(（>])([\w.+-]+@tresarbolesltd\.com)/g, '$1<a href="mailto:$2">$2</a>');
  return s;
}

function parse(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  let title = null;
  const blocks = [];
  let para = [];
  let list = null;
  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    para = [];
    if (list) blocks.push({ type: "ul", items: list });
    list = null;
  };
  for (const line of lines) {
    if (line.startsWith("# ")) { flush(); title = line.slice(2).trim(); }
    else if (line.startsWith("## ")) { flush(); blocks.push({ type: "h2", text: line.slice(3).trim() }); }
    else if (line.startsWith("- ")) { if (para.length) { blocks.push({ type: "p", text: para.join(" ") }); para = []; } (list = list || []).push(line.slice(2).trim()); }
    else if (line.trim() === "") flush();
    else para.push(line.trim());
  }
  flush();
  return { title, blocks };
}

const GLOBE = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>`;

function langMenu(doc, current) {
  const here = pagePath(doc, current);
  const items = LANGS.map((l) => {
    const cur = l === current ? ' aria-current="page"' : "";
    return `          <li><a href="${rel(here, pagePath(doc, l))}" lang="${l.lang}" hreflang="${l.lang}"${cur}>${l.label}</a></li>`;
  }).join("\n");
  return `<details class="lang-menu">
        <summary aria-label="Language: ${current.label}">${GLOBE}<span>${current.label}</span></summary>
        <ul>
${items}
        </ul>
      </details>`;
}

// Locale typography applied to the source text before rendering.
function typography(src, l) {
  if (l.lang === "fr") {
    // French: no-break space before : and narrow no-break space before ? ! ;
    // and inside « », so the punctuation never starts a new line.
    src = src
      .replace(/ :/g, " :")
      .replace(/ ([?!;])/g, " $1")
      .replace(/« /g, "« ")
      .replace(/ »/g, " »");
  }
  if (["ja", "zh-Hans"].includes(l.lang)) {
    // CJK bold labels: "**label：** text" becomes "**label**：text",
    // avoiding a double gap after the full-width colon.
    src = src.replace(/\*\*([^*]+?)：\*\* /g, "**$1**：");
  }
  return src;
}

function build(doc, l) {
  const src = typography(fs.readFileSync(path.join(SRC, `${doc.key}.${l.file}.md`), "utf8"), l);
  const { title, blocks } = parse(src);
  if (!title) throw new Error(`no title in ${doc.key}.${l.file}.md`);

  const here = pagePath(doc.key, l);
  const en = LANGS[0];
  const pre = rel(here, "/");
  const linkMap = {
    "../": rel(here, pagePath(doc.key, en)),
    "../privacy/": rel(here, pagePath("privacy", l)),
  };

  const body = blocks.slice();
  let note = null;
  if (l !== en) {
    note = body.shift();
    if (!note || !/\]\(\.\.\/\)/.test(note.text)) throw new Error(`missing English-governs note in ${doc.key}.${l.file}.md`);
    note = note.text.replace(/^\*(.*)\*$/, "$1");
  }
  let lede = null;
  if (doc.lede) lede = body.shift().text;
  const contact = body.pop();
  const updated = body.pop();
  if (!updated || !contact || updated.type !== "p" || contact.type !== "p") throw new Error(`bad ending in ${doc.key}.${l.file}.md`);

  const descSource = lede || (body.find((b) => b.type === "p") || {}).text || title;
  const description = descSource.replace(/\*\*|\*|\[|\]\([^)]*\)/g, "").slice(0, 200);

  const prose = body.map((b) => {
    if (b.type === "h2") return `      <h2>${inline(b.text, linkMap)}</h2>`;
    if (b.type === "ul") return `      <ul>\n${b.items.map((i) => `        <li>${inline(i, linkMap)}</li>`).join("\n")}\n      </ul>`;
    return `      <p>${inline(b.text, linkMap)}</p>`;
  }).join("\n\n");

  const alternates = LANGS.map((a) => `  <link rel="alternate" hreflang="${a.lang}" href="${BASE}${pagePath(doc.key, a)}">`).join("\n")
    + `\n  <link rel="alternate" hreflang="x-default" href="${BASE}${pagePath(doc.key, en)}">`;

  const fullTitle = `${esc(title)} — Tres Arboles`;
  const desc = esc(description);

  return `<!doctype html>
<html lang="${l.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${fullTitle}</title>
  <meta name="description" content="${desc}">
  <link rel="canonical" href="${BASE}${here}">
${alternates}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Tres Arboles">
  <meta property="og:locale" content="${l.og}">
  <meta property="og:title" content="${fullTitle}">
  <meta property="og:description" content="${desc}">
  <meta property="og:url" content="${BASE}${here}">
  <meta property="og:image" content="${BASE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Tres Arboles logo">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${pre}assets/logo/tres-arboles-circle.svg" type="image/svg+xml">
  <link rel="icon" href="${pre}assets/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="${pre}assets/apple-touch-icon.png">
  <link rel="stylesheet" href="${pre}assets/site.css">
</head>
<body>
  <header class="site-header">
    <div class="wrap">
      <a class="brand" href="${pre}" aria-label="Tres Arboles home">
        <img class="logo-light" src="${pre}assets/logo/tres-arboles-circle.svg" alt="" width="46" height="46">
        <img class="logo-dark" src="${pre}assets/logo/tres-arboles-circle-white.svg" alt="" width="46" height="46">
        <span>Tres Arboles</span>
      </a>
      <nav class="site-nav" aria-label="Main" lang="en">
        <a href="${pre}#apps">Apps</a>
        <a href="${pre}support/">Support</a>
        <a href="${pre}privacy/">Privacy</a>
        <a href="${pre}terms/">Terms</a>
      </nav>
    </div>
  </header>

  <main>
    <div class="wrap page-head">
      <div class="head-row">
        <p class="crumb" lang="en"><a href="${pre}#apps">Apps</a> / <a href="${rel(here, "/said-and-done/")}">Said &amp; Done</a> / ${doc.crumb}</p>
      ${langMenu(doc.key, l)}
      </div>
      <h1>${esc(title)}</h1>${note ? `\n      <p class="lang-note">${inline(note, linkMap)}</p>` : ""}${lede ? `\n      <p class="lede">${inline(lede, linkMap)}</p>` : ""}
    </div>

    <div class="wrap prose">
${prose}

      <p class="updated">${inline(updated.text, linkMap)}<br>${inline(contact.text, linkMap)}</p>
    </div>
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <div>
        <img src="${pre}assets/logo/tres-arboles-mark-white.svg" alt="" width="34" height="34">
        <p>&copy; 2026 Tres Arboles Ltd.</p>
      </div>
      <nav aria-label="Footer" lang="en">
        <a href="${pre}support/">Support</a>
        <a href="${pre}privacy/">Privacy</a>
        <a href="${pre}terms/">Terms</a>
      </nav>
    </div>
  </footer>
</body>
</html>
`;
}

let count = 0;
const urls = [];
for (const doc of DOCS) {
  for (const l of LANGS) {
    const out = path.join(ROOT, pagePath(doc.key, l), "index.html");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, build(doc, l));
    urls.push(BASE + pagePath(doc.key, l));
    count++;
  }
}

const smPath = path.join(ROOT, "sitemap.xml");
let sm = fs.readFileSync(smPath, "utf8");
const missing = urls.filter((u) => !sm.includes(`<loc>${u}</loc>`));
if (missing.length) {
  sm = sm.replace("</urlset>", missing.map((u) => `  <url><loc>${u}</loc></url>`).join("\n") + "\n</urlset>");
  fs.writeFileSync(smPath, sm);
}
console.log(`built ${count} pages; added ${missing.length} sitemap entries`);
