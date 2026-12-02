/**
 * Done criterion 1: pinching Start shows the readout, the ring and the dot in Bloom,
 * and the arc counts down 10 seconds.
 *
 * Drive: REAL SIK pinch on the Start button (UIKit Button "StartButton").
 * Clock: real time for the first samples, then the manual clock for an exact 10 s sweep.
 */
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {findSceneObjectByName, nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PourPathLeafInteractor, check, cleanSlate, collectText, hooks, isShown, log, restoreLens, snap} from "./PourPathLeafSupport"

@component
export class PourPathC1StartScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    try {
      await cleanSlate()

      const before = snap()
      check(before.started === false, "idle before Start: not started", before)
      check(before.ring === "hidden" && before.dotVisible === false, "idle before Start: ring and dot hidden", before)
      check(before.readoutVisible === false, "idle before Start: readout hidden", before)
      check(!isShown("WeightReadout"), "idle before Start: WeightReadout scene object not shown")

      const hand = new PourPathLeafInteractor()
      await hand.pinch("StartButton")
      await sleep(250)

      const s0 = snap()
      check(s0.started === true, "Start pinch started the brew", s0)
      check(s0.phase === "Bloom", "phase is Bloom", s0)
      check(s0.ring === "white", "ring is warm white (visible, on pace) in Bloom", s0)
      check(s0.dotVisible === true, "pace dot visible in Bloom", s0)
      check(s0.readoutVisible === true, "readout visible (state)", s0)
      check(isShown("WeightReadout"), "WeightReadout scene object is shown")
      check(isShown("PhaseLabel"), "PhaseLabel (time arc label) scene object is shown")
      check(isShown("TimeArc"), "TimeArc scene object is shown")
      check(isShown("PourRing"), "PourRing scene object is shown")
      check(isShown("PaceDot"), "PaceDot scene object is shown")
      log("readout text: " + collectText(findSceneObjectByName("WeightReadout")))
      log("phase label text: " + collectText(findSceneObjectByName("PhaseLabel")))

      // Real-time countdown: the arc must shrink at the real rate (x1 speed).
      const a0 = s0.arcRemainingS
      const t0 = getTime()
      await sleep(2500)
      const s1 = snap()
      const realDt = getTime() - t0
      const arcDrop = a0 - s1.arcRemainingS
      check(a0 <= 10 && a0 > 8.5, "arc starts at about 10 s (" + a0.toFixed(2) + ")", s0)
      check(
        Math.abs(arcDrop - realDt) < 0.4,
        "arc dropped " + arcDrop.toFixed(2) + " s over " + realDt.toFixed(2) + " s real",
        s1
      )

      // Deterministic sweep of the full 10 s: manual clock, 0.05 s ticks, sampled each whole second.
      hooks().setManualClock(true)
      let nextMark = Math.floor(snap().clock) + 1
      let guard = 0
      while (snap().clock < 10 - 1e-6 && guard < 400) {
        hooks().tick(0.05)
        guard++
        const s = snap()
        if (s.clock >= nextMark - 1e-6 && nextMark < 10) {
          const expected = 10 - s.clock
          check(
            s.phase === "Bloom" && Math.abs(s.arcRemainingS - expected) < 0.06,
            "arc remaining " + s.arcRemainingS.toFixed(2) + " s ~ " + expected.toFixed(2) + " s at clock " + s.clock.toFixed(2),
            s
          )
          nextMark++
        }
        if (guard % 100 === 0) {
          await nextFrame()
        }
      }
      const end = snap()
      check(end.clock >= 9.95 && end.clock <= 10.1, "clock reached the end of the Bloom pour (10 s)", end)
      check(end.phase === "Bloom", "still in Bloom (rest) at 10 s; the 10 s pour arc is finished and the rest arc starts", end)
    } finally {
      await restoreLens()
    }
  }
}
