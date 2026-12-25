// Touches which are not possible from PHP. If an element is missing, the page stays usable. `modernUi` holds the texts.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const q = new URLSearchParams(location.search);
  const mysql = document.body.classList.contains('modern-ui-sql');
  const title = $('#title'), home = $('#tables-views');
  if (title) {
    const doc = $('.doc', title); if (doc) doc.remove();
    if (modernUi.title) title.textContent = modernUi.title;
    else if (q.get('select') || q.get('table') || q.get('create') || q.get('view')) title.textContent = title.textContent.trim().replace(/^[^:]+:\s*/, '');
  }
  // the sidebar has no name of the application, the title of the page is its main heading
  if (title) { title.setAttribute('role', 'heading'); title.ariaLevel = 1; $$('#content h3').forEach(h => { h.setAttribute('role', 'heading'); h.ariaLevel = 2; }); }
  const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
  const schema = $('#schema-link'); if (schema && title) { // next to the title and not in it, the name of the page is only its text
    const row = el('div', {className: 'title-row'}); title.before(row); row.append(title, schema);
  }
  // first line: path, search and the main command; second line: title and pages of the table
  const pages = $('.tabs');
  if (title && pages) {
    const add = $('.new-row', pages), jump = $('#jump'); if (add && jump) $('#breadcrumb').append(add);
    const row = el('div', {className: 'title-row'}); title.before(row); row.append(title, pages);
  }
  // the sidebar can be closed, the choice is remembered
  const toggle = $('#sidebar-toggle'), SIDEBAR = 'modern-ui-sidebar';
  const sidebar = open => { document.documentElement.classList.toggle('sidebar-closed', !open); toggle.ariaExpanded = String(open); };
  if (toggle) {
    try { sidebar(localStorage.getItem(SIDEBAR) !== 'closed'); } catch {}
    toggle.onclick = () => { const open = document.documentElement.classList.contains('sidebar-closed'); sidebar(open); try { localStorage.setItem(SIDEBAR, open ? 'open' : 'closed'); } catch {} };
  }
  // structure: the sections are tabs with the number of their items
  // import: area for the files, below it the button and the options on one row
  const file = q.has('import') && $('#sql-file');
  if (file) {
    const form = $('#form'), box = file.parentNode, run = $('input[type=submit]:not([name])', box), row = el('div', {className: 'import-run'}, run);
    form.classList.add('import-form'); run.value = modernUi.import;
    [...box.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); });
    $('label[for=sql-file]').append(`: ${modernUi.dropFiles}`);
    if ($$(':scope > fieldset', form).length === 1) row.append(...$$(':scope > p > label', form)); // otherwise the options belong to all the boxes
    box.append(row);
    ['dragover', 'dragleave', 'drop'].forEach(type => file.addEventListener(type, () => file.classList.toggle('over', type === 'dragover')));
  }
  const grid = q.get('table') && $('#content > .scrollable');
  if (grid) {
    const sections = [[grid, modernUi.columns, 'columns']];
    ['indexes', 'foreign-keys', 'checks', 'triggers'].forEach(id => {
      const h = document.getElementById(id), box = h && h.closest('#content > div'); if (!box) return;
      h.classList.add('sr-only');
      if (!$('table', box)) box.append(el('p', {className: 'section-empty', textContent: modernUi.none}));
      sections.push([box, modernUi[id], id]);
    });
    if (sections.length > 1) {
      const list = el('div', {className: 'section-tabs', role: 'tablist', ariaLabel: modernUi.sections});
      const show = (i, focus) => sections.forEach(([box, , id], j) => { box.hidden = i !== j; const t = list.children[j]; t.ariaSelected = String(i === j); t.tabIndex = i === j ? 0 : -1; if (i === j && focus) t.focus(); });
      sections.forEach(([box, name, id], i) => {
        const count = $$('tbody tr', box).length;
        box.classList.add('section-panel'); box.id = 'panel-' + id; box.setAttribute('role', 'tabpanel'); box.setAttribute('aria-labelledby', 'tab-' + id);
        list.append(el('button', {type: 'button', id: 'tab-' + id, role: 'tab', onclick: () => show(i), onkeydown: e => {
          const last = sections.length - 1, step = document.dir === 'rtl' ? -1 : 1;
          const to = {ArrowRight: i + step, ArrowLeft: i - step, Home: 0, End: last}[e.key]; if (to === undefined) return;
          e.preventDefault(); show(to < 0 ? last : to > last ? 0 : to, true);
        }}, name + ' ', el('span', {className: 'count', textContent: count})));
        list.lastChild.setAttribute('aria-controls', box.id);
      });
      grid.before(list);
      const fromHash = () => show(Math.max(0, sections.findIndex(s => '#' + s[2] === location.hash)));
      fromHash(); addEventListener('hashchange', fromHash);
    }
  }
  const canvas = $('#schema');
  if (canvas) {
    title.firstChild.data = title.firstChild.data.replace(/:.*/, '');
    const box = document.createElement('div'); box.className = 'schema-canvas';
    canvas.before(box); box.append(canvas);
    const tables = $$('.table', canvas), linked = t => $('.references', t);
    // the horizontal and vertical parts of a reference have the same key in their id
    const key = e => e.id.startsWith('refl') ? e.id.slice(4) : e.id.replace(/^ref.(.+)-\d+$/, '$1');
    const note = modernUi.wordpress.length ? modernUi.wordpressNote : tables.length && !tables.some(linked) ? modernUi.noKeys : '';
    if (note) { const p = document.createElement('p'); p.className = 'schema-note'; p.textContent = note; box.before(p); }
    // a reference starts at the row of its column, the rows are 1.25em high
    const implied = new Set();
    tables.forEach(t => $$('[id^="refs"]', t).forEach(e => {
      const column = $$('span', t)[Math.round(parseFloat(e.style.top) / 1.25) - 1];
      if (column && modernUi.wordpress.some(w => w[0] === $('b', t).textContent && w[1] === column.textContent)) implied.add(key(e));
    }));
    $$('.references', canvas).forEach(e => e.classList.toggle('implied', implied.has(key(e))));
    // the lines are only drawn: list the links also as text
    const columnOf = e => $$('span', e.parentNode)[Math.round(parseFloat(e.style.top) / 1.25) - 1]?.textContent;
    const links = tables.flatMap(t => $$('[id^="refs"]', t).map(e => [e, document.getElementById('refd' + e.id.slice(4))])).filter(([, d]) => d);
    if (links.length) {
      const cell = e => el('td', {}, el('a', {href: $('a', e.parentNode).href, textContent: $('b', e.parentNode).textContent}), '.' + columnOf(e));
      const head = [modernUi.from, modernUi.to, modernUi.kind].map(text => el('th', {scope: 'col', textContent: text}));
      const rows = links.map(([s, d]) => el('tr', {}, cell(s), cell(d), el('td', {textContent: implied.has(key(s)) ? modernUi.wordpressLink : modernUi.foreignKey})));
      box.after(el('details', {className: 'schema-links'}, el('summary', {textContent: `${modernUi.links} (${links.length})`}),
        el('table', {}, el('thead', {}, el('tr', {}, ...head)), el('tbody', {}, ...rows))));
    }
    box.setAttribute('role', 'group'); box.ariaLabel = modernUi.canvas;
    $$('.table i', canvas).forEach(i => i.append(el('small', {className: 'sr-only', textContent: ' ' + modernUi.primary})));
    // Adminer puts all the tables without references in one column: arrange them in rows below the others
    const saved = typeof tablePos === 'object' ? tablePos : {}, name = t => $('b', t).textContent;
    const free = tables.filter(t => !linked(t) && !saved[name(t)]), fixed = tables.filter(t => !free.includes(t));
    const unit = parseFloat(getComputedStyle(canvas).fontSize), gap = 1.5 * unit;
    if (free.length) {
      const top = Math.max(0, ...fixed.map(t => t.offsetTop + t.offsetHeight + gap)), width = Math.max(...free.map(t => t.offsetWidth));
      const bottoms = Array(Math.max(1, Math.floor((box.clientWidth - canvas.offsetLeft - 24 + gap) / (width + gap)))).fill(top);
      free.forEach(t => {
        const i = bottoms.indexOf(Math.min(...bottoms));
        t.style.width = width / unit + 'em'; t.style.left = i * (width + gap) / unit + 'em'; t.style.top = bottoms[i] / unit + 'em';
        bottoms[i] += t.offsetHeight + gap;
      });
    }
    const fit = () => {
      canvas.style.width = Math.max(...tables.map(t => t.offsetLeft + t.offsetWidth)) / unit + 'em';
      canvas.style.height = Math.max(...tables.map(t => t.offsetTop + t.offsetHeight)) / unit + 'em';
    };
    if (tables.length) { fit(); addEventListener('mouseup', fit); }
    box.append(el('span', {id: 'schema-move', hidden: true, textContent: modernUi.move}));
    // highlight the references of the table under the pointer or with the focus
    tables.forEach(t => {
      const ids = new Set($$('.references', t).map(key));
      const mark = on => $$('.references', canvas).forEach(e => e.classList.toggle('on', on && ids.has(key(e))));
      t.onmouseenter = () => mark(true); t.onmouseleave = () => mark(false);
      t.addEventListener('focusin', () => mark(true)); t.addEventListener('focusout', () => mark(false));
      // move the table also with the keyboard, through the functions of Adminer for the mouse
      const a = $('a', t); a.title = modernUi.move; a.setAttribute('aria-describedby', 'schema-move');
      a.onkeydown = event => {
        const [dx, dy] = {ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20]}[event.key] || [];
        if (dx === undefined || event.altKey || event.ctrlKey || event.metaKey || typeof schemaMousedown !== 'function') return;
        event.preventDefault();
        const to = {clientX: Math.max(dx, -t.offsetLeft), clientY: Math.max(dy, -t.offsetTop)};
        schemaMousedown.call(t, {button: 0, clientX: 0, clientY: 0}); document.onmousemove(to); document.onmouseup(to);
        fit(); a.scrollIntoView({block: 'nearest', inline: 'nearest'});
      };
    });
  }
  if (home) {
    // align the actions with the list, even with search results or a message above it
    const list = $('#content .scrollable'), actions = $('.db-actions');
    if (list && actions) {
      const align = () => $('#content').style.setProperty('--actions-top', Math.round(list.getBoundingClientRect().top - list.closest('#content > div').getBoundingClientRect().top) + 'px');
      align();
      addEventListener('resize', align);
      if (document.fonts) document.fonts.ready.then(align);
    }
    // the CSS hides some columns in MySQL, views span only the visible ones
    if (mysql) $$('#content td[colspan="6"]').forEach(td => { td.colSpan = 3; });
    // table names open the data
    $$('.checkable tbody th a', $('#content')).forEach(a => { a.href = a.href.replace('&table=', '&select='); a.title = modernUi.open; });
  }
  // filter of the tables in the sidebar
  const f = $('#nav-filter');
  if (f) f.oninput = () => {
    const items = $$('#tables li'), text = f.value.trim().toLowerCase();
    items.forEach(li => { li.hidden = !li.textContent.toLowerCase().includes(text); });
    const found = items.filter(li => !li.hidden).length, count = $('#nav-count');
    if (count) { count.textContent = `${modernUi.tables}: ${found}`; count.classList.toggle('sr-only', found > 0); }
  };
  const cur = $('#tables [aria-current]'); if (cur) cur.scrollIntoView({block: 'nearest'});
  const apply = $('#form:has(#fieldset-search) > fieldset:last-of-type input[type=submit]'); if (apply) apply.value = modernUi.apply;
  const columns = $('#legend-select .toggle'); if (columns) columns.textContent = modernUi.columns;
  $$('#content td i').forEach(i => { if (i.textContent === 'NULL') i.className = 'null'; });
  $$('select option').forEach(o => {
    // set the value first, it defaults to the text
    if (o.value === 'LIKE %%') { o.value = 'LIKE %%'; o.textContent = modernUi.contains; }
    if (o.value === '' && o.closest('td.function')) { o.value = ''; o.textContent = modernUi.value; }
  });
  // headers of numeric columns
  const row = $('#table tbody tr'), head = $('#table thead tr');
  if (row && head) [...row.children].forEach((c, i) => { if (c.classList.contains('number') && head.children[i]) head.children[i].classList.add('number'); });

  // names of the fields for screen readers: Adminer prints some of them only next to the field
  const clean = text => (text || '').replace(/\s+/g, ' ').replace(/\(\d*\)$|^[)\s]+/g, '').replace(/[:\s]+$/, '').trim();
  const FIELD = 'input:not([type=hidden], [type=submit], [type=button], [type=image]), select, textarea, pre[role=textbox]';
  const before = e => { // the text between the previous field and this one
    let text = '';
    for (let n = e.previousSibling; n; n = n.previousSibling) {
      if (n.nodeType === 1 && (n.matches(FIELD + ', br, button, input') || $(FIELD, n))) break;
      if (n.nodeType === 3 || (n.nodeType === 1 && !n.matches('script, datalist, .sr-only'))) text = n.textContent + text;
    }
    return clean(text);
  };
  const word = e => (/\[([^\]\d][^\]]*)\]$/.exec(e.name) || ['', ''])[1].replace(/_/g, ' ');
  const nameOf = e => {
    if (e.name === 'auto_increment_col') return 'Auto Increment';
    if (e.matches('.jush-autocomplete')) return modernUi.suggestions;
    if (e.name === 'op') return modernUi.operator;
    const cell = e.closest('td, th'), line = cell && cell.parentNode, table = cell && cell.closest('table');
    const own = before(e); if (own && /[^\W_]/u.test(own)) return own;
    const first = line && ($('th', line) || line.cells[0]);
    if (first && first !== cell && !$(FIELD, first) && clean(first.textContent)) return clean(first.textContent);
    const header = cell && table.tHead && table.tHead.rows[0] && table.tHead.rows[0].cells[cell.cellIndex];
    if (header && !header.contains(e)) { const shown = clean(header.innerText), at = header.textContent.toLowerCase().indexOf(shown.toLowerCase()); // the CSS prints it in capitals
      const text = at < 0 ? shown : header.textContent.substr(at, shown.length), part = word(e); if (text) return part ? `${text}: ${part}` : text; }
    const legend = e.closest('fieldset') && $('legend', e.closest('fieldset'));
    if (legend && clean(legend.textContent)) return clean(legend.textContent);
    return e.matches('pre') ? modernUi.editor : clean((e.placeholder || '').replace(/^\(|\)$/g, '') || word(e) || e.name.replace(/_/g, ' '));
  };
  const nameFields = () => $$(FIELD).forEach(e => {
    if ([...e.labels || []].some(l => clean(l.textContent)) || e.ariaLabel || e.getAttribute('aria-labelledby')) return;
    const name = clean(e.title) || nameOf(e); if (name) e.ariaLabel = name;
  });
  const format = (text, value) => text.replace('{name}', () => value);
  const attr = (e, values) => { if (e) Object.entries(values).forEach(([k, v]) => v === null ? e.removeAttribute(k) : e.setAttribute(k, v)); };
  const table = modernUi.table || (title ? title.textContent.trim() : '');

  // What a screen reader says. The names come before nameFields(), which gives a name only to the fields without one.
  const speak = () => {
    // filters of the data
    $$('#fieldset-search select[name$="[col]"]').forEach(e => attr(e, {'aria-label': modernUi.searchColumn, 'aria-labelledby': null}));
    $$('#fieldset-search select[name$="[op]"]').forEach(e => attr(e, {'aria-label': modernUi.operator, 'aria-labelledby': null}));
    $$('#fieldset-search input[name$="[val]"]').forEach(e => attr(e, {'aria-label': modernUi.searchValue, 'aria-labelledby': null}));
    // rows of the data: "Edit, ID 1" instead of many equal "edit"
    $$('#table tbody tr').forEach(tr => {
      const a = $('a[href*="&edit="]', tr); if (!a || tr.dataset.spoken) return;
      const where = [...new URL(a.href).searchParams].filter(([k]) => k.startsWith('where[')).map(([k, v]) => k.slice(6, -1) + ' ' + v).join(', ') || `${modernUi.row} ${tr.rowIndex}`;
      attr(a, {title: a.textContent.trim(), 'aria-label': `${a.textContent.trim()}, ${where}`, 'aria-labelledby': null}); attr($('input[type=checkbox]', tr), {'aria-label': `${modernUi.select}, ${where}`, 'aria-labelledby': null});
      tr.dataset.spoken = 1;
    });
    // edit of a row
    $$('td.function select').forEach(e => { const th = $('th', e.closest('tr')); if (th) attr(e, {'aria-label': `${modernUi.function}, ${clean(th.textContent)}`, 'aria-labelledby': null}); });
    // export
    $$('input[type=radio][value="csv"]').forEach(e => { e.ariaLabel = 'CSV ' + modernUi.commas; });
    $$('input[type=radio][value="csv;"]').forEach(e => { e.ariaLabel = 'CSV ' + modernUi.semicolons; });
    $$('input[name="tables[]"][type=checkbox], input[name="data[]"]').forEach(e => { if (q.has('dump')) e.ariaLabel = format(e.name === 'data[]' ? modernUi.exportData : modernUi.exportStructure, e.value); });
    // the highlighted SQL is made of dozens of pieces: hide it and give the whole text once
    $$('#content p > code').forEach(code => {
      $$('a[href]', code).forEach(a => { a.tabIndex = -1; }); // still links for the mouse
      const text = code.textContent.replace(/\s+/g, ' ').trim(); if (code.dataset.spoken === text || !/\s/.test(text)) return;
      attr(code, {'aria-hidden': 'true'});
      const old = code.nextElementSibling; if (old && old.matches('.sr-only')) old.remove();
      code.after(el('span', {className: 'sr-only', textContent: `${modernUi.query}: ${text}. `})); code.dataset.spoken = text;
    });
    // tables: names, headers and layout
    $$('#content table').forEach(t => {
      if (t.matches('.layout')) attr(t, {role: 'presentation'});
      else if (!t.ariaLabel) {
        let h = t.closest('.scrollable') || t; while (h && !(h.previousElementSibling && h.previousElementSibling.matches('h3'))) h = h.id === 'content' ? null : h.previousElementSibling || h.parentElement;
        const near = h && clean(h.previousElementSibling.textContent);
        t.ariaLabel = q.get('select') ? format(modernUi.dataOf, table) : near || (q.get('table') ? format(modernUi.columnsOf, table) : title ? title.textContent.trim() : '') || table;
      }
      if (!t.matches('.layout')) { $$('thead th', t).forEach(th => { th.scope = 'col'; }); $$('tbody th', t).forEach(th => { th.scope = 'row'; }); }
    });
    // touch screens: the header is only the name of the column, its type is the name of the button
    $$('#content thead th > .info').forEach(b => {
      const name = clean(b.previousElementSibling.textContent);
      attr(b.parentNode, {'aria-label': name}); attr(b, {'aria-label': `${name}: ${b.title}`});
    });
    // groups of choices in the layout tables, their name is in the row header
    $$('#content table.layout td').forEach(td => {
      const th = $('th', td.parentNode); if (th && $$('input[type=radio], input[type=checkbox], select', td).length > 1) attr(td, {role: 'group', 'aria-label': clean(th.textContent)});
    });
    // links which open a part of the page are buttons with a state
    $$('#content a.toggle').forEach(a => {
      const target = document.getElementById((a.getAttribute('href') || '').slice(1)); if (!target) return;
      const closed = target.classList.contains('hidden'); attr(a, {role: 'button', 'aria-expanded': String(!closed)});
      if (!a.dataset.spoken) { a.dataset.spoken = 1; a.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); a.click(); } }); a.addEventListener('click', () => setTimeout(speak)); }
    });
  };
  if (title) attr($('#legend-search .toggle'), {href: null}); // always open
  // list of tables: the numbers were links with names like "16 KB", their pages are in the tabs of the table
  if (home) $$('#content .checkable tbody td a').forEach(a => { attr(a, {href: null, title: null}); if (a.textContent.trim() === '?') { a.textContent = '–'; a.ariaLabel = modernUi.unknown; a.setAttribute('role', 'img'); } });
  // path: words instead of signs
  const path = $('#breadcrumb');
  if (path) {
    path.ariaLabel = modernUi.path;
    // database system » server » database » type: name, the last part is the current page
    let rest = ''; // text after the last link
    [...path.childNodes].forEach(n => { if (n.nodeType === 3) { rest = clean(n.data.replace(/»/g, '')) || rest; n.remove(); } });
    const links = $$(':scope > a:not(.new-row)', path), [driver, server, db] = links, last = links[links.length - 1];
    if (document.body.classList.contains('modern-ui-no-server')) attr(driver, {href: null}); // it leads to the login
    const type = ['procedure', 'function', 'event'].find(k => q.get(k));
    const object = ['select', 'table', 'create', 'edit', 'indexes', 'foreign', 'check', 'trigger', 'view'].map(k => q.get(k)).find(Boolean);
    const isView = $$('#tables a.view').some(a => a.textContent.trim() === object);
    const name = object ? `${modernUi.objects[isView ? 'view' : 'table']}: ${object}`
      : type ? `${modernUi.objects[type]}: ${q.get(type)}`
      : home ? q.get('db')
      : server && title ? title.textContent.trim().split(': ' + q.get('db'))[0] : rest; // the database is already in the path
    if (object && links.length > 3 && last.textContent.trim() === object) last.textContent = name; // pages of a row, of the indexes...
    else if (name && !(db && db.textContent.trim() === name)) {
      const here = el('span', {className: 'here', textContent: name});
      here.setAttribute('aria-current', 'page');
      if (last) last.after(here); else path.append(here);
    }
    $$(':scope > a', path).forEach(a => { a.title = ''; a.removeAttribute('title'); });
    if (server) server.ariaLabel = `${modernUi.server}: ${server.textContent}`; if (db) db.ariaLabel = `${modernUi.database}: ${db.textContent}`;
    attr($('#jump input[type=search]'), {'aria-label': modernUi.searchTables});
  }
  const tabs = $('.tabs'); attr(tabs, {role: 'navigation', 'aria-label': format(modernUi.pagesOf, table)});
  const tab = $('.tabs [aria-current]'), db = q.get('db');
  if (title) document.title = [title.textContent.trim(), tab && tab.textContent, db, 'Adminer'].filter(Boolean).join(' - ');
  attr($('#menu'), {'aria-label': modernUi.menu}); attr($('#tables'), {'aria-label': modernUi.tables}); $$('#menu .nav-label').forEach(e => { if (e.closest('.nav-tables')) attr(e, {'aria-hidden': 'true'}); });
  speak();
  nameFields();
  // Adminer adds fields later: columns, rows, the editor
  let waiting = false;
  new MutationObserver(() => { if (!waiting) { waiting = true; setTimeout(() => { waiting = false; speak(); nameFields(); }, 50); } }).observe(document.body, {childList: true, subtree: true});
  $$('#content table:not(.layout) th:empty').forEach(th => th.setAttribute('role', 'cell'));
  // keyboard shortcuts; the pages come from PHP, which knows what is allowed
  if (modernUi.keys) {
    const t = modernUi.keysText, mac = /mac|iphone|ipad/i.test(navigator.platform), STORE = 'modern-ui-shortcuts';
    let on = true, dirty = false;
    try { on = localStorage.getItem(STORE) !== 'off'; } catch {} // the storage can be blocked
    const seen = e => e && e.offsetHeight > 0;
    const search = () => [$('#fieldset-search input[name$="[val]"]'), $('#content input[type=search][name=query]'), $('#jump input[type=search]')].find(seen);
    const sort = $('#legend-sort .toggle');
    const focusSort = () => { if ($('#fieldset-sort').classList.contains('hidden')) sort.click(); const s = $('#fieldset-sort select'); if (s) s.focus(); };
    const inPage = [['/', () => { const e = search(); if (e) { e.focus(); e.select(); } }, t.focusSearch], ...(sort ? [['o', focusSort, t.focusSort]] : []), ['?', () => help(), t.showShortcuts]];
    const filter = () => { if (toggle && f && !seen(f)) sidebar(true); if (!seen(f)) return false; f.focus(); f.select(); return true; };
    // changes which would be lost: the forms which only read (the filters, the choice of the rows) do not count
    document.addEventListener('input', e => { if (e.target.closest('#content form[method=post]') && !e.target.closest('.checkable, #table .check')) dirty = true; });
    const editable = e => e.isContentEditable || e.matches('textarea, select, input:not([type=checkbox], [type=radio], [type=submit], [type=button], [type=image], [type=file])');
    let dialog;
    const help = () => {
      if (!dialog) {
        const ctrl = mac ? '⌘' : 'Ctrl', shift = mac ? '⇧' : 'Shift', enter = mac ? '↩' : 'Enter';
        const list = (name, rows) => rows.length ? [el('h3', {textContent: name}), el('dl', {}, ...rows.map(([keys, text]) => el('div', {}, el('dt', {}, ...keys.map(k => el('kbd', {textContent: k}))), el('dd', {textContent: text}))))] : [];
        const box = el('input', {type: 'checkbox', checked: on, onchange: () => { on = box.checked; try { localStorage.setItem(STORE, on ? 'on' : 'off'); } catch {} }});
        const heading = el('h2', {id: 'shortcuts-title', textContent: t.shortcuts});
        dialog = el('dialog', {id: 'shortcuts'}, heading, el('label', {}, box, ' ' + t.singleKeys),
          el('div', {className: 'shortcuts-lists'},
            el('div', {}, ...list(t.goTo, [...modernUi.keys.map(([k, , text]) => [[k.toUpperCase()], text]), [mac ? ['⌃', '⌥', '1'] : ['Alt', 'Shift', '1'], t.home]])),
            el('div', {}, ...list(t.inPage, [...inPage.map(([k, , text]) => [[k.toUpperCase()], text]), ...(f ? [[[ctrl, shift, 'F'], f.placeholder]] : []), [[ctrl, 'K'], t.jump],
              [[ctrl, enter], t.send], ...(document.body.classList.contains('modern-ui-readonly') ? [] : [[[ctrl, shift, enter], t.saveStay], [[ctrl, t.click], t.editValue]])]))),
          el('form', {method: 'dialog'}, el('button', {textContent: t.close})));
        dialog.setAttribute('aria-labelledby', heading.id);
        document.body.append(dialog);
      }
      if (!dialog.open) dialog.showModal();
    };
    document.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.isComposing || e.repeat || (dialog && dialog.open)) return;
      const key = e.key.toLowerCase();
      if ((mac ? e.metaKey && !e.ctrlKey : e.ctrlKey) && e.shiftKey && !e.altKey && key === 'f') { if (filter()) e.preventDefault(); return; }
      // Shift is allowed for the signs, on many keyboards they need it
      if (!on || e.ctrlKey || e.metaKey || e.altKey || editable(e.target) || (e.shiftKey && /[a-z]/.test(key))) return;
      const action = inPage.find(([k]) => k === key), link = modernUi.keys.find(([k]) => k === key);
      if (!action && !link) return;
      e.preventDefault();
      if (action) action[1]();
      else if (!dirty || confirm(t.unsaved)) location.href = link[1];
    });
    const foot = $('.nav-foot'); if (foot) foot.append(el('button', {type: 'button', id: 'shortcuts-open', textContent: t.shortcuts, onclick: help}));
  }
  // printed after this script
  addEventListener('DOMContentLoaded', () => { const user = $('.logout'); if (user) { attr(user, {role: null, 'aria-label': null}); const name = $('span', user); if (name) user.prepend(el('i', {className: 'avatar', ariaHidden: 'true', textContent: name.textContent.trim().charAt(0).toUpperCase()})); attr($('#donation'), {'aria-label': $('#donation')?.title}); }
    // language before the user: closed it shows only the code, a flag would be the one of a country
    if (user) {
      const box = el('div', {className: 'nav-user'}), form = user.closest('form'), lang = $('#lang'), select = lang && $('select', lang);
      attr(box, {role: 'region', 'aria-label': modernUi.user});
      form.before(box);
      if (select) {
        select.title = select.selectedOptions[0].text;
        select.after(el('span', {className: 'lang-code', ariaHidden: 'true', textContent: select.value.toUpperCase()}));
        box.append(lang.closest('form'));
      }
      box.append(form);
    }
    // the sidebar is first on the screen: first also in the page, with a link to skip it
    const foot = $('#foot'), content = $('#content');
    if (foot && content && title) {
      const focused = document.activeElement, list = $('#tables'), before = $('[aria-owns]') || content, y = list ? list.scrollTop : 0;
      before.before(foot); if (list) list.scrollTop = y;
      if (focused !== document.body && document.activeElement !== focused) focused.focus();
      title.tabIndex = -1;
      document.body.prepend(el('a', {href: '#title', className: 'skip', textContent: modernUi.skip, onclick: e => { e.preventDefault(); title.focus(); title.scrollIntoView({block: 'nearest'}); }}));
    }
  });
})();
