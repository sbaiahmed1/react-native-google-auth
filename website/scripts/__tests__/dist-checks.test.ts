import { describe, expect, test } from 'vitest';

import { docsChecks, landingChecks, llmsIssues, markdownIssues, pageChecks, run, searchUrlIssues } from '../dist-checks.mjs';

const page = (head: string, body: string) => `<html><head>${head}</head><body>${body}</body></html>`;
const docs = (articleHtml: string) => page('', `<main><article>${articleHtml}</article></main>`);

describe('typography', () => {
  test('curly apostrophes, single quotes and ellipses in an article are problems', () => {
    const issues = run(docsChecks, docs('<p>It’s off by default ‘here’… and &rsquo;</p>'), 'sign-in');
    expect(issues.filter((i) => i.includes('found'))).toHaveLength(5);
  });

  test('curly apostrophes in the page chrome are problems', () => {
    expect(run(pageChecks, page('<title>Android’s sheet</title>', '<main></main>')).some((i) => i.includes('found'))).toBe(true);
  });

  test('straight quotes and code are fine', () => {
    const issues = run(docsChecks, docs("<p>It's off</p><pre><code>don’t</code></pre>"), 'sign-in');
    expect(issues.filter((i) => i.includes('found'))).toEqual([]);
  });
});

describe('base path', () => {
  const bare = (html: string) => run(pageChecks, page('', html)).filter((i) => i.includes('bare path'));

  test('posters, lazy iframe sources and picker data attributes need the base', () => {
    expect(bare('<video poster="/media/a.jpg"></video>')).toHaveLength(1);
    expect(bare('<iframe data-src="/example/page"></iframe>')).toHaveLength(1);
    expect(bare('<button data-ios-src="/media/a.mp4" data-ios-poster="/media/a.jpg" data-docs="/docs/sign-in/"></button>')).toHaveLength(3);
  });

  test('single-quoted links need the base too', () => {
    expect(bare("<a href='/docs/sign-in/'>x</a>")).toHaveLength(1);
  });

  test('paths under the base and protocol-relative URLs pass', () => {
    expect(bare('<video poster="/react-native-google-auth/media/a.jpg" data-src="/react-native-google-auth/x"></video><img src="//cdn.example.com/a.png">')).toEqual([]);
  });
});

describe('landing pictures', () => {
  const pictureIssues = (pictures: string) =>
    run(landingChecks, page('', `<main>${pictures}</main>`)).filter((i) => i.includes('phone pictures') || i.includes('no alt'));

  test('a picture without a description is a problem', () => {
    const bare = '<img src="/react-native-google-auth/media/a.jpg" alt="">';
    expect(pictureIssues(bare + bare)).toHaveLength(2);
  });

  test('two described phone pictures pass, and other images do not count', () => {
    const good = '<img src="/react-native-google-auth/media/a.jpg" alt="The example app.">';
    expect(pictureIssues(good + good + '<img src="/react-native-google-auth/favicon.svg" alt="">')).toEqual([]);
  });

  test('one picture is not enough', () => {
    expect(pictureIssues('<img src="/react-native-google-auth/media/a.jpg" alt="The example app.">')).toHaveLength(1);
  });
});

describe('missing regions', () => {
  test('a docs page without an article fails instead of passing empty', () => {
    expect(run(docsChecks, page('', '<main><p>x</p></main>'), 'sign-in').some((i) => i.includes('no <article>'))).toBe(true);
  });

  test('a landing without a main element fails', () => {
    expect(run(landingChecks, page('', '<div>x</div>')).some((i) => i.includes('no <main>'))).toBe(true);
  });
});

describe('searchUrlIssues', () => {
  test('a result stored as /docs/... passes, since the search UI adds the base', () => {
    expect(searchUrlIssues('/docs/sign-in-steps/')).toEqual([]);
  });

  test('a relative result or one that already has the base fails', () => {
    expect(searchUrlIssues('docs/sign-in-steps/')).not.toEqual([]);
    expect(searchUrlIssues('/react-native-google-auth/docs/sign-in-steps/')).not.toEqual([]);
  });
});

describe('files for AI agents', () => {
  const site = 'https://sbaiahmed1.github.io/react-native-google-auth';

  test('llms.txt links every page, and only files that exist', () => {
    const text = `- [A](${site}/docs/a.md): x\n- [Old](${site}/docs/old.md): y\n- [Code](https://github.com/x)`;
    expect(llmsIssues(text, ['a', 'b'], (path) => path === 'docs/a.md')).toEqual([
      'no link to docs/b.md',
      `broken link ${site}/docs/old.md`,
    ]);
  });

  test('a Markdown copy links llms.txt first and has no JSX, import or relative link', () => {
    const bad = "# A\n\nimport B from 'b';\n\n<PropsTable rows={rows} />\n\n[x](/react-native-google-auth/docs/b)";
    expect(markdownIssues(bad)).toHaveLength(4);
  });

  test('JSX in code is fine in a Markdown copy', () => {
    const good = `> [llms.txt](${site}/llms.txt)\n\nUse \`<View>\`.\n\n\`\`\`tsx\nimport A from 'a';\n<A />\n\`\`\`\n`;
    expect(markdownIssues(good)).toEqual([]);
  });

  test.each(['```', '~~~', '    ```'])('code after a %s fence is fine in a Markdown copy', (fence) => {
    const good = `> [llms.txt](${site}/llms.txt)\n\n${fence}tsx\nimport A from 'a';\n<A />\n${fence}\n`;
    expect(markdownIssues(good)).toEqual([]);
  });

  test('a docs page needs the button that copies its own Markdown', () => {
    const issues = (button: string) => run(docsChecks, docs(button), 'sign-in').filter((i) => i.includes('Copy page'));
    expect(issues('<button data-copy-page="/react-native-google-auth/docs/sign-in.md">Copy page</button>')).toEqual([]);
    expect(issues('<button data-copy-page="/react-native-google-auth/docs/other.md">Copy page</button>')).toHaveLength(1);
  });
});

test('a page without a full address for its social image is a problem', () => {
  const issues = (content: string) =>
    run(pageChecks, page(`<meta property="og:image" content="${content}"><meta name="twitter:image" content="${content}">`, '')).filter((i) =>
      i.includes(':image')
    );
  expect(issues('https://sbaiahmed1.github.io/react-native-google-auth/og.png')).toEqual([]);
  expect(issues('/react-native-google-auth/og.png')).toHaveLength(2);
});
