/**
 * PourPathKettleController
 *
 * SIK pinch target for the virtual kettle. Lives on a host SceneObject (KettleRoot)
 * positioned at the kettle's world pose. Creates a child "KettleHit" box collider with an
 * Interactable, exposes hold start/end events, and tilts the kettle visual about Z to
 * reflect the current flow rate (positive Z rotation tips the -X spout downward).
 *
 * Public surface: onHoldStart, onHoldEnd, setInteractive, setFlow, isHolding.
 * Interactive defaults to false until the owner calls setInteractive(true).
 */
import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import Event, { PublicApi } from "InteractionKit.lspkg/Utils/Event";

@component
export class PourPathKettleController extends BaseScriptComponent {
  @input kettleVisual!: SceneObject;
  @input maxTiltDeg: number = 28;
  @input hoverScale: number = 1.05;
  @input hitSizeCm: vec3 = new vec3(22, 20, 10);
  @input hitCenterCm: vec3 = new vec3(-0.9, 10, 0);
  @input debugColliders: boolean = false;

  private readonly holdStartEvent = new Event<void>();
  private readonly holdEndEvent = new Event<void>();
  readonly onHoldStart: PublicApi<void> = this.holdStartEvent.publicApi();
  readonly onHoldEnd: PublicApi<void> = this.holdEndEvent.publicApi();

  private interactive: boolean = false;
  private holding: boolean = false;
  private targetTiltDeg: number = 0;
  private currentTiltDeg: number = 0;
  private baseScale: vec3 = vec3.one();

  private hitObject: SceneObject | null = null;
  private interactable: Interactable | null = null;

  onAwake(): void {
    const root = this.getSceneObject();

    const hit = global.scene.createSceneObject("KettleHit");
    hit.setParent(root);
    hit.getTransform().setLocalPosition(this.hitCenterCm);
    this.hitObject = hit;

    const collider = hit.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const shape = Shape.createBoxShape();
    shape.size = this.hitSizeCm;
    collider.shape = shape;
    if (this.debugColliders) {
      collider.debugDrawEnabled = true;
    }

    this.interactable = hit.createComponent(Interactable.getTypeName()) as Interactable;

    this.createEvent("OnStartEvent").bind(() => this.onStart());
    this.createEvent("UpdateEvent").bind(() => this.onUpdate());
  }

  private onStart(): void {
    if (this.kettleVisual) {
      this.baseScale = this.kettleVisual.getTransform().getLocalScale();
    }
    const it = this.interactable;
    if (!it) {
      return;
    }
    it.onTriggerStart.add(() => this.beginHold());
    it.onTriggerEnd.add(() => this.endHold());
    it.onTriggerEndOutside.add(() => this.endHold());
    it.onTriggerCanceled.add(() => this.endHold());
    it.onHoverEnter.add(() => this.applyHover(true));
    it.onHoverExit.add(() => this.applyHover(false));
  }

  private onUpdate(): void {
    if (!this.kettleVisual) {
      return;
    }
    const dt = getDeltaTime();
    const k = 1 - Math.exp(-10 * dt);
    this.currentTiltDeg += (this.targetTiltDeg - this.currentTiltDeg) * k;
    const rad = this.currentTiltDeg * MathUtils.DegToRad;
    this.kettleVisual.getTransform().setLocalRotation(quat.fromEulerAngles(0, 0, rad));
  }

  private beginHold(): void {
    if (!this.interactive || this.holding) {
      return;
    }
    this.holding = true;
    this.holdStartEvent.invoke();
  }

  private endHold(): void {
    if (!this.holding) {
      return;
    }
    this.holding = false;
    this.holdEndEvent.invoke();
  }

  private applyHover(hovering: boolean): void {
    if (!this.kettleVisual) {
      return;
    }
    const s = hovering && this.interactive ? this.hoverScale : 1;
    this.kettleVisual.getTransform().setLocalScale(this.baseScale.uniformScale(s));
  }

  setInteractive(enabled: boolean): void {
    this.interactive = enabled;
    if (!enabled) {
      this.endHold();
      this.applyHover(false);
    }
  }

  setFlow(flowGps: number, maxFlowGps: number): void {
    const ratio = maxFlowGps > 0 ? Math.min(1, Math.max(0, flowGps / maxFlowGps)) : 0;
    this.targetTiltDeg = this.maxTiltDeg * ratio;
  }

  isHolding(): boolean {
    return this.holding;
  }
}
