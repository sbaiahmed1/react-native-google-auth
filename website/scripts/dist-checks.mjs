// The checks check-dist.mjs runs on each built page. Each check returns a list of problems, empty when the page passes.
export const BASE = '/react-native-google-auth/';
const SITE = `https://sbaiahmed1.github.io${BASE}`;

const BANNED = /[\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u00B7]|&(?:middot|mdash|ndash|lsquo|rsquo|ldquo|rdquo|hellip);/g;

function bannedCharacters(/** @type {string} */ text) {
  return [...text.matchAll(BANNED)].map((m) => `found ${JSON.stringify(m[0])}`);
}

/**
 * Every start tag of the given name, with its attributes: names lowercased, a bare attribute as ''.
 * @returns {{ name: string, attrs: Record<string, string> }[]}
 */
export function tags(/** @type {string} */ html, name = '[a-z][a-z0-9-]*') {
  return [...html.matchAll(new RegExp(`<(${name})\\b((?:[^>"']|"[^"]*"|'[^']*')*)>`, 'gi'))].map((m) => {
    /** @type {Record<string, string>} */
    const attrs = {};
    for (const a of (m[2] ?? '').matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
      attrs[(a[1] ?? '').toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? '';
    }
    return { name: (m[1] ?? '').toLowerCase(), attrs };
  });
}

const URL_ATTRS = new Set(['href', 'src', 'poster', 'action', 'srcset', 'imagesrcset']);

/** Root-relative URLs in link, source and data attributes that miss the base path. */
export function barePaths(/** @type {string} */ html) {
  const issues = [];
  for (const { attrs } of tags(html)) {
    for (const [name, value] of Object.entries(attrs)) {
      if (!URL_ATTRS.has(name) && !name.startsWith('data-')) continue;
      const urls = name.endsWith('srcset') ? value.split(',').map((c) => c.trim().split(/\s+/)[0] ?? '') : [value];
      for (const url of urls) {
        if (url.startsWith('/') && !url.startsWith('//') && !url.startsWith(BASE)) issues.push(`bare path ${name}="${url}"`);
      }
    }
  }
  return issues;
}

// The page outside <main>: head, header and footer.
export function chrome(html) {
  return html.replace(/<main\b[\s\S]*<\/main>/, ' ');
}

export function visibleText(html) {
  return html
    .replace(/<(script|style|pre|code)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ');
}

export const pageChecks = {
  'no dashes, curly quotes, ellipses or middle dots in the page chrome': (html) => bannedCharacters(visibleText(chrome(html))),
  'every root-relative link and source is under the base path': barePaths,
  'the theme is set by an inline script before any stylesheet': (html) => {
    const script = html.indexOf('dataset.theme');
    const sheet = html.search(/<link[^>]+rel="stylesheet"|<style/);
    return script !== -1 && (sheet === -1 || script < sheet)
      ? []
      : ['no theme script ahead of the styles'];
  },
  'search is configured under the base path': (html) =>
    /<pagefind-config\b[^>]*bundle-path="\/react-native-google-auth\/pagefind\/"[^>]*base-url="\/react-native-google-auth\/"/.test(html)
      ? []
      : ['no pagefind-config with the base path'],
  'a social image at a full address': (html) => {
    const metas = tags(html, 'meta').map((t) => t.attrs);
    return ['og:image', 'twitter:image']
      .filter((name) => !metas.some((m) => (m.property ?? m.name) === name && m.content === `${SITE}og.png`))
      .map((name) => `no ${name}`);
  },
  'no dark-only text classes in the page chrome': (html) =>
    /class="[^"]*\btext-white\b/.test(chrome(html)) ? ['text-white class'] : [],
};

// The landing page's <main>, checked once the new hero is in.
export function main(html) {
  return html.match(/<main\b[\s\S]*<\/main>/)?.[0] ?? '';
}

export const landingChecks = {
  'a main element': (html) => (main(html) ? [] : ['no <main>']),
  'one h1': (html) => ((html.match(/<h1\b/g) ?? []).length === 1 ? [] : ['not exactly one h1']),
  'no dashes, curly quotes, ellipses or middle dots in the landing': (html) => bannedCharacters(visibleText(main(html))),
  'two phone pictures with a description each': (html) => {
    const pictures = tags(main(html), 'img').filter((t) => (t.attrs.src ?? '').includes('/media/'));
    if (pictures.length !== 2) return [`${pictures.length} phone pictures`];
    return pictures.filter((t) => !(t.attrs.alt ?? '').trim()).map((t) => `no alt on ${t.attrs.src}`);
  },
  'no video in the landing': (html) => (tags(main(html), 'video').length ? ['found a video'] : []),
  'no emoji and no "only" claim in the landing': (html) => {
    const text = visibleText(main(html));
    return [
      ...[...text.matchAll(/\p{Extended_Pictographic}/gu)].map((m) => `emoji ${m[0]}`),
      ...(/\bthe only\b/i.test(text) ? ['says "the only"'] : []),
    ];
  },
  'links the migration guide': (html) =>
    main(html).includes('href="/react-native-google-auth/docs/migration"') ? [] : ['no link to /react-native-google-auth/docs/migration'],
  'a how-it-signs-in table with one row per platform': (html) => {
    const table = main(html).match(/<table\b[^>]*data-table="how-it-signs-in"[\s\S]*?<\/table>/)?.[0];
    if (!table) return ['no how-it-signs-in table'];
    const rows = (table.match(/<tbody[\s\S]*<\/tbody>/)?.[0].match(/<tr\b/g) ?? []).length;
    return rows === 2 ? [] : [`${rows} rows`];
  },
  'a list of six features': (html) => {
    const list = main(html).match(/<ul\b[^>]*data-features[\s\S]*?<\/ul>/)?.[0] ?? '';
    const items = (list.match(/<li\b/g) ?? []).length;
    return items === 6 ? [] : [`${items} features`];
  },
};

export const COMPONENT_PAGES = ['google-auth-button'];

export function article(html) {
  return html.match(/<article\b[\s\S]*<\/article>/)?.[0] ?? '';
}

export const docsChecks = {
  'an article element': (html) => (article(html) ? [] : ['no <article>']),
  'platform pills on component pages': (html, slug) =>
    !COMPONENT_PAGES.includes(slug) || /data-pill=/.test(html) ? [] : ['no platform pills'],
  'no iframe in a docs page': (html) => (tags(html, 'iframe').length ? ['found an iframe'] : []),
  'every code block has a copy button': (html) => {
    const body = article(html);
    const blocks = (body.match(/<pre\b/g) ?? []).length;
    const buttons = (body.match(/data-copy-code/g) ?? []).length;
    return blocks === buttons ? [] : [`${blocks} code blocks, ${buttons} copy buttons`];
  },
  'every table in the article comes from a table component': (html) =>
    (article(html).match(/<table\b(?![^>]*data-table=)[^>]*>/g) ?? []).map((t) => `raw ${t.slice(0, 60)}`),
  'the sidebar groups guides before components': (html) => {
    const nav = html.match(/<nav\b[^>]*data-sidebar[\s\S]*?<\/nav>/)?.[0] ?? '';
    const issues = ['Get started', 'Guides', 'Components', 'Reference'].filter((g) => !nav.includes(`>${g}<`)).map((g) => `no ${g} group`);
    const guide = nav.indexOf('/docs/sign-in"');
    const component = nav.indexOf('/docs/google-auth-button"');
    if (guide === -1 || component === -1 || guide > component) issues.push('The sign-in guide is not before the components');
    return issues;
  },
  'no arrows in the page links': (html) =>
    /&larr;|&rarr;|←|→/.test(visibleText(html)) ? ['arrow in a link'] : [],
  'no dashes, curly quotes, ellipses or middle dots in the article': (html) => bannedCharacters(visibleText(article(html))),
  'no dark-only classes in the article': (html) =>
    /class="[^"]*\b(text-white|text-amber)/.test(article(html)) ? ['dark-only class'] : [],
  'a button that copies the Markdown of the page': (html, slug) =>
    tags(html, 'button').some((t) => t.attrs['data-copy-page'] === `${BASE}docs/${slug}.md`) ? [] : ['no Copy page button'],
  'an edit link to the page source': (html, slug) =>
    html.includes(`/edit/main/website/src/content/docs/${slug}.mdx"`) ? [] : ['no edit link'],
};

/** A Pagefind result URL is stored without the base, which the search UI adds from base-url. */
export function searchUrlIssues(/** @type {string} */ url) {
  if (url.startsWith(BASE)) return [`result ${url} already has the base, so the search UI would add it twice`];
  return url.startsWith('/docs/') ? [] : [`result ${url} is not under /docs/`];
}

/** Problems in llms.txt: a docs page it leaves out, or a link to a file the build doesn't have. */
export function llmsIssues(/** @type {string} */ text, /** @type {string[]} */ slugs, /** @type {(path: string) => boolean} */ exists) {
  const links = [...text.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1] ?? '').filter((url) => url.startsWith(SITE));
  return [
    ...slugs.filter((slug) => !links.includes(`${SITE}docs/${slug}.md`)).map((slug) => `no link to docs/${slug}.md`),
    ...links.filter((url) => !exists(url.slice(SITE.length))).map((url) => `broken link ${url}`),
  ];
}

/** Problems in the Markdown copy of a docs page. */
export function markdownIssues(/** @type {string} */ text) {
  const prose = text.replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[`~]*[ \t]*$/gm, '').replace(/`[^`\n]*`/g, '');
  return [
    ...(text.split('\n')[0]?.includes(`${SITE}llms.txt`) ? [] : ['the first line has no link to llms.txt']),
    ...[...prose.matchAll(/^import\s.*|<[A-Za-z][^>\n]*|\]\(\/[^)]*/gm)].map((m) => `left over: ${m[0]}`),
  ];
}

/**
 * Every problem the given checks find on one page.
 * @param {Record<string, (html: string, slug: string) => string[]>} checks
 * @param {string} html
 * @param {string} [slug]
 * @returns {string[]}
 */
export function run(checks, html, slug = '') {
  return Object.entries(checks).flatMap(([name, check]) => check(html, slug).map((issue) => `${name}: ${issue}`));
}
