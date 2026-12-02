/**
 * Done criterion 5, second half:
 *   C5b  Demo speed: REAL pinches on Demo speed and Show me, REAL-TIME clock; the whole brew takes
 *        about one minute and the readout still shows real grams.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, check, cleanSlate, log, restoreLens, snap} from "./PourPathLeafSupport"

@component
export class PourPathC5DemoSpeedScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    try {
      await cleanSlate()
      const hand = new PourPathLeafInteractor()
      await hand.pinch("DemoSpeedButton")
      check(snap().demoSpeed === true, "REAL pinch on Demo speed turned x3 on", snap())
      await hand.pinch("ShowMeButton")
      const started = getTime()
      const s0 = snap()
      check(s0.started === true && s0.autopilot === true && s0.demoSpeed === true, "Show me running at demo speed", s0)

      let doneAt = -1
      let doneState: any = null
      while (getTime() - started < 100) {
        await sleep(500)
        const s = snap()
        if (s.doneFlag) {
          doneAt = getTime() - started
          doneState = s
          break
        }
      }
      log("demo-speed brew finished after " + doneAt.toFixed(1) + " s real time")
      check(doneAt > 0, "demo-speed brew finished within 100 s real time", snap())
      check(doneAt >= 54 && doneAt <= 68, "whole brew takes about one minute (" + doneAt.toFixed(1) + " s real)", doneState)
      check(Math.abs(doneState.clock - 180) < 0.2, "sim clock reached 3:00", doneState)
      check(doneState.doneTotalSeconds === 180, "total time is 3:00 of brew time", doneState)
      check(doneState.doneFinalGrams > 250 && doneState.doneFinalGrams < 350, "readout shows real grams (not x3): final " + doneState.doneFinalGrams + " g", doneState)
      check(doneState.doneVisible === true, "Done card visible at the end", doneState)

      await sleep(2500)
      check(snap().doneVisible === true, "Done card still visible 2.5 s after Done", snap())
      await sleep(2500)
      check(snap().doneVisible === false, "Done card receded about 4 s after Done (real time)", snap())
    } finally {
      await restoreLens()
    }
  }
}
