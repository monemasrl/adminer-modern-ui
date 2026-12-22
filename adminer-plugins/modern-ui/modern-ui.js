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
