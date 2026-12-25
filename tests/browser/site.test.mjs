// The production build (public/) in headless Chrome, served with the real static/_headers
// (CSP enforced), at phone and desktop width in dark and light. Run `hugo --minify` first,
// then `node --test "tests/browser/*.test.mjs"`. Needs Chrome (CHROME_PATH on Linux) and Node 22+.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const { launch, sleep } = createRequire(import.meta.url)('./cdp.cjs');

const SITE = path.resolve('public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.txt': 'text/plain', '.xml': 'application/xml', '.mp4': 'video/mp4',
};

// ---- static server applying _headers the way Netlify does (a path gets every matching block)
function parseHeaders() {
  const rules = [];
  for (const line of fs.readFileSync(path.join(SITE, '_headers'), 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) rules.push({ pattern: line.trim(), headers: [] });
    else { const i = line.indexOf(':'); rules.at(-1).headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); }
  }
  return rules.map(r => ({ ...r, re: new RegExp('^' + r.pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$') }));
}

function serve() {
  const rules = parseHeaders();
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    let file = path.join(SITE, url.endsWith('/') ? url + 'index.html' : url);
    let status = 200;
    if (!file.startsWith(SITE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { file = path.join(SITE, '404.html'); status = 404; }
    for (const r of rules) if (r.re.test(url)) for (const [k, v] of r.headers) res.setHeader(k, v);
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.writeHead(status);
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Records CSP violations on the page before any of its scripts run.
const WATCH_CSP = `window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));`;
const problems = p => p.logs.filter(l => /EXCEPTION|\berror:/i.test(l));

let server, browser, origin;
before(async () => {
  server = await serve();
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await launch(9300 + Math.floor(Math.random() * 600), fs.mkdtempSync(path.join(os.tmpdir(), 'auragika-chrome-')));
});
after(() => { browser?.close(); server?.close(); });

async function open(name, width, height, mobile, url = '/') {
  const p = await browser.newPage(name, width, height, mobile);
  await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH_CSP }, p.sessionId);
  await p.goto(origin + url);
  await p.waitFor("document.readyState === 'complete'");
  return p;
}

for (const [size, width, height, mobile] of [['phone', 375, 812, true], ['desktop', 1280, 900, false]]) {
  test(`home at ${size} width: no overflow, every section revealed, no errors or CSP violations`, async () => {
    const p = await open(size, width, height, mobile);
    for (const theme of ['dark', 'light']) {
      await p.eval(`document.documentElement.dataset.theme = '${theme}'; scrollTo(0, 0); true`);
      await sleep(200);
      // clientWidth, not innerWidth: desktop Chrome on Linux draws a classic scrollbar inside innerWidth.
      assert.equal(await p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth'), 0, `horizontal overflow in ${theme}`);
    }
    // Scroll through the page so the IntersectionObserver reveals everything.
    await p.eval(`(async () => { for (let y = 0; y <= document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); } })()`);
    await p.waitFor("[...document.querySelectorAll('.reveal')].every(e => e.classList.contains('is-in'))", 5000);
    assert.ok(await p.eval("document.querySelectorAll('.apps > li').length > 0"), 'the apps grid is empty');
    assert.deepEqual(await p.eval('window.__csp'), [], 'CSP violations');
    assert.deepEqual(problems(p), [], 'console errors');
    await p.close();
  });
}

// The page is generated from the oncall-agent project (static/oncall/ + hashed /js/ and /css/ files).
for (const [size, width, height, mobile] of [['phone', 375, 812, true], ['desktop', 1280, 800, false]]) {
  test(`oncall page at ${size} width: real recordings, one plays to its verdict, no overflow, errors or CSP violations`, async () => {
    const p = await open(`oncall-${size}`, width, height, mobile, '/oncall/');
    await p.waitFor("document.querySelectorAll('.pick').length > 1");
    assert.equal(await p.eval("document.querySelector('#sample-note').hidden"), true, 'shows sample data');
    assert.equal(await p.eval("document.fonts.ready.then(() => document.fonts.check('16px Inter'))"), true, 'its own font is blocked');
    await p.eval("document.querySelector('#watch').click(); true");
    await p.waitFor("!!document.querySelector('.theatre')?.replay");
    await p.eval("(() => { const r = document.querySelector('.theatre').replay; r.seek(r.duration); })()");
    await p.waitFor("!document.querySelector('.verdict').hidden");
    assert.equal(await p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth'), 0, 'horizontal overflow');
    assert.deepEqual(await p.eval('window.__csp'), [], 'CSP violations');
    assert.deepEqual(problems(p), [], 'console errors');
    await p.close();
  });
}

test('404 page renders with the header and theme toggle', async () => {
  const p = await open('404', 375, 812, true, '/no-such-page');
  assert.match(await p.eval("document.querySelector('.not-found')?.textContent || ''"), /Lost in the universe/);
  assert.ok(await p.eval("!!document.getElementById('theme-btn')"), 'no theme button on the 404 page');
  assert.deepEqual(await p.eval('window.__csp'), [], 'CSP violations');
  assert.deepEqual(problems(p), [], 'console errors');
  await p.close();
});

test('theme toggle persists across a reload', async () => {
  const p = await open('toggle', 1280, 900, false);
  await p.eval("localStorage.removeItem('au_theme'); document.documentElement.dataset.theme = 'dark'; true");
  await p.eval("document.getElementById('theme-btn').click(); true");
  assert.equal(await p.eval('document.documentElement.dataset.theme'), 'light');
  await p.goto(origin + '/');
  await p.waitFor("document.readyState === 'complete'");
  assert.equal(await p.eval('document.documentElement.dataset.theme'), 'light', 'theme not restored after reload');
  assert.equal(await p.eval("localStorage.getItem('au_theme')"), 'light');
  assert.deepEqual(problems(p), [], 'console errors');
  await p.close();
});

// "Watch demo" on an app card: the video loads only when asked for, and closing the player stops it.
test('app demos: nothing downloads until tapped, then it plays; Esc, the button and the backdrop close it', async () => {
  const p = await open('demo', 375, 812, true);
  const fetched = () => p.eval("performance.getEntriesByType('resource').filter(r => /\\/videos\\/|images\\/demos/.test(r.name)).length");
  const isOpen = () => p.eval("document.getElementById('demo').open");
  assert.equal(await p.eval("document.querySelectorAll('.demo-btn').length"), 3, 'QuizClash, Pebble and Cadence have demos');
  assert.equal(await p.eval("document.querySelectorAll('a a, a button').length"), 0, 'the demo control is outside the card link');
  await p.eval("document.getElementById('apps').scrollIntoView(); true");
  await sleep(300);
  assert.equal(await fetched(), 0, 'a video or poster was fetched before a tap');

  const closers = {
    'the close button': "document.getElementById('demo-x').click()",
    'the backdrop': "document.getElementById('demo').dispatchEvent(new MouseEvent('click', { bubbles: true }))",
  };
  for (const [what, close] of [...Object.entries(closers), ['Esc', null]]) {
    await p.eval("(b => { b.focus(); b.click(); })(document.querySelectorAll('.demo-btn')[1]); true");
    assert.ok(await isOpen(), 'the player opens');
    assert.match(await p.eval("document.getElementById('demo-title').textContent"), /Pebble/);
    assert.equal(await p.eval("document.getElementById('demo-open').href"), 'https://pebble.auragika.com/');
    await p.waitFor("document.getElementById('demo-video').currentTime > 0.1", 10000);
    if (close) await p.eval(close + '; true');
    else for (const type of ['keyDown', 'keyUp']) await browser.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, p.sessionId);
    await p.waitFor("!document.getElementById('demo').open", 3000);
// The close event comes just after the dialog shuts, so wait for the video to be let go. waitFor throws if it never is.
    await p.waitFor("document.getElementById('demo-video').paused && !document.getElementById('demo-video').hasAttribute('src')", 3000);
    assert.ok(await p.eval("document.activeElement === document.querySelectorAll('.demo-btn')[1]"), `${what}: focus isn't back on the button`);
  }
  assert.equal(await p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth'), 0, 'horizontal overflow');
  assert.equal(await p.eval("caches.keys().then(async ks => (await Promise.all(ks.map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat().filter(u => u.includes('/videos/')).length)"), 0, 'the service worker cached a video');
  assert.deepEqual(await p.eval('window.__csp'), [], 'CSP violations');
  assert.deepEqual(problems(p), [], 'console errors');
  await p.close();
});

// Chrome fires beforeinstallprompt once the page is installable (manifest, icons, service worker), and
// headless Chrome may too, so the test dispatches its own stand-in with prompt() and userChoice.
// Generated from the claude-live project (static/claude-live/ + hashed /js/ and /css/ files); its sessions are made up.
for (const [size, width, height, mobile] of [['phone', 375, 812, true], ['desktop', 1280, 800, false]]) {
  test(`claude-live demo at ${size} width: sessions appear, details open, no overflow, errors or CSP violations`, async () => {
    const p = await open(`claude-live-${size}`, width, height, mobile, '/claude-live/');
    await p.waitFor("document.querySelectorAll('.desk-card').length === 12");
    assert.match(await p.eval("document.querySelector('.demo-note').textContent"), /made-up sessions/);
    await p.eval("document.querySelector('.desk-card').click(); true");
    assert.equal(await p.eval("document.querySelector('#drawer').open"), true, 'details did not open');
    assert.equal(await p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth'), 0, 'horizontal overflow');
    assert.deepEqual(await p.eval('window.__csp'), [], 'CSP violations');
    assert.deepEqual(problems(p), [], 'console errors');
    await p.close();
  });
}

test('install strip: offers Install on beforeinstallprompt, calls prompt(), stays hidden once declined', async () => {
  const p = await open('install', 375, 812, true);
  await p.eval(`localStorage.removeItem('au_install_hint'); window.__prompted = 0;
    const e = new Event('beforeinstallprompt', { cancelable: true });
    e.prompt = () => { window.__prompted++; };
    e.userChoice = Promise.resolve({ outcome: 'dismissed' });
    dispatchEvent(e); true`);
  assert.equal(await p.eval("document.getElementById('install').hidden"), false, 'strip not shown after beforeinstallprompt');
  assert.equal(await p.eval("document.getElementById('install-btn').hidden"), false, 'no Install button');
  assert.equal(await p.eval("document.getElementById('install-ios').hidden"), true, 'iOS steps shown in Chrome');
  assert.equal(await p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth'), 0, 'horizontal overflow with the strip');
  await p.eval("document.getElementById('install-btn').click(); true");
  await p.waitFor("document.getElementById('install').hidden && !!localStorage.getItem('au_install_hint')", 3000);
  assert.equal(await p.eval('window.__prompted'), 1, 'prompt() not called');
  // Declined, so it's snoozed: a prompt after a reload doesn't bring it back.
  await p.goto(origin + '/');
  await p.waitFor("document.readyState === 'complete'");
  await p.eval("const e = new Event('beforeinstallprompt'); e.prompt = () => {}; dispatchEvent(e); true");
  assert.equal(await p.eval("document.getElementById('install').hidden"), true, 'strip back after it was declined');
  assert.deepEqual(await p.eval('window.__csp'), [], 'CSP violations');
  assert.deepEqual(problems(p), [], 'console errors');
  await p.close();
});

// The game is generated from the drive-trainer project (static/drive/ + hashed /js/ files). Without WebGL
// (some CI machines) it shows a message instead, which is fine; it must still load cleanly under the CSP.
test('drive game at /drive/: loads under the CSP, asks for a name, starts a lesson', async () => {
  const p = await open('drive', 1280, 800, false, '/drive/');
  await p.waitFor("!document.getElementById('load') || /WebGL/.test(document.getElementById('load').textContent)", 30000);
  if (await p.eval("!document.getElementById('load')")) {
    assert.equal(await p.eval("document.getElementById('nameDlg').classList.contains('hide')"), false, 'no name prompt on the first visit');
    await p.eval("document.getElementById('nameIn').value = 'Test'; document.getElementById('nameForm').requestSubmit(); true");
    assert.equal(await p.eval("document.getElementById('hello').textContent"), 'Hi Test!');
    await p.eval("document.querySelector('.lc').click(); true");
    await p.waitFor("!document.getElementById('hud').classList.contains('hide')", 5000);
  }
  assert.deepEqual(await p.eval('window.__csp'), [], 'CSP violations');
  assert.deepEqual(problems(p).filter(l => !/WebGL/i.test(l)), [], 'console errors');
  await p.close();
});
