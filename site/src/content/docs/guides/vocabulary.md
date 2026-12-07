---
title: "Vocabulary"
description: "Each tag is a Qt widget: layout, inputs, data views, menus and windows, events, and styles."
---

Each tag is a Qt widget. `h.<tag>` makes an element, and props, `.style({...})`,
`.on(event, message)` and `.children(...)` chain from it.

**Layout and text**

| Tag          | Widget                    | Children | Notes                                       |
| ------------ | ------------------------- | -------- | ------------------------------------------- |
| `view`       | `QWidget` + `FlexLayout`  | elements |                                             |
| `scrollView` | `QScrollArea`             | elements | `QtCommand.scrollTo` / `scrollBy`           |
| `group`      | `QGroupBox`               | elements | `.title()`; padding starts inside its frame |
| `tabs`       | `QTabWidget`              | `tab`s   | controlled `selectedIndex`, `change`        |
| `tab`        | a page of `tabs`          | elements | `.title()`                                  |
| `text`       | `QLabel`                  | text     | `.wordWrap()`, `.selectable()`              |
| `image`      | `QLabel` with a pixmap    |          | `.src(path)`                                |

**Inputs**: each has a controlled value that follows the Model. A single widget's only
children are a `contextMenu`, which replaces its own (a field's Cut, Copy and Paste).

| Tag         | Widget                          | Children | Controlled       | Events            |
| ----------- | ------------------------------- | -------- | ---------------- | ----------------- |
| `button`    | `QPushButton`                   | text     |                  | `clicked`         |
| `checkbox`  | `QCheckBox`                     | text     | `checked`        | `change`          |
| `radio`     | `QRadioButton`                  | text     | `checked`        | `change`          |
| `input`     | `QLineEdit`                     |          | `value`          | `input`, `enter`  |
| `textarea`  | `QPlainTextEdit`                |          | `value`          | `input`           |
| `select`    | `QComboBox`                     |          | `selectedIndex`  | `change`          |
| `slider`    | `QSlider`                       |          | `value`          | `change`          |
| `spinBox`   | `QSpinBox` / `QDoubleSpinBox`   |          | `value`          | `change`          |
| `dateInput` | `QDateEdit` (`"YYYY-MM-DD"`)    |          | `value`          | `change`          |
| `progress`  | `QProgressBar`                  |          | `value` (shown)  |                   |

A `spinBox` with `.decimals(n)` takes fractions; `.prefix`, `.suffix`, `.range` and `.step`
apply. A radio doesn't turn its siblings off by itself: the Model decides which is on.

**Data views**: built from props, so a long list is Qt's, not one widget per row.

| Tag     | Widget         | Data                         | Controlled             | Events                |
| ------- | -------------- | ---------------------------- | ---------------------- | --------------------- |
| `list`  | `QListWidget`  | `.items([...])`              | `selectedIndex`        | `change`, `activate`  |
| `table` | `QTableWidget` | `.columns([...]).rows([...])`| `selectedRow`          | `change`, `activate`  |
| `tree`  | `QTreeWidget`  | `.nodes([{ id, label, children }])` | `selectedId`    | `change`, `activate`  |

A tree keeps nodes expanded across changes by id.

**Menus and windows**: not laid out in their parent.

| Tag           | What                                                                      |
| ------------- | ------------------------------------------------------------------------- |
| `menuBar`     | The window's menu bar, from anywhere in its tree                          |
| `menu`        | A menu or submenu, `.title("&File")`                                      |
| `action`      | A menu entry: text children, `.shortcut("Ctrl+S")`, `.checkable()`, controlled `checked`, `triggered` |
| `separator`   | A line between entries                                                    |
| `contextMenu` | Opens on its parent's right-click; any widget takes one as a child         |
| `trayIcon`    | A system tray icon: `.icon(path)`, `.tooltip()`, a `menu` child, `activated` |
| `window`      | A separate window: `.title()`, `.size()`, `.modal()`, and `close` when the user closes it |

A `window` element shows while it's in the tree, so a dialog is a component the Model shows
and hides. Its `close` event keeps it open; the app removes it from the view. Without a
`close` handler, Qt hides it.

**Events every widget has**

- Focus and keys: `focus`, `blur`, `keydown`, and a controlled `focused`.
- Pointer: `mousedown`, `mouseup`, `click`, `doubleclick`, `mousemove`, `mouseenter`,
  `mouseleave` and `wheel`.
- Drops: `dragenter`, `dragleave` and `drop`, carrying local file paths and text.

A pointer event reaches the innermost element with a handler under the pointer. A widget that
handles the mouse itself, such as a button, keeps its presses. A `keydown` goes to the
innermost element with a handler, from the focused widget up, before the focused widget
handles the key; `preventDefault` stops that handling.

Controlled widgets follow the Model: a user edit the Model doesn't take is put back once its
event has run.

**Styles.** `.style({...})` is typed (`Qt.Style`). Layout keys (flex, alignment, position,
size, margin, padding) set Yoga directly. Everything else goes to the widget's Qt stylesheet.
Removing a key restores its default. Padding on a leaf widget becomes its content margins.
`Qt.palette("highlight")` and the other roles follow the system's colour scheme.
`.attr(name, value)` sets a Qt dynamic property for stylesheet selectors (`id` sets
`objectName`). `.visible(false)` hides a widget and frees its space. Any other prop calls the
matching Qt setter: `enabled` calls `setEnabled`.
