// PourPathAutopilot.ts
// Owns: the pure "ideal pourer" policy. Given the brew clock and the current
// scale reading, returns the flow rate (g/s) that keeps the grams on the
// recipe curve during pour windows. No engine APIs, no Date, no randomness:
// the wobble is a deterministic function of the clock so replays are identical.
import { curveAt, curveSlopeAt, isPourWindow } from "./PourPathRecipe";

const FEEDBACK_GAIN = 0.8;
// Aim at the curve at the current clock. Looking ahead biases the steady state
// to slope * lookahead grams above the curve, which in Bloom (6 g/s) exceeds the
// 5 g "too fast" margin and turns the ring amber during a clean Show me brew.
const LOOKAHEAD_SECONDS = 0;

function wobble(clock: number): number {
    return 0.35 * Math.sin(clock * 2.1) + 0.25 * Math.sin(clock * 5.3 + 1.0);
}

export function desiredFlow(clock: number, grams: number, maxFlowGps: number = 8): number {
    if (!isPourWindow(clock)) {
        return 0;
    }
    const raw =
        curveSlopeAt(clock) +
        FEEDBACK_GAIN * (curveAt(clock + LOOKAHEAD_SECONDS) - grams) +
        wobble(clock);
    return Math.min(maxFlowGps, Math.max(0, raw));
}
