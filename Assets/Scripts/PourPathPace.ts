// PourPathPace.ts
// Owns: pure pace-judgement policy for the pour-over guide. Given the sim clock and the
// scale weight in grams, it decides when to show the "Slow" cue (pouring too fast) and
// when to pulse the "behind" hint (pouring too slowly inside a pour window).
// Must not touch the scene: no engine APIs, no Date, no random, no components.
import { curveAt, isPourWindow } from "./PourPathRecipe";

export interface PaceConfig {
    tooFastMarginG: number;
    tooFastHoldS: number;
    behindMarginG: number;
    behindHoldS: number;
    slowCueSeconds: number;
}

export const DEFAULT_PACE_CONFIG: PaceConfig = {
    tooFastMarginG: 5,
    tooFastHoldS: 1,
    behindMarginG: 8,
    behindHoldS: 1.5,
    slowCueSeconds: 2,
};

export interface PaceResult {
    tooFastHold: number;
    behindHold: number;
    slowActive: boolean;
    behindPulse: boolean;
}

export class PacePolicy {
    private cfg: PaceConfig;
    private tooFastHold = 0;
    private behindHold = 0;
    private slowActive = false;
    private slowTimer = 0;

    constructor(cfg?: Partial<PaceConfig>) {
        this.cfg = {
            tooFastMarginG: cfg && cfg.tooFastMarginG !== undefined ? cfg.tooFastMarginG : DEFAULT_PACE_CONFIG.tooFastMarginG,
            tooFastHoldS: cfg && cfg.tooFastHoldS !== undefined ? cfg.tooFastHoldS : DEFAULT_PACE_CONFIG.tooFastHoldS,
            behindMarginG: cfg && cfg.behindMarginG !== undefined ? cfg.behindMarginG : DEFAULT_PACE_CONFIG.behindMarginG,
            behindHoldS: cfg && cfg.behindHoldS !== undefined ? cfg.behindHoldS : DEFAULT_PACE_CONFIG.behindHoldS,
            slowCueSeconds: cfg && cfg.slowCueSeconds !== undefined ? cfg.slowCueSeconds : DEFAULT_PACE_CONFIG.slowCueSeconds,
        };
    }

    reset(): void {
        this.tooFastHold = 0;
        this.behindHold = 0;
        this.slowActive = false;
        this.slowTimer = 0;
    }

    update(dtSim: number, clock: number, grams: number): PaceResult {
        const target = curveAt(clock);
        const tooFast = grams - target > this.cfg.tooFastMarginG;

        if (this.slowActive) {
            this.slowTimer += dtSim;
            if (this.slowTimer >= this.cfg.slowCueSeconds) {
                this.slowActive = false;
                this.slowTimer = 0;
                this.tooFastHold = 0;
            }
        } else {
            if (tooFast) {
                this.tooFastHold += dtSim;
            } else {
                this.tooFastHold = 0;
            }
            if (this.tooFastHold >= this.cfg.tooFastHoldS) {
                this.slowActive = true;
                this.slowTimer = 0;
                this.tooFastHold = 0;
            }
        }

        const behind = isPourWindow(clock) && target - grams > this.cfg.behindMarginG;
        if (behind) {
            this.behindHold += dtSim;
        } else {
            this.behindHold = 0;
        }

        return {
            tooFastHold: this.tooFastHold,
            behindHold: this.behindHold,
            slowActive: this.slowActive,
            behindPulse: this.behindHold >= this.cfg.behindHoldS,
        };
    }
}
