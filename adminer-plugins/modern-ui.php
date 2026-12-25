<?php

/** Modern interface: sidebar, tabs, actions panel, icons
* Files next to this one: modern-ui/modern-ui.css, modern-ui.js and inter.woff2.
* @link https://www.adminer.org/plugins/#use
* @license https://www.apache.org/licenses/LICENSE-2.0 Apache License, Version 2.0
*/
class AdminerModernUi extends Adminer\Plugin
{
    /** @var array{assets: string, readOnly: ?bool, hide: string[], shortcuts: bool, theme: string, badges: array<array{string, string}>} */
    private $options;

    /** @var array<array{string, string}> table and column of the references of WordPress drawn in the database schema */
    private $wordpress = [];

    /** References between the core tables of WordPress, which does not declare foreign keys: table.column => table.column, without prefix */
    private const WORDPRESS = [
        'posts.post_author' => 'users.ID',
        'posts.post_parent' => 'posts.ID',
        'postmeta.post_id' => 'posts.ID',
        'comments.comment_post_ID' => 'posts.ID',
        'comments.comment_parent' => 'comments.comment_ID',
        'comments.user_id' => 'users.ID',
        'commentmeta.comment_id' => 'comments.comment_ID',
        'usermeta.user_id' => 'users.ID',
        'termmeta.term_id' => 'terms.term_id',
        'term_taxonomy.term_id' => 'terms.term_id',
        'term_relationships.term_taxonomy_id' => 'term_taxonomy.term_taxonomy_id',
        'term_relationships.object_id' => 'posts.ID',
        'links.link_owner' => 'users.ID',
    ];

    /**
    * @param array $options
    *   assets: URL of the modern-ui/ directory, with a trailing slash
    *   readOnly: null prints nothing, true or false prints a badge next to the database name; true also hides the commands
    *     which write. It is NOT a protection: use a database user without write privileges.
    *   hide: commands to hide, by URL parameter (sql, import, dump, database, privileges, create, view, ...); also lang, logout
    *     and server (in the breadcrumb), useful if Adminer is opened by another application
    *   shortcuts: false disables the keyboard shortcuts of the plugin, those of Adminer stay
    *   theme: colors, '' (white and blue) or 'slate' (gray and blue)
    *   badges: more badges next to the database name, [text, tone], tone is neutral, warning or preview
    */
    public function __construct(array $options = [])
    {
        $this->options = $options + ['assets' => 'adminer-plugins/modern-ui/', 'readOnly' => null, 'hide' => [], 'shortcuts' => true, 'theme' => '', 'badges' => []];
    }

    private function readOnly(): bool
    {
        return $this->options['readOnly'] === true;
    }

    private function allowed(string $command): bool
    {
        return !in_array($command, $this->options['hide'], true)
            && (!$this->readOnly() || in_array($command, ['sql', 'dump', 'schema'], true));
    }

    private function asset(string $name): string
    {
        return $this->options['assets'] . $name . '?v=' . crc32((string) file_get_contents(__DIR__ . "/modern-ui/$name"));
    }

    // Hooks: a non-null value replaces the default implementation, null runs it afterwards.

    public function css()
    {
        return [$this->asset('modern-ui.css') => 'light'];
    }

    public function bodyClass()
    {
        // Adminer\JUSH is not defined yet on the pages without a connection
        echo ' modern-ui' . (defined('Adminer\JUSH') ? ' modern-ui-' . Adminer\JUSH : '') . ($this->readOnly() ? ' modern-ui-readonly' : '');
        echo $this->options['theme'] === 'slate' ? ' modern-ui-slate' : '';
        foreach (['lang', 'logout', 'server'] as $name) {
            echo in_array($name, $this->options['hide'], true) ? " modern-ui-no-$name" : '';
        }
    }

    public function navigation($missing)
    {
        if ($missing === 'auth') {
            return null; // login page: name, version, language and saved logins of Adminer
        }
        $adminer = Adminer\adminer();
        $inDb = Adminer\DB != '' && $missing === '' && ($_GET['ns'] ?? null) !== '';
        if ($_POST && $inDb) {
            // a failed SQL command could have switched the database or the schema
            Adminer\connection()->select_db(Adminer\DB);
            if (Adminer\support('scheme') && ($_GET['ns'] ?? '') !== '') {
                Adminer\set_schema($_GET['ns']);
            }
        }
        $tables = $inDb ? Adminer\table_status('', true) : [];
        $adminer->syntaxHighlighting($tables);

        $toggle = Adminer\h($this->lang('Show or hide the menu'));
        echo '<div class="nav-db"><button type="button" id="sidebar-toggle" class="icon-button jsonly" title="' . $toggle . '" aria-label="' . $toggle
            . '" aria-expanded="true"><span class="ico ico-sidebar"></span></button>'
            . '<span class="brand"><i class="ico ico-database"></i><span>Adminer<small>' . $this->lang('Database manager') . '</small></span></span>';
        // false: databasesPrint() flushes the output too and flushing twice in a row breaks the gzip compression
        if (Adminer\DB != '' && !Adminer\support('scheme') && $adminer->databases(false) === [Adminer\DB]) {
            echo '<span class="nav-label">' . $this->lang('Database') . '</span><strong>' . Adminer\h(Adminer\DB) . '</strong>';
        } else {
            $adminer->databasesPrint($missing);
        }

        // main pages, next to the database
        $pages = ['select', 'table', 'edit', 'create', 'indexes', 'foreign', 'trigger', 'check', 'view', 'sql', 'import', 'dump', 'schema',
            'procedure', 'function', 'call', 'callf', 'event', 'sequence', 'type', 'database', 'scheme', 'privileges', 'user', 'processlist',
            'variables', 'status'];
        $current = $_GET['table'] ?? $_GET['select'] ?? $_GET['edit'] ?? '';
        $items = [];
        if ($inDb) {
            $items['tables'] = $this->navLink(substr(Adminer\ME, 0, -1), $this->lang('All tables'), !array_intersect_key($_GET, array_flip($pages)), 'table');
        }
        if (Adminer\support('sql') && $this->allowed('sql')) {
            $items['sql'] = $this->navLink(Adminer\ME . 'sql=', $this->lang('SQL command'), isset($_GET['sql']) && !isset($_GET['import']), 'sql');
        }
        if ($this->allowed('dump')) {
            $items['dump'] = $this->navLink(Adminer\ME . 'dump=' . Adminer\url_escape(is_string($current) ? $current : ''), $this->lang('Export'), isset($_GET['dump']), 'export');
        }
        if (Adminer\support('sql') && $this->allowed('import')) {
            $items['import'] = $this->navLink(Adminer\ME . 'import=', $this->lang('Import'), isset($_GET['import']), 'import');
        }
        echo '<div class="nav-group nav-main">' . implode("\n", $adminer->menuActions($items, $missing)) . "</div>\n";

        if ($this->options['readOnly'] !== null) {
            echo $this->readOnly()
                ? '<span class="badge neutral">' . $this->lang('Read only') . '</span>'
                : '<span class="badge warning"><i></i>' . $this->lang('Read and write') . '</span>';
        }
        foreach ($this->options['badges'] as $badge) {
            $tone = in_array($badge[1] ?? '', ['warning', 'preview'], true) ? $badge[1] : 'neutral';
            echo "<span class='badge $tone'>" . Adminer\h($badge[0]) . '</span>';
        }
        echo "</div>\n";
        if ($tables) {
            $adminer->tablesPrint($tables);
        }

        // links offered by the Ctrl+K box
        $jump = [];
        foreach ($inDb ? array_merge([['schema', '', $this->lang('Database schema')]], $this->databaseActions()) : [] as $action) {
            $jump[] = [$action[2], Adminer\ME . $action[0] . '='];
        }
        echo $jump ? Adminer\script('jumpSections.unshift(...' . json_encode($jump, JSON_UNESCAPED_UNICODE) . ');') : '';

        echo '<div class="nav-foot">';
        if (!in_array('lang', $this->options['hide'], true) && function_exists('Adminer\switch_lang')) { // not in the single language builds
            Adminer\switch_lang();
        }
        // #version is filled by Adminer when a new version is available
        $new = $_COOKIE['adminer_version'] ?? '';
        $new = (version_compare(Adminer\VERSION, $new) < 0 ? Adminer\h($new) : '') . (function_exists('Adminer\version_iframe') ? Adminer\version_iframe() : '');
        echo '<p>Adminer ' . Adminer\VERSION . ' <a href="https://www.adminer.org/#download"' . Adminer\target_blank() . ' id="version"'
            . ($new ? '' : ' hidden') . ">$new</a></p></div>\n";

        $edit = $_GET['edit'] ?? '';
        $config = [
            'title' => $inDb && isset($items['tables']) && !array_intersect_key($_GET, array_flip($pages)) ? $this->lang('Tables')
                : (is_string($edit) && $edit !== '' ? $this->lang(isset($_GET['where']) && !isset($_GET['clone']) ? 'Edit row of %s' : 'New row in %s', $edit) : ''),
            'open' => $this->lang('Open data'),
            'apply' => $this->lang('Apply'),
            'columns' => $this->lang('Columns'),
            'contains' => $this->lang('contains'),
            'value' => $this->lang('Value'),
            'noKeys' => $this->lang('No foreign keys in this database, so there are no links between the tables.'),
            'tables' => $this->lang('Tables'),
            'operator' => $this->lang('Operator'),
            'editor' => $this->lang('SQL editor'),
            'suggestions' => $this->lang('Suggestions'),
            'user' => $this->lang('User'),
            'primary' => $this->lang('Primary key'),
            'canvas' => $this->lang('Diagram of the tables'),
            'move' => $this->lang('Arrow keys move the table'),
            'links' => $this->lang('Links between the tables'),
            'from' => $this->lang('From'),
            'to' => $this->lang('To'),
            'kind' => $this->lang('Type'),
            'foreignKey' => $this->lang('Foreign key'),
            'wordpressLink' => $this->lang('WordPress relation'),
            'skip' => $this->lang('Skip to content'),
            'menu' => $this->lang('Menu'),
            'path' => $this->lang('Path'),
            'server' => $this->lang('Server'),
            'searchTables' => $this->lang('Search tables'),
            'searchColumn' => $this->lang('Column to search'),
            'searchValue' => $this->lang('Value to search'),
            'row' => $this->lang('Row'),
            'edit' => $this->lang('Edit'),
            'select' => $this->lang('Select'),
            'function' => $this->lang('Function'),
            'query' => $this->lang('SQL query'),
            'exportData' => $this->lang('Export data of {name}'),
            'exportStructure' => $this->lang('Export structure of {name}'),
            'commas' => $this->lang('with commas'),
            'semicolons' => $this->lang('with semicolons'),
            'pagesOf' => $this->lang('Pages of {name}'),
            'dataOf' => $this->lang('Data of {name}'),
            'columnsOf' => $this->lang('Columns of {name}'),
            'unknown' => $this->lang('unknown'),
            'import' => $this->lang('Import'),
            'dropFiles' => $this->lang('drag the files here or choose them'),
            'database' => $this->lang('Database'),
            'data' => $this->lang('Data'),
            'table' => is_string($current) ? $current : '',
            'objects' => [
                'table' => $this->lang('Table'),
                'view' => $this->lang('View'),
                'procedure' => $this->lang('Procedure'),
                'function' => $this->lang('Function'),
                'event' => $this->lang('Event'),
            ],
            'sections' => $this->lang('Sections of the structure'),
            'indexes' => $this->lang('Indexes'),
            'foreign-keys' => $this->lang('Foreign keys'),
            'checks' => $this->lang('Checks'),
            'triggers' => $this->lang('Triggers'),
            'none' => $this->lang('None in this table.'),
            'keys' => $this->options['shortcuts'] ? $this->shortcuts($inDb, $tables) : null,
            'keysText' => [
                'shortcuts' => $this->lang('Keyboard shortcuts'),
                'goTo' => $this->lang('Go to'),
                'inPage' => $this->lang('In the page'),
                'focusSearch' => $this->lang('Search in the page'),
                'focusSort' => $this->lang('Open the sorting'),
                'showShortcuts' => $this->lang('Show the shortcuts'),
                'jump' => $this->lang('Search tables and pages'),
                'send' => $this->lang('Send the form'),
                'saveStay' => $this->lang('Save and stay in the row'),
                'editValue' => $this->lang('Edit a value in the data'),
                'click' => $this->lang('click'),
                'home' => $this->lang('Home of the server'),
                'singleKeys' => $this->lang('Shortcuts with a single key'),
                'close' => $this->lang('Close'),
                'unsaved' => $this->lang('Leave the page? The changes are not saved.'),
            ],
            'wordpress' => $this->wordpress,
            'wordpressNote' => $this->lang('Dashed links are the known relations of the WordPress tables: the database does not declare them as foreign keys.'),
        ];
        echo Adminer\script('const modernUi = ' . json_encode($config, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) . ';');
        echo Adminer\script_src($this->asset('modern-ui.js'));
        return true;
    }

    /**
    * Pages opened by a single key: only those which the interface offers
    * @return array<array{string, string, string}> key, URL, label
    */
    private function shortcuts(bool $inDb, array $tables): array
    {
        if (!$inDb) {
            return [];
        }
        $table = '';
        foreach (['select', 'table', 'edit', 'create', 'indexes', 'foreign', 'trigger', 'check', 'view'] as $page) {
            $table = is_string($_GET[$page] ?? null) && $_GET[$page] !== '' ? $_GET[$page] : $table;
        }
        $alter = Adminer\support('table') && function_exists('Adminer\alter_table');
        $database = array_column($this->databaseActions(), 2, 0);
        $pages = [];
        if (isset($tables[$table])) {
            $view = Adminer\is_view($tables[$table]);
            $name = Adminer\url_escape($table);
            $pages[] = ['d', "select=$name", $this->lang('Data'), true];
            $pages[] = ['s', "table=$name", $this->lang('Structure'), Adminer\support('table') || Adminer\support('indexes')];
            $pages[] = $view
                ? ['a', "view=$name", $this->lang('Alter view'), Adminer\support('view') && $this->allowed('view')]
                : ['a', "create=$name", $this->lang('Alter structure'), $alter && $this->allowed('create')];
            $pages[] = ['n', "edit=$name", $this->lang('New row'), !$view && $this->allowed('edit')];
        } else {
            $pages[] = ['s', 'schema=', $this->lang('Database schema'), $this->allowed('schema')];
            $pages[] = ['a', 'database=', $this->lang('Alter database'), isset($database['database'])];
            $pages[] = ['n', 'create=', $this->lang('Create table'), isset($database['create'])];
        }
        $pages[] = ['p', 'privileges=', $this->lang('Privileges'), isset($database['privileges'])];
        $pages[] = ['q', 'sql=', $this->lang('SQL command'), Adminer\support('sql') && $this->allowed('sql')];
        $pages[] = ['x', 'dump=' . Adminer\url_escape($table), $this->lang('Export'), $this->allowed('dump')];
        $return = [];
        foreach ($pages as $page) {
            if ($page[3]) {
                $return[] = [$page[0], Adminer\ME . $page[1], $page[2]];
            }
        }
        return $return;
    }

    /** The title is needed in narrow windows, where only the icon is visible */
    private function navLink(string $url, string $label, bool $active, string $icon): string
    {
        return '<a href="' . Adminer\h($url) . '" title="' . Adminer\h($label) . '"' . ($active ? ' aria-current="page"' : '') . '>'
            . "<i class=\"ico ico-$icon\"></i><span>" . Adminer\h($label) . '</span></a>';
    }

    /** One link per table, to its data: the structure is a tab of the page */
    public function tablesPrint($tables)
    {
        $items = '';
        $count = 0;
        foreach ($tables as $table => $status) {
            $table = (string) $table;
            $name = Adminer\adminer()->tableName($status);
            if ($name == '' || !empty($status['dependent'])) {
                continue;
            }
            $count++;
            $active = false;
            foreach (['select', 'edit', 'table', 'create', 'indexes', 'foreign', 'trigger', 'check', 'view'] as $page) {
                $active = $active || ($_GET[$page] ?? null) === $table;
            }
            $view = Adminer\is_view($status);
            // class names are read by the Ctrl+K box of Adminer, which does not offer inserting with "view"; the icon can't be
            // <span> because the box would take it for the table name
            $items .= '<li><a href="' . Adminer\h(Adminer\ME . 'select=' . Adminer\url_escape($table)) . '"' . ($active ? ' aria-current="page"' : '')
                . ' class="select' . ($view || $this->readOnly() ? ' view' : '') . '" title="' . Adminer\h($table) . '">'
                . '<i class="ico ico-' . ($view ? 'view' : 'table') . '"></i><b>' . $name . '</b></a>'
                // only for the mouse: with the keyboard the same page is in the tabs of the table and has a shortcut
                . ($this->allowed($view ? 'view' : 'create') ? '<a class="alter" tabindex="-1" aria-hidden="true" title="' . Adminer\h($this->lang($view ? 'Alter view' : 'Alter structure'))
                    . '" href="' . Adminer\h(Adminer\ME . ($view ? 'view=' : 'create=') . Adminer\url_escape($table)) . '"><i class="ico ico-edit"></i></a>' : '') . "</li>\n";
        }
        $filter = Adminer\h($this->lang('Filter tables'));
        echo '<div class="nav-group nav-tables"><span class="nav-label">' . $this->lang('Tables') . " <span class='count'>$count</span></span>"
            . "<input type='search' id='nav-filter' placeholder='$filter' aria-label='$filter'><p id='nav-count' class='sr-only' role='status'></p><ul id='tables'>\n$items</ul></div>\n";
        return true;
    }

    /** @param ?string $new default values of a new row, null to not offer it */
    private function tabs(string $table, bool $view, string $active, ?string $new): void
    {
        $links = ['select' => $this->lang('Data')];
        if (Adminer\support('table') || Adminer\support('indexes')) {
            $links['table'] = $this->lang('Structure');
        }
        if ($view && Adminer\support('view') && $this->allowed('view')) {
            $links['view'] = $this->lang('Alter view');
        } elseif (!$view && Adminer\support('table') && function_exists('Adminer\alter_table') && $this->allowed('create')) {
            $links['create'] = $this->lang('Alter structure');
        }
        $url = Adminer\h(Adminer\ME);
        $name = Adminer\url_escape($table);
        echo '<p class="links tabs">';
        foreach ($links as $key => $label) {
            echo "<a href='$url$key=$name'" . ($key === $active ? " class='active' aria-current='page'" : '') . ">$label</a> ";
        }
        if ($new !== null && $this->allowed('edit')) {
            echo "<a class='new-row' href='{$url}edit=$name" . Adminer\h($new) . "'><span aria-hidden='true'>+ </span>" . $this->lang('New row') . '</a>';
        }
        echo "\n";
    }

    /** @param array<array{string, string, string}> $actions URL parameter, icon, label */
    private function actions(array $actions, string $value = ''): void
    {
        if (!$actions) {
            return;
        }
        $label = $this->lang('Actions');
        echo "<aside class='db-actions' aria-label='$label'><span class='nav-label' aria-hidden='true'>$label</span>";
        foreach ($actions as $a) {
            echo '<a href="' . Adminer\h(Adminer\ME . "$a[0]=$value") . "\"><span class='ico ico-$a[1]'></span>$a[2]</a>\n";
        }
        echo "</aside>\n";
    }

    private function databaseActions(): array
    {
        $alter = function_exists('Adminer\alter_table');
        $actions = [
            [$alter, 'create', 'table', $this->lang('Create table')],
            [Adminer\support('view'), 'view', 'view', $this->lang('Create view')],
            [Adminer\support('routine') && Adminer\support('procedure'), 'procedure', 'procedure', $this->lang('Create procedure')],
            [Adminer\support('routine'), 'function', 'function', $this->lang('Create function')],
            [Adminer\support('sequence'), 'sequence', 'index', $this->lang('Create sequence')],
            [Adminer\support('type'), 'type', 'type', $this->lang('Create type')],
            [Adminer\support('event'), 'event', 'event', $this->lang('Create event')],
            [Adminer\support('scheme'), 'scheme', 'schema', $this->lang('Alter schema')],
            [Adminer\support('database') && ($_GET['ns'] ?? '') === '', 'database', 'settings', $this->lang('Alter database')],
            [Adminer\support('privileges'), 'privileges', 'privileges', $this->lang('Privileges')],
        ];
        $return = [];
        foreach ($actions as $a) {
            if ($a[0] && $this->allowed($a[1])) {
                $return[] = array_slice($a, 1);
            }
        }
        return $return;
    }

    public function homepage()
    {
        if (($_GET['ns'] ?? null) === '') {
            return null; // list of schemas
        }
        $label = Adminer\h($this->lang('Database schema'));
        echo '<a class="icon-button" id="schema-link" href="' . Adminer\h(Adminer\ME) . "schema=\" title='$label' aria-label='$label'>"
            . "<span class='ico ico-schema'></span></a>";
        $this->actions($this->databaseActions());
        return true;
    }

    public function selectLinks($tableStatus, $set = '')
    {
        $table = (string) ($tableStatus['Name'] ?? '');
        $view = Adminer\is_view($tableStatus);
        $this->tabs($table, $view, isset($_GET['select']) ? 'select' : 'table', $set);
        if (!isset($_GET['table'])) {
            return true;
        }
        // the links printed by Adminer under each section are hidden by CSS
        $driver = Adminer\driver();
        $alter = $driver->supportsAlterTable($tableStatus);
        $actions = [
            [Adminer\support('indexes') && $driver->supportsIndex($tableStatus) && $driver->supportsAlterIndex($tableStatus),
                'indexes', 'index', $this->lang('Alter indexes')],
            [!$view && $alter && Adminer\fk_support($tableStatus) && function_exists('Adminer\alter_table'), 'foreign', 'foreign', $this->lang('Create foreign key')],
            [!$view && $alter && Adminer\support('check'), 'check', 'check', $this->lang('Create check')],
            [$alter && Adminer\support($view ? 'view_trigger' : 'trigger'), 'trigger', 'trigger', $this->lang('Create trigger')],
        ];
        $allowed = [];
        foreach ($actions as $a) {
            if ($a[0] && $this->allowed($a[1])) {
                $allowed[] = array_slice($a, 1);
            }
        }
        $this->actions($allowed, Adminer\url_escape($table));
        return true;
    }

    /** Called at the end of each page_header(): tabs of the table pages where Adminer does not print them */
    public function serviceWorker()
    {
        $pages = ['create' => 'create', 'view' => 'view', 'edit' => 'select', 'indexes' => 'table', 'foreign' => 'table', 'trigger' => 'table', 'check' => 'table'];
        foreach ($pages as $page => $active) {
            $table = $_GET[$page] ?? '';
            if (is_string($table) && $table !== '' && Adminer\DB != '') {
                $view = $page === 'view' || ($page === 'edit' && Adminer\is_view(Adminer\table_status1($table)));
                $this->tabs($table, $view, $active, $page === 'edit' || $view ? null : '');
                break;
            }
        }
        return null; // let Adminer maintain its service worker
    }

    /** "contains" goes first because the first operator is the default one */
    public function operators($tableStatus = null)
    {
        $all = Adminer\driver()->operators($tableStatus);
        return in_array('LIKE %%', $all, true) ? array_values(array_unique(array_merge(['LIKE %%'], $all))) : $all;
    }

    /** Keep the search open; $where only decides about it and the reference passes the change to Adminer */
    public function selectSearchPrint(&$where, $columns, $indexes, $tableStatus = null)
    {
        $where = $where ?: [''];
        return null;
    }

    public function selectCommandPrint()
    {
        return $this->readOnly() ? false : null;
    }

    public function selectImportPrint()
    {
        return $this->allowed('import') ? null : false;
    }

    /** Without the default file on the server its button could only fail; other plugins can still set their path */
    public function importServerPath()
    {
        foreach (Adminer\adminer()->plugins as $plugin) {
            if ($plugin !== $this && method_exists($plugin, 'importServerPath')) {
                return null;
            }
        }
        return file_exists('adminer.sql') || file_exists('adminer.sql.gz') ? null : '';
    }

    /** Only in the database schema, the other pages see the real foreign keys */
    public function foreignKeys($table)
    {
        if (!isset($_GET['schema']) || !defined('Adminer\JUSH') || Adminer\JUSH !== 'sql') {
            return null;
        }
        static $tables = null, $fields = [];
        $tables = $tables ?? Adminer\tables_list();
        $hasField = function ($table, $field) use ($tables, &$fields) {
            if (!isset($tables[$table])) {
                return false;
            }
            $fields[$table] = $fields[$table] ?? Adminer\fields($table);
            return isset($fields[$table][$field]);
        };
        $keys = Adminer\foreign_keys($table);
        $declared = $keys ? array_merge(...array_values(array_column($keys, 'source'))) : [];
        foreach (self::WORDPRESS as $source => $target) {
            [$name, $column] = explode('.', $source);
            [$targetName, $targetColumn] = explode('.', $target);
            $prefix = substr($table, 0, -strlen($name));
            if ($prefix . $name !== $table || !isset($tables[$prefix . 'posts'], $tables[$prefix . 'postmeta'], $tables[$prefix . 'options'])
                && !($name === 'usermeta' && isset($tables[$prefix . 'users'], $tables[$prefix . 'options']))) {
                continue;
            }
            $targetTable = $prefix . $targetName;
            if ($targetName === 'users' && !isset($tables[$targetTable])) {
                $targetTable = preg_replace('~\d+_$~', '', $prefix) . 'users'; // the sites of a network share the users
            }
            if (!in_array($column, $declared, true) && $hasField($table, $column) && $hasField($targetTable, $targetColumn)) {
                $keys["wordpress $column"] = ['db' => '', 'ns' => '', 'table' => $targetTable, 'source' => [$column], 'target' => [$targetColumn],
                    'on_delete' => '', 'on_update' => ''];
                $this->wordpress[] = [$table, $column];
            }
        }
        return $keys;
    }

    public function formatSizeValue($val)
    {
        $val = (float) $val;
        $unit = 0;
        while ($val >= 1024 && $unit < 4) {
            $val /= 1024;
            $unit++;
        }
        return number_format($val, $unit > 1 ? 1 : 0, $this->lang('.'), '') . ' ' . ['B', 'KB', 'MB', 'GB', 'TB'][$unit];
    }

    protected $translations = [
        'it' => [
            '' => 'Interfaccia moderna: barra laterale, schede, riquadro delle azioni, icone',
            '.' => ',',
            'Database' => 'Database',
            'Read only' => 'Sola lettura',
            'Read and write' => 'Lettura e scrittura',
            'All tables' => 'Tutte le tabelle',
            'SQL command' => 'Comando SQL',
            'Export' => 'Esporta',
            'Import' => 'Importa',
            'Tables' => 'Tabelle',
            'Table' => 'Tabella',
            'View' => 'Vista',
            'Procedure' => 'Procedura',
            'Event' => 'Evento',
            'Filter tables' => 'Filtra le tabelle',
            'Database schema' => 'Schema del database',
            'Actions' => 'Azioni',
            'Data' => 'Dati',
            'Structure' => 'Struttura',
            'Alter structure' => 'Modifica struttura',
            'Alter view' => 'Modifica vista',
            'New row' => 'Nuova riga',
            'New row in %s' => 'Nuova riga in %s',
            'Edit row of %s' => 'Modifica riga di %s',
            'Create table' => 'Crea tabella',
            'Create view' => 'Crea vista',
            'Create procedure' => 'Crea procedura',
            'Create function' => 'Crea funzione',
            'Create sequence' => 'Crea sequenza',
            'Create type' => 'Crea tipo',
            'Create event' => 'Crea evento',
            'Alter schema' => 'Modifica schema',
            'Alter database' => 'Modifica database',
            'Privileges' => 'Privilegi',
            'Alter indexes' => 'Modifica indici',
            'Create foreign key' => 'Crea chiave esterna',
            'Create check' => 'Crea vincolo',
            'Create trigger' => 'Crea trigger',
            'Open data' => 'Apri i dati',
            'Apply' => 'Applica',
            'Columns' => 'Colonne',
            'contains' => 'contiene',
            'Value' => 'Valore',
            'Operator' => 'Operatore',
            'Show or hide the menu' => 'Mostra o nascondi il menu',
            'Database manager' => 'Gestione del database',
            'Sections of the structure' => 'Sezioni della struttura',
            'Indexes' => 'Indici',
            'Foreign keys' => 'Chiavi esterne',
            'Checks' => 'Vincoli',
            'Triggers' => 'Trigger',
            'None in this table.' => 'Nessuno in questa tabella.',
            'Keyboard shortcuts' => 'Scorciatoie da tastiera',
            'Go to' => 'Vai a',
            'In the page' => 'Nella pagina',
            'Search in the page' => 'Cerca nella pagina',
            'Open the sorting' => 'Apri l’ordinamento',
            'Show the shortcuts' => 'Mostra le scorciatoie',
            'Search tables and pages' => 'Cerca tabelle e pagine',
            'Send the form' => 'Invia il modulo',
            'Save and stay in the row' => 'Salva e resta nella riga',
            'Edit a value in the data' => 'Modifica un valore nei dati',
            'click' => 'clic',
            'Home of the server' => 'Pagina iniziale del server',
            'Shortcuts with a single key' => 'Scorciatoie con un solo tasto',
            'Close' => 'Chiudi',
            'Leave the page? The changes are not saved.' => 'Lasciare la pagina? Le modifiche non sono salvate.',
            'Skip to content' => 'Vai al contenuto',
            'Menu' => 'Menu',
            'Path' => 'Percorso',
            'Server' => 'Server',
            'Search tables' => 'Cerca tabelle',
            'Column to search' => 'Colonna in cui cercare',
            'Value to search' => 'Valore da cercare',
            'Row' => 'Riga',
            'Edit' => 'Modifica',
            'Select' => 'Seleziona',
            'Function' => 'Funzione',
            'SQL query' => 'Query SQL',
            'Export data of {name}' => 'Esporta i dati di {name}',
            'Export structure of {name}' => 'Esporta la struttura di {name}',
            'with commas' => 'con virgole',
            'with semicolons' => 'con punto e virgola',
            'Pages of {name}' => 'Pagine di {name}',
            'Data of {name}' => 'Dati di {name}',
            'Columns of {name}' => 'Colonne di {name}',
            'unknown' => 'sconosciuto',
            'drag the files here or choose them' => 'trascina qui i file o sceglili',
            'SQL editor' => 'Editor SQL',
            'Suggestions' => 'Suggerimenti',
            'User' => 'Utente',
            'Primary key' => 'Chiave primaria',
            'Diagram of the tables' => 'Diagramma delle tabelle',
            'Arrow keys move the table' => 'I tasti freccia spostano la tabella',
            'Links between the tables' => 'Collegamenti tra le tabelle',
            'From' => 'Da',
            'To' => 'A',
            'Type' => 'Tipo',
            'Foreign key' => 'Chiave esterna',
            'WordPress relation' => 'Relazione di WordPress',
            'No foreign keys in this database, so there are no links between the tables.'
                => 'Questo database non ha chiavi esterne, quindi non ci sono collegamenti tra le tabelle.',
            'Dashed links are the known relations of the WordPress tables: the database does not declare them as foreign keys.'
                => 'I collegamenti tratteggiati sono le relazioni note delle tabelle di WordPress: il database non le dichiara come chiavi esterne.',
        ],
    ];
}
