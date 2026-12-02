import { chromium, Request, Response } from 'playwright';
import { writeFileSync, existsSync, unlinkSync } from 'fs';

const START_URL = 'https://staging.blubloodtickets.com/dashboard';
const SIGNAL = '/tmp/inspect_capture';
const OUT = '/tmp/blublood_inspect';

(async () => {
  if (existsSync(SIGNAL)) unlinkSync(SIGNAL);

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const reqs: { method: string; url: string; type: string; status?: number; contentType?: string }[] = [];
  page.on('request', (r: Request) => {
    reqs.push({ method: r.method(), url: r.url(), type: r.resourceType() });
  });
  page.on('response', async (r: Response) => {
    const req = reqs.find((x) => x.url === r.url() && x.status === undefined);
    if (req) {
      req.status = r.status();
      req.contentType = r.headers()['content-type'];
    }
  });

  console.log('opening', START_URL);
  await page.goto(START_URL, { waitUntil: 'domcontentloaded' });

  console.log('\n=== waiting for signal file', SIGNAL, '===');
  console.log('log in, navigate to the target page. capture triggers when the file appears.');
  while (!existsSync(SIGNAL)) {
    await new Promise((r) => setTimeout(r, 1000));
  }
  console.log('signal received, capturing...');

  const capturedUrl = page.url();
  const capturedTitle = await page.title();
  console.log('capturing', capturedUrl);

  const html = await page.content();
  writeFileSync(`${OUT}.html`, html);

  const structure = await page.evaluate(() => {
    const walk = (el: Element, depth = 0): any => {
      if (depth > 6) return null;
      const tag = el.tagName.toLowerCase();
      const id = el.id ? `#${el.id}` : '';
      const cls = el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}` : '';
      const data = Array.from(el.attributes).filter(a => a.name.startsWith('data-')).map(a => `[${a.name}="${a.value.slice(0, 40)}"]`).join('');
      const text = (el.childNodes.length === 1 && el.firstChild?.nodeType === 3) ? ` "${el.textContent?.trim().slice(0, 60)}"` : '';
      const children = Array.from(el.children).slice(0, 40).map((c) => walk(c, depth + 1)).filter(Boolean);
      return { sel: `${tag}${id}${cls}${data}${text}`, children };
    };
    const main = document.querySelector('main, .content, .main, #content, .tab-content') || document.body;
    return walk(main);
  });
  writeFileSync(`${OUT}.structure.json`, JSON.stringify(structure, null, 2));

  const tabs = await page.evaluate(() => {
    const nodes = document.querySelectorAll('a, button, [role="tab"], .nav-link, .tab');
    return Array.from(nodes).slice(0, 200).map((n) => ({
      tag: n.tagName.toLowerCase(),
      text: n.textContent?.trim().slice(0, 60) || '',
      href: (n as HTMLAnchorElement).href || '',
      classes: (n.className && typeof n.className === 'string') ? n.className : '',
      id: n.id || '',
    })).filter((n) => n.text.length > 0);
  });
  writeFileSync(`${OUT}.tabs.json`, JSON.stringify(tabs, null, 2));

  const scripts = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('script[src]')).map((s) => (s as HTMLScriptElement).src);
  });

  const globals = await page.evaluate(() => {
    return {
      hasJquery: typeof (window as any).jQuery !== 'undefined',
      hasApp: typeof (window as any).app !== 'undefined',
      appKeys: (window as any).app ? Object.keys((window as any).app) : [],
      hasChart: typeof (window as any).Chart !== 'undefined',
      hasDataTables: typeof (window as any).$?.fn?.DataTable !== 'undefined',
    };
  });

  writeFileSync(`${OUT}.meta.json`, JSON.stringify({ url: capturedUrl, title: capturedTitle, scripts, globals }, null, 2));
  writeFileSync(`${OUT}.network.json`, JSON.stringify(reqs, null, 2));

  await page.screenshot({ path: `${OUT}.png`, fullPage: true });

  console.log('\ndumped:');
  console.log(' ', `${OUT}.html`);
  console.log(' ', `${OUT}.structure.json`);
  console.log(' ', `${OUT}.tabs.json`);
  console.log(' ', `${OUT}.meta.json`);
  console.log(' ', `${OUT}.network.json`);
  console.log(' ', `${OUT}.png`);

  unlinkSync(SIGNAL);
  await browser.close();
})();
