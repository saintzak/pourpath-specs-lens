/**
 * Done criterion 3: Show me runs a full brew and the ring stays warm white through all four
 * pour phases (Bloom and the three pours).
 *
 * Drive: REAL SIK pinch on the Show me button, then the manual clock (0.05 s ticks) so the
 * whole 3:00 brew runs deterministically and the ring state is sampled on every tick.
 * Rests and the drawdown are expected to be "dim" (brief: ring dims there); that is reported, not failed.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, check, cleanSlate, hooks, log, restoreLens, snap} from "./PourPathLeafSupport"

@component
export class PourPathC3ShowMeScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    try {
      await cleanSlate()
      const hand = new PourPathLeafInteractor()
      await hand.pinch("ShowMeButton")
      await sleep(150)

      const start = snap()
      check(start.started === true && start.autopilot === true, "Show me pinch starts an autopilot brew", start)

      hooks().setManualClock(true)

      const pourPhases = ["Bloom", "Pour 1", "Pour 2", "Pour 3"]
      const ringInPourWindow: {[phase: string]: {[ring: string]: number}} = {}
      const ringEverNotWhite: string[] = []
      let anyAmberOrPulse = 0
      let anySlowCue = 0
      let maxDev = 0
      let gramsAt130 = -1
      let ticks = 0
      let doneSeen = false

      while (ticks < 4000) {
        hooks().tick(0.05)
        ticks++
        const s = snap()
        if (s.ring === "amber" || s.ring === "pulse") {
          anyAmberOrPulse++
          if (ringEverNotWhite.length < 5) {
            ringEverNotWhite.push(s.ring + "@" + s.clock.toFixed(2))
          }
        }
        if (s.slowCueVisible) {
          anySlowCue++
        }
        const inPourWindow = s.clock < 10 || (s.clock >= 40 && s.clock < 130)
        if (s.state !== "done" && s.phase !== "done" && inPourWindow) {
          const bucket = (ringInPourWindow[s.phase] = ringInPourWindow[s.phase] || {})
          bucket[s.ring] = (bucket[s.ring] || 0) + 1
          maxDev = Math.max(maxDev, Math.abs(s.grams - s.curveGrams))
        }
        if (gramsAt130 < 0 && s.clock >= 130 - 1e-6) {
          gramsAt130 = s.grams
        }
        if (s.doneFlag) {
          doneSeen = true
          break
        }
        if (ticks % 200 === 0) {
          await nextFrame()
        }
      }

      const end = snap()
      log("ring state counts inside pour windows: " + JSON.stringify(ringInPourWindow))
      log("max |grams - curve| inside pour windows: " + maxDev.toFixed(2) + " g; grams at 130 s: " + gramsAt130.toFixed(2))
      check(doneSeen && end.doneFlag, "Show me brew ran to the end (Done reached)", end)
      for (let i = 0; i < pourPhases.length; i++) {
        const p = pourPhases[i]
        const b = ringInPourWindow[p]
        check(!!b, "phase " + p + " was sampled during its pour window")
        const total = Object.keys(b).reduce((a, k) => a + b[k], 0)
        check((b["white"] || 0) === total, "ring is warm white for every sample (" + total + ") of " + p + ": " + JSON.stringify(b))
      }
      check(anyAmberOrPulse === 0, "ring never amber or pulsing across the whole brew " + JSON.stringify(ringEverNotWhite))
      check(anySlowCue === 0, "no Slow cue shown across the whole brew")
    } finally {
      await restoreLens()
    }
  }
}
