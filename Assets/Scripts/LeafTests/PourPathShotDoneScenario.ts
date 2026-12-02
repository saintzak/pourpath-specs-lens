/**
 * SCREENSHOT HELPER (not a test, asserts nothing): runs a full Show me brew on the manual clock
 * to the end and leaves the Lens with the Done card showing (the clock is frozen, so the card
 * does not recede) for capture.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, cleanSlate, hooks, log, snap} from "./PourPathLeafSupport"

@component
export class PourPathShotDoneScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await cleanSlate()
    const hand = new PourPathLeafInteractor()
    await hand.pinch("ShowMeButton")
    await sleep(150)
    hooks().setManualClock(true)
    let guard = 0
    while (!snap().doneFlag && guard < 4000) {
      hooks().tick(0.05)
      guard++
      if (guard % 200 === 0) {
        await nextFrame()
      }
    }
    await sleep(1200)
    log("shot done: clock " + snap().clock.toFixed(2) + " doneVisible " + snap().doneVisible + " text " + snap().doneText)
  }
}
