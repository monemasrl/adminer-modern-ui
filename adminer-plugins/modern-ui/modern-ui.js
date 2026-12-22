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
    // highlight the references of the table under the pointer
    tables.forEach(t => {
      const ids = new Set($$('.references', t).map(key));
      const mark = on => $$('.references', canvas).forEach(e => e.classList.toggle('on', on && ids.has(key(e))));
      t.onmouseenter = () => mark(true); t.onmouseleave = () => mark(false);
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
  if (f) f.oninput = () => $$('#tables li').forEach(li => { li.hidden = !li.textContent.toLowerCase().includes(f.value.trim().toLowerCase()); });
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
})();
