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
  const schema = $('#schema-link'); if (schema && title) title.append(schema);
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
    if (header && !header.contains(e)) { const text = clean(header.innerText), part = word(e); if (text) return part ? `${text}: ${part}` : text; }
    const legend = e.closest('fieldset') && $('legend', e.closest('fieldset'));
    if (legend && clean(legend.textContent)) return clean(legend.textContent);
    return e.matches('pre') ? modernUi.editor : clean((e.placeholder || '').replace(/^\(|\)$/g, '') || word(e) || e.name.replace(/_/g, ' '));
  };
  const nameFields = () => $$(FIELD).forEach(e => {
    if ([...e.labels || []].some(l => clean(l.textContent)) || e.ariaLabel || e.getAttribute('aria-labelledby')) return;
    const name = clean(e.title) || nameOf(e); if (name) e.ariaLabel = name;
  });
  nameFields();
  // Adminer adds fields later: columns, rows, the editor
  let waiting = false;
  new MutationObserver(() => { if (!waiting) { waiting = true; setTimeout(() => { waiting = false; nameFields(); }, 50); } }).observe(document.body, {childList: true, subtree: true});
  $$('#content th:empty').forEach(th => th.setAttribute('role', 'cell'));
  // printed after this script
  addEventListener('DOMContentLoaded', () => { const user = $('.logout'); if (user) { user.setAttribute('role', 'region'); user.ariaLabel = modernUi.user; } });
})();
