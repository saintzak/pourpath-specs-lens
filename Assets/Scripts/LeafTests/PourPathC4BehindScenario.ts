/**
 * Done criterion 4, second half:
 *   C4b  Holding back during a pour makes the ring pulse (brief math: ~4.2 s with no pouring in Pour 1).
 *
 * Uses the manual clock (0.05 s ticks) so timing is exact. The scripted pourer brings the weight
 * onto the curve (60 g) by the start of Pour 1 at 40 s; then nothing is poured.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, brewToStartOfPour1, check, hooks, log, restoreLens, snap} from "./PourPathLeafSupport"

@component
export class PourPathC4BehindScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const hand = new PourPathLeafInteractor()
    try {
      const s40 = await brewToStartOfPour1(hand)
      const t0 = s40.clock

      let tPulse = -1
      let pulseState: any = null
      let whiteBeforePulse = true
      let guard = 0
      while (guard < 200) {
        hooks().tick(0.05)
        guard++
        const s = snap()
        if (s.ring === "pulse") {
          tPulse = s.clock - t0
          pulseState = s
          break
        }
        if (s.ring !== "white") {
          whiteBeforePulse = false
          log("ring was " + s.ring + " at +" + (s.clock - t0).toFixed(2) + " s")
        }
        if (s.clock - t0 > 8) {
          break
        }
      }
      log("ring pulses at +" + tPulse.toFixed(2) + " s with no pouring in Pour 1 (brief math ~4.2 s)")
      check(tPulse > 0, "ring pulses when holding back during a pour", pulseState || snap())
      check(whiteBeforePulse, "ring stayed warm white until the pulse started")
      check(pulseState.ringPulsing === true, "ringPulsing flag true", pulseState)
      check(pulseState.slowCueVisible === false, "no Slow cue while behind", pulseState)
      check(tPulse >= 4.0 && tPulse <= 4.5, "pulse starts about 4.2 s after Pour 1 begins (" + tPulse.toFixed(2) + " s)", pulseState)

      // keeps pulsing while still behind
      for (let i = 0; i < 20; i++) {
        hooks().tick(0.05)
      }
      const later = snap()
      check(later.ring === "pulse", "still pulsing 1 s later while still behind", later)
    } finally {
      await restoreLens()
    }
  }
}
