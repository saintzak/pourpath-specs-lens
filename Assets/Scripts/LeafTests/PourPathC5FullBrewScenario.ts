/**
 * Done criterion 5, first half:
 *   C5a  Full 3:00 brew at normal speed on the manual clock: reaches 300 g by 2:10, finishes the
 *        drawdown at 3:00, shows "Done" with total time and final grams, which then recedes (~4 s).
 *
 * The pourer is the Show me autopilot (an ideal pourer with a small wobble). A hand pinch cannot
 * run 3 minutes of weight control, so "reaching 300 g" here means the autopilot reaches it.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {findSceneObjectByName, nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, check, cleanSlate, collectText, hooks, isShown, log, restoreLens, snap} from "./PourPathLeafSupport"

@component
export class PourPathC5FullBrewScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    try {
      await cleanSlate()
      const hand = new PourPathLeafInteractor()
      await hand.pinch("ShowMeButton")
      await sleep(150)
      hooks().setManualClock(true)
      check(snap().autopilot === true, "Show me brew running", snap())

      let ticks = 0
      let gramsAt130 = -1
      let phaseAt130 = ""
      let sampled130 = false
      while (ticks < 4000 && !snap().doneFlag) {
        hooks().tick(0.05)
        ticks++
        const s = snap()
        if (!sampled130 && s.clock >= 130 - 1e-6) {
          sampled130 = true
          gramsAt130 = s.grams
          phaseAt130 = s.phase
          log("at 2:10 (clock " + s.clock.toFixed(2) + "): grams " + s.grams.toFixed(2) + " phase " + s.phase)
        }
        if (ticks % 200 === 0) {
          await nextFrame()
        }
      }
      const done = snap()
      check(sampled130, "the brew passed 2:10")
      check(Math.abs(gramsAt130 - 300) <= 3, "300 g reached by 2:10 (within 3 g): " + gramsAt130.toFixed(2) + " g", done)
      check(done.doneFlag === true, "Done flag set at the end of the drawdown", done)
      check(Math.abs(done.clock - 180) < 0.06, "Done at 3:00 (clock " + done.clock.toFixed(2) + ")", done)
      check(done.doneTotalSeconds === 180, "total time reported is 180 s (3:00)", done)
      check(Math.abs(done.doneFinalGrams - 300) <= 3, "final grams reported near 300 (" + done.doneFinalGrams + " g)", done)
      check(done.doneVisible === true, "Done card visible (state)", done)
      check(done.doneText.includes("3:00") && done.doneText.includes(done.doneFinalGrams + " g"), 'doneText "' + done.doneText + '" has total time and final grams', done)
      await nextFrame()
      check(isShown("DoneCard"), "DoneCard scene object is shown")
      const cardText = collectText(findSceneObjectByName("DoneCard"))
      log("Done card text: " + cardText)
      check(
        cardText.includes("Done") && cardText.includes("3:00") && cardText.includes(done.doneFinalGrams + " g"),
        'Done card text "' + cardText + '" has Done, total 3:00 and final grams ' + done.doneFinalGrams
      )

      // recedes after about 4 s (manual clock, exact)
      let secs = 0
      let recededAt = -1
      for (let i = 0; i < 200; i++) {
        hooks().tick(0.05)
        secs += 0.05
        if (!snap().doneVisible) {
          recededAt = secs
          break
        }
      }
      log("Done card receded after " + recededAt.toFixed(2) + " s")
      check(recededAt > 3.8 && recededAt < 4.3, "Done card recedes after about 4 s (" + recededAt.toFixed(2) + " s)", snap())
      await nextFrame()
      check(!isShown("DoneCard"), "DoneCard scene object hidden after it recedes")
    } finally {
      await restoreLens()
    }
  }
}
