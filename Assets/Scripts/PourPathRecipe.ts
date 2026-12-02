// PourPathRecipe: pure recipe data and functions (no engine access, unit-testable).
// Owns: segments, target curve, phase names, spiral fraction, clock formatting.
// Must not: touch the scene, Date, or random.

export interface RecipeSegment {
    name: string;      // "Bloom pour", "Bloom rest", "Pour 1", ...
    phase: string;     // player-facing phase: Bloom | Pour 1 | Pour 2 | Pour 3 | Drawdown
    start: number;     // seconds
    end: number;       // seconds
    startG: number;    // curve grams at start
    endG: number;      // curve grams at end (also the target shown in the readout)
    pour: boolean;     // true when the curve rises (pour window)
}

export const TOTAL_SECONDS = 180;
export const TARGET_GRAMS = 300;

export const SEGMENTS: RecipeSegment[] = [
    { name: "Bloom pour", phase: "Bloom", start: 0, end: 10, startG: 0, endG: 60, pour: true },
    { name: "Bloom rest", phase: "Bloom", start: 10, end: 40, startG: 60, endG: 60, pour: false },
    { name: "Pour 1", phase: "Pour 1", start: 40, end: 70, startG: 60, endG: 150, pour: true },
    { name: "Pour 2", phase: "Pour 2", start: 70, end: 100, startG: 150, endG: 230, pour: true },
    { name: "Pour 3", phase: "Pour 3", start: 100, end: 130, startG: 230, endG: 300, pour: true },
    { name: "Drawdown", phase: "Drawdown", start: 130, end: 180, startG: 300, endG: 300, pour: false },
];

export function segmentIndexAt(t: number): number {
    if (t <= 0) {
        return 0;
    }
    for (let i = 0; i < SEGMENTS.length; i++) {
        if (t < SEGMENTS[i].end) {
            return i;
        }
    }
    return SEGMENTS.length - 1;
}

export function segmentAt(t: number): RecipeSegment {
    return SEGMENTS[segmentIndexAt(t)];
}

/** Target weight curve in grams: linear in pour windows, flat in rests. */
export function curveAt(t: number): number {
    const s = segmentAt(t);
    if (t >= s.end) {
        return s.endG;
    }
    if (t <= s.start) {
        return s.startG;
    }
    const f = (t - s.start) / (s.end - s.start);
    return s.startG + (s.endG - s.startG) * f;
}

/** Curve slope in g/s at time t (0 in rests, drawdown, and past the end). */
export function curveSlopeAt(t: number): number {
    if (t >= TOTAL_SECONDS) {
        return 0;
    }
    const s = segmentAt(t);
    return (s.endG - s.startG) / (s.end - s.start);
}

export function isPourWindow(t: number): boolean {
    if (t >= TOTAL_SECONDS) {
        return false;
    }
    return segmentAt(t).pour;
}

/** Player-facing phase name: Bloom | Pour 1 | Pour 2 | Pour 3 | Drawdown. */
export function phaseName(t: number): string {
    return segmentAt(t).phase;
}

/** Fraction 0..1 of the spiral the pace dot has travelled (curve / 300). */
export function spiralFraction(t: number): number {
    return Math.max(0, Math.min(1, curveAt(t) / TARGET_GRAMS));
}

/** Seconds left in the segment that contains t (0 at or after the end). */
export function segmentRemaining(t: number): number {
    if (t >= TOTAL_SECONDS) {
        return 0;
    }
    return Math.max(0, segmentAt(t).end - Math.max(0, t));
}

/** Remaining fraction 0..1 of the current segment. */
export function segmentRemainingFraction(t: number): number {
    if (t >= TOTAL_SECONDS) {
        return 0;
    }
    const s = segmentAt(t);
    return Math.max(0, Math.min(1, segmentRemaining(t) / (s.end - s.start)));
}

/** m:ss, rounded to the nearest whole second. */
export function formatClock(seconds: number): string {
    const total = Math.max(0, Math.round(seconds));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
}
