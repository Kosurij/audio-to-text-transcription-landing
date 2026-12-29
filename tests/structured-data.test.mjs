import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import test from 'node:test';

const origin = 'https://audio-to-text-transcription.com';
const readPage = async (path = '') => {
  const html = await readFile(new URL(`../dist/${path ? path + '/' : ''}index.html`, import.meta.url), 'utf8');
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match);
  assert.ok(html.indexOf(match[0]) < html.indexOf('</head>'));
  return { html, graph: JSON.parse(match[1])['@graph'] };
};
const text = (value) => value.replace(/<[^>]+>/g, '').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

test('inner pages describe their own content instead of repeating the landing page schemas', async () => {
  for (const path of ['legal/privacy', 'legal/terms', 'legal/refund', 'company/about', 'company/contact']) {
    const { html, graph } = await readPage(path);
    assert.ok(!graph.some(x => ['SoftwareApplication', 'FAQPage', 'HowTo'].includes(x['@type'])), path);
    const page = graph.find(x => ['WebPage', 'ContactPage'].includes(x['@type']));
    assert.equal(page.url, `${origin}/${path}/`);
    assert.equal(page['@type'], path === 'company/contact' ? 'ContactPage' : 'WebPage');
    assert.ok(html.includes(`<link rel="canonical" href="${page.url}">`));
    const crumbs = graph.find(x => x['@type'] === 'BreadcrumbList').itemListElement;
    assert.equal(crumbs.at(-1).item, page.url);
  }
});

test('section indexes link to their pages and match visible and structured breadcrumbs', async () => {
  const sections = {
    legal: ['privacy', 'terms', 'refund'],
    company: ['about', 'contact'],
    tools: ['video-to-text', 'voice-memos-to-text', 'instagram-transcript', 'mp4-to-text', 'tiktok-transcript', 'speech-to-text', 'podcast-transcript', 'youtube-video-transcript'],
  };
  const { html: home } = await readPage();
  const footer = home.match(/<footer\b[\s\S]*?<\/footer>/)[0];
  const toolLinks = [...footer.matchAll(/href="(\/tools\/[^"]+\/)"/g)].map(match => match[1]);
  assert.equal(toolLinks[toolLinks.indexOf('/tools/mp4-to-text/') + 1], '/tools/youtube-video-transcript/');
  const sitemap = await readFile(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');

  for (const [section, paths] of Object.entries(sections)) {
    const sectionHref = `/${section}/`;
    const { html: index } = await readPage(section);
    const main = index.match(/<main\b[\s\S]*?<\/main>/)[0];
    assert.ok(!footer.includes(`href="${sectionHref}"`));
    assert.ok(sitemap.includes(`<loc>${origin}${sectionHref}</loc>`));
    assert.match(index, /<meta name="robots" content="index, follow">/);

    for (const path of [section, ...paths.map(path => `${section}/${path}`)]) {
      const href = `/${path}/`;
      const isIndex = path === section;
      const { html, graph } = await readPage(path);
      const breadcrumb = html.match(/<nav\b[^>]*aria-label="Breadcrumb"[^>]*>[\s\S]*?<\/nav>/)?.[0];
      assert.ok(breadcrumb, path);
      const crumbUrls = [...breadcrumb.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
      assert.deepEqual(crumbUrls, isIndex ? ['/'] : ['/', sectionHref]);
      const crumbs = graph.find(x => x['@type'] === 'BreadcrumbList').itemListElement;
      assert.deepEqual(crumbs.map(crumb => crumb.item), [...crumbUrls, href].map(url => `${origin}${url}`));
      assert.ok(text(breadcrumb).endsWith(crumbs.at(-1).name), path);
      assert.ok(sitemap.includes(`<loc>${origin}${href}</loc>`));
      if (!isIndex) {
        assert.ok(main.includes(`href="${href}"`));
        assert.ok(footer.includes(`href="${href}"`));
      }
    }
  }
});

test('all tools in the sitemap are crawlable and share a canonical URL across metadata and llms.txt', async () => {
  const sitemap = await readFile(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');
  const llms = await readFile(new URL('../dist/llms.txt', import.meta.url), 'utf8');
  const robots = await readFile(new URL('../dist/robots.txt', import.meta.url), 'utf8');
  assert.ok(robots.includes('Sitemap: ' + origin + '/sitemap.xml'));
  assert.doesNotMatch(robots, /^Disallow:\s*\/(?:tools(?:\/.*)?)?\s*$/im);
  const paths = [...sitemap.matchAll(/<loc>[^<]+\/(tools\/[\w-]+)\/<\/loc>/g)].map(match => match[1]);
  assert.ok(paths.includes('tools/tiktok-transcript'));
  for (const path of paths) {
    const url = `${origin}/${path}/`;
    const { html, graph } = await readPage(path);
    const head = html.split('</head>')[0];
    assert.ok(head.includes(`<link rel="canonical" href="${url}">`), path);
    assert.ok(head.includes(`<meta property="og:url" content="${url}">`), path);
    assert.ok(head.includes('<meta name="robots" content="index, follow">'), path);
    const app = graph.find(x => x['@type'] === 'WebApplication');
    assert.equal(app.url, url);
    assert.equal(graph.find(x => x['@type'] === 'WebPage').mainEntity['@id'], app['@id']);
    assert.ok(llms.includes(`](${url})`), path);
  }
});

test('YouTube and related guides link to each other in the article body', async () => {
  const path = '/tools/youtube-video-transcript/';
  const { html } = await readPage('tools/youtube-video-transcript');
  for (const slug of ['video-to-text', 'mp4-to-text', 'tiktok-transcript']) {
    const related = await readPage('tools/' + slug);
    assert.ok(related.html.split('<article')[1].split('</article>')[0].includes(`href="${path}"`));
    const anchor = slug === 'tiktok-transcript' ? '#video-link' : '';
    assert.ok(html.split('<article')[1].split('</article>')[0].includes(`href="/tools/${slug}/${anchor}"`));
  }
});

test('Video to Text connects its canonical page, web app, and social preview', async () => {
  const { html, graph } = await readPage('tools/video-to-text');
  const url = `${origin}/tools/video-to-text/`;
  const head = html.slice(0, html.indexOf('</head>'));
  const page = graph.find(x => x['@type'] === 'WebPage');
  const app = graph.find(x => x['@type'] === 'WebApplication');
  const org = graph.find(x => x['@type'] === 'Organization');
  const breadcrumbs = graph.find(x => x['@type'] === 'BreadcrumbList');

  assert.ok(app);
  assert.ok(head.includes(`<link rel="canonical" href="${url}">`));
  assert.ok(head.includes(`<meta property="og:url" content="${url}">`));
  assert.match(head, /<meta name="robots" content="index, follow">/);
  assert.ok(head.includes(`<meta name="description" content="${app.description}">`));
  assert.match(app.description, /500 MB, or MPEG up to 100 MB/);
  assert.equal(page.url, url);
  assert.equal(app.url, url);
  assert.equal(page.mainEntity['@id'], app['@id']);
  assert.equal(app.publisher['@id'], org['@id']);
  assert.equal(app.offers.price, 0);
  assert.equal(app.aggregateRating, undefined);
  assert.equal(page.breadcrumb['@id'], breadcrumbs['@id']);
  assert.deepEqual(breadcrumbs.itemListElement.map(x => x.item), [`${origin}/`, `${origin}/tools/`, url]);

  const image = new URL('/og-video-to-text.jpg', origin);
  assert.ok(head.includes(`<meta property="og:image" content="${image.href}">`));
  assert.ok(head.includes(`<meta name="twitter:image" content="${image.href}">`));
  assert.match(head, /<meta property="og:image:width" content="1200">/);
  assert.match(head, /<meta property="og:image:height" content="630">/);
  await access(new URL(`../dist${image.pathname}`, import.meta.url));
});

test('FAQ structured data exactly matches the rendered questions and answers', async () => {
  const { html, graph } = await readPage();
  const faq = graph.find(x => x['@type'] === 'FAQPage');
  const questions = [...html.matchAll(/<summary[^>]*class="faq-question"[^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/g)].map(m => text(m[1]));
  const answers = [...html.matchAll(/<div[^>]*class="faq-answer"[^>]*>\s*<p[^>]*>([\s\S]*?)<\/p>/g)].map(m => text(m[1]));
  assert.ok(questions.length > 0);
  assert.deepEqual(faq.mainEntity.map(x => x.name), questions);
  assert.deepEqual(faq.mainEntity.map(x => x.acceptedAnswer.text), answers);
});

test('entity graph uses a real logo and does not invent ownership or search features', async () => {
  const { graph } = await readPage();
  const org = graph.find(x => x['@type'] === 'Organization');
  const site = graph.find(x => x['@type'] === 'WebSite');
  const app = graph.find(x => x['@type'] === 'SoftwareApplication');
  assert.equal(org.name, 'Kobaltstack LLC');
  assert.equal(org.founder, undefined);
  assert.equal(org.sameAs, undefined);
  assert.equal(site.publisher['@id'], org['@id']);
  assert.ok(site['@id']);
  assert.equal(site.potentialAction, undefined);
  assert.equal(app.browserRequirements, undefined);
  assert.equal(app.operatingSystem, undefined);
  assert.equal(app.softwareVersion, undefined);
  assert.equal(app.datePublished, undefined);
  assert.ok(app.sameAs.length >= 3);
  await access(new URL(`../dist${new URL(org.logo.url).pathname}`, import.meta.url));
  assert.doesNotMatch(JSON.stringify(graph), /no data collection|we don't store or share your data|Offline Functionality|above 95%/);
});

test('live transcription and cloud sync match the paid cards, extension markup and guides in all languages', async () => {
  const llms = await readFile(new URL('../dist/llms.txt', import.meta.url), 'utf8');
  for (const locale of ['en', 'ru', 'de', 'fr', 'es', 'pt', 'ja', 'ko']) {
    const root = locale === 'en' ? '' : locale;
    const prefix = root && root + '/';
    const { html, graph } = await readPage(root);
    const { home, steps, faqs } = JSON.parse(await readFile(new URL(`../src/i18n/${locale}/copy.json`, import.meta.url), 'utf8'));
    const ui = JSON.parse(await readFile(new URL(`../src/i18n/${locale}/ui.json`, import.meta.url), 'utf8'));
    const node = type => graph.find(item => item['@type'] === type);
    const app = node('SoftwareApplication');
    const features = html.split('id="features"')[1].split('</section>')[0];
    for (const [id, label, description] of [
      ['live-transcription', home.live, home.liveText],
      ['cloud-sync', home.cloudSync, home.cloudText],
    ]) {
      assert.ok(label && app.featureList.includes(label), locale + ' ' + id);
      assert.ok(!JSON.stringify(node('WebApplication')).includes(label), locale);
      assert.ok(features.includes(`id="${id}"`) && text(features).includes(description), locale);
      assert.ok(llms.includes(`${label} (Basic, Pro, Max) — ${description}`), locale);
    }
    assert.ok(llms.includes(home.liveRate), locale);
    assert.ok(html.includes(`href="/${prefix}legal/privacy/#cloud-history"`), locale);
    const cards = [...html.matchAll(/<article class="pricing-card"[^>]*>(.*?)<\/article>/gs)];
    assert.equal(cards.length, 4, locale);
    for (const [, card] of cards) {
      const plan = card.match(/class="plan-name"[^>]*>(\w+)/)[1];
      const benefits = [...card.matchAll(/<li\b[^>]*>(.*?)<\/li>/gs)].map(m => text(m[1]).replace(/^✓\s*/, ''));
      if (plan === 'Free') {
        assert.ok(!card.includes(home.live) && !card.includes(home.cloudSync), locale);
        assert.deepEqual(benefits, ui.freeBenefits, locale);
      } else {
        const expected = [home.live, home.cloudSync, ...ui.paidBenefits];
        if (plan !== 'Basic') expected.push(ui.highAccuracyBenefit);
        assert.deepEqual(benefits, expected, locale + ' ' + plan);
      }
    }
    for (const offer of app.offers) {
      const description = offer.name === 'Free' ? undefined : `${home.liveRate} ${home.cloudText}`;
      assert.equal(offer.description, description, locale + ' ' + offer.name);
    }
    const liveFaq = faqs.find(item => item.answer.includes('{liveRate}'));
    const answer = node('FAQPage').mainEntity.find(item => item.name === liveFaq.question).acceptedAnswer.text;
    assert.ok(answer.includes(home.liveRate) && html.split('id="faq"')[1].includes(answer), locale);
    assert.match(answer, /Basic.*Pro.*Max/);
    assert.ok(!answer.includes('Free'), locale);
    const faqText = text(html.split('id="faq"')[1]);
    const answers = node('FAQPage').mainEntity.map(item => item.acceptedAnswer.text);
    for (const pattern of [/Basic.*Pro.*Max.*Chrome.*10/, /90.*→/]) {
      const cloudAnswer = answers.find(value => pattern.test(value));
      assert.ok(cloudAnswer && faqText.includes(cloudAnswer), locale + ' ' + pattern);
    }
    const demo = await readPage(prefix + 'demo');
    for (const index of [1, 2]) {
      assert.equal(node('HowTo').step[index].text, steps[index].description);
      assert.ok(text(demo.html).includes(steps[index].description), locale);
    }
    for (const path of ['company/about', 'tools/speech-to-text']) {
      assert.ok((await readPage(prefix + path)).html.includes(`href="/${prefix}#live-transcription"`), locale + ' ' + path);
    }
    for (const path of ['company/about', 'tools/video-to-text']) {
      assert.ok((await readPage(prefix + path)).html.includes(`href="/${prefix}#cloud-sync"`), locale + ' ' + path);
    }
  }
});

test('store testimonials remain visible without imported review rich-result markup', async () => {
  const { html, graph } = await readPage();
  const app = graph.find(x => x['@type'] === 'SoftwareApplication');
  assert.equal(app.aggregateRating, undefined);
  assert.equal(app.review, undefined);
  const body = html.slice(html.indexOf('<body'));
  assert.match(text(body), /★\s*[1-5](?:\.\d+)?\s*Chrome Store · [1-9]\d* ratings/);
  assert.match(text(body), /Robert Edge/);
});

test('guide images have a usable source before the theme script runs', async () => {
  for (const path of ['', 'tools/video-to-text', 'tools/voice-memos-to-text']) {
    const { html } = await readPage(path);
    const images = html.match(/<img\b[^>]*\bdata-light-src="[^"]+"[^>]*>/g);
    assert.ok(images?.length, path);
    for (const tag of images) {
      const src = tag.match(/\ssrc="([^"]+)"/)?.[1];
      assert.equal(src, tag.match(/data-light-src="([^"]+)"/)[1], path);
      assert.ok(src.startsWith('/'), src);
      await access(new URL('../dist' + src, import.meta.url));
    }
  }
});

test('published guides link to related tools and existing sections inside the article', async () => {
  for (const slug of ['video-to-text', 'voice-memos-to-text', 'speech-to-text', 'mp4-to-text', 'instagram-transcript', 'tiktok-transcript', 'podcast-transcript', 'youtube-video-transcript']) {
    const { html } = await readPage('tools/' + slug);
    const article = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/)[1];
    const links = [...article.matchAll(/<a\b[^>]*href="(\/tools\/[^"]+|#[^"]+)"/g)];
    assert.ok(links.some(([, href]) => href.startsWith('/tools/') && !href.startsWith('/tools/' + slug + '/')), slug);
    for (const [, href] of links) {
      const [path, anchor] = href.split('#');
      const target = path ? (await readPage(path.slice(1, -1))).html : html;
      if (anchor) assert.ok(target.includes('id="' + anchor + '"'), href);
    }
  }
});

test('Speech to Text ships an English microphone tool and four illustrated steps', async () => {
  const { html, graph } = await readPage('tools/speech-to-text');
  const app = graph.find(node => node['@type'] === 'WebApplication');
  assert.equal(app.name, 'Speech to Text');
  assert.equal(app.url, origin + '/tools/speech-to-text/');
  assert.match(app.browserRequirements, /microphone/);
  assert.ok(html.includes(`<link rel="canonical" href="${app.url}">`));
  assert.match(html, /<meta name="robots" content="index, follow">/);
  assert.ok(html.includes(`<meta property="og:image" content="${app.image}">`));
  await access(new URL('../dist' + new URL(app.image).pathname, import.meta.url));
  assert.ok((await readFile(new URL('../dist/llms.txt', import.meta.url), 'utf8')).includes(app.url));
  const { html: home } = await readPage();
  assert.ok(home.split('<footer')[0].includes('href="/tools/speech-to-text/"'));
  const main = html.match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.match(main, /Start recording[\s\S]+<h1\b/);
  assert.doesNotMatch(main, /type="file"|[а-яё]/i);
  const article = main.match(/<article\b[^>]*id="speech-instructions"[\s\S]*?<\/article>/)[0];
  assert.match(article, /<blockquote>/);
  assert.match(article, /<ul>/);
  const headings = [...article.matchAll(/<h2[^>]*id="([^"]+)"/g)];
  assert.equal(headings.length, 5);
  for (const [, id] of headings) assert.ok(main.includes(`href="#${id}"`));
  const figures = [...article.matchAll(/<figure\b[^>]*>([\s\S]*?)<\/figure>/g)];
  assert.equal(figures.length, 4);
  for (const [, figure] of figures) {
    assert.match(figure, /<figcaption>[^<]+<\/figcaption>/);
    assert.equal(figure.match(/alt="[^"]+"/g)?.length, 2);
    const shots = [...figure.matchAll(/data-(?:light|dark)-src="(\/speech-to-text-guide\/[^"]+)"/g)];
    assert.equal(new Set(shots.map(([, path]) => path)).size, 4);
    for (const [, path] of shots) await access(new URL('../dist' + path, import.meta.url));
  }
});

test('Voice Memos to Text has a discoverable audio tool and linked device instructions', async () => {
  const path = 'tools/voice-memos-to-text';
  const url = `${origin}/${path}/`;
  const { html, graph } = await readPage(path);
  const app = graph.find(item => item['@type'] === 'WebApplication');
  assert.equal(app.name, 'Voice Memos to Text');
  assert.equal(app.url, url);
  assert.equal(graph.find(item => item['@type'] === 'WebPage').mainEntity['@id'], app['@id']);
  assert.ok(html.includes(`<link rel="canonical" href="${url}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${url}">`));
  assert.equal(html.match(/<h1\b/g)?.length, 1);
  const accept = html.match(/type="file"[^>]*accept="([^"]+)"/)[1].split(',');
  for (const ext of ['.m4a', '.mp3', '.wav']) assert.ok(accept.includes(ext));
  for (const ext of ['.mp4', '.mov', '.m4v', '.mpeg', '.webm']) assert.ok(!accept.includes(ext));
  assert.ok(html.indexOf('type="file"') < html.indexOf('<h1'));
  for (const device of ['iPhone', 'Android', 'Mac']) {
    const heading = [...html.matchAll(/<h2[^>]*id="([^"]+)"[^>]*>([^<]+)<\/h2>/g)].find(m => m[2].includes(device));
    assert.ok(heading && html.includes(`href="#${heading[1]}"`), device);
  }
  const { html: home } = await readPage();
  assert.ok(home.split('<footer')[0].includes(`href="/${path}/"`));
  assert.ok((await readFile(new URL('../dist/llms.txt', import.meta.url), 'utf8')).includes(url));
});

test('voice memo social card and themed screenshots ship with the page', async () => {
  const { html, graph } = await readPage('tools/voice-memos-to-text');
  const image = graph.find(node => node['@type'] === 'WebApplication').image;
  assert.ok(html.includes(`<meta property="og:image" content="${image}">`));
  assert.ok(html.includes(`<meta name="twitter:image" content="${image}">`));
  await access(new URL('../dist' + new URL(image).pathname, import.meta.url));
  const shots = [...html.matchAll(/data-(?:light|dark)-src="(\/voice-memos-guide\/[^"]+)"/g)];
  assert.equal(new Set(shots.map(([, path]) => path)).size, 12);
  for (const [, path] of shots) await access(new URL('../dist' + path, import.meta.url));
  const examples = [...html.matchAll(/<figure class="device-shot">([\s\S]*?)<\/figure>/g)];
  assert.equal(examples.length, 8);
  const deviceImages = new Set();
  for (const [, figure] of examples) {
    const path = figure.match(/<img[^>]+src="(\/voice-memos-guide\/[^"]+)"/)?.[1];
    assert.ok(path);
    deviceImages.add(path);
    assert.match(figure, /alt="[^"]+"/);
    await access(new URL('../dist' + path, import.meta.url));
    assert.doesNotMatch(figure, /<a\b/);
  }
  assert.equal(deviceImages.size, examples.length);
});

test('video transcript guides include the search steps, themed media and a consistent public URL', async () => {
  const sitemap = await readFile(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');
  for (const slug of ['instagram-transcript','tiktok-transcript','mp4-to-text']) {
    const { html, graph } = await readPage('tools/' + slug);
    const app = graph.find(node => node['@type'] === 'WebApplication');
    assert.equal(app.url, origin + '/tools/' + slug + '/');
    assert.ok(html.includes('<link rel="canonical" href="' + app.url + '">'));
    assert.equal(app.image, origin + '/og-' + slug + '.jpg');
    await access(new URL('../dist/og-' + slug + '.jpg', import.meta.url));
    const article = html.match(/<article\b[^>]*id="video-instructions"[^>]*>([\s\S]*?)<\/article>/)[1];
    assert.match(article, /Copy sentence/);
    assert.match(article, /Find in transcript/);
    assert.doesNotMatch(article, /[а-яё]/i);
    assert.match(article, /<ul>/);
    const lesson = slug === 'tiktok-transcript';
    assert.equal(article.match(/<h2\b/g)?.length, lesson ? 5 : 3);
    const figures = [...article.matchAll(/<figure\b[^>]*>([\s\S]*?)<\/figure>/g)];
    assert.equal(figures.length, lesson ? 5 : slug === 'mp4-to-text' ? 3 : 4);
    if (lesson) {
      assert.match(article, /www\.tiktok\.com\/@bbclearningenglish\/video\/7710201268802719008/);
      assert.match(article, /Copy all text/);
      assert.match(article, /Copy quote/);
      assert.ok(article.indexOf('TikTok video link') < article.indexOf('Video file'));
      assert.doesNotMatch(article, /pancakes|blueberries|flour/i);
      for (const [i, name] of ['lesson','copy'].entries()) {
        const path = '/tiktok-transcript-guide/' + name + '.webp';
        assert.ok(figures[i][1].includes('src="' + path + '"'));
        assert.ok(sitemap.includes(origin+path));
        await access(new URL('../dist' + path, import.meta.url));
      }
    }
    for (const [index, [, figure]] of figures.entries()) {
      assert.match(figure, /<figcaption>[^<]+<\/figcaption>/);
      if (lesson && index < 2) continue;
      const urls = [...figure.matchAll(/data-(?:light|dark)-src="([^"]+)"/g)].map(m=>m[1]);
      assert.equal(new Set(urls).size, 4);
      assert.ok(sitemap.includes(origin+urls[0]));
      for (const path of urls) await access(new URL('../dist' + path, import.meta.url));
    }
  }
});

test('all tools link to Quick instructions without renaming existing anchors', async () => {
  for (const [slug,anchor] of Object.entries({
    'mp4-to-text':'mp4-to-text', 'instagram-transcript':'video-file',
    'tiktok-transcript':'saved-video', 'speech-to-text':'record-a-message',
    'voice-memos-to-text':'quick-instructions', 'video-to-text':'quick-instructions',
    'podcast-transcript':'find-a-quote', 'youtube-video-transcript':'quick-instructions'
  })) {
    const { html } = await readPage('tools/' + slug);
    assert.ok(html.includes('id="' + anchor + '">Quick instructions</h2>'), slug);
    assert.match(html,new RegExp('href="#' + anchor + '"[^>]*>Quick instructions</a>'));
  }
});

test('YouTube and podcast tools ship their caption search guides', async () => {
  for (const [slug,images] of [
    ['video-to-text',['youtube-link']],
    ['youtube-video-transcript',['link','result','file']],
    ['podcast-transcript',['lookup','episode','result']]
  ]) {
    const { html } = await readPage('tools/' + slug);
    assert.ok(html.includes(slug === 'podcast-transcript' ? 'Podcast link' : 'YouTube link'));
    for (const image of images) {
      for (const theme of ['', '.dark', '.mobile', '.mobile.dark']) {
        const path = '/' + slug + '-guide/' + image + theme + '.webp';
        assert.ok(html.includes(path));
        await access(new URL('../dist' + path, import.meta.url));
      }
    }
  }
});

test('all homepages pair the English recording with its original, unedited transcript', async () => {
  for (const locale of ['', 'de', 'es', 'fr', 'ja', 'ko', 'pt', 'ru']) {
    const { html, graph } = await readPage(locale);
    const { audio } = graph.find(node => node['@type'] === 'WebPage');
    assert.equal(audio['@type'], 'AudioObject');
    assert.equal(audio.inLanguage, 'en');
    assert.equal(audio.encodingFormat, 'audio/mpeg');
    const src = html.match(/<audio\b[^>]*src="([^"]+)"/)[1];
    await access(new URL('../dist' + src, import.meta.url));
    assert.equal(audio.contentUrl, origin + src);
    const quote = html.match(/<blockquote\b[^>]*id="sample-transcript"[^>]*>(.*?)<\/blockquote>/s)[1];
    assert.equal(audio.transcript, text(quote));
    assert.ok(audio.transcript.includes('4.30 this afternoon'));
    assert.ok(html.includes('4:30 p.m.'));
  }
});

test('the two video pilots show file limits and a reproducible MP4 example in static HTML', async () => {
  for (const [path, quota, action] of [
    ['tools/mp4-to-text', /60 minutes.*24 hours/, 'click Transcribe'],
    ['de/tools/video-to-text', /24 Stunden.*60 Minuten/, 'klicke auf „Transkribieren“'],
  ]) {
    const { html } = await readPage(path);
    const form = text(html.split('id="try-transcription"')[1].split('</section>')[0]);
    assert.match(form, /MP4, MOV, WebM, M4V .*500 MB.*MPEG .*100 MB/);
    assert.match(form, quota);
    const article = html.split('<article')[1].split('</article>')[0];
    assert.ok(article.split('</p>')[0].includes(action));
    assert.match(article, /href="\/demo-guide\/slides-review.mp4" download/);
    assert.match(text(article), /Please send the revised slides by 4.30 this afternoon. We'll review them together on Friday./);
    if (path.startsWith('de/')) assert.match(article, /Untertitel.*keine Transkriptionsminuten/);
  }
  await access(new URL('../dist/demo-guide/slides-review.mp4', import.meta.url));
  for (const path of ['tools/video-to-text','de/tools/mp4-to-text','fr/tools/video-to-text','tools/podcast-transcript']) {
    assert.ok(!(await readPage(path)).html.includes('/demo-guide/slides-review.mp4'), path);
  }
});
