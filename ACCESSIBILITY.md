# Accessibility

We want everyone to be able to manage a database with Adminer and this plugin, including people who use a screen reader,
only a keyboard, zoom or high contrast. This page says what we aim for, what we have tested, what does not work yet, and how
to tell us about a problem.

## Goal

We work toward [WCAG 2.2 level AA](https://www.w3.org/TR/WCAG22/). This is a goal, **not a claim of conformance**: nobody has
evaluated the plugin manually against all the criteria, and it has not been tested with people with disabilities yet.

Adminer prints most of the page. The plugin changes how it looks and adds what is missing where a plugin can do it. What
can be fixed for everybody in Adminer is better fixed there.

## What the plugin does

- **Keyboard:** the commands can be reached with Tab and the focus is visible. In the database schema, the arrow keys move
  the table which has the focus. The shortcuts with a single key do not work inside fields and can be switched off in their
  help, as WCAG 2.1.4 asks.
- **Names and order of reading:** the page is read in the order of the screen, with a link to skip the menu. Every field has
  a name, the links of the rows say which row they are about, the SQL query is read as one sentence, the pages have one main
  heading, the areas of the page are marked, and the filter of the tables announces how many are left.
- **Database schema:** the links between the tables, drawn as lines, are also listed as text in a table below the diagram.
- **Contrast and color:** texts and borders of the fields have enough contrast. Links, badges and types of links do not
  depend only on color. The high contrast mode of the system is supported.
- **Zoom and touch:** the pages work in a window 320 pixels wide, the same as 400% zoom on a 1280 pixel screen. Buttons and
  links outside of texts are at least 24 by 24 pixels.
- **Motion:** there are no animations.

## What we have tested

Last review: 2026-12-25, plugin 1.4.0 with Adminer 6.3.4 and MariaDB.

- **Automated:** [axe-core](https://github.com/dequelabs/axe-core) 4.14.1, with its rules for WCAG 2.2 A and AA and its best
  practices, on 24 pages, some of them also in a phone layout and in read only mode. It reports no violations. Automated
  tools find only a part of the problems.
- **Scripted, in Chrome:** Tab order and visible focus in the page of the data, moving tables with the keyboard, width of
  320 pixels, high contrast mode, order and names in the accessibility tree of Chrome, which is what a screen reader receives.
- **Not evaluated yet:** screen readers (VoiceOver, NVDA, JAWS, TalkBack), voice control, Firefox and Safari. The names and the
  order of reading are checked only by the scripts above, so we do not claim that the plugin works well with a screen
  reader. If you use one, your report is very welcome.

## Known limitations

- The tables of the schema can be moved with the keyboard or by dragging with the mouse, not by touch or with single clicks.
  Moving them is not needed to read the schema: the links are listed as text.
- Editing a value directly in the table of the data needs Ctrl and a click. Use the edit link of the row instead.
- The names of some fields are taken from the text next to them, so in the rare fields we have not checked they can be
  imprecise.
- The texts added by the plugin are in English and Italian. With another language of Adminer they stay in English, but the
  page declares the other language, so a screen reader can pronounce them badly.
- The login page has the structure of Adminer, only its colors are changed.

## Report a problem

[Open an accessibility issue](https://github.com/monemasrl/adminer-modern-ui/issues/new?template=accessibility.yml). Tell us
what you were trying to do and what happened. The page, the browser and the assistive technology help, but nothing else is
required, and you do not need to tell us about a disability.

We treat these reports as expertise. We look first at what stops a task from being completed, we suggest a workaround when
there is one, and we say so openly when a problem depends on Adminer or cannot be fixed soon.

| Severity | Meaning |
|---|---|
| Critical | A main task cannot be completed, for example editing a row |
| High | A task is very difficult, but there is another way |
| Medium | Something is annoying or inconsistent |
| Low | Small problem with little effect |

## If you contribute

- Run `dev/start.sh` and `node dev/test.mjs`: the tests fail if axe-core finds a problem. Add new pages to the list in the test.
- Try your change without the mouse: everything is reachable, the focus is visible and never gets trapped.
- Prefer HTML elements to ARIA. Give a name to every field and to every button which has only an icon.
- Do not use only color to say something.
- If you can, listen to your change with a screen reader, and say in the pull request which one.

The maintainers of this repository keep this page up to date and review it at each release which changes the interface.
