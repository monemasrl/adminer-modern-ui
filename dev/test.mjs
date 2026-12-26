// Functional tests in Chrome (DevTools protocol), after dev/start.sh. They change the sample data.
//   node dev/test.mjs [directory for screenshots]      CHROME=<path> for another executable
//   TOUCH=1 simulates a touch screen, where Adminer adds buttons with the descriptions of the columns
import {spawn} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', TOUCH = !!process.env.TOUCH, PORT = TOUCH ? 18566 : 18565, SHOTS = process.argv[2];
// explicit, a computer without a mouse would be taken for a touch screen
const [hover, pointer] = TOUCH ? [1, 2] : [2, 4];
const chrome = spawn(CHROME, [`--blink-settings=primaryHoverType=${hover},availableHoverTypes=${hover},primaryPointerType=${pointer},availablePointerTypes=${pointer}`, '--headless=new','--disable-gpu', '--hide-scrollbars', '--lang=en', `--remote-debugging-port=${PORT}`,
  '--user-data-dir=' + mkdtempSync(tmpdir() + '/modern-ui-'), '--window-size=1360,900', 'about:blank'], {stdio: 'ignore'});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let page;
// the first start on a new computer can be slow
for (let i = 0; i < 600 && !page; i++) { await sleep(100); try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(x => x.type === 'page'); } catch {} }
if (!page) { console.log('Chrome did not start in 60 seconds, exit code ' + chrome.exitCode); chrome.kill(); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0, failed = 0, passed = 0; const pending = new Map(), errors = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id) pending.get(m.id)(m);
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  // Adminer looks for its new versions on its website: the network of the computer is not under test
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !m.params.entry.url?.startsWith('https://www.adminer.org/version/')) errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
};
const send = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(JSON.stringify({id, method, params})); });
const ev = async expression => { const r = (await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true})).result; return r?.exceptionDetails ? 'EXCEPTION ' + r.exceptionDetails.exception?.description : r?.result.value; };
const until = async (expression, ms = 5000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) { const v = await ev(expression); if (v && !String(v).startsWith('EXCEPTION')) return v; } return false; };
// `act` leads to another page: mark the current one and wait for a loaded page without the mark
const leave = async act => { await ev('window.oldPage = 1'); await act(); await until(`!window.oldPage && document.readyState === 'complete'`); await sleep(150); };
const go = url => leave(() => send('Page.navigate', {url}));
const click = (js) => leave(() => ev(js));
const ok = (name, value, detail = value) => { if (String(detail).startsWith('EXCEPTION')) value = false; value ? passed++ : failed++; if (!value) console.log('FAIL ' + name + '  -> ' + JSON.stringify(detail)); };
const shot = async name => { if (SHOTS) writeFileSync(`${SHOTS}/${name}.png`, Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };
const size = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile});
const login = (url, user) => go(url).then(() => click(`{const f = n => document.querySelector('[name="auth[' + n + ']"]'); f('server').value = 'db'; f('username').value = '${user}'; f('password').value = 'x'; f('db').value = 'site'; f('password').form.querySelector('input[type=submit]').click()}`));
for (const d of ['Page', 'Runtime', 'Log', 'Network']) await send(d + '.enable');
await send('Network.setExtraHTTPHeaders', {headers: {'Accept-Language': 'en'}});
// different host names, cookies don't depend on the port
const RW = 'http://127.0.0.1:18437/?server=db&username=site&db=site', RO = 'http://localhost:18438/?server=db&username=site_ro&db=site';
const visible = s => `[...document.querySelectorAll('${s}')].some(e => e.offsetHeight)`;
const text = s => ev(`[...document.querySelectorAll('${s}')].map(e => e.textContent).join('/')`);
let v;

await go('http://127.0.0.1:18437/'); await shot('login');
ok('login page has its form and languages', await ev(`!!document.querySelector('[name="auth[password]"]') && ${visible('#lang')}`));
await login('http://127.0.0.1:18437/', 'site');
ok('login', await ev(`!!document.querySelector('#tables')`));

await go(RW + '&select=wp_posts'); v = await ev(`matchMedia('(hover: none)').matches + '|' + document.querySelectorAll('#table thead .info').length`); ok('buttons with the types of the columns only on touch screens', TOUCH ? /^true\|[1-9]/.test(v) : v === 'false|0', v);
v = await ev(`(() => { const e = document.querySelector('#table td .edit'), r = e.getBoundingClientRect(), b = getComputedStyle(e, '::before'); return [r.width, r.height, getComputedStyle(e).fontSize, b.width, b.maskImage.startsWith('url'), e.title].join('|'); })()`); ok('rows are edited with an icon', v === '24|24|0px|16px|true|edit', v); v = await ev(`document.querySelector('#table tbody tr').getBoundingClientRect().height`); ok('the icon does not make the rows higher', v < 36, v); await shot('data-edit-icon');
// list of tables
await size(1500, 900); await go(RW); await shot('tables');
const aligned = `(() => { const a = document.querySelector('.db-actions').getBoundingClientRect(), t = document.querySelector('#content .scrollable').getBoundingClientRect(); return a.left >= t.right && Math.abs(a.top - t.top) < 2; })()`;
ok('actions on the right, aligned with the list', await ev(aligned));
v = await text('.db-actions a'); ok('actions of the database', v.startsWith('Create table/Create view/Create procedure/Create function/Create event/') && /Alter database/.test(v) && /Privileges/.test(v), v);
ok('title with the schema button', await ev(`document.querySelector('#title').textContent.trim() === 'Tables' && !!document.querySelector('.title-row #schema-link')`));
ok('no duplicate links', !await ev(visible('#content .links.hover')));
ok('icons of tables and views', await ev(`document.querySelectorAll('#tables .ico-view').length === 1 && document.querySelectorAll('#tables .ico-table').length === 9`));
ok('database can be changed', await ev(`${visible('#dbs select')} || ${visible('.nav-db strong')}`));
ok('logout and user are visible', await ev(visible('#logout')));
ok('logout does not cover the sidebar', await ev(`document.querySelector('.logout').getBoundingClientRect().bottom <= document.querySelector('.nav-tables').getBoundingClientRect().top`));
await click(`document.querySelector('[name=query]').value = 'pizzas'; document.querySelector('[name=search]').click()`);
await until(aligned); ok('actions aligned also with search results', await ev(aligned + ` && /wp_posts/.test(document.querySelector('#content ul').innerText)`));
await go(RW); await ev(`{const f = document.querySelector('#nav-filter'); f.value = 'term'; f.oninput()}`);
v = await ev(`[...document.querySelectorAll('#tables li')].filter(e => e.offsetHeight).length`); ok('filter of tables', v === 2, v);
await ev(`{const j = document.querySelector('#jump input[type=search]'); j.focus(); j.value = 'opt'; j.dispatchEvent(new Event('input', {bubbles: true}))}`);
ok('Ctrl+K box finds a table', await until(`/wp_options/.test(document.querySelector('#jump-list')?.innerText || '')`), await text('#jump-list'));
await size(1100, 900); await go(RW); ok('actions under the title on narrow screens', await ev(`document.querySelector('.db-actions').getBoundingClientRect().bottom <= document.querySelector('.scrollable').getBoundingClientRect().top`));

// data
await size(1360, 900); await go(RW + '&select=wp_posts'); await shot('data');
v = await ev(`['[name="where[0][col]"]', '[name=limit]', '[name=text_length]', '#legend-select .toggle', '#legend-sort .toggle', '#form input[type=submit]'].map(q => { const r = document.querySelector(q).getBoundingClientRect(); return Math.round(r.top) + '/' + Math.round(r.height); }).join()`);
ok('filters in one row', new Set(v.split(',')).size === 1, v);
await ev(`document.querySelector('#legend-select .toggle').click()`); ok('Columns opens', await ev(visible('#fieldset-select')));
await ev(`document.querySelector('#table tbody input[type=checkbox]').click()`); ok('selected rows are counted', /1/.test(await text('#selected')));
await ev(`document.querySelector('.loadmore').click()`); ok('load more', await until(`document.querySelectorAll('#table tbody tr').length === 100`));
await go(RW + '&select=wp_posts');
await click(`{const w = document.querySelector('[name="where[0][val]"]'); w.value = 'pizzas 3'; w.dispatchEvent(new Event('input', {bubbles: true})); document.querySelector('#form input[type=submit]').click()}`);
v = await ev(`document.querySelectorAll('#table tbody tr').length + ' ' + document.querySelector('#table tbody').innerText`); ok('search is "contains" by default', /^\d /.test(v) && /pizzas 3/.test(v), v);
await go(RW + '&select=wp_users');
await ev(`[...document.querySelectorAll('#table td')].find(t => t.textContent === 'mario').dispatchEvent(new MouseEvent('click', {bubbles: true, ctrlKey: true, metaKey: true}))`);
await until(`!!document.querySelector('#table tbody input:not([type=checkbox])')`);
await click(`{const i = document.querySelector('#table tbody input:not([type=checkbox])'); i.value = 'mario2'; i.dispatchEvent(new Event('input', {bubbles: true})); const s = document.querySelector('#save'); s.disabled = false; s.click()}`);
ok('inline edit', /mario2/.test(await text('#table')));

// row, structure, tabs
const EDIT = '&edit=wp_options&where%5Boption_id%5D=3';
await go(RW + EDIT); await shot('edit'); v = await text('#title'); ok('title of an edited row', v === 'Edit row of wp_options', v);
await click(`document.querySelector('#form textarea').value = 'New title'; document.querySelector('#form > p input[type=submit]').click()`);
await go(RW + '&select=wp_options'); ok('edit form', /New title/.test(await text('#table')));
await go(RW + '&edit=wp_options'); v = await text('#title'); ok('title of a new row', v === 'New row in wp_options', v);
await go(RW + '&table=wp_posts'); await shot('structure');
ok('actions of a table on the right, aligned with the sections', await ev(aligned.replace('#content .scrollable', '.section-tabs')));
v = await text('.db-actions a'); ok('actions of a table', v === 'Alter indexes/Create foreign key/Create check/Create trigger', v);
for (const x of ['indexes', 'foreign', 'check', 'trigger']) {
  await go(RW + '&table=wp_posts'); await click(`document.querySelector('.db-actions a[href*="${x}="]').click()`);
  ok('action ' + x, await ev(`location.search.includes('${x}=wp_posts') && !!document.querySelector('#content form') && !document.querySelector('.error')`));
}
for (const [url, tab] of [['&create=wp_users', 'Alter structure'], ['&view=published_posts', 'Alter view'], [EDIT, 'Data'], ['&indexes=wp_posts', 'Structure'],
  ['&foreign=wp_posts', 'Structure'], ['&check=wp_posts', 'Structure'], ['&trigger=wp_posts', 'Structure'], ['&select=wp_posts', 'Data'], ['&table=wp_posts', 'Structure'], ['&table=published_posts', 'Structure']]) {
  await go(RW + url); v = await ev(`document.querySelectorAll('.tabs').length + '|' + document.querySelector('.tabs .active')?.textContent`); ok('tabs in ' + url, v === '1|' + tab, v);
  if (url === '&create=wp_users') await shot('alter');
}
await go(RW + '&create='); ok('no tabs in a new table', await ev(`!document.querySelector('.tabs')`));

// SQL and the other pages
const sql = async query => click(`{const a = document.querySelector('textarea[name=query]'); a.value = ${JSON.stringify(query)}; document.querySelectorAll('pre.sqlarea').forEach(p => { p.textContent = a.value; }); a.form.querySelector('input[type=submit]').click()}`);
await go(RW + '&sql='); await sql("INSERT INTO wp_users(user_login) VALUES('new_user')"); v = await text('#content .message, #content .error'); ok('SQL command writes', /affected/.test(v), v); await shot('sql');
for (const url of ['&import=', '&dump=', '&schema=', '&privileges=', '&database=', '&procedure=', '&function=', '&event=', '&view=', '&call=count_posts']) {
  await go(RW + url); v = await ev(`!!document.querySelector('#menu .nav-group') && !/Fatal error|Warning:|Deprecated:/.test(document.body.innerText) && document.documentElement.scrollWidth <= innerWidth`); ok('page ' + url, v);
}
// import: one button, aligned with its options, and a real file
await go(RW + '&import='); await shot('import');
v = await ev(`(() => { const s = [...document.querySelectorAll('#form input[type=submit]')].filter(e => e.offsetHeight), mid = e => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2; }, l = [...document.querySelectorAll('.import-run label')]; return [s.length, s[0].value, l.length, l.every(e => Math.abs(mid(e) - mid(s[0])) < 2), document.querySelector('#sql-file').getBoundingClientRect().bottom < s[0].getBoundingClientRect().top].join('|'); })()`); ok('import: one button on the row of the options', v === '1|Import|2|true|true', v);
v = await ev(`document.querySelector('#sql-file').offsetWidth / document.querySelector('#form').offsetWidth`); ok('import: the area for the files is wide', v > .9, v);
await click(`{const t = new DataTransfer(); t.items.add(new File(["INSERT INTO wp_users(user_login) VALUES('imported');"], 'users.sql')); const f = document.querySelector('#sql-file'); f.files = t.files; document.querySelector('.import-run input[type=submit]').click()}`);
v = await text('#content .message, #content .error'); ok('import: a file', /users\.sql.*1 query executed OK/.test(v), v); await shot('imported');
await go(RW.replace('&db=site', '')); await shot('server'); v = await ev(`!!document.querySelector('#content form') && ${visible('.nav-group a')} && !document.querySelector('.db-actions')`); ok('page of the server', v);

// languages
await go(RW); await click(`{const l = document.querySelector('#lang select'); l.value = 'it'; l.form.submit()}`);
v = await text('.nav-group:not(.nav-tables) a'); ok('Italian', v === 'Tutte le tabelle/Comando SQL/Esporta/Importa', v); v = await text('#title'); ok('Italian title', v.trim() === 'Tabelle', v);
await go(RW + '&select=wp_posts'); v = await ev(`document.querySelector('#form input[type=submit]').value + document.querySelector('[name="where[0][op]"]').selectedOptions[0].text`); ok('Italian filters', v === 'Applicacontiene', v);
await click(`{const l = document.querySelector('#lang select'); l.value = 'ar'; l.form.submit()}`); await shot('rtl'); ok('right to left: the sidebar does not cover the content', await ev(`document.documentElement.classList.contains('rtl') && document.querySelector('#menu').getBoundingClientRect().left >= document.querySelector('.scrollable').getBoundingClientRect().right && document.querySelector('.logout').getBoundingClientRect().bottom <= document.querySelector('#breadcrumb').getBoundingClientRect().top && document.querySelector('.nav-user').getBoundingClientRect().right <= document.querySelector('.nav-db').lastElementChild.getBoundingClientRect().left`)); ok('other languages fall back to English', /All tables/.test(await text('.nav-group a')));
await click(`{const l = document.querySelector('#lang select'); l.value = 'en'; l.form.submit()}`);

// phone
await size(390, 844, true); await go(RW + '&select=wp_posts'); v = await ev(`document.documentElement.scrollWidth`); ok('phone: no horizontal scroll of the page', v <= 390, v); ok('phone: menu is closed', !await ev(visible('#logout')));
await ev(`document.querySelector('#menuopen button').click()`); await sleep(200); await shot('phone'); ok('phone: menu opens', await ev(`document.querySelector('#menu').getBoundingClientRect().width > 200 && ${visible('#logout')}`));

// read only
await size(1360, 900); await login('http://localhost:18438/', 'site_ro');
await go(RO); await shot('readonly'); ok('read only: badge, no actions, no errors', await ev(`${visible('.badge.neutral')} && !document.querySelector('.db-actions') && !/denied/.test(document.querySelector('#content').innerText)`));
ok('hidden language, logout and server', !await ev(visible('#lang, #logout, #breadcrumb a[href]')));
v = await ev(`(() => { const b = document.querySelector('.badge.preview'); return b && b.offsetHeight && b.textContent; })()`); ok('custom badge is printed as text', v === 'Copy of <site>', v);
await go(RO + '&select=wp_posts'); v = await ev(`[...document.querySelectorAll('#breadcrumb a')].filter(e => e.offsetWidth).map(e => e.textContent + (e.href ? '' : ' (no link)')).join()`); ok('breadcrumb without the server', v === 'MariaDB (no link),site', v);
await go(RO);
v = await text('.nav-group:not(.nav-tables) a'); ok('read only: no import', v === 'All tables/SQL command/Export', v);
for (const url of ['', '&select=wp_posts', '&table=wp_posts']) { await go(RO + url); v = await ev(`[...document.querySelectorAll('#content [name=drop], #content [name=delete], #content [name=save], #content .new-row, #content .links.hover, #content [name=import]')].filter(e => e.offsetHeight).length`); ok('read only: nothing which writes in ' + (url || 'the list'), v === 0, v); }
await go(RO + '&sql='); await sql("INSERT INTO wp_users(user_login) VALUES('no')"); v = await text('#content .error'); ok('read only: the database refuses the write', /denied/.test(v), v);

// database schema
await size(1360, 900); const SHOP = RW.replace('db=site', 'db=shop') + '&schema=';
const overlaps = `(() => { const r = [...document.querySelectorAll('#schema .table')].map(t => t.getBoundingClientRect()); return r.filter((a, i) => r.some((b, j) => i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length; })()`;
// both ends of the references: distance from the middle of the row of the column
const ends = `(() => { const row = (table, field) => { const t = [...document.querySelectorAll('#schema .table')].find(t => t.querySelector('b').textContent === table), r = [...t.querySelectorAll('span')].find(s => s.textContent === field).getBoundingClientRect(); return {t, y: (r.top + r.bottom) / 2}; };
  return [['orders', 'customer_id', 'customers', 'id'], ['orders', 'address_id', 'addresses', 'id'], ['products', 'category_id', 'categories', 'id'], ['order_items', 'product_id', 'products', 'id']].map(([a, f, b, g]) => { const s = row(a, f), d = row(b, g);
    const from = [...s.t.querySelectorAll('[id^=refs]')].filter(e => e.title === b).map(e => e.firstElementChild.getBoundingClientRect().top - s.y), to = [...d.t.querySelectorAll('[id^=refd]')].filter(e => e.title === a).map(e => e.firstElementChild.getBoundingClientRect().bottom - d.y);
    return Math.max(...[from, to].map(l => Math.min(...l.map(Math.abs)))); }); })()`;
await go(SHOP); await shot('schema');
v = await ev(ends); ok('schema: references point to their columns', Array.isArray(v) && v.length === 4 && v.every(d => d < 4), v);
v = await ev(overlaps); ok('schema: tables do not overlap', v === 0, v);
v = await text('#title'); ok('schema: title and permanent link', v === 'Database schema' && await ev(visible('.title-row #schema-link')) && await ev(`!document.querySelector('.schema-note')`), v);
const orders = await ev(`(() => { const r = [...document.querySelectorAll('#schema .table')].find(t => t.querySelector('b').textContent === 'orders').getBoundingClientRect(); return [r.left + 60, r.top + 100]; })()`);
const mouse = (type, x, y, buttons = 0) => send('Input.dispatchMouseEvent', {type, x, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: 1});
await mouse('mouseMoved', ...orders); v = await ev(`document.querySelectorAll('#schema .references.on').length`); ok('schema: references of the table under the pointer', v === 9, v);
await mouse('mousePressed', ...orders, 1); await mouse('mouseMoved', orders[0] + 40, orders[1] + 420, 1); await mouse('mouseReleased', orders[0] + 40, orders[1] + 420);
v = await ev(ends); ok('schema: references follow a dragged table', Array.isArray(v) && v.every(d => d < 4), v);
v = await ev(`(() => { const c = document.querySelector('.schema-canvas').getBoundingClientRect(); return [...document.querySelectorAll('#schema .table')].every(t => t.getBoundingClientRect().bottom <= c.bottom); })()`); ok('schema: the canvas grows with a dragged table', v);
v = await ev(`document.querySelector('#schema-link').href`); ok('schema: permanent link with the position', /orders/.test(v), v);
await go(SHOP); v = await ev(`[...document.querySelectorAll('#schema .table')].find(t => t.querySelector('b').textContent === 'orders').getBoundingClientRect().top`); ok('schema: the position is remembered', Math.abs(v - orders[1] - 320) < 15, [v, orders]);
ok('schema: declared foreign keys are not dashed', await ev(`!document.querySelector('.references.implied')`));
await go(RW.replace('db=site', 'db=blog') + '&schema='); await shot('schema-wordpress');
v = await ev(`[...document.querySelectorAll('#schema .table')].flatMap(t => [...t.querySelectorAll('[id^=refs]')].map(e => t.querySelector('b').textContent + '>' + e.title + (e.classList.contains('implied') ? '' : '!'))).sort().join(' ')`);
ok('schema: relations of WordPress, dashed, also in a network', v === 'wp_2_postmeta>wp_2_posts wp_2_posts>wp_users wp_commentmeta>wp_comments wp_comments>wp_comments wp_comments>wp_posts wp_comments>wp_users wp_form_entries>wp_posts! wp_postmeta>wp_posts wp_posts>wp_posts wp_posts>wp_users wp_term_relationships>wp_posts wp_term_relationships>wp_term_taxonomy wp_term_taxonomy>wp_terms wp_usermeta>wp_users', v);
v = await ev(`[...document.querySelectorAll('[id^=refl]')].filter(e => e.classList.contains('implied')).length + '/' + document.querySelectorAll('[id^=refl]').length + ' ' + [...new Set([...document.querySelectorAll('.implied > div')].map(e => { const s = getComputedStyle(e); return ['Top', 'Right', 'Bottom', 'Left'].map(d => s['border' + d + 'Style']).filter(b => b !== 'none').join('+'); }))]`); ok('schema: also the vertical lines are dashed, on one side', v === '13/14 dashed', v);
ok('schema: note about WordPress', /WordPress/.test(await text('.schema-note'))); v = await ev(overlaps); ok('schema of WordPress: tables do not overlap', v === 0, v);
await go(RW.replace('db=site', 'db=blog') + '&table=wp_postmeta'); ok('structure: only the declared foreign keys', await ev(`!document.querySelector('#content a[href*="table=wp_posts"]')`));
await go(RW.replace('db=site', 'db=plain') + '&schema='); await shot('schema-no-keys');
v = await ev(overlaps); ok('schema without foreign keys: tables do not overlap', v === 0, v);
v = await ev(`new Set([...document.querySelectorAll('#schema .table')].map(t => t.offsetLeft)).size`); ok('schema without foreign keys: more columns and a note', v > 1 && await ev(visible('.schema-note')), v);
await size(390, 844, true); await go(SHOP); v = await ev(`document.documentElement.scrollWidth`); ok('schema on a phone: only the canvas scrolls', v <= 390, v); await size(1360, 900);

// accessibility: axe-core with the rules of WCAG 2.2 A and AA and the best practices
const AXE = readFileSync(new URL('.cache/axe-4.14.1.js', import.meta.url), 'utf8');
const audit = async name => { await sleep(100); await ev(AXE + ';0'); const r = await ev(`axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']}).then(r => JSON.stringify(r.violations.map(v => v.id + ' (' + v.nodes.length + ') ' + v.nodes[0].target)))`); ok('axe: ' + name, r === '[]', r); };
await send('Page.setBypassCSP', {enabled: true});
const PAGES = {'': 'tables', '&select=wp_posts': 'data', '&select=published_posts': 'data of a view', '&table=wp_posts': 'structure', '&edit=wp_posts&where%5BID%5D=1': 'edit', '&edit=wp_posts': 'new row',
  '&create=wp_users': 'alter table', '&create=': 'create table', '&indexes=wp_posts': 'indexes', '&foreign=wp_posts': 'foreign key', '&trigger=wp_posts': 'trigger', '&check=wp_posts': 'check', '&view=': 'view', '&event=': 'event',
  '&procedure=': 'procedure', '&sql=': 'SQL', '&import=': 'import', '&dump=': 'export', '&schema=': 'schema', '&privileges=': 'privileges', '&user=': 'user', '&database=': 'database', '&select=wp_posts&columns%5B0%5D%5Bcol%5D=ID&order%5B0%5D=ID': 'data with columns and order'};
for (const [url, name] of Object.entries(PAGES)) { await go(RW + url); await audit(name); }
await go('http://127.0.0.1:18437/?server=db&username=site'); await audit('databases');
await go(RW + '&dump='); v = await ev(`document.querySelector('[name=db_style]').ariaLabel + '/' + document.querySelector('[name=data_style]').ariaLabel`); ok('names of the fields: export', v === 'Database/Data', v);
await go(RW + '&create=wp_users'); v = await ev(`document.querySelector('#content [name=name]').ariaLabel + '/' + document.querySelector('[name="fields[1][unsigned]"]').ariaLabel + '/' + document.querySelector('[name=Collation]').ariaLabel`); ok('names of the fields: table', v === 'Table name/Options: unsigned/collation', v);
await go(RW + '&user='); v = await ev(`[...document.querySelectorAll('#content input[name^="grants["][type=checkbox]')].slice(0, 2).map(e => e.ariaLabel).join('/')`); ok('names of the fields: privileges', v === 'All privileges/Grant option', v); await go(RW + '&create=wp_users');
await ev(`document.querySelector('[name="add[1]"]').click()`); await sleep(300); await audit('alter table with a new column');
await go(RW); await ev(`{const f = document.querySelector('#nav-filter'); f.value = 'term'; f.oninput()}`); v = await text('#nav-count'); ok('filter: the result is announced', v === 'Tables: 2' && await ev(`document.querySelector('#nav-count').getAttribute('role') === 'status'`), v);
// schema with the keyboard and as text
await send('Network.deleteCookies', {name: 'adminer_schema-shop', url: 'http://127.0.0.1:18437/'}); await go(SHOP); v = await text('.schema-links tbody tr:first-child td, .schema-links summary'); ok('schema: links as text', /^Links between the tables \(7\)/.test(v) && /\.\w+/.test(v) && /Foreign key/.test(v), v);
await ev(`document.querySelector('.schema-links').open = true`); await audit('schema with the list of links'); await shot('schema-links');
const position = `(() => { const t = [...document.querySelectorAll('#schema .table')].find(t => t.querySelector('b').textContent === 'orders'); t.querySelector('a').focus(); return [t.offsetLeft, t.offsetTop]; })()`;
const start = await ev(position); for (const [key, code] of [['ArrowDown', 40], ['ArrowDown', 40], ['ArrowRight', 39]]) { await send('Input.dispatchKeyEvent', {type: 'keyDown', key, windowsVirtualKeyCode: code}); await send('Input.dispatchKeyEvent', {type: 'keyUp', key, windowsVirtualKeyCode: code}); }
v = await ev(position); ok('schema: arrow keys move a table', v[0] - start[0] === 20 && v[1] - start[1] === 40, [start, v]); v = await ev(ends); ok('schema: references follow a table moved with the keyboard', v.every(d => d < 4), v);
// everything can be reached with Tab, with a visible focus
await go(RW + '&select=wp_posts'); await ev(`window.reached = new Set(); window.unseen = []; document.activeElement.blur()`);
for (let i = 0; i < 45; i++) { await send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9}); await ev(`{const e = document.activeElement; reached.add(e); if (e !== document.body && getComputedStyle(e).outlineStyle === 'none') unseen.push(e.outerHTML.slice(0, 80))}`); }
v = await ev(`[reached.size, unseen.length, unseen[0]]`); ok('Tab: no trap, the focus is visible', v[0] > 40 && v[1] === 0, v);
await size(390, 844, true); for (const url of ['', '&select=wp_posts', '&schema=']) { await go(RW + url); await audit('phone ' + PAGES[url]); } await size(1360, 900);
// zoom at 400% of a 1280px window, high contrast
await size(320, 800); for (const url of Object.keys(PAGES)) { await go(RW + url); v = await ev(`document.documentElement.scrollWidth`); ok('400% zoom: no horizontal scroll in ' + PAGES[url], v <= 320, v); } await size(1360, 900);
await send('Emulation.setEmulatedMedia', {features: [{name: 'forced-colors', value: 'active'}]}); await go(RW); await shot('forced-colors'); ok('high contrast: the icons are visible', await ev(`(() => { const s = getComputedStyle(document.querySelector('#tables .ico')); return s.forcedColorAdjust === 'none' && s.backgroundColor !== 'rgba(0, 0, 0, 0)'; })()`)); await send('Emulation.setEmulatedMedia', {features: []});
for (const url of ['', '&select=wp_posts', '&table=wp_posts']) { await go(RO + url); await audit('read only ' + PAGES[url]); }
await go('http://127.0.0.1:18437/?lang=it'); await send('Page.setBypassCSP', {enabled: false});

// what a screen reader gets, in the order of reading
await send('Accessibility.enable'); await size(1360, 900);
const spoken = async url => { await go(url); await sleep(150); const nodes = (await send('Accessibility.getFullAXTree')).result.nodes, by = new Map(nodes.map(n => [n.nodeId, n])), out = []; const walk = n => { if (!n) return; if (!n.ignored) out.push(n.role?.value + ' ' + (n.name?.value || '').replace(/\s+/g, ' ').trim()); (n.childIds || []).forEach(c => walk(by.get(c))); }; walk(nodes[0]); return out; };
const inOrder = (list, wanted) => { let i = -1; return wanted.every(w => (i = list.indexOf(w, i + 1)) >= 0); };
v = await spoken(RW + '&select=wp_posts');
ok('spoken: menu, title, pages, filters, query, data', inOrder(v, ['link Skip to content', 'navigation Menu', 'list Tables', 'main ', 'heading wp_posts', 'navigation Pages of wp_posts', 'button Columns', 'combobox Column to search', 'combobox Operator', 'searchbox Value to search', 'button Apply', 'StaticText SQL query: SELECT * FROM `wp_posts` LIMIT 50.', 'table Data of wp_posts', 'columnheader ID', 'link edit, ID 1', 'checkbox Select, ID 1']), v.filter(x => !/^(StaticText|InlineTextBox|generic|none|cell|option|listitem)/.test(x)).slice(20, 75));
ok('spoken: no signs in the names', !v.some(x => /^(link|button|heading|columnheader) .*[»›▾▴↑↓+]/.test(x)), v.filter(x => /[»›▾▴↑↓+]/.test(x)).slice(0, 5));
v = await spoken(RW + '&edit=wp_posts&where%5BID%5D=1'); ok('spoken: function and value of a column', inOrder(v, ['combobox Function, post_title', 'textbox post_title']) || inOrder(v, ['combobox Function, post_name', 'textbox post_name']), v.filter(x => /^(combobox|textbox|spinbutton)/.test(x)).slice(0, 12));
v = await spoken(RW + '&dump='); ok('spoken: export', inOrder(v, ['group Output', 'group Format', 'radio CSV with commas', 'radio CSV with semicolons', 'checkbox Export structure of wp_posts', 'checkbox Export data of wp_posts']), v.filter(x => /^(group|radio|checkbox)/.test(x)).slice(0, 20));
v = await spoken(RW); ok('spoken: numbers in the list of tables are not links', !v.some(x => /^link (~|\?|\d+( |$))/.test(x)) && v.includes('table Tables and views'), v.filter(x => /^link (~|\?|\d+( |$))/.test(x)).slice(0, 4));
v = await ev(`{const a = document.querySelector('.skip'); a.focus(); a.click(); document.activeElement.id}`); ok('skip link goes to the title', v === 'title', v);
await shot('spoken-tables'); await go(RW + '&dump='); await shot('spoken-export'); await go(RW + '&edit=wp_posts&where%5BID%5D=1'); await shot('spoken-edit');

// keyboard shortcuts
await send('Page.setBypassCSP', {enabled: true});
const press = async (key, modifiers = 0, code = key.toUpperCase().charCodeAt(0)) => { const e = {key, modifiers, windowsVirtualKeyCode: code}; await send('Input.dispatchKeyEvent', {type: 'keyDown', ...e, ...(modifiers & 6 || key.length > 1 ? {} : {text: key})}); await send('Input.dispatchKeyEvent', {type: 'keyUp', ...e}); };
const search = () => ev(`location.search.replace(/^.*db=site&?/, '')`);
const jumps = async (from, base, wanted) => { for (const [key, to] of Object.entries(wanted)) { await go(base + from); await ev(`document.activeElement.blur()`); await leave(() => press(key)); v = await search(); ok(`shortcut ${key} from ${from || 'the database'}`, v === to, v); } };
await jumps('', RW, {s: 'schema=', a: 'database=', n: 'create=', p: 'privileges=', q: 'sql=', x: 'dump='});
await jumps('&select=wp_posts', RW, {s: 'table=wp_posts', a: 'create=wp_posts', n: 'edit=wp_posts', x: 'dump=wp_posts'}); await jumps('&table=wp_posts', RW, {d: 'select=wp_posts'}); await jumps('&indexes=wp_posts', RW, {d: 'select=wp_posts'});
await jumps('&select=published_posts', RW, {a: 'view=published_posts'});
await jumps('', RO, {s: 'schema=', q: 'sql='});
await go(RO + '&select=wp_posts'); v = await ev(`modernUi.keys.map(k => k[0]).join('')`); ok('shortcuts: read only has no commands which write', v === 'dsqx', v);
await go(RW + '&select=wp_posts'); await ev(`document.activeElement.blur()`); await press('/', 8); v = await ev(`document.activeElement.name + '|' + document.activeElement.value`); ok('shortcut /: search, without typing the sign', v === 'where[0][val]|', v);
await press('q'); await sleep(200); v = await ev(`document.activeElement.value + '|' + location.search.includes('sql=')`); ok('shortcuts: letters are typed in a field', v === 'q|false', v);
await ev(`document.activeElement.blur()`); await press('o'); v = await ev(`document.activeElement.name + '|' + ${visible('#fieldset-sort')}`); ok('shortcut o: sorting', v === 'order[0]|true', v);
await go(RW); await ev(`document.activeElement.blur()`); await press('/'); v = await ev(`document.activeElement.name`); ok('shortcut / in the list of tables', v === 'query', v);
await ev(`document.activeElement.blur()`); await press('F', 8 | (process.platform === 'darwin' ? 4 : 2), 70); v = await ev(`document.activeElement.id`); ok('Ctrl+Shift+F: filter of the tables', v === 'nav-filter', v);
await go(RW); await ev(`document.activeElement.blur()`); await press('s', process.platform === 'darwin' ? 4 : 2); await sleep(200); ok('shortcuts: Ctrl+S is not S', await search() === '');
await press('?', 8); ok('shortcut ?: help', await ev(`document.querySelector('#shortcuts').open`)); await shot('shortcuts'); await audit('shortcuts');
await press('q'); await sleep(200); ok('shortcuts: not under the help', await search() === '');
await ev(`document.querySelector('#shortcuts input').click(); document.querySelector('#shortcuts button').click(); document.activeElement.blur()`); await press('q'); await sleep(200); ok('shortcuts: switched off', await search() === '' && !await ev(`document.querySelector('#shortcuts').open`));
await go(RW); await ev(`document.activeElement.blur()`); await press('?', 8); ok('shortcuts: still off in the next page', !await ev(`!!document.querySelector('#shortcuts')`));
await ev(`document.querySelector('#shortcuts-open').click()`); ok('help from the sidebar also when they are off', await ev(`document.querySelector('#shortcuts').open && !document.querySelector('#shortcuts input').checked`)); await ev(`document.querySelector('#shortcuts input').click()`);
await size(320, 800); v = await ev(`document.querySelector('#shortcuts').scrollWidth <= document.querySelector('#shortcuts').clientWidth`); ok('help at 400% zoom', v); await shot('shortcuts-narrow'); await size(1360, 900);
// changes not saved: ask before leaving
await go(RW + '&edit=wp_posts&where%5BID%5D=1'); await ev(`{window.asked = 0; window.confirm = () => { asked++; return false; }; const e = document.querySelector('[name="fields[post_name]"]'); e.value += 'x'; e.dispatchEvent(new Event('input', {bubbles: true})); document.activeElement.blur(); 1}`);
await press('s'); await sleep(200); v = await ev(`asked + '|' + location.search.includes('edit=')`); ok('shortcuts: unsaved changes are not lost', v === '1|true', v);
await send('Page.setBypassCSP', {enabled: false});

// path
const path = `[...document.querySelectorAll('#breadcrumb > a:not(.new-row), #breadcrumb > .here')].filter(e => e.offsetWidth).map(e => e.textContent.trim()).join(' » ')`;
for (const [url, name] of Object.entries({
  '': 'site',
  '&table=wp_posts': 'site » Table: wp_posts',
  '&select=wp_posts': 'site » Table: wp_posts',
  '&select=published_posts': 'site » View: published_posts',
  '&create=wp_posts': 'site » Table: wp_posts',
  '&indexes=wp_posts': 'site » Table: wp_posts',
  '&edit=wp_posts&where%5BID%5D=1': 'site » Table: wp_posts',
  '&sql=': 'site » SQL command',
  '&dump=': 'site » Export',
  '&schema=': 'site » Database schema',
})) {
  await go(RW + url); v = await ev(path); ok('path: ' + (url || 'database'), v === 'MariaDB » db » ' + name, v);
}
await go('http://127.0.0.1:18437/?server=db&username=site'); v = await ev(path); ok('path: server', v === 'MariaDB » db', v);

// bar at the top, sidebar, sections of the structure
await send('Page.setBypassCSP', {enabled: true}); await size(1360, 900); await go(RW + '&table=wp_posts');
v = await text('.section-tabs button'); ok('structure: sections with their number', v === 'Columns 9/Indexes 3/Foreign keys 0/Checks 0/Triggers 0', v);
await ev(`document.querySelector('#tab-columns').focus()`); await press('ArrowRight', 0, 39); v = await ev(`document.activeElement.id + '|' + [...document.querySelectorAll('.section-panel')].filter(e => e.offsetHeight).map(e => e.id)`); ok('structure: arrows change the section', v === 'tab-indexes|panel-indexes', v);
await ev(`document.querySelector('#tab-triggers').click()`); ok('structure: empty section', /None in this table/.test(await ev(`document.querySelector('#panel-triggers').innerText`))); await audit('structure, empty section');
await ev(`location.hash = 'indexes'`); await sleep(200); ok('structure: section after a change of the address', await ev(visible('#panel-indexes'))); await go(RW); await go(RW + '&table=wp_posts#indexes'); ok('structure: section from the address', await ev(visible('#panel-indexes')));
v = await ev(`(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return [r('.nav-db').bottom <= r('#breadcrumb').top, r('.logout').bottom <= r('.nav-db').bottom, r('#breadcrumb .new-row').top === r('#jump input').top]; })()`); ok('bar at the top covers nothing', v.every(Boolean), v);
await ev(`document.querySelector('#sidebar-toggle').click()`); await go(RW); v = await ev(`${visible('#tables')} + '|' + document.querySelector('#sidebar-toggle').getAttribute('aria-expanded') + '|' + ${visible('.nav-db')}`); ok('sidebar closed, also in the next page', v === 'false|false|true', v); await audit('sidebar closed');
await ev(`document.activeElement.blur()`); await press('F', 8 | (process.platform === 'darwin' ? 4 : 2), 70); ok('the filter opens the sidebar', await ev(`document.activeElement.id === 'nav-filter'`)); await ev(`document.querySelector('#sidebar-toggle').ariaExpanded === 'true' || document.querySelector('#sidebar-toggle').click(); localStorage.removeItem('modern-ui-sidebar')`);
await size(810, 800); await go(RW + '&table=wp_posts'); v = await ev(`document.querySelector('.nav-db').lastElementChild.getBoundingClientRect().right <= document.querySelector('.logout').getBoundingClientRect().left`); ok('bar at the top: nothing overlaps at 810px', v); await shot('bar-810');
// icons of the columns, drawn like the others
await go(RW + '&create=wp_users'); v = await ev(`['plus', 'cross', 'move'].map(n => { const e = [...document.querySelectorAll('#edit-fields .icon-' + n)].find(x => x.offsetWidth), b = e && getComputedStyle(e, '::before'); return !!e && e.offsetWidth === 28 && getComputedStyle(e).backgroundImage === 'none' && b.maskImage.startsWith('url'); })`); ok('icons of the columns', v.every(Boolean), v); await shot('icons');
// arrow of the lists
await go(RW + '&select=wp_posts'); v = await ev(`[...document.querySelectorAll('select')].filter(e => e.offsetWidth && !e.closest('#lang')).map(e => { const s = getComputedStyle(e); return s.appearance === 'none' && s.backgroundImage.startsWith('url') && parseFloat(s.paddingRight) >= 30; })`); ok('lists: arrow far from the border', v.length > 2 && v.every(Boolean), v);
// main pages next to the database, with the longer Italian texts
await click(`{const l = document.querySelector('#lang select'); l.value = 'it'; l.form.submit()}`);
for (const [width, texts] of [[801, false], [1001, false], [1239, false], [1240, true], [1500, true]]) {
  await size(width, 800); await sleep(100);
  v = await ev(`(() => {
    const r = e => e.getBoundingClientRect(), bar = [...document.querySelectorAll('.nav-db > *')].filter(e => e.offsetWidth), links = [...document.querySelectorAll('.nav-db .nav-main a')];
    return [links.length === 4, links.every(a => a.title && a.querySelector('.ico')), links.every(a => (a.querySelector('span').offsetWidth > 1) === ${texts}),
      bar.every((e, i) => !i || r(e).left >= r(bar[i - 1]).right), r(bar[bar.length - 1]).right <= r(document.querySelector('#lang')).left, r(document.querySelector('#lang')).right <= r(document.querySelector('.logout')).left,
      r(document.querySelector('#lang label')).top >= 0 && r(document.querySelector('#lang label')).bottom <= 60, document.querySelector('.lang-code').textContent === 'IT', document.querySelector('#lang select').selectedOptions[0].text === 'Italiano'];
  })()`);
  ok('main pages in the bar at ' + width + 'px', v.every(Boolean), v);
}
await shot('bar-italian');
await click(`{const l = document.querySelector('#lang select'); l.value = 'en'; l.form.submit()}`);
await size(1360, 900); const SLATE = 'http://slate.localhost:18439/'; await login(SLATE, 'site'); for (const url of ['', '&select=wp_posts', '&table=wp_posts', '&edit=wp_posts&where%5BID%5D=1', '&sql=', '&schema=']) { await go(SLATE + RW.slice(RW.indexOf('?')) + url); await audit('slate ' + PAGES[url]); }
await send('Page.setBypassCSP', {enabled: false});

// logout
await go(RW); await click(`document.querySelector('#logout').click()`); ok('logout', await ev(`!!document.querySelector('[name="auth[password]"]')`));
ok('no errors in the console', !errors.length, errors);
console.log(`${passed} passed, ${failed} failed`);
chrome.kill(); process.exit(failed ? 1 : 0);
