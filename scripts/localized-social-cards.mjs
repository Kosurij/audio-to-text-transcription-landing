// Run after npm run build. Render from local pages only, with no external requests.
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const origin = 'http://127.0.0.1:4351';
const dist = resolve('dist');
const logo = (await readFile('assets/logo.png')).toString('base64');
const examples = {
  'voice-memos-to-text': 'voice-memos-guide/copy-text',
  'speech-to-text': 'speech-to-text-guide/start',
  'video-to-text': 'video-to-text-guide/copy-transcript',
  'youtube-video-transcript': 'youtube-video-transcript-guide/result',
  'tiktok-transcript': 'tiktok-transcript-guide/result',
  'instagram-transcript': 'instagram-transcript-guide/result',
  'mp4-to-text': 'mp4-to-text-guide/result',
  'podcast-transcript': 'podcast-transcript-guide/result',
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light', reducedMotion: 'reduce' });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const path = resolve(dist, '.' + url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
    if (url.origin !== origin || !path.startsWith(dist + sep)) return route.abort();
    return route.fulfill({ path });
  });

  for (const lang of ['ru', 'de', 'fr', 'es', 'pt', 'ja', 'ko']) {
    const output = 'public/social/' + lang;
    await mkdir(output, { recursive: true });
    const meta = JSON.parse(await readFile('src/i18n/' + lang + '/meta.json', 'utf8'));
    await page.goto(origin + '/' + lang + '/');
    await page.locator('.hero-panel .sheet').waitFor();
    await page.addStyleTag({ content: `
      body { margin: 0; background: white; }
      .hero-container { width:1200px !important; max-width:none !important; padding:0 40px !important; gap:0 !important; height:630px !important; }
      .hero { padding:0 !important; background:white !important; }
      .hero-left { flex:0 0 42% !important; }
      .hero-title { font-size:54px !important; line-height:1.13 !important; text-align:left !important; }
      .hero-left > :not(.hero-title) { display:none !important; }
      .hero-left::before { content:'Audio To Text Transcription'; display:flex; align-items:center;
        padding-left:53px; height:42px; margin-bottom:28px; letter-spacing:-.7px;
        font:650 22px system-ui; background:url(data:image/png;base64,${logo}) left center/42px no-repeat; }
      .hero-right { flex:0 0 61% !important; margin-left:-3%; }
      .navbar, .hero-container::before, .hero::after, .hero::before { display:none !important; }
    ` });
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.hero').screenshot({ path: output + '/og-image-neutral.jpg', quality: 92 });

    for (const [slug, example] of Object.entries(examples)) {
      const [dir, name] = example.split('/');
      const image = (await readFile('public/' + dir + '/' + lang + '/' + name + '.webp')).toString('base64');
      await page.setContent(`<!doctype html><html lang="${lang}"><style>
        * { box-sizing:border-box }
        body { margin:0; padding:32px 64px 40px; color:#101a34; background:linear-gradient(115deg,#f1f7ff,#efebff);
          font-family:system-ui,sans-serif; height:630px; display:flex; flex-direction:column; gap:18px }
        header { display:flex; gap:14px; align-items:center; font-weight:650; font-size:23px; letter-spacing:-.55px }
        h1 { font-size:60px; font-weight:800; line-height:1.09; margin:0; letter-spacing:-.035em; text-wrap:balance }
        main { flex:1; position:relative; border-radius:24px; box-shadow:0 12px 30px #25477912; background:white }
        main img { position:absolute; inset:20px; width:calc(100% - 40px); height:calc(100% - 40px); object-fit:contain }
        </style>
        <header><img src="data:image/png;base64,${logo}" width="42">Audio To Text Transcription</header>
        <h1></h1><main><img src="data:image/webp;base64,${image}"></main></html>`);
      await page.locator('h1').evaluate((el, title) => {
        el.textContent = title;
        for (let size = 59; size >= 44 && el.offsetHeight > 70; size--) el.style.fontSize = size + 'px';
      }, meta[slug].heading);
      await page.locator('main img').evaluate(img => img.decode());
      await page.screenshot({ path: output + '/og-' + slug + '.jpg', quality: 92 });
    }
  }
} finally {
  await browser.close();
}
