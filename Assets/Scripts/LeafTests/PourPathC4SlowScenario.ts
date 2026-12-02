/**
 * Done criterion 4, first half:
 *   C4a  Holding the pinch nonstop at the start of Pour 1 turns the ring amber with "Slow"
 *        within about 4 seconds (brief math: ~3.6 s).
 *
 * Uses the manual clock (0.05 s ticks) so timing is exact. A scripted "bang-bang" pourer
 * (hook hold/release) brings the weight onto the curve (60 g) by the start of Pour 1 at 40 s,
 * then a REAL pinch-and-hold on the kettle is applied for the pace test.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, brewToStartOfPour1, check, hooks, log, restoreLens, snap} from "./PourPathLeafSupport"

@component
export class PourPathC4SlowScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const hand = new PourPathLeafInteractor()
    let holdingActive = false
    try {
      const s40 = await brewToStartOfPour1(hand)
      const t0 = s40.clock

      await hand.pressAndHold("KettleHit")
      holdingActive = true
      const held = snap()
      check(held.holding === true, "REAL pinch-and-hold registered on the kettle at the start of Pour 1", held)

      let firstOver5 = -1
      let tAmber = -1
      let amberState: any = null
      let guard = 0
      while (guard < 200) {
        hooks().tick(0.05)
        guard++
        const s = snap()
        if (firstOver5 < 0 && s.grams - s.curveGrams > 5) {
          firstOver5 = s.clock - t0
        }
        if (s.ring === "amber") {
          tAmber = s.clock - t0
          amberState = s
          break
        }
        if (s.clock - t0 > 8) {
          break
        }
      }
      log("weight first >5 g above the curve at +" + firstOver5.toFixed(2) + " s (brief math ~2.6 s)")
      log("ring amber at +" + tAmber.toFixed(2) + " s after holding nonstop from the start of Pour 1 (brief math ~3.6 s)")
      check(tAmber > 0, "ring turned amber while holding nonstop", amberState || snap())
      check(amberState.slowCueVisible === true, 'the "Slow" cue is shown together with the amber ring', amberState)
      check(tAmber <= 4.0, "amber + Slow within about 4 s (" + tAmber.toFixed(2) + " s)", amberState)
      check(tAmber >= 3.2, "amber is not early; hold time of 1 s after >5 g is respected (" + tAmber.toFixed(2) + " s)", amberState)

      await hand.releaseHold()
      holdingActive = false
      const rel = snap()
      check(rel.holding === false && rel.flowGps === 0, "release stops the pour", rel)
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
