/**
 * SCREENSHOT HELPER (not a test, asserts nothing): puts the Lens mid Pour 2 (brew clock 85 s,
 * the middle of 1:10 to 1:40) with a real pinch on Show me, then leaves it there for capture.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, cleanSlate, hooks, log, snap} from "./PourPathLeafSupport"

@component
export class PourPathShotPour2Scenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await cleanSlate()
    const hand = new PourPathLeafInteractor()
    await hand.pinch("ShowMeButton")
    await sleep(150)
    hooks().setManualClock(true)
    let guard = 0
    while (snap().clock < 85 && guard < 2000) {
      hooks().tick(0.05)
      guard++
      if (guard % 100 === 0) {
        await nextFrame()
      }
    }
    await sleep(1200)
    log("shot pour2: clock " + snap().clock.toFixed(2) + " phase " + snap().phase + " ring " + snap().ring + " grams " + snap().grams.toFixed(1))
  }
}
