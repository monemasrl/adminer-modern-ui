# Modern UI for Adminer

A plugin which gives [Adminer](https://www.adminer.org/) a modern interface: a top bar with the main commands, a sidebar with
a table filter, a path such as `MariaDB » db » site » Table: wp_posts`, tabs in the pages of a table, a panel with the
actions, keyboard shortcuts, icons, and a layout which works on phones. It is not a fork: Adminer stays unmodified and can
be updated on its own.

![List of the tables of a database, with a sidebar on the left and a panel of actions on the right](docs/tables.png)

| Data | Structure |
|---|---|
| ![Rows of a table with the search fields above them](docs/data.png) | ![Columns, indexes and actions of a table](docs/structure.png) |

![Diagram of the tables of WordPress connected by dashed lines](docs/schema.png)

The database schema draws the declared foreign keys. WordPress does not declare any: the known relations of its core tables
are drawn as dashed lines, only in this page and without changing the database.

## Install

Copy the `adminer-plugins/` directory next to your `adminer.php`:

```
adminer.php
adminer-plugins/
  modern-ui.php
  modern-ui/
    modern-ui.css
    modern-ui.js
    inter.woff2
```

Adminer loads it by itself. The web server must serve the files in `adminer-plugins/modern-ui/`. Remove your
`adminer.css`, if any: the plugin replaces it.

## Options

Optional, in `adminer-plugins.php` next to Adminer:

```php
<?php
return [
    new AdminerModernUi([
        'readOnly' => true,
        'hide' => ['import', 'privileges'],
    ]),
];
```

| Option | Default | Meaning |
|---|---|---|
| `assets` | `adminer-plugins/modern-ui/` | URL of the directory with CSS, JavaScript and font, with a trailing slash |
| `readOnly` | `null` | `true` or `false` prints a badge next to the database name; `true` also hides the commands which write |
| `hide` | `[]` | Commands to hide, by URL parameter: `sql`, `import`, `dump`, `database`, `privileges`, `create`, `view`...; also `lang`, `logout` and `server` (in the breadcrumb), useful if Adminer is opened by another application |
| `shortcuts` | `true` | `false` disables the keyboard shortcuts of the plugin |
| `theme` | `''` | Colors: `''` (white and blue) or `'slate'` (gray and blue) |
| `badges` | `[]` | More badges next to the database name: `[text, tone]`, tone is `neutral`, `warning` or `preview` |

**`readOnly` and `hide` only change the interface, they are not a protection.** To prevent writes, log in with a database
user without write privileges.

## Keyboard shortcuts

| Key | In a table | Elsewhere in the database |
|---|---|---|
| `S` | Structure | Database schema |
| `A` | Alter structure or view | Alter database |
| `N` | New row | Create table |
| `D` | Data | |
| `O` | Open the sorting (in the data) | |
| `P` | Privileges | Privileges |
| `Q` | SQL command | SQL command |
| `X` | Export the table | Export |
| `/` | Search in the page | Search in the page |
| `Ctrl+Shift+F` | Filter tables | Filter tables |
| `?` | Show the shortcuts | Show the shortcuts |

On a Mac use `⌘` instead of `Ctrl`. Only the available commands have a shortcut. The keys do nothing while you write in a
field, and they ask before leaving a form with changes. Everyone can switch the single keys off in the help, opened by `?` or by the link at the bottom of the sidebar.
The shortcuts of Adminer, such as `Ctrl+K` and `Ctrl+Enter`, stay the same.

## Accessibility

We work toward WCAG 2.2 level AA: names for all the fields, keyboard, contrast, high contrast mode, zoom at 400%. The tests
check 24 pages with axe-core. [Accessibility statement](ACCESSIBILITY.md): what is tested, known limitations and how to
report a problem.

## Compatibility

- Adminer 6.3.4. CSS and JavaScript depend on the HTML of Adminer: check the pages after an update.
- PHP 7.4 or newer.
- Tested with MariaDB. Other databases supported by Adminer should work but are not tested.
- A recent browser (CSS `:has()`).
- English and Italian. Other languages see the texts of the plugin in English; translations are welcome, they are in
  `$translations` in `modern-ui.php`.
- Light theme only.

The import of `adminer.sql` from the server is shown only if the file exists.

In the list of tables of MySQL and MariaDB, the columns Collation, Data Free, Auto Increment and Comment are hidden.

## Development

Requires Docker, Chrome and Node.js 22.

```bash
dev/start.sh          # downloads Adminer (verified by sha256) and starts it with sample data
node dev/test.mjs     # tests in Chrome; add a directory to save screenshots
TOUCH=1 node dev/test.mjs   # the same with a simulated touch screen
dev/stop.sh
```

`PHP_IMAGE=<image>` runs `dev/start.sh` with another PHP image, which needs mysqli.

## License

[Apache License 2.0](LICENSE). The font [Inter](https://rsms.me/inter/) is under the
[SIL Open Font License](adminer-plugins/modern-ui/inter-LICENSE.txt); the icons are based on
[Lucide](https://lucide.dev/) ([ISC](adminer-plugins/modern-ui/lucide-LICENSE.txt)). This project is not affiliated with Adminer.
