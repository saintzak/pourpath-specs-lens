import Event, {PublicApi} from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {ElementContent, TextAlignment} from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexItem} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import {FlexDirection, FlexJustify, FlexAlign} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {CanvasController} from "UIKit.lspkg/Scripts/Utility/CanvasController"
import {createChildSceneObjectWithParentLayer} from "UIKit.lspkg/Scripts/Utility/SceneUtilities"

const TAG = "[PourPathUI]"

// Additive-display palette: light text. Panels behind text are a dark warm brown (not black),
// so the warm-white text keeps contrast (a light fill made the Done card text invisible).
const WARM_WHITE = new vec4(1.0, 0.97, 0.9, 1.0)
const AMBER = new vec4(1.0, 0.588, 0.118, 1.0) // RGB 255,150,30 (matches the ring's amber state)
const DONE_BACKING = new vec4(0.16, 0.1, 0.06, 0.92)

// Round 3: button labels 1.3x larger, so the buttons are slightly wider (row stays under 35 cm).
// Round 4: the row now sits near the counter edge (closer to the user), so it must fit the narrower view there.
const BUTTON_SIZE = new vec3(9.4, 3.1, 1)
const DEPTH_LIFT = 0.1

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return m + ":" + (r < 10 ? "0" : "") + r
}

/**
 * Passive UIKit view for the pour-over coach. Hosts are scene-authored roots
 * (wired in the Inspector); this script attaches the live UIKit components.
 * The experience pushes state in through the setters and listens to onStart,
 * onDemoSpeedToggle and onShowMe.
 */
@component
export class PourPathUI extends BaseScriptComponent {
  @input
  @allowUndefined
  startButtonRoot: SceneObject
  @input
  @allowUndefined
  demoSpeedButtonRoot: SceneObject
  @input
  @allowUndefined
  showMeButtonRoot: SceneObject
  @input
  @allowUndefined
  weightReadoutRoot: SceneObject
  @input
  @allowUndefined
  phaseLabelRoot: SceneObject
  @input
  @allowUndefined
  slowCueRoot: SceneObject
  @input
  @allowUndefined
  doneCardRoot: SceneObject

  @input
  @allowUndefined
  playIcon: Texture
  @input
  @allowUndefined
  showMeIcon: Texture
  @input
  @allowUndefined
  doneIcon: Texture

  private onStartEvent = new Event<void>()
  public readonly onStart: PublicApi<void> = this.onStartEvent.publicApi()
  private onDemoSpeedToggleEvent = new Event<void>()
  public readonly onDemoSpeedToggle: PublicApi<void> = this.onDemoSpeedToggleEvent.publicApi()
  private onShowMeEvent = new Event<void>()
  public readonly onShowMe: PublicApi<void> = this.onShowMeEvent.publicApi()

  private built = false

  private startButton: Button | null = null
  private demoButton: Button | null = null
  private showMeButton: Button | null = null
  private demoContent: ElementContent | null = null
  private showMeContent: ElementContent | null = null
  private currentContent: ElementContent | null = null
  private targetContent: ElementContent | null = null
  private phaseContent: ElementContent | null = null
  private slowContent: ElementContent | null = null
  private doneTitleContent: ElementContent | null = null
  private doneTotalContent: ElementContent | null = null
  private doneFinalContent: ElementContent | null = null
  private doneCanvas: CanvasController | null = null

  // Pending/current state (applied once built, so early calls are not lost).
  private grams = 0
  private targetGrams = 0
  private readoutVisible = false
  private phaseName = ""
  private phaseSeconds = 0
  private phaseVisible = false
  private slowVisible = false
  private doneVisible = false
  private doneTotalSeconds = 0
  private doneFinalGrams = 0
  private demoActive = false
  private startEnabled = true
  private showMeActive = false

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.build())
  }

  // ---- Public API (contract from plan.ui_api) ----

  public setReadout(grams: number, targetGrams: number): void {
    this.grams = grams
    this.targetGrams = targetGrams
    this.refreshReadout()
  }

  public setReadoutVisible(visible: boolean): void {
    this.readoutVisible = visible
    this.refreshVisibility()
  }

  public setPhaseLabel(phaseName: string, secondsLeft: number): void {
    this.phaseName = phaseName
    this.phaseSeconds = secondsLeft
    this.refreshPhase()
  }

  public setPhaseLabelVisible(visible: boolean): void {
    this.phaseVisible = visible
    this.refreshVisibility()
  }

  public showSlowCue(): void {
    this.slowVisible = true
    this.refreshVisibility()
  }

  public hideSlowCue(): void {
    this.slowVisible = false
    this.refreshVisibility()
  }

  public showDone(totalSeconds: number, finalGrams: number): void {
    this.doneTotalSeconds = totalSeconds
    this.doneFinalGrams = finalGrams
    this.doneVisible = true
    this.refreshDone()
    this.refreshVisibility()
  }

  public hideDone(): void {
    this.doneVisible = false
    this.refreshVisibility()
  }

  public setDemoSpeedActive(active: boolean): void {
    this.demoActive = active
    this.refreshDemo()
  }

  public setStartEnabled(enabled: boolean): void {
    this.startEnabled = enabled
    this.refreshButtons()
  }

  public setShowMeActive(active: boolean): void {
    this.showMeActive = active
    this.refreshShowMe()
  }

  public reset(): void {
    this.grams = 0
    this.targetGrams = 0
    this.readoutVisible = false
    this.phaseName = ""
    this.phaseSeconds = 0
    this.phaseVisible = false
    this.slowVisible = false
    this.doneVisible = false
    this.demoActive = false
    this.startEnabled = true
    this.showMeActive = false
    this.refreshReadout()
    this.refreshPhase()
    this.refreshVisibility()
    this.refreshDemo()
    this.refreshButtons()
    this.refreshShowMe()
  }

  // ---- Build ----

  private build(): void {
    if (this.built) {
      return
    }
    const roots: [string, SceneObject][] = [
      ["startButtonRoot", this.startButtonRoot],
      ["demoSpeedButtonRoot", this.demoSpeedButtonRoot],
      ["showMeButtonRoot", this.showMeButtonRoot],
      ["weightReadoutRoot", this.weightReadoutRoot],
      ["phaseLabelRoot", this.phaseLabelRoot],
      ["slowCueRoot", this.slowCueRoot],
      ["doneCardRoot", this.doneCardRoot]
    ]
    for (const [name, obj] of roots) {
      if (!obj) {
        print(TAG + " " + name + " not wired. Check scene wiring.")
        return
      }
    }

    const playIcon = this.playIcon ?? this.tryLoadIcon("../Icons/play_arrow.png")
    const eyeIcon = this.showMeIcon ?? this.tryLoadIcon("../Icons/visibility.png")
    const doneIcon = this.doneIcon ?? this.tryLoadIcon("../Icons/check_circle.png")

    this.startButton = this.createButton(this.startButtonRoot, "Start", playIcon, "Primary", () => this.onStartEvent.invoke())
    this.demoButton = this.createButton(this.demoSpeedButtonRoot, "Demo speed x3", null, "Secondary", () =>
      this.onDemoSpeedToggleEvent.invoke()
    )
    this.demoContent = this.demoSpeedButtonRoot.getComponent(ElementContent.getTypeName()) as ElementContent
    this.showMeButton = this.createButton(this.showMeButtonRoot, "Show me", eyeIcon, "Secondary", () =>
      this.onShowMeEvent.invoke()
    )
    this.showMeContent = this.showMeButtonRoot.getComponent(ElementContent.getTypeName()) as ElementContent

    this.buildReadout()
    this.phaseContent = this.createLabel(this.phaseLabelRoot, "", 11.2, 4.6, 62, WARM_WHITE) // Round 4: 42 -> 62 pt
    // Round 3: Slow cue 1.6x larger (44 -> 70), box scaled to match.
    this.slowContent = this.createLabel(this.slowCueRoot, "Slow", 9.6, 4.0, 70, AMBER)
    this.buildDoneCard(doneIcon)

    this.built = true
    this.refreshAll()
  }


  private tryLoadIcon(path: string): Texture | null {
    try {
      return requireAsset(path) as Texture
    } catch (e) {
      print(TAG + " icon unavailable, using text only: " + path)
      return null
    }
  }

  private createButton(
    host: SceneObject,
    label: string,
    icon: Texture | null,
    style: string,
    onTrigger: () => void
  ): Button {
    const button = host.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Capsule", style: style})
    button.size = BUTTON_SIZE
    button.initialize()
    const content = addContentToElement(host, {text: label, textSize: 42, leadingIcon: icon ?? undefined})
    if (icon) {
      content.leadingIconSize = 2.3
    }
    button.onTriggerUp.add(onTrigger)
    return button
  }

  private createLabel(
    host: SceneObject,
    text: string,
    w: number,
    h: number,
    textSize: number,
    color: vec4
  ): ElementContent {
    const content = addContentToElement(host, {
      text: text,
      textSize: textSize,
      textAlignment: TextAlignment.Center,
      sizeOverride: new vec2(w, h)
    })
    content.useTextColorOverride = true
    content.textColorOverride = color
    return content
  }

  private makeFlexChild(parent: SceneObject, name: string, w: number, h: number): SceneObject {
    const child = createChildSceneObjectWithParentLayer(name, parent)
    const item = child.createComponent(FlexItem.getTypeName()) as FlexItem
    item.overrideWidth = w
    item.overrideHeight = h
    item.flexShrink = 0
    return child
  }

  private buildReadout(): void {
    const root = this.weightReadoutRoot
    const row = root.createComponent(FlexLayout.getTypeName()) as FlexLayout
    row.direction = FlexDirection.Row
    row.width = 16.4
    row.height = 7.4
    row.justifyContent = FlexJustify.Center
    row.alignItems = FlexAlign.Center
    row.columnGap = 0.5

    // Round 2: current grams 1.6x larger (48 -> 77), target 1.4x larger (28 -> 39).
    // Round 4: grams 104 pt, target 60 pt (58% of the grams size), both full-opacity warm white.
    const cur = this.makeFlexChild(root, "CurrentGrams", 9, 7.4)
    this.currentContent = this.createLabel(cur, "0 g", 9, 7.4, 104, WARM_WHITE)
    // Wide enough for "/ 300 g" on one line (3 digits at size 28).
    const tgt = this.makeFlexChild(root, "TargetGrams", 7, 7.4)
    this.targetContent = this.createLabel(tgt, "/ 0 g", 7, 7.4, 60, WARM_WHITE)
    this.targetContent.opacity = 1.0
    row.refreshChildren()
  }

  private buildDoneCard(icon: Texture | null): void {
    const root = this.doneCardRoot
    const size = new vec2(11.5, 6.8) // Round 3: card text 1.3x larger, card grown to fit

    // Separate stacked surfaces in Z: Canvas on the root, one +Z lift for the content layer.
    this.doneCanvas = new CanvasController(root)
    this.doneCanvas.ensure(size)

    const backing = createChildSceneObjectWithParentLayer("DoneBacking", root)
    const rect = backing.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    rect.size = size
    rect.cornerRadius = 0.8
    rect.backgroundColor = DONE_BACKING
    rect.initialize()

    const layer = createChildSceneObjectWithParentLayer("DoneContent", root)
    layer.getTransform().setLocalPosition(new vec3(0, 0, DEPTH_LIFT))
    const col = layer.createComponent(FlexLayout.getTypeName()) as FlexLayout
    col.direction = FlexDirection.Column
    col.width = size.x
    col.height = size.y
    col.justifyContent = FlexJustify.Center
    col.alignItems = FlexAlign.Center
    col.rowGap = 0.2

    const title = this.makeFlexChild(layer, "DoneTitle", 10, 2.4)
    this.doneTitleContent = this.createLabel(title, "Done", 10, 2.4, 52, WARM_WHITE)
    if (icon) {
      this.doneTitleContent.leadingIcon = icon
      this.doneTitleContent.leadingIconSize = 2.1
    }
    const total = this.makeFlexChild(layer, "DoneTotal", 10, 1.6)
    this.doneTotalContent = this.createLabel(total, "Total 3:00", 10, 1.6, 36, WARM_WHITE)
    const fin = this.makeFlexChild(layer, "DoneFinal", 10, 1.6)
    this.doneFinalContent = this.createLabel(fin, "Final 0 g", 10, 1.6, 36, WARM_WHITE)
    col.refreshChildren()
  }

  // ---- Refresh helpers (no-ops until built) ----

  private refreshAll(): void {
    this.refreshReadout()
    this.refreshPhase()
    this.refreshDone()
    this.refreshDemo()
    this.refreshButtons()
    this.refreshShowMe()
    this.refreshVisibility()
  }

  private refreshReadout(): void {
    if (!this.built || !this.currentContent || !this.targetContent) {
      return
    }
    this.currentContent.text = Math.round(this.grams) + " g"
    this.targetContent.text = "/ " + Math.round(this.targetGrams) + " g"
  }

  private refreshPhase(): void {
    if (!this.built || !this.phaseContent) {
      return
    }
    this.phaseContent.text = this.phaseName + "  " + formatClock(this.phaseSeconds)
  }

  private refreshDone(): void {
    if (!this.built || !this.doneTotalContent || !this.doneFinalContent) {
      return
    }
    this.doneTotalContent.text = "Total " + formatClock(this.doneTotalSeconds)
    this.doneFinalContent.text = "Final " + Math.round(this.doneFinalGrams) + " g"
  }

  private refreshDemo(): void {
    if (!this.built || !this.demoButton || !this.demoContent) {
      return
    }
    this.demoButton.setVariant({theme: "System3", shape: "Capsule", style: this.demoActive ? "Primary" : "Secondary"})
    this.demoContent.text = this.demoActive ? "Demo speed x3 on" : "Demo speed x3"
  }

  private refreshButtons(): void {
    if (!this.built || !this.startButton) {
      return
    }
    this.startButton.inactive = !this.startEnabled
  }

  private refreshShowMe(): void {
    if (!this.built || !this.showMeButton || !this.showMeContent) {
      return
    }
    this.showMeButton.setVariant({theme: "System3", shape: "Capsule", style: this.showMeActive ? "Primary" : "Secondary"})
    this.showMeContent.text = this.showMeActive ? "Showing" : "Show me"
  }

  private refreshVisibility(): void {
    if (!this.built) {
      return
    }
    this.weightReadoutRoot.enabled = this.readoutVisible
    this.phaseLabelRoot.enabled = this.phaseVisible
    this.slowCueRoot.enabled = this.slowVisible
    this.doneCardRoot.enabled = this.doneVisible
  }
}
