/**
 * PourPathLeafSupport
 *
 * Shared helpers for the PourPath LEAF scenarios (test-only, additive).
 *  - PourPathLeafInteractor: real SIK pinch (tap) and pinch-and-hold, driven through LEAF.
 *  - hooks()/snap(): typed access to global.pourPathHooks (deterministic clock + state).
 *  - check(): assertion that prints its evidence to the log as "[PPTEST] ..." lines, then throws.
 */
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {findSceneObjectByName, nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"

const TAG = "[PPTEST]"

export function log(msg: string): void {
  print(TAG + " " + msg)
}

export function hooks(): any {
  const h = (global as any).pourPathHooks
  if (!h) {
    throw new Error("global.pourPathHooks is not registered (PourPathTestHooks not running)")
  }
  return h
}

export function snap(): any {
  return hooks().getState()
}

/** Compact one-line evidence string for a hook state snapshot. */
export function fmt(s: any): string {
  if (!s) {
    return "(no state)"
  }
  const n = (v: any) => (typeof v === "number" ? Math.round(v * 100) / 100 : v)
  return (
    "phase=" + s.phase +
    " clock=" + n(s.clock) +
    " grams=" + n(s.grams) +
    " curve=" + n(s.curveGrams) +
    " target=" + s.targetGrams +
    " flow=" + n(s.flowGps) +
    " holding=" + s.holding +
    " ring=" + s.ring +
    " slowCue=" + s.slowCueVisible +
    " readoutVisible=" + s.readoutVisible +
    " dotVisible=" + s.dotVisible +
    " arcRemainingS=" + n(s.arcRemainingS) +
    " demo=" + s.demoSpeed +
    " autopilot=" + s.autopilot +
    " doneVisible=" + s.doneVisible +
    " doneTotalSeconds=" + s.doneTotalSeconds +
    " doneFinalGrams=" + s.doneFinalGrams
  )
}

export function check(cond: boolean, what: string, s?: any): void {
  if (cond) {
    log("ok   " + what + (s ? " | " + fmt(s) : ""))
    return
  }
  log("FAIL " + what + (s ? " | " + fmt(s) : ""))
  throw new Error("PourPath check failed: " + what + (s ? " | " + fmt(s) : ""))
}

/** Concatenated text of every Text component under obj (UIKit labels live in child Text components). */
export function collectText(obj: SceneObject | undefined): string {
  if (!obj || isNull(obj)) {
    return ""
  }
  let out = ""
  const comps = obj.getComponents("Component.Text") as Text[]
  for (let i = 0; i < comps.length; i++) {
    out += (out.length > 0 ? " | " : "") + comps[i].text
  }
  const n = obj.getChildrenCount()
  for (let i = 0; i < n; i++) {
    const t = collectText(obj.getChild(i))
    if (t.length > 0) {
      out += (out.length > 0 ? " | " : "") + t
    }
  }
  return out
}

/** Enabled state of a named scene object (hierarchy-aware: object and all parents). */
export function isShown(name: string): boolean {
  const o = findSceneObjectByName(name)
  return !!o && !isNull(o) && o.isEnabledInHierarchy
}

export function findInteractableOrThrow(name: string): Interactable {
  const found = findInteractablesByName(name)[0]
  if (!found || isNull(found)) {
    throw new Error('Interactable "' + name + '" not found')
  }
  return found
}

/** Return the Lens to a known idle state with the real-time clock and normal speed. */
export async function cleanSlate(): Promise<void> {
  const h = hooks()
  h.setManualClock(false)
  h.setDemoSpeed(false)
  h.reset()
  await sleep(300)
}

/** Leave the Lens idle and on the real-time clock, whatever happened. */
export async function restoreLens(): Promise<void> {
  try {
    const h = hooks()
    h.releaseKettle()
    h.setManualClock(false)
    h.setDemoSpeed(false)
    h.reset()
  } catch (e) {
    log("restoreLens: " + e)
  }
  await sleep(100)
}

export class PourPathLeafInteractor extends DefaultLeafInteractor {
  constructor() {
    super("PourPathLeafInteractor")
    this.eventTimeoutMs = 8000
  }

  /** Real pinch (select + release) on a named Interactable, e.g. the Start button. */
  async pinch(name: string): Promise<void> {
    const target = findInteractableOrThrow(name)
    await this.trigger(target)
    await sleep(150)
  }

  /** Real pinch-and-hold: hover the target, then keep the select trigger down until releaseHold(). */
  async pressAndHold(name: string): Promise<void> {
    const target = findInteractableOrThrow(name)
    await this.enterHover(target)
    await nextFrame()
    this.startSelecting()
    await nextFrame()
    await nextFrame()
  }

  async releaseHold(): Promise<void> {
    this.stopSelecting()
    await nextFrame()
    await nextFrame()
    await this.exitHover()
    await nextFrame()
  }
}

/** Real Start pinch on the manual clock, then a scripted pourer keeps grams on the curve until clock 40 s. */
export async function brewToStartOfPour1(hand: PourPathLeafInteractor): Promise<any> {
  await cleanSlate()
  hooks().setManualClock(true)
  await hand.pinch("StartButton")
  await sleep(100)
  const s0 = snap()
  check(s0.started === true && s0.clock < 0.2, "brew started on the manual clock at clock ~0", s0)

  let guard = 0
  // Tick to or just past the 40 s boundary (no epsilon): the sim only enters Pour 1 at clock >= 40.
  while (snap().clock < 40 && guard < 1200) {
    const s = snap()
    if (s.grams < s.curveGrams - 0.2) {
      hooks().holdKettle()
    } else {
      hooks().releaseKettle()
    }
    hooks().tick(0.05)
    guard++
    if (guard % 100 === 0) {
      await nextFrame()
    }
  }
  hooks().releaseKettle()
  const s40 = snap()
  log("prelude done at clock " + s40.clock.toFixed(2) + " grams " + s40.grams.toFixed(2) + " curve " + s40.curveGrams.toFixed(2))
  check(s40.clock >= 40 - 1e-6 && s40.clock < 40.2, "reached the start of Pour 1 (40 s)", s40)
  check(s40.phase === "Pour 1", "phase is Pour 1", s40)
  check(Math.abs(s40.grams - 60) < 1.0, "weight is on the curve at the start of Pour 1 (60 g)", s40)
  check(s40.ring !== "amber" && s40.ring !== "pulse" && s40.slowCueVisible === false, "no Slow/pulse state left over from the prelude", s40)
  return s40
}
