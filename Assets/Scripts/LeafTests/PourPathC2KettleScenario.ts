/**
 * Done criterion 2: holding the pinch on the kettle makes the grams rise, and releasing
 * stops them, with the readout matching.
 *
 * Drive: REAL SIK pinch on Start, then a REAL pinch-and-hold on the kettle hit box ("KettleHit").
 * Clock: real time (no manual clock), so the hold ramp and the readout run as a user would see them.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, check, cleanSlate, collectText, log, restoreLens, snap} from "./PourPathLeafSupport"

@component
export class PourPathC2KettleScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const hand = new PourPathLeafInteractor()
    let holdingActive = false
    try {
      await cleanSlate()
      await hand.pinch("StartButton")
      await sleep(200)

      const idle = snap()
      check(idle.started === true && idle.phase === "Bloom", "brew running in Bloom", idle)
      check(idle.holding === false && idle.flowGps === 0, "not pouring before the hold", idle)
      const g0 = idle.grams
      await sleep(600)
      const still = snap()
      check(Math.abs(still.grams - g0) < 0.001, "grams do not move without a hold (" + g0.toFixed(3) + " -> " + still.grams.toFixed(3) + ")", still)

      // ---- hold: grams rise ----
      await hand.pressAndHold("KettleHit")
      holdingActive = true
      await sleep(400)
      const h1 = snap()
      check(h1.holding === true, "sim reports holding after the pinch-and-hold", h1)
      check(h1.flowGps > 0, "flow ramps above 0 g/s while held", h1)
      await sleep(2000)
      const h2 = snap()
      check(h2.grams > h1.grams + 3, "grams rise while held (" + h1.grams.toFixed(2) + " -> " + h2.grams.toFixed(2) + ")", h2)
      check(h2.flowGps > h1.flowGps, "flow keeps ramping toward 8 g/s (" + h1.flowGps.toFixed(2) + " -> " + h2.flowGps.toFixed(2) + ")", h2)
      const readoutHeld = collectText(findSceneObjectByName("WeightReadout"))
      log("readout while held: " + readoutHeld + " | state grams=" + h2.grams.toFixed(2))
      check(
        readoutHeld.includes(Math.round(h2.grams) + " g"),
        'readout text "' + readoutHeld + '" shows the held weight ' + Math.round(h2.grams) + " g",
        h2
      )

      // ---- release: grams stop ----
      await hand.releaseHold()
      holdingActive = false
      await sleep(300)
      const r1 = snap()
      check(r1.holding === false, "sim reports not holding after release", r1)
      check(r1.flowGps === 0, "flow drops to 0 at once on release", r1)
      await sleep(1500)
      const r2 = snap()
      check(Math.abs(r2.grams - r1.grams) < 0.001, "grams frozen after release (" + r1.grams.toFixed(3) + " -> " + r2.grams.toFixed(3) + ")", r2)
      check(r2.clock > r1.clock + 1, "clock kept running while grams stayed frozen (" + r1.clock.toFixed(2) + " -> " + r2.clock.toFixed(2) + ")", r2)
      const readoutRel = collectText(findSceneObjectByName("WeightReadout"))
      log("readout after release: " + readoutRel + " | state grams=" + r2.grams.toFixed(2))
      check(
        readoutRel.includes(Math.round(r2.grams) + " g"),
        'readout text "' + readoutRel + '" shows the released weight ' + Math.round(r2.grams) + " g",
        r2
      )
    } finally {
      if (holdingActive) {
        try {
          await hand.releaseHold()
        } catch (e) {
          log("releaseHold in cleanup: " + e)
        }
      }
      await restoreLens()
    }
  }
}
