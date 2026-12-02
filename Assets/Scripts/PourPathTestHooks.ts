/**
 * PourPathTestHooks
 *
 * Deterministic hook surface for LEAF scenario runs. Registers
 * `global.pourPathHooks` (an object of closures) and exposes the same names
 * as public methods for scene-script calls.
 *
 * Lifecycle: onAwake only registers the global hook object. Every call into
 * PourPathMain happens lazily at hook-call time, never in onAwake.
 */
import { PourPathMain } from "./PourPathMain";
import type { SimSnapshot } from "./PourPathSim";

const TICK_STEP_S = 0.05;
const TICK_UNTIL_MAX_ITERATIONS = 4000;

@component
export class PourPathTestHooks extends BaseScriptComponent {
  @input
  main!: PourPathMain;

  private warnedMissingMain: boolean = false;

  onAwake(): void {
    const hooks = {
      showMe: () => this.showMe(),
      start: () => this.start(),
      pressStart: () => this.pressStart(),
      holdKettle: () => this.holdKettle(),
      releaseKettle: () => this.releaseKettle(),
      setDemoSpeed: (on: boolean) => this.setDemoSpeed(on),
      pressDemoSpeed: () => this.pressDemoSpeed(),
      reset: () => this.reset(),
      setManualClock: (on: boolean) => this.setManualClock(on),
      tick: (dt: number) => this.tick(dt),
      tickUntil: (clockSeconds: number) => this.tickUntil(clockSeconds),
      getState: () => this.getState(),
    };
    (global as any).pourPathHooks = hooks;
  }

  showMe(): void {
    const m = this.mainOrNull();
    if (m) {
      m.pressShowMe();
    }
  }

  start(): void {
    const m = this.mainOrNull();
    if (m) {
      m.pressStart();
    }
  }

  pressStart(): void {
    this.start();
  }

  holdKettle(): void {
    const m = this.mainOrNull();
    if (m) {
      m.holdKettle();
    }
  }

  releaseKettle(): void {
    const m = this.mainOrNull();
    if (m) {
      m.releaseKettle();
    }
  }

  setDemoSpeed(on: boolean): void {
    const m = this.mainOrNull();
    if (m) {
      m.setDemoSpeed(on);
    }
  }

  pressDemoSpeed(): void {
    const m = this.mainOrNull();
    if (m) {
      m.pressDemoSpeed();
    }
  }

  reset(): void {
    const m = this.mainOrNull();
    if (m) {
      m.resetBrew();
    }
  }

  setManualClock(on: boolean): void {
    const m = this.mainOrNull();
    if (m) {
      m.setManualClock(on);
    }
  }

  tick(dt: number): void {
    const m = this.mainOrNull();
    if (!m) {
      return;
    }
    if (!m.isManualClock()) {
      m.setManualClock(true);
    }
    m.manualTick(dt);
  }

  tickUntil(clockSeconds: number): void {
    const m = this.mainOrNull();
    if (!m) {
      return;
    }
    if (!m.isManualClock()) {
      m.setManualClock(true);
    }
    for (let i = 0; i < TICK_UNTIL_MAX_ITERATIONS; i++) {
      const s: SimSnapshot = m.getSnapshot();
      if (s.clock >= clockSeconds || s.state === "done") {
        return;
      }
      m.manualTick(TICK_STEP_S);
    }
  }

  getState(): any {
    const m = this.mainOrNull();
    if (!m) {
      return { error: "main-missing" };
    }
    const s: SimSnapshot = m.getSnapshot();
    return {
      started: s.started,
      phase: s.phase,
      segment: s.segment,
      clock: s.clock,
      elapsed: s.clock,
      grams: s.grams,
      targetGrams: s.targetGrams,
      curveGrams: s.curveGrams,
      flowGps: s.flowGps,
      holding: s.holding,
      demoSpeed: s.demoSpeed,
      autopilot: s.autopilot,
      ring: s.ringState,
      ringState: s.ringState,
      ringPulsing: s.ringState === "pulse",
      slowCueVisible: s.slowCueVisible,
      readoutVisible: s.readoutVisible,
      readoutText: s.readoutVisible ? Math.round(s.grams) + " / " + s.targetGrams + " g" : "",
      dotVisible: s.dotVisible,
      arcRemainingS: s.arcRemainingS,
      doneFlag: s.doneFlag,
      doneVisible: s.doneCardVisible,
      doneCardVisible: s.doneCardVisible,
      doneTotalSeconds: s.doneTotalSeconds,
      doneFinalGrams: s.doneFinalGrams,
      doneText: s.doneText,
      manualClock: m.isManualClock(),
    };
  }

  private mainOrNull(): PourPathMain | null {
    if (!this.main || isNull(this.main)) {
      if (!this.warnedMissingMain) {
        this.warnedMissingMain = true;
        print("[PourPathTestHooks] main input is not wired; hooks are no-ops");
      }
      return null;
    }
    return this.main;
  }
}
