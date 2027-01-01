// Page templates for tresarbolesltd.com: structure only.
// All wording comes from content/strings/<lang>.json (t), legal documents
// from content/legal/<app>/<doc>.<lang>.md. See tools/build.js.
//
// Helpers passed in ctx:
//   t           strings for this page's language (English fills any gaps)
//   esc(s)      HTML-escape plain text
//   fmt(s, map) escape s, then replace {key} with raw HTML from map
//   link(path)  relative link to a site page, in this language when that
//               page exists in it, otherwise English. path is site-absolute
//               ("/support/", "/#apps", "/said-and-done/privacy/").
//   asset(p)    relative link to a file ("assets/...")

const APPS = [
  {
    slug: "pure-intervals",
    name: "Pure Intervals",
    icon: "assets/apps/pure-intervals.png",
    store: "https://apps.apple.com/us/app/pure-intervals-interval-timer/id6761694802",
  },
  {
    slug: "said-and-done",
    name: "Said & Done",
    icon: "assets/apps/said-and-done.png",
    store: "https://apps.apple.com/us/app/said-done-to-do-list/id6835702430",
  },
];

const SUPPORT_EMAIL = "support@tresarbolesltd.com";
const PRIVACY_EMAIL = "privacy@tresarbolesltd.com";
const mailto = (e) => `<a href="mailto:${e}">${e}</a>`;

// Apple's official badge in the page's language where Apple publishes one
// (assets/badges/app-store.<code>.svg), otherwise the English badge.
const fs = require("fs");
const path = require("path");
function badgeFile(code) {
  const localized = `assets/badges/app-store.${code}.svg`;
  return fs.existsSync(path.join(__dirname, "..", localized)) ? localized : "assets/badges/app-store.svg";
}
function badge(ctx, app) {
  const file = badgeFile(ctx.lang.code);
  const [, w, h] = fs.readFileSync(path.join(__dirname, "..", file), "utf8").match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const width = Math.round((44 * w) / h);
  // The English badge on a translated page: describe it in English, as an
  // English image, so screen readers say what the image actually says.
  const english = file === "assets/badges/app-store.svg" && ctx.lang.code !== "en";
  const alt = english ? "Download on the App Store" : ctx.t.common.appStoreBadgeAlt;
  return `<a class="store-badge" href="${app.store}"><img src="${ctx.asset(file)}" alt="${ctx.esc(alt)}"${english ? ' lang="en"' : ""} width="${width}" height="44"></a>`;
}

function address(ctx) {
  return `<address>
              ${ctx.t.common.addressLines.map(ctx.esc).join("<br>\n              ")}
            </address>`;
}

const pages = [
  {
    id: "home",
    path: "/",
    title: (t) => t.home.title,
    fullTitle: true,
    ogTitle: (t) => t.home.ogTitle,
    description: (t) => t.home.metaDescription,
    render: (ctx) => {
      const { t, esc, link } = ctx;
      const appItems = APPS.map((app) => {
        const a = t.apps[app.slug];
        const cta = app.store ? badge(ctx, app) : `<span class="tag">${esc(t.common.comingSoon)}</span>`;
        return `          <li class="app">
            <img class="app-icon" src="${ctx.asset(app.icon)}" alt="" width="72" height="72">
            <div>
              <h3>${esc(app.name)}</h3>
              <p>${esc(a.summary)}</p>
              <div class="app-links">
                <a href="${link(`/${app.slug}/`)}">${esc(t.common.about)}</a>
                <a href="${link("/support/")}">${esc(t.chrome.support)}</a>
                <a href="${link(`/${app.slug}/privacy/`)}">${esc(t.chrome.privacy)}</a>
                <a href="${link(`/${app.slug}/terms/`)}">${esc(t.chrome.terms)}</a>
              </div>
            </div>
            <div class="app-cta">
              ${cta}
            </div>
          </li>`;
      }).join("\n");
      return `    <section class="hero">
      <div class="wrap">
        <div>
          <h1>${esc(t.home.headline)}</h1>
          <p class="lede">${esc(t.home.lede)}</p>
        </div>
      </div>
    </section>

    <section class="section" id="apps">
      <div class="wrap">
        <div class="section-head">
          <h2>${esc(t.home.appsHeading)}</h2>
        </div>
        <ul class="apps">
${appItems}
        </ul>
      </div>
    </section>

    <section class="section" id="contact">
      <div class="wrap">
        <div class="cols">
          <div class="card">
            <h2>${esc(t.home.helpHeading)}</h2>
            <p class="muted">${esc(t.home.helpBody)}</p>
            <p class="email">${mailto(SUPPORT_EMAIL)}</p>
            <p><a href="${link("/support/")}">${esc(t.home.goToSupport)}</a></p>
          </div>
          <div class="card">
            <h2>${esc(t.common.company)}</h2>
            ${address(ctx)}
          </div>
        </div>
      </div>
    </section>`;
    },
  },

  {
    id: "support",
    path: "/support/",
    title: (t) => t.support.title,
    description: (t) => t.support.metaDescription,
    navCurrent: "support",
    render: ({ t, esc }) => `    <div class="wrap page-head">
      <h1>${esc(t.support.title)}</h1>
      <p class="lede">${esc(t.support.lede)}</p>
    </div>

    <section class="section">
      <div class="wrap">
        <div class="cols">
          <div class="card">
            <h2>${esc(t.support.contactHeading)}</h2>
            <p class="email">${mailto(SUPPORT_EMAIL)}</p>
            <p class="muted">${esc(t.support.includeIntro)}</p>
            <ul class="muted">
${t.support.includeItems.map((i) => `              <li>${esc(i)}</li>`).join("\n")}
            </ul>
          </div>
          <div class="card">
            <h2>${esc(t.common.company)}</h2>
            ${address({ t, esc })}
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="card">
          <h2>${esc(t.support.feedbackHeading)}</h2>
          <p class="muted">${esc(t.support.feedbackBody)}</p>
        </div>
      </div>
    </section>`,
  },

  {
    id: "privacy-index",
    path: "/privacy/",
    title: (t) => t.privacyIndex.title,
    description: (t) => t.privacyIndex.metaDescription,
    navCurrent: "privacy",
    render: ({ t, esc, fmt, link }) => `    <div class="wrap page-head">
      <h1>${esc(t.privacyIndex.title)}</h1>
      <p class="lede">${esc(t.privacyIndex.lede)}</p>
    </div>

    <div class="wrap prose">
      <h2>${esc(t.privacyIndex.appPoliciesHeading)}</h2>
      <ul class="doc-list">
${APPS.map((a) => `        <li><span>${esc(a.name)}</span> <a href="${link(`/${a.slug}/privacy/`)}">${esc(t.common.privacyPolicy)}</a></li>`).join("\n")}
      </ul>

      <h2>${esc(t.privacyIndex.websiteHeading)}</h2>
      <p>${esc(t.privacyIndex.websiteBody)}</p>

      <p class="updated">${fmt(t.common.questionsContact, { email: mailto(PRIVACY_EMAIL) })}</p>
    </div>`,
  },

  {
    id: "terms-index",
    path: "/terms/",
    title: (t) => t.termsIndex.title,
    description: (t) => t.termsIndex.metaDescription,
    navCurrent: "terms",
    render: ({ t, esc, fmt, link }) => `    <div class="wrap page-head">
      <h1>${esc(t.termsIndex.title)}</h1>
      <p class="lede">${esc(t.termsIndex.lede)}</p>
    </div>

    <div class="wrap prose">
      <ul class="doc-list">
${APPS.map((a) => `        <li><span>${esc(a.name)}</span> <a href="${link(`/${a.slug}/terms/`)}">${esc(t.common.termsOfService)}</a></li>`).join("\n")}
      </ul>
      <p class="updated">${fmt(t.common.questionsContact, { email: mailto(SUPPORT_EMAIL) })}</p>
    </div>`,
  },

  ...APPS.map((app) => ({
    id: `${app.slug}-about`,
    path: `/${app.slug}/`,
    title: () => app.name,
    description: (t) => t.apps[app.slug].metaDescription,
    crumbs: (t) => [[t.chrome.apps, "/#apps"], [app.name]],
    render: (ctx) => {
      const { t, esc, link } = ctx;
      const a = t.apps[app.slug];
      const cta = app.store
        ? `      <p style="margin-top:22px; display:flex; gap:12px; flex-wrap:wrap">
        ${badge(ctx, app)}
        <a class="btn btn--ghost" href="${link("/support/")}">${esc(t.common.getSupport)}</a>
      </p>`
        : `      <p style="margin-top:22px; display:flex; gap:12px; flex-wrap:wrap; align-items:center">
        <span class="tag">${esc(t.common.comingSoon)}</span>
        <a class="btn btn--ghost" href="${link("/support/")}">${esc(t.common.getSupport)}</a>
      </p>`;
      return `${ctx.pageHead(esc(app.name), `      <p class="lede">${esc(a.lede)}</p>\n${cta}`)}

    <section class="section">
      <div class="wrap">
        <div class="cols">
${a.features.map((f) => `          <div class="card">
            <h3>${esc(f.title)}</h3>
            <p class="muted">${esc(f.body)}</p>
          </div>`).join("\n")}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <ul class="doc-list">
          <li><span>${esc(t.common.privacyPolicy)}</span> <a href="${link(`/${app.slug}/privacy/`)}">${esc(t.common.read)}</a></li>
          <li><span>${esc(t.common.termsOfService)}</span> <a href="${link(`/${app.slug}/terms/`)}">${esc(t.common.read)}</a></li>
          <li><span>${esc(t.chrome.support)}</span> ${mailto(SUPPORT_EMAIL)}</li>
        </ul>
      </div>
    </section>`;
    },
  })),

  ...APPS.flatMap((app) =>
    ["privacy", "terms"].map((doc) => ({
      id: `${app.slug}-${doc}`,
      path: `/${app.slug}/${doc}/`,
      legal: { app: app.slug, appName: app.name, doc, lede: doc === "privacy" },
      description: (t) => t.legal[app.slug][`${doc}Description`],
      crumbs: (t) => [[t.chrome.apps, "/#apps"], [app.name, `/${app.slug}/`], [t.chrome[doc]]],
    }))
  ),

  {
    id: "not-found",
    path: "/404.html",
    file: "404.html",
    rootRelative: true,
    bare: true,
    noindex: true,
    title: (t) => t.notFound.title,
    render: ({ t, esc, fmt }) => `    <div class="wrap page-head">
      <p class="eyebrow">${esc(t.notFound.eyebrow)}</p>
      <h1>${esc(t.notFound.headline)}</h1>
      <p class="lede">${fmt(t.notFound.body, {
        home: `<a href="/">${esc(t.notFound.homeLink)}</a>`,
        support: `<a href="/support/">${esc(t.notFound.supportLink)}</a>`,
      })}</p>
    </div>`,
  },
];

module.exports = { pages, APPS };
