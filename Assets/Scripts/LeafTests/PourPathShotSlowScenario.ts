/**
 * SCREENSHOT HELPER (not a test, asserts nothing): real pinch on Start, then the kettle is held
 * nonstop from the first second of Bloom (pouring faster than the 6 g/s curve) until the ring turns
 * amber with the "Slow" cue, and the Lens is left there for capture.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, cleanSlate, hooks, log, snap} from "./PourPathLeafSupport"

@component
export class PourPathShotSlowScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await cleanSlate()
    const hand = new PourPathLeafInteractor()
    hooks().setManualClock(true)
    await hand.pinch("StartButton")
    await sleep(150)
    hooks().holdKettle()
    let guard = 0
    while (!(snap().ring === "amber" && snap().slowCueVisible) && guard < 600) {
      hooks().tick(0.05)
      guard++
      if (guard % 100 === 0) {
        await nextFrame()
      }
    }
    await sleep(1200)
    log("shot slow: clock " + snap().clock.toFixed(2) + " phase " + snap().phase + " ring " + snap().ring + " slowCue " + snap().slowCueVisible + " grams " + snap().grams.toFixed(1))
  }
}
