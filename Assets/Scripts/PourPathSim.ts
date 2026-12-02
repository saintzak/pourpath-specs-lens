/**
 * PourPathSim.ts
 *
 * Owns: the pure, engine-free simulation of one Pour Path brew session.
 * It holds the session state machine (idle -> running -> done), the brew clock,
 * the poured weight, the flow model (manual hold ramp or autopilot), the pace
 * policy results, and every derived presentation value (ring state, dot, arc,
 * readout, slow cue, done card) exposed through getSnapshot().
 *
 * Rules: no engine APIs, no @component, no Date/random. The clock never pauses
 * and never waits for the weight. Sim time advances in fixed substeps so results
 * are independent of the frame delta. Demo speed is an exact time compression.
 */

import {
    TOTAL_SECONDS,
    curveAt,
    segmentAt,
    isPourWindow,
    phaseName,
    spiralFraction,
    segmentRemaining,
    segmentRemainingFraction,
    formatClock,
} from "./PourPathRecipe";
import { PacePolicy, PaceConfig } from "./PourPathPace";
import { desiredFlow } from "./PourPathAutopilot";
import type { RingState } from "./PourPathSceneContracts";

export type SimState = "idle" | "running" | "done";

export interface SimConfig {
    maxFlowGps: number;
    rampSeconds: number;
    demoSpeedMultiplier: number;
    doneCardSeconds: number;
    substepS: number;
    pace: Partial<PaceConfig>;
}

export const DEFAULT_SIM_CONFIG: SimConfig = {
    maxFlowGps: 8,
    rampSeconds: 2,
    demoSpeedMultiplier: 3,
    doneCardSeconds: 4,
    substepS: 0.05,
    pace: {},
};

export interface SimSnapshot {
    state: SimState;
    started: boolean;
    phase: string;
    segment: string;
    clock: number;
    grams: number;
    curveGrams: number;
    targetGrams: number;
    flowGps: number;
    holding: boolean;
    demoSpeed: boolean;
    autopilot: boolean;
    tooFastHold: number;
    behindHold: number;
    slowActive: boolean;
    behindPulse: boolean;
    ringState: RingState;
    dotVisible: boolean;
    dotFraction: number;
    arcVisible: boolean;
    arcRemainingFraction: number;
    arcRemainingS: number;
    segmentRemainingS: number;
    readoutVisible: boolean;
    slowCueVisible: boolean;
    doneFlag: boolean;
    doneCardVisible: boolean;
    doneTotalSeconds: number;
    doneFinalGrams: number;
    doneText: string;
}

const EPS = 1e-9;

export class PourPathSim {
    private cfg: SimConfig;
    private pace: PacePolicy;

    private state: SimState = "idle";
    private clock = 0;
    private grams = 0;
    private flowGps = 0;
    private holding = false;
    private heldSim = 0;
    private autopilot = false;
    private demoSpeed = false;
    private acc = 0;

    private tooFastHold = 0;
    private behindHold = 0;
    private slowActive = false;
    private behindPulse = false;

    private doneFlag = false;
    private doneCardVisible = false;
    private doneCardTimer = 0;
    private doneTotalSeconds = 0;
    private doneFinalGrams = 0;

    constructor(cfg?: Partial<SimConfig>) {
        this.cfg = { ...DEFAULT_SIM_CONFIG, ...(cfg || {}) };
        this.pace = new PacePolicy(this.cfg.pace);
    }

    start(): boolean {
        return this.begin(false);
    }

    startShowMe(): boolean {
        return this.begin(true);
    }

    setHolding(h: boolean): void {
        if (h) {
            if (this.state !== "running" || this.autopilot) {
                return;
            }
            if (!this.holding) {
                this.heldSim = 0;
            }
            this.holding = true;
            return;
        }
        this.holding = false;
        this.heldSim = 0;
        if (!this.autopilot) {
            this.flowGps = 0;
        }
    }

    setDemoSpeed(on: boolean): void {
        this.demoSpeed = !!on;
    }

    toggleDemoSpeed(): boolean {
        this.demoSpeed = !this.demoSpeed;
        return this.demoSpeed;
    }

    reset(): void {
        this.state = "idle";
        this.clock = 0;
        this.grams = 0;
        this.flowGps = 0;
        this.holding = false;
        this.heldSim = 0;
        this.autopilot = false;
        this.acc = 0;
        this.tooFastHold = 0;
        this.behindHold = 0;
        this.slowActive = false;
        this.behindPulse = false;
        this.doneFlag = false;
        this.doneCardVisible = false;
        this.doneCardTimer = 0;
        this.doneTotalSeconds = 0;
        this.doneFinalGrams = 0;
        this.pace.reset();
    }

    step(dtReal: number): void {
        if (!(dtReal > 0) || !isFinite(dtReal)) {
            return;
        }
        if (this.state === "done") {
            if (this.doneCardVisible) {
                this.doneCardTimer += dtReal;
                if (this.doneCardTimer >= this.cfg.doneCardSeconds) {
                    this.doneCardVisible = false;
                }
            }
            return;
        }
        if (this.state !== "running") {
            return;
        }
        const sub = this.cfg.substepS;
        this.acc += dtReal * (this.demoSpeed ? this.cfg.demoSpeedMultiplier : 1);
        while (this.acc >= sub - EPS && this.state === "running") {
            this.acc -= sub;
            this.substep(sub);
        }
        if (this.state !== "running") {
            this.acc = 0;
        }
    }

    getSnapshot(): SimSnapshot {
        const running = this.state === "running";
        const done = this.state === "done";
        const ringState = this.computeRing();
        const arcVisible = running || (done && this.doneCardVisible);
        const phase = running ? phaseName(this.clock) : done ? "done" : "idle";
        const segment = running ? segmentAt(this.clock).name : done ? "done" : "idle";
        const targetGrams = running ? segmentAt(this.clock).endG : done ? 300 : 0;
        return {
            state: this.state,
            started: this.state !== "idle",
            phase,
            segment,
            clock: this.clock,
            grams: this.grams,
            curveGrams: curveAt(this.clock),
            targetGrams,
            flowGps: this.flowGps,
            holding: this.holding,
            demoSpeed: this.demoSpeed,
            autopilot: this.autopilot,
            tooFastHold: this.tooFastHold,
            behindHold: this.behindHold,
            slowActive: this.slowActive,
            behindPulse: this.behindPulse,
            ringState,
            dotVisible: ringState !== "hidden",
            dotFraction: spiralFraction(this.clock),
            arcVisible,
            arcRemainingFraction: running ? segmentRemainingFraction(this.clock) : 0,
            arcRemainingS: running ? segmentRemaining(this.clock) : 0,
            segmentRemainingS: running ? segmentRemaining(this.clock) : 0,
            readoutVisible: this.state !== "idle",
            slowCueVisible: this.slowActive && running,
            doneFlag: this.doneFlag,
            doneCardVisible: this.doneCardVisible,
            doneTotalSeconds: this.doneTotalSeconds,
            doneFinalGrams: this.doneFinalGrams,
            doneText: this.doneFlag
                ? "Done - Total " + formatClock(this.doneTotalSeconds) + " - Final " + this.doneFinalGrams + " g"
                : "",
        };
    }

    private begin(autopilot: boolean): boolean {
        if (this.state === "running") {
            return false;
        }
        this.reset();
        this.state = "running";
        this.autopilot = autopilot;
        return true;
    }

    private computeRing(): RingState {
        if (this.state === "idle") {
            return "hidden";
        }
        if (this.state === "done") {
            return this.doneCardVisible ? "white" : "hidden";
        }
        if (this.slowActive) {
            return "amber";
        }
        if (this.behindPulse) {
            return "pulse";
        }
        return isPourWindow(this.clock) ? "white" : "dim";
    }

    private substep(dt: number): void {
        this.clock += dt;
        if (this.autopilot) {
            this.flowGps = desiredFlow(this.clock, this.grams, this.cfg.maxFlowGps);
        } else if (this.holding) {
            this.heldSim += dt;
            this.flowGps = Math.min(
                this.cfg.maxFlowGps,
                (this.cfg.maxFlowGps / this.cfg.rampSeconds) * this.heldSim
            );
        } else {
            this.flowGps = 0;
        }
        this.grams += this.flowGps * dt;

        const p = this.pace.update(dt, this.clock, this.grams);
        this.tooFastHold = p.tooFastHold;
        this.behindHold = p.behindHold;
        this.slowActive = p.slowActive;
        this.behindPulse = p.behindPulse;

        if (this.clock >= TOTAL_SECONDS) {
            this.clock = TOTAL_SECONDS;
            this.state = "done";
            this.doneFlag = true;
            this.flowGps = 0;
            this.holding = false;
            this.heldSim = 0;
            this.doneTotalSeconds = TOTAL_SECONDS;
            this.doneFinalGrams = Math.round(this.grams);
            this.doneCardVisible = true;
            this.doneCardTimer = 0;
            this.slowActive = false;
            this.behindPulse = false;
        }
    }
}
