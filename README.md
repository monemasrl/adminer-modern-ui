# Modern UI for Adminer

A plugin which gives [Adminer](https://www.adminer.org/) a modern interface: a sidebar with a table filter, tabs in the
pages of a table, a panel with the actions, icons, and a layout which works on phones. It is not a fork: Adminer stays
unmodified and can be updated on its own.

![List of tables](docs/tables.png)

| Data | Structure |
|---|---|
| ![Data](docs/data.png) | ![Structure](docs/structure.png) |

![Database schema](docs/schema.png)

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
| `readOnly` | `null` | `true` or `false` prints a badge under the database name; `true` also hides the commands which write |
| `hide` | `[]` | Commands to hide, by URL parameter: `sql`, `import`, `dump`, `database`, `privileges`, `create`, `view`...; also `lang`, `logout` and `server` (in the breadcrumb), useful if Adminer is opened by another application |
| `badges` | `[]` | More badges under the database name: `[text, tone]`, tone is `neutral`, `warning` or `preview` |

**`readOnly` and `hide` only change the interface, they are not a protection.** To prevent writes, log in with a database
user without write privileges.

## Compatibility

- Adminer 6.3.3. CSS and JavaScript depend on the HTML of Adminer: check the pages after an update.
- PHP 7.4 or newer.
- Tested with MariaDB. Other databases supported by Adminer should work but are not tested.
- A recent browser (CSS `:has()`).
- English and Italian. Other languages see the texts of the plugin in English; translations are welcome, they are in
  `$translations` in `modern-ui.php`.
- Light theme only.

In the list of tables of MySQL and MariaDB, the columns Collation, Data Free, Auto Increment and Comment are hidden.

## Development

Requires Docker, Chrome and Node.js 22.

```bash
dev/start.sh          # downloads Adminer (verified by sha256) and starts it with sample data
node dev/test.mjs     # tests in Chrome; add a directory to save screenshots
dev/stop.sh
```

`PHP_IMAGE=<image>` runs `dev/start.sh` with another PHP image, which needs mysqli.

## License

[Apache License 2.0](LICENSE). The font [Inter](https://rsms.me/inter/) is under the
[SIL Open Font License](adminer-plugins/modern-ui/inter-LICENSE.txt); the icons are based on
[Lucide](https://lucide.dev/) ([ISC](adminer-plugins/modern-ui/lucide-LICENSE.txt)). This project is not affiliated with Adminer.
