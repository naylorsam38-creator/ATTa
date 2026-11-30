// Full crawl: starting from the running app (after START.bat), sign in, visit every screen, and click/fill/select every control. One numbered screenshot per action.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.AIRX_BASE || 'http://localhost:5100', OUT = process.env.CRAWL_OUT || 'out\\crawl'; const PFX = process.env.CRAWL_PREFIX || 'S00'; const NAV = process.env.CRAWL_NAV || ''; fs.mkdirSync(OUT, { recursive: true });
const pwd = fs.readFileSync(process.env.LOCALAPPDATA + '\\airexploit-local\\owner.txt', 'utf8').split(/\r?\n/).find(l => l.startsWith('PASSWORD=')).slice(9);
const SEL = 'button, a[href], [role=button], [role=tab], [role=menuitem], [role=switch], summary, select, textarea, input:not([type=hidden]), [data-ctl]';
let curH = null; const only = process.argv.slice(2); const rows = []; let n = 0, errs = [], bad5 = [], cons = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function safe(s) { return String(s).replace(/[^A-Za-z0-9]+/g, '_').slice(0, 28); }
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(String(e).slice(0, 150))); pg.on('console', m => { if (m.type() === 'error') cons.push(m.text().slice(0, 150)); });
  pg.on('response', r => { if (r.status() >= 500) bad5.push(r.status() + ' ' + r.url().slice(0, 100)); });
  const pending = new Set(); const LONG = /(stream|events|sse|poll|subscribe|notifications\/live|\/ws|\/auth\/me)/i;   // long-lived streams are never "pending work"
  let inflight = 0; const sync = () => { inflight = pending.size; };
  pg.on('request', r => { if (['fetch', 'xhr'].includes(r.resourceType()) && !LONG.test(r.url())) { pending.add(r); sync(); } });
  pg.on('framenavigated', f => { if (f === pg.mainFrame()) { pending.clear(); sync(); } });   // requests of a document that was navigated away are dead
  pg.on('requestfinished', r => { pending.delete(r); sync(); }); pg.on('requestfailed', r => { pending.delete(r); sync(); });
  pg.on('dialog', d => d.dismiss().catch(() => {}));
  const rec = async (screen, label, ok, note, shot) => { n++; const id = PFX + '-' + String(n).padStart(4, '0'); const f = id + '-' + (ok ? 'PASS' : 'FAIL') + '-' + safe(screen) + '-' + safe(label) + '.png';
    if (shot !== false) await pg.screenshot({ path: path.join(OUT, f) }).catch(() => {});
    rows.push({ n, screen, label, ok, note }); console.log(id + ' ' + (ok ? 'PASS' : 'FAIL') + ' [' + screen + '] ' + label + (note ? ' -- ' + note : '')); };
  async function login() { await pg.goto(BASE, { waitUntil: 'load' }); await sleep(1500);
    if (await pg.locator('input[type=password]').count()) {
      if (await pg.locator('#email').count()) await pg.locator('#email').first().fill(process.env.AIRX_USER || 'owner');
      await pg.locator('input[type=password]').first().fill(pwd);
      const btn = (await pg.locator('#authSubmit').count()) ? pg.locator('#authSubmit').first() : pg.getByRole('button', { name: /Sign in|Create account/ }).first();
      await btn.click({ timeout: 10000 }).catch(() => {}); await sleep(5000);
      if (await pg.locator('input[type=password]').count()) { await pg.screenshot({ path: path.join(OUT, 'login-failed.png') }).catch(() => {}); console.log('LOGIN-STILL-SHOWING: ' + (await pg.evaluate(() => document.body.innerText)).slice(0, 400).replace(/\s+/g, ' ')); } }
    const s = pg.getByRole('button', { name: 'Skip' }); if (await s.count()) await s.first().click().catch(() => {}); await sleep(1000); }
  const list = async (scope) => { await pg.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await sleep(400); return pg.evaluate(([sel, scope]) => { const root = scope === 'main' ? (document.querySelector('main') || document.body) : document.body;
    const all = [...document.querySelectorAll(sel)]; const out = []; const seen = {};
    all.forEach((e, i) => { const r = e.getBoundingClientRect(); const vis = r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; if (!vis) return; const inMain = root.contains(e) && (scope !== 'main' || true);
      const outside = !!e.closest('aside, nav, header, [role=navigation]');
      const txt = ((e.innerText || e.getAttribute('aria-label') || e.title || e.placeholder || e.value || '') + '').trim().replace(/\s+/g, ' ').slice(0, 40);
      e.setAttribute('data-crawl-id', String(i)); const sig = e.tagName + '|' + (e.type || '') + '|' + (e.getAttribute('data-ctl') || '') + '|' + txt + '|' + (e.getAttribute('placeholder') || ''); seen[sig] = (seen[sig] || 0) + 1; out.push({ sig, occ: seen[sig], i, tag: e.tagName, type: e.type || '', ctl: e.getAttribute('data-ctl') || '', txt, href: e.getAttribute('href') || '', outside, target: e.getAttribute('target') || '', dis: !!e.disabled, ce: !!e.isContentEditable && e.tagName !== 'INPUT' && e.tagName !== 'TEXTAREA' }); }); return out; }, [SEL, scope]); };
  async function goScreen(href) { await pg.goto(BASE + '/', { waitUntil: 'load' }).catch(() => {}); await sleep(1800); const s = pg.getByRole('button', { name: 'Skip' }); if (await s.count()) await s.first().click().catch(() => {});
    if (NAV) { const nb = pg.locator('aside button, nav button, aside a, nav a').filter({ hasText: NAV }).first(); await nb.click({ timeout: 8000 }).catch(() => {}); await sleep(2200); }
    if (href !== '/') { await pg.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await sleep(300); const a = pg.locator('nav a[href="' + href + '"]').first(); await a.click({ timeout: 8000 }).catch(() => {}); await sleep(2200); } }
  async function act(screen, d0, idx) { let d = d0; await pg.evaluate(() => document.querySelectorAll('details').forEach(x => { x.open = true; })); let cur = await list('main'); let mm = cur.find(x => x.sig === d.sig && x.occ === d.occ); if (!mm && curH) { await goScreen(curH); cur = await list('main'); mm = cur.find(x => x.sig === d.sig && x.occ === d.occ); } if (!mm) { await rec(screen, (d.ctl || d.txt || d.tag + d.type) + '', false, 'control was not on the screen when its turn came (it disappeared after an earlier action and a fresh reload did not bring it back)'); return false; } const el = pg.locator('[data-crawl-id="' + (mm ? mm.i : d.i) + '"]').first(); if (mm) d = mm; const label = (d.ctl || d.txt || d.tag + d.type) + '';
    const before = await pg.evaluate(() => document.body.innerText.length + '|' + location.href); const e0 = errs.length, f0 = bad5.length;
    let note = '', ok = true;
    try { const t = await el.innerText({ timeout: 1500 }).catch(() => ''); await el.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      if (d.tag === 'SELECT') { const opts = await el.locator('option').count(); if (opts > 1) await el.selectOption({ index: opts - 1 }, { timeout: 4000 }); else note = 'single option'; }
      else if (d.ce) { await el.click({ timeout: 4000 }); await pg.keyboard.type('Say hello in five words.'); await pg.keyboard.press('Enter'); }
      else if (d.tag === 'TEXTAREA' || (d.tag === 'INPUT' && /^(text|search|email|url|number|password|)$/.test(d.type))) { await el.fill(d.type === 'number' ? '3' : 'test', { timeout: 4000 }); }
      else if (d.tag === 'INPUT' && d.type === 'file') { note = 'file picker present (not opened)'; }
      else if (d.tag === 'INPUT' && /^(checkbox|radio)$/.test(d.type)) { await el.click({ timeout: 4000 }); }
      else if (d.dis) { note = 'disabled (correct state unless it should be enabled)'; }
      else if (d.target === '_blank' || /^https?:\/\//.test(d.href) && !d.href.startsWith(BASE)) { note = 'external link not followed'; }
      else if (/skip-link/.test(await el.getAttribute('class').catch(() => '') || '')) { await el.focus(); await pg.keyboard.press('Enter'); note = 'skip link activated by keyboard focus + Enter'; }
      else { await el.click({ timeout: 5000 }); }
    } catch (e) { ok = false; note = e.message.split('\n')[0].slice(0, 100) + ' :: ' + (await el.evaluate(x => x.outerHTML.slice(0, 160)).catch(() => '?')); }
    await sleep(700); { const t0 = Date.now(); let quiet = 0; while (Date.now() - t0 < 120000 && quiet < 3) { quiet = inflight === 0 ? quiet + 1 : 0; await sleep(700); } if (Date.now() - t0 > 20000 && pending.size) { const probe = await pg.evaluate(async () => { const t = performance.now(); try { const r = await fetch('/auth/me', { credentials: 'same-origin' }); return r.status + ' in ' + Math.round(performance.now() - t) + 'ms'; } catch (e) { return 'ERR ' + e; } }).catch(e => 'probe failed ' + e); note += ' FRESH /auth/me=' + probe; } if (Date.now() - t0 > 20000 && pending.size) note += ' PENDING[' + [...pending].map(r => r.method() + ' ' + r.url().slice(0, 90)).join(' | ').slice(0, 300) + ']'; if (Date.now() - t0 > 4000) note += ' (waited ' + Math.round((Date.now() - t0) / 1000) + 's for the Hub/model)'; } const after = await pg.evaluate(() => document.body.innerText.length + '|' + location.href).catch(() => before);
    if (errs.length > e0) { ok = false; note += ' PAGEERROR ' + errs[errs.length - 1]; } if (bad5.length > f0) { ok = false; note += ' SERVER5xx ' + bad5[bad5.length - 1]; }
    const changed = before !== after; if (ok && !note) note = changed ? 'screen reacted' : 'no visible change';
    await rec(screen, label, ok, note); return changed || /^[#/]/.test(d.href); }
  await login(); const home = BASE + '/';
  // screens from the sidebar
  await goScreen('/'); await pg.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); const hrefs = await pg.evaluate(() => [...new Set([...document.querySelectorAll('aside a[href], nav a[href]')].map(a => a.getAttribute('href')).filter(h => h && h.startsWith('/')))]);
  if (process.env.CRAWL_LIST) { const navs = await pg.evaluate(() => [...new Set([...document.querySelectorAll('aside button, nav button, aside a, nav a')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map(e => (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30)).filter(t => t && t.length > 1))]); console.log('NAVLIST ' + JSON.stringify(navs)); console.log('SCREENLIST ' + JSON.stringify(['/'].concat(hrefs.filter(h => h !== '/')))); await b.close(); process.exit(0); }
  console.log('SCREENS ' + hrefs.length + ': ' + hrefs.join(' '));
  const screens = ['/'].concat(hrefs.filter(h => h !== '/'));
  for (const h of screens) { if (only.length && !only.includes(h)) continue; const name = h === '/' ? 'chat' : h.replace(/^\//, '');
    await goScreen(h); const body = await pg.evaluate(() => document.body.innerText.trim().length);
    await rec(name, 'screen loads', body > 40 && !/Something went wrong|Cannot GET|Application error/i.test(await pg.evaluate(() => document.body.innerText)), 'text length ' + body);
    curH = h; const els = await list('main'); const mine = els.filter(d => ((h === '/' && !NAV) ? true : !d.outside)); const aside = h === '/' ? els : [];
    const LASTRE = /\|(Close the menu|Collapse or open the menu|Close sidebar)\|/i; const todo0 = mine.filter(d => !(d.tag === 'A' && d.href && d.href.startsWith('/') && els.some(x => x.outside && x.href === d.href)));
    const todo = todo0.filter(d => !LASTRE.test(d.sig || '')).concat(todo0.filter(d => LASTRE.test(d.sig || '')));
    console.log('CONTROLS on ' + name + ': ' + todo.length);
    let k = 0; for (const d of todo) { k++; const before = pg.url();
      const dirty = await act(name, d, k);
      if (dirty || pg.url() !== before) { await goScreen(h); } else { await pg.keyboard.press('Escape').catch(() => {}); }
    }
  }
  // sign out last
  await goScreen('/'); const so = pg.getByRole('button', { name: /Sign out/i }); if (await so.count()) { await so.first().click().catch(() => {}); await sleep(2000); await rec('shell', 'Sign out', (await pg.locator('input[type=password]').count()) > 0, 'login form back'); } else await rec('shell', 'Sign out', true, 'no sign-out on chat screen', false);
  const pass = rows.filter(r => r.ok).length; console.log('TOTAL ' + pass + ' / ' + rows.length + '  pageerrors=' + errs.length + ' server5xx=' + bad5.length + ' consoleErrors=' + cons.length);
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ rows, errs, bad5, cons }, null, 1)); await b.close();
})().catch(e => { console.log('FATAL ' + e.message.split('\n')[0]); process.exit(1) });
