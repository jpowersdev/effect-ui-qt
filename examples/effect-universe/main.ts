import { QtHost, QtHot } from "@jpowersdev/effect-ui-qt"
import { QApplication, QIcon, type QMainWindow } from "@nodegui/nodegui"
import { Effect } from "effect"
import { EffectUniverse } from "./EffectUniverse.ts"
import { darkStyleSheet, iconPath } from "./style.ts"

QApplication.setDesktopFileName("effect-universe")
QApplication.setWindowIcon(new QIcon(iconPath))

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
  Effect.provide(QtHot.layer([new URL(".", import.meta.url)])),
  Effect.runFork
)
