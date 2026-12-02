/**
 * SCREENSHOT HELPER (not a test, asserts nothing): puts the Lens in "Bloom pouring at 0:06"
 * with a real pinch on Show me, then leaves it there so the Preview can be captured.
 * Manual clock, so the Lens stays frozen at brew clock 6.0 s until the next reset.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, cleanSlate, hooks, log, snap} from "./PourPathLeafSupport"

@component
export class PourPathShotBloomScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await cleanSlate()
    const hand = new PourPathLeafInteractor()
    await hand.pinch("ShowMeButton")
    await sleep(150)
    hooks().setManualClock(true)
    let guard = 0
    while (snap().clock < 6 && guard < 400) {
      hooks().tick(0.05)
      guard++
      if (guard % 100 === 0) {
        await nextFrame()
      }
    }
    await sleep(1200)
    log("shot bloom: clock " + snap().clock.toFixed(2) + " phase " + snap().phase + " ring " + snap().ring + " grams " + snap().grams.toFixed(1))
  }
}
