/**
 * PourPathKettleController
 *
 * SIK pinch target for the virtual kettle. Lives on a host SceneObject (KettleRoot)
 * positioned at the kettle's world pose. Creates a child "KettleHit" box collider with an
 * Interactable, exposes hold start/end events, and tilts the kettle visual about Z to
 * reflect the current flow rate (positive Z rotation tips the -X spout downward).
 *
 * The kettle faces the dripper (spout toward -X, the dripper side). At rest it stands behind and
 * to the right of the dripper with the whole spout clear of it. While pouring it lifts above the
 * rim, slides forward so the tip is over the ring, and tilts about the spout tip. A thin water
 * stream falls from the tip to the bed while water flows.
 *
 * Public surface: onHoldStart, onHoldEnd, setInteractive, setFlow, isHolding.
 * Interactive defaults to false until the owner calls setInteractive(true).
 */
import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import Event, { PublicApi } from "InteractionKit.lspkg/Utils/Event";

@component
export class PourPathKettleController extends BaseScriptComponent {
  @input kettleVisual!: SceneObject;
  // Spout tip in the kettle root's local frame (cm). The tilt pivots about this point.
  @input spoutTipCm: vec3 = new vec3(-11.6, 14.3, 0);
  // Optional thin water stream (a child box under the spout tip); shown while water flows.
  @input streamVisual!: SceneObject;
  @input streamMinWidthRatio: number = 0.35;
  // Tilt while water flows: at least minPourTiltDeg at any flow above zero, maxTiltDeg at full flow.
  @input minPourTiltDeg: number = 18;
  @input maxTiltDeg: number = 25;
  // While pouring the kettle lifts so the whole spout clears the dripper rim top by about 1 cm. A flatter
  // tilt needs more lift because the swan neck then hangs lower, so the lift follows the current tilt.
  @input liftAtMinTiltCm: number = 6.4;
  @input liftAtMaxTiltCm: number = 5.0;
  // At rest the spout sits clear of the dripper and the scale (behind and to the right). While pouring the
  // kettle slides by this offset (root frame, cm) so the tip is over the ring.
  @input pourSlideCm: vec3 = new vec3(-2.5, 0, 4);
  // Motion rates (1/s). Going in, the lift is fast and the slide and tilt follow; going out, the slide and
  // tilt retreat first and the lift settles last, so the spout never passes over the rim below rim height.
  @input liftInRate: number = 16;
  @input liftOutRate: number = 4;
  @input slideInRate: number = 7;
  @input slideOutRate: number = 12;
  // Coffee bed top height in the kettle root's local frame (cm); the stream runs from the tip down to it.
  @input bedLocalYcm: number = 11.95;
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
  private liftBlend: number = 0;
  private slideBlend: number = 0;
  private currentLiftCm: number = 0;
  private baseScale: vec3 = vec3.one();
  private hoverFactor: number = 1;
  private flowRatio: number = 0;
  private streamBaseScale: vec3 = vec3.one();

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
    if (this.streamVisual && !isNull(this.streamVisual)) {
      this.streamBaseScale = this.streamVisual.getTransform().getLocalScale();
      this.streamVisual.enabled = false;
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
    const pouring = this.targetTiltDeg > 0;
    const kSlide = 1 - Math.exp(-(pouring ? this.slideInRate : this.slideOutRate) * dt);
    const kLift = 1 - Math.exp(-(pouring ? this.liftInRate : this.liftOutRate) * dt);
    const goal = pouring ? 1 : 0;
    this.currentTiltDeg += (this.targetTiltDeg - this.currentTiltDeg) * kSlide;
    this.slideBlend += (goal - this.slideBlend) * kSlide;
    this.liftBlend += (goal - this.liftBlend) * kLift;
    // The lift never lags the slide: the spout is above the rim before it moves over it.
    this.liftBlend = Math.max(this.liftBlend, this.slideBlend);
    // Required lift depends on the current tilt (flatter tilt hangs the neck lower, so it needs more lift).
    const span = this.maxTiltDeg - this.minPourTiltDeg;
    const tiltFrac = span > 0 ? Math.min(1, Math.max(0, (this.currentTiltDeg - this.minPourTiltDeg) / span)) : 0;
    const liftFull = this.liftAtMinTiltCm + (this.liftAtMaxTiltCm - this.liftAtMinTiltCm) * tiltFrac;
    this.currentLiftCm = liftFull * this.liftBlend;
    const rad = this.currentTiltDeg * MathUtils.DegToRad;
    const q = quat.fromEulerAngles(0, 0, rad);
    const t = this.kettleVisual.getTransform();
    t.setLocalRotation(q);
    // Pivot about the spout tip: position = P - R * (s * P) keeps the tip fixed, then slide and lift.
    const rotatedTip = q.multiplyVec3(this.spoutTipCm.uniformScale(this.hoverFactor));
    const offset = this.pourSlideCm.uniformScale(this.slideBlend).add(new vec3(0, this.currentLiftCm, 0));
    const pos = this.spoutTipCm.sub(rotatedTip).add(offset);
    t.setLocalPosition(pos);
    // The pinch target follows the kettle body so a held pinch stays on it while it tilts and lifts.
    if (this.hitObject && !isNull(this.hitObject)) {
      const ht = this.hitObject.getTransform();
      ht.setLocalRotation(q);
      ht.setLocalPosition(pos.add(q.multiplyVec3(this.hitCenterCm.uniformScale(this.hoverFactor))));
    }
    this.updateStream();
  }

  private updateStream(): void {
    if (!this.streamVisual || isNull(this.streamVisual)) {
      return;
    }
    // Shown only once the kettle has arrived over the dripper, so no water falls from a tip still on its way.
    const flowing = this.flowRatio > 0.03 && this.slideBlend > 0.8;
    this.streamVisual.enabled = flowing;
    if (!flowing) {
      return;
    }
    const w = this.streamMinWidthRatio + (1 - this.streamMinWidthRatio) * this.flowRatio;
    // The stream is a vertical column from the moved, lifted tip straight down to the bed, placed in the
    // kettle root's local frame.
    const tipX = this.spoutTipCm.x + this.pourSlideCm.x * this.slideBlend;
    const tipZ = this.spoutTipCm.z + this.pourSlideCm.z * this.slideBlend;
    const tipY = this.spoutTipCm.y + this.currentLiftCm;
    const length = Math.max(0.2, tipY - this.bedLocalYcm);
    const st = this.streamVisual.getTransform();
    st.setLocalPosition(new vec3(tipX, this.bedLocalYcm + length / 2, tipZ));
    st.setLocalScale(new vec3(this.streamBaseScale.x * w, length, this.streamBaseScale.z * w));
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
    this.hoverFactor = s;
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
    const pouring = ratio > 0.02;
    this.targetTiltDeg = pouring ? this.minPourTiltDeg + (this.maxTiltDeg - this.minPourTiltDeg) * ratio : 0;
    this.flowRatio = ratio;
    this.updateStream();
  }

  isHolding(): boolean {
    return this.holding;
  }
}
