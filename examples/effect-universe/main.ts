import { QApplication, QIcon, type QMainWindow } from "@nodegui/nodegui"
import { Effect, Layer, String as Str } from "effect"
import { FetchHttpClient } from "effect/http"
import { fileURLToPath } from "node:url"
import { QtHost, QtHot } from "../../src/index.ts"
import { EffectUniverse } from "./EffectUniverse.ts"

const iconPath = fileURLToPath(new URL("./icon.png", import.meta.url))
const chevronPath = Str.replaceAll("\\", "/")(fileURLToPath(new URL("./chevron-down.png", import.meta.url)))
QApplication.setDesktopFileName("effect-universe")
QApplication.setWindowIcon(new QIcon(iconPath))

const darkStyleSheet = `
  QMainWindow, QWidget {
    background-color: #141416;
    color: #e4e4e7;
    font-family: "Inter", "Cantarell", "Segoe UI", system-ui, sans-serif;
    font-size: 12px;
  }

  QLabel {
    background-color: transparent;
  }

  #packages QLabel,
  QLabel#repo-title,
  QLabel#topic-pill,
  QLabel#topics-label,
  QLabel#repos-label,
  QLabel#packages-label,
  QLabel#catalog-meta,
  QLabel#status,
  QLabel#repo-item-name,
  QLabel#topic-count,
  QLabel#kbd-badge {
    font-family: "JetBrains Mono", "Fira Code", "DejaVu Sans Mono", monospace;
  }

  QLabel#kbd-badge {
    background-color: #1d1d22;
    color: #71717a;
    border: 1px solid #2d2d35;
    border-radius: 3px;
    padding: 2px 6px;
    font-size: 10px;
  }

  QMenuBar {
    background-color: #17171b;
    color: #a1a1aa;
    border-bottom: 1px solid #25252b;
    padding: 2px 6px;
  }
  QMenuBar::item {
    background: transparent;
    padding: 4px 10px;
    border-radius: 4px;
  }
  QMenuBar::item:selected {
    background-color: #25252d;
    color: #f4f4f5;
  }
  QMenu {
    background-color: #1b1b20;
    color: #e4e4e7;
    border: 1px solid #2e2e36;
    padding: 4px;
  }
  QMenu::item {
    padding: 6px 24px 6px 12px;
    border-radius: 4px;
  }
  QMenu::item:selected {
    background-color: #272730;
    color: #ffffff;
  }
  QMenu::separator {
    height: 1px;
    background-color: #2a2a32;
    margin: 4px 6px;
  }

  QLineEdit {
    background-color: transparent;
    color: #f4f4f5;
    border: none;
    padding: 4px 6px;
    font-size: 12px;
    selection-background-color: #3f3f4e;
  }

  QComboBox {
    background-color: #1e1e24;
    color: #e4e4e7;
    border: 1px solid #30303a;
    border-radius: 5px;
    padding: 4px 24px 4px 10px;
    font-size: 12px;
  }
  QComboBox:hover {
    border-color: #464655;
  }
  QComboBox::drop-down {
    subcontrol-origin: padding;
    subcontrol-position: top right;
    width: 22px;
    border: none;
  }
  QComboBox::down-arrow {
    image: url("${chevronPath}");
    width: 10px;
    height: 10px;
  }
  QComboBox QAbstractItemView {
    background-color: #1b1b20;
    color: #e4e4e7;
    border: 1px solid #30303a;
    selection-background-color: #272732;
    outline: 0;
  }

  QPushButton {
    background-color: #1e1e24;
    color: #e4e4e7;
    border: 1px solid #30303a;
    border-radius: 5px;
    padding: 4px 10px;
    font-size: 11.5px;
  }
  QPushButton:hover {
    background-color: #26262f;
    border-color: #464655;
    color: #ffffff;
  }
  QPushButton:pressed {
    background-color: #1a1a20;
  }
  QPushButton:disabled {
    color: #52525b;
    border-color: #24242a;
  }
  QPushButton#copy-install {
    background-color: #272732;
    border-color: #4c4c5e;
    color: #ffffff;
    font-weight: 600;
  }
  QPushButton#copy-install:hover {
    background-color: #313140;
    border-color: #63637a;
  }

  QListWidget {
    background-color: #16161a;
    color: #c4c4cc;
    border: 1px solid #25252c;
    border-radius: 6px;
    padding: 4px;
    outline: 0;
  }
  QListWidget::item {
    padding: 5px 7px;
    border-radius: 4px;
    font-size: 12px;
  }
  QListWidget::item:hover {
    background-color: #1e1e25;
  }
  QListWidget::item:selected {
    background-color: #262630;
    color: #ffffff;
  }

  QScrollArea {
    background-color: #16161a;
    border: 1px solid #25252c;
    border-radius: 6px;
  }
  QScrollArea > QWidget > QWidget {
    background-color: #16161a;
  }

  QTableWidget {
    background-color: #131317;
    alternate-background-color: #16161b;
    color: #d4d4d8;
    border: 1px solid #282830;
    border-radius: 6px;
    gridline-color: #222228;
    selection-background-color: #262632;
    selection-color: #ffffff;
    outline: 0;
  }
  QHeaderView::section {
    background-color: #1d1d23;
    color: #8b8b96;
    border: none;
    border-bottom: 1px solid #282830;
    border-right: 1px solid #222228;
    padding: 6px 8px;
    font-weight: 600;
    font-size: 11px;
  }

  QScrollBar:vertical {
    background: transparent;
    width: 8px;
    margin: 2px;
  }
  QScrollBar::handle:vertical {
    background: #2f2f38;
    border-radius: 4px;
    min-height: 24px;
  }
  QScrollBar::handle:vertical:hover {
    background: #424250;
  }
  QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical,
  QScrollBar::add-page:vertical, QScrollBar::sub-page:vertical {
    background: none;
    height: 0px;
  }
  QScrollBar:horizontal {
    background: transparent;
    height: 8px;
    margin: 2px;
  }
  QScrollBar::handle:horizontal {
    background: #2f2f38;
    border-radius: 4px;
    min-width: 24px;
  }
  QScrollBar::add-line:horizontal, QScrollBar::sub-line:horizontal,
  QScrollBar::add-page:horizontal, QScrollBar::sub-page:horizontal {
    background: none;
    width: 0px;
  }

  QLabel#topic-pill {
    color: #a1a1aa;
    font-size: 9.5px;
  }
`

QtHost.run(EffectUniverse, {}, {
  window: {
    title: "Effect Universe",
    width: 920,
    height: 680
  },
  applicationStyleSheet: darkStyleSheet,
  onOpen: (win: QMainWindow) => {
    win.setWindowIcon(new QIcon(iconPath))
    win.setFixedSize(920, 680)
  }
}).pipe(
  Effect.provide(Layer.merge(QtHot.layer([new URL(".", import.meta.url)]), FetchHttpClient.layer)),
  Effect.runFork
)
