// PourPathMain: orchestration only.
// Owns: the PourPathSim instance, the per-frame loop, pushing snapshots to UI / ring / kettle / audio,
//       and the public methods the test hooks call.
// Expects @inputs: ui, kettle, ring, audio (wired by bootstrap), tuning knobs, manualClock, debugColliders.
// Must not: build UI, create text components, or call sibling components from onAwake.

import { PourPathUI } from "./PourPathUI";
import { PourPathKettleController } from "./PourPathKettleController";
import { PourPathRingController } from "./PourPathRingController";
import { PourPathAudioController } from "./PourPathAudioController";
import { PourPathSim, SimSnapshot } from "./PourPathSim";
import { validateRefs } from "./PourPathSceneContracts";

@component
export class PourPathMain extends BaseScriptComponent {
    @input
    debugColliders: boolean = false;

    // When true the Update loop does not advance the sim; tests call manualTick().
    @input
    manualClock: boolean = false;

    @input
    ui!: PourPathUI;

    @input
    kettle!: PourPathKettleController;

    @input
    ring!: PourPathRingController;

    @input
    audio!: PourPathAudioController;

    @input
    tooFastMarginG: number = 5;

    @input
    tooFastHoldS: number = 1;

    @input
    behindMarginG: number = 8;

    @input
    behindHoldS: number = 1.5;

    @input
    slowCueSeconds: number = 2;

    @input
    doneCardSeconds: number = 4;

    @input
    maxFlowGps: number = 8;

    @input
    rampSeconds: number = 2;

    @input
    demoSpeedMultiplier: number = 3;

    private sim!: PourPathSim;
    private wired = false;
    private started = false;

    // last pushed values (diffing keeps UI text updates cheap)
    private lastGramsInt = -1;
    private lastTarget = -1;
    private lastReadoutVisible: boolean | null = null;
    private lastPhase = "";
    private lastSecsLeft = -1;
    private lastLabelVisible: boolean | null = null;
    private lastSlow = false;
    private lastDoneCard = false;
    private lastDemo: boolean | null = null;
    private lastStartEnabled: boolean | null = null;
    private lastAutopilot: boolean | null = null;
    private lastDoneFlag = false;

    onAwake() {
        this.wired = validateRefs("PourPathMain", {
            ui: this.ui,
            kettle: this.kettle,
            ring: this.ring,
            audio: this.audio,
        });
        this.sim = new PourPathSim({
            maxFlowGps: this.maxFlowGps,
            rampSeconds: this.rampSeconds,
            demoSpeedMultiplier: this.demoSpeedMultiplier,
            doneCardSeconds: this.doneCardSeconds,
            pace: {
                tooFastMarginG: this.tooFastMarginG,
                tooFastHoldS: this.tooFastHoldS,
                behindMarginG: this.behindMarginG,
                behindHoldS: this.behindHoldS,
                slowCueSeconds: this.slowCueSeconds,
            },
        });
        this.createEvent("OnStartEvent").bind(() => this.onStart());
        this.createEvent("UpdateEvent").bind(() => this.onUpdate());
        if (this.debugColliders) {
            this.setColliderDebugAll(this.getSceneObject(), true);
        }
    }

    private onStart(): void {
        if (!this.wired) {
            return;
        }
        this.ui.onStart.add(() => this.pressStart());
        this.ui.onDemoSpeedToggle.add(() => this.pressDemoSpeed());
        this.ui.onShowMe.add(() => this.pressShowMe());
        this.kettle.onHoldStart.add(() => this.holdKettle());
        this.kettle.onHoldEnd.add(() => this.releaseKettle());
        this.started = true;
        this.ui.reset();
        this.forceRepaint();
        this.refreshViews();
    }

    private onUpdate(): void {
        if (!this.started || this.manualClock) {
            return;
        }
        this.sim.step(getDeltaTime());
        this.refreshViews();
    }

    // ---- public surface (UI events and test hooks) ----

    pressStart(): void {
        if (!this.started) {
            return;
        }
        this.audio.playClick();
        this.sim.start();
        this.refreshViews();
    }

    pressDemoSpeed(): void {
        if (!this.started) {
            return;
        }
        this.audio.playClick();
        this.sim.toggleDemoSpeed();
        this.refreshViews();
    }

    pressShowMe(): void {
        if (!this.started) {
            return;
        }
        this.audio.playClick();
        this.sim.startShowMe();
        this.refreshViews();
    }

    holdKettle(): void {
        if (!this.started) {
            return;
        }
        this.sim.setHolding(true);
        this.refreshViews();
    }

    releaseKettle(): void {
        if (!this.started) {
            return;
        }
        this.sim.setHolding(false);
        this.refreshViews();
    }

    setDemoSpeed(on: boolean): void {
        if (!this.started) {
            return;
        }
        this.sim.setDemoSpeed(on);
        this.refreshViews();
    }

    resetBrew(): void {
        if (!this.started) {
            return;
        }
        this.sim.reset();
        this.refreshViews();
    }

    setManualClock(on: boolean): void {
        this.manualClock = on;
    }

    isManualClock(): boolean {
        return this.manualClock;
    }

    manualTick(dtReal: number): void {
        if (!this.started) {
            return;
        }
        this.sim.step(dtReal);
        this.refreshViews();
    }

    getSnapshot(): SimSnapshot {
        return this.sim.getSnapshot();
    }

    // ---- view push ----

    private forceRepaint(): void {
        this.lastGramsInt = -1;
        this.lastTarget = -1;
        this.lastReadoutVisible = null;
        this.lastPhase = "";
        this.lastSecsLeft = -1;
        this.lastLabelVisible = null;
        this.lastSlow = false;
        this.lastDoneCard = false;
        this.lastDemo = null;
        this.lastStartEnabled = null;
        this.lastAutopilot = null;
        this.lastDoneFlag = false;
    }

    private refreshViews(): void {
        if (!this.started) {
            return;
        }
        const s = this.sim.getSnapshot();
        const running = s.state === "running";

        const gramsInt = Math.round(s.grams);
        if (gramsInt !== this.lastGramsInt || s.targetGrams !== this.lastTarget) {
            this.ui.setReadout(gramsInt, s.targetGrams);
            this.lastGramsInt = gramsInt;
            this.lastTarget = s.targetGrams;
        }
        if (s.readoutVisible !== this.lastReadoutVisible) {
            this.ui.setReadoutVisible(s.readoutVisible);
            this.lastReadoutVisible = s.readoutVisible;
        }

        const secsLeft = Math.ceil(s.segmentRemainingS - 1e-6);
        if (running && (s.phase !== this.lastPhase || secsLeft !== this.lastSecsLeft)) {
            this.ui.setPhaseLabel(s.phase, secsLeft);
            this.lastPhase = s.phase;
            this.lastSecsLeft = secsLeft;
        }
        if (running !== this.lastLabelVisible) {
            this.ui.setPhaseLabelVisible(running);
            this.lastLabelVisible = running;
        }

        if (s.slowCueVisible !== this.lastSlow) {
            if (s.slowCueVisible) {
                this.ui.showSlowCue();
                this.audio.playSlow();
            } else {
                this.ui.hideSlowCue();
            }
            this.lastSlow = s.slowCueVisible;
        }

        if (s.doneFlag && !this.lastDoneFlag) {
            this.audio.playDone();
        }
        this.lastDoneFlag = s.doneFlag;
        if (s.doneCardVisible !== this.lastDoneCard) {
            if (s.doneCardVisible) {
                this.ui.showDone(s.doneTotalSeconds, s.doneFinalGrams);
            } else {
                this.ui.hideDone();
            }
            this.lastDoneCard = s.doneCardVisible;
        }

        if (s.demoSpeed !== this.lastDemo) {
            this.ui.setDemoSpeedActive(s.demoSpeed);
            this.lastDemo = s.demoSpeed;
        }
        const startEnabled = !running;
        if (startEnabled !== this.lastStartEnabled) {
            this.ui.setStartEnabled(startEnabled);
            this.lastStartEnabled = startEnabled;
        }
        const autopilotOn = running && s.autopilot;
        if (autopilotOn !== this.lastAutopilot) {
            this.ui.setShowMeActive(autopilotOn);
            this.lastAutopilot = autopilotOn;
        }

        this.ring.setState(s.ringState);
        this.ring.setDotFraction(s.dotFraction);
        this.ring.setArc(s.arcVisible, s.arcRemainingFraction);

        this.kettle.setInteractive(running && !s.autopilot);
        this.kettle.setFlow(s.flowGps, this.maxFlowGps);
    }

    // Toggles debugDrawEnabled on every Collider / Body in the subtree.
    private setColliderDebugAll(obj: SceneObject, enable: boolean): void {
        const c = obj.getComponent("Physics.ColliderComponent") as ColliderComponent | null;
        if (c) {
            c.debugDrawEnabled = enable;
        }
        const b = obj.getComponent("Physics.BodyComponent") as ColliderComponent | null;
        if (b) {
            b.debugDrawEnabled = enable;
        }
        for (let i = 0; i < obj.getChildrenCount(); i++) {
            this.setColliderDebugAll(obj.getChild(i), enable);
        }
    }
}
