/**
 * PourPathRingController
 *
 * Passive view for the PourRing, PaceDot and TimeArc meshes. It owns no logic
 * beyond colour state, dot placement along the spiral and arc scale.
 *
 * Assumptions (unverified against the generated mesh):
 *  - Verified against the PourRing.glb generator: 3 turns, r 0.6..4.95 cm (8 mm wide ribbon,
 *    outer edge 5.35 cm so the ring is 10.7 cm across, clear of the 6 cm rim),
 *    x = r*cos(theta), z = r*sin(theta), theta = f * 3 * 2pi, ribbon centreline y 0.1 cm.
 *  - dotRoot is a child of the PourRing wrapper (ring centre, scale 1, ring-aligned),
 *    so its local position is ring-relative.
 *
 * All setters are idempotent and safe to call before onAwake, from an
 * OnStartEvent handler, or every frame; the engine is only written when a
 * value changes.
 */
import type { RingState } from "./PourPathSceneContracts";

export function spiralPoint(
    fraction: number,
    turns: number = 3,
    rMinCm: number = 0.6,
    rMaxCm: number = 4.95
): { x: number; z: number } {
    const f = Math.min(1, Math.max(0, isFinite(fraction) ? fraction : 0));
    const r = rMinCm + (rMaxCm - rMinCm) * f;
    const angle = f * turns * 2 * Math.PI;
    return { x: r * Math.cos(angle), z: r * Math.sin(angle) };
}

// PaceDot mesh is grounded (its sphere centre is 0.4 cm above its origin), so an
// origin 0.2 cm above the PourRing wrapper puts the sphere on the 0.2 cm ribbon top.
const DOT_HEIGHT_CM = 0.2;
// The time arc GLB has a dim "Track" node and bright "Seg00".."SegNN" nodes (the filled part).
const PULSE_MIN_ALPHA = 0.45;

@component
export class PourPathRingController extends BaseScriptComponent {
    @input ringRoot!: SceneObject;
    @input dotRoot!: SceneObject;
    @input arcRoot!: SceneObject;
    @input warmWhiteColor: vec4 = new vec4(1.0, 0.86, 0.45, 1.0);
    // Material colours are linear; sRGB (255,150,30) is linear (1.0, 0.305, 0.013).
    @input amberColor: vec4 = new vec4(1.0, 0.305, 0.013, 1.0);
    @input dimAlpha: number = 0.25;
    @input pulseHz: number = 1.2;

    private state: RingState = "hidden";
    private dotFraction: number = 0;
    private arcVisible: boolean = false;
    private arcFraction: number = 1;

    private ready: boolean = false;
    private ringVisuals: RenderMeshVisual[] = [];
    private dotVisuals: RenderMeshVisual[] = [];
    private arcSegments: SceneObject[] = [];

    private lastColorKey: string = "";
    private lastDotKey: string = "";
    private lastArcCount: number = -1;
    private lastArcEnabled: boolean | null = null;
    private lastRingEnabled: boolean | null = null;

    onAwake(): void {
        if (isNull(this.ringRoot) || isNull(this.dotRoot) || isNull(this.arcRoot)) {
            print("[PourPathRingController] ringRoot, dotRoot and arcRoot must be assigned.");
            return;
        }
        this.ringVisuals = this.collectAndClone(this.ringRoot);
        this.dotVisuals = this.collectAndClone(this.dotRoot);
        this.arcSegments = this.collectSegments(this.arcRoot);
        this.ready = true;
        this.createEvent("UpdateEvent").bind(() => this.onUpdate());
        this.applyAll();
    }

    setState(state: RingState): void {
        if (state === this.state) return;
        this.state = state;
        this.applyVisibility();
        this.applyColor(true);
    }

    getState(): RingState {
        return this.state;
    }

    setDotFraction(f: number): void {
        this.dotFraction = Math.min(1, Math.max(0, isFinite(f) ? f : 0));
        this.applyDot();
    }

    setArc(visible: boolean, remainingFraction: number): void {
        this.arcVisible = visible;
        this.arcFraction = Math.min(1, Math.max(0, isFinite(remainingFraction) ? remainingFraction : 0));
        this.applyArc();
    }

    private onUpdate(): void {
        if (this.state !== "pulse") return;
        this.applyColor(false);
    }

    private applyAll(): void {
        this.applyVisibility();
        this.applyColor(true);
        this.applyDot();
        this.applyArc();
    }

    private applyVisibility(): void {
        if (!this.ready) return;
        const show = this.state !== "hidden";
        if (this.lastRingEnabled === show) return;
        this.lastRingEnabled = show;
        if (!isNull(this.ringRoot)) this.ringRoot.enabled = show;
        if (!isNull(this.dotRoot)) this.dotRoot.enabled = show;
    }

    private applyColor(force: boolean): void {
        if (!this.ready) return;
        let base = this.warmWhiteColor;
        let alpha = base.a;
        switch (this.state) {
            case "amber":
                base = this.amberColor;
                alpha = base.a;
                break;
            case "dim":
                alpha = this.dimAlpha;
                break;
            case "pulse": {
                const mid = (1.0 + PULSE_MIN_ALPHA) * 0.5;
                const amp = (1.0 - PULSE_MIN_ALPHA) * 0.5;
                alpha = mid + amp * Math.sin(getTime() * this.pulseHz * 2 * Math.PI);
                break;
            }
            default:
                break;
        }
        // Quantize so a steady value does not rewrite materials every frame.
        const key = [base.r, base.g, base.b, Math.round(alpha * 200)].join(",");
        if (!force && key === this.lastColorKey) return;
        this.lastColorKey = key;
        const color = new vec4(base.r, base.g, base.b, alpha);
        this.paint(this.ringVisuals, color);
        // The dot keeps its own near-white colour in every state (so it reads as a separate marker
        // from the gold or amber ring); only its brightness follows the ring state (dim / pulse).
        this.paintDot(alpha);
    }

    private applyDot(): void {
        if (!this.ready || isNull(this.dotRoot)) return;
        const p = spiralPoint(this.dotFraction);
        const key = p.x.toFixed(3) + "," + p.z.toFixed(3);
        if (key === this.lastDotKey) return;
        this.lastDotKey = key;
        this.dotRoot.getTransform().setLocalPosition(new vec3(p.x, DOT_HEIGHT_CM, p.z));
    }

    private applyArc(): void {
        if (!this.ready || isNull(this.arcRoot)) return;
        if (this.lastArcEnabled !== this.arcVisible) {
            this.lastArcEnabled = this.arcVisible;
            this.arcRoot.enabled = this.arcVisible;
        }
        // Filled part = the first round(fraction * N) segments; it shrinks as time runs out.
        // The dim track stays, so the arc's full length is always readable.
        const n = this.arcSegments.length;
        const count = this.arcFraction <= 0 ? 0 : Math.max(1, Math.round(this.arcFraction * n));
        if (count === this.lastArcCount) return;
        this.lastArcCount = count;
        for (let i = 0; i < n; i++) {
            const seg = this.arcSegments[i];
            if (!isNull(seg)) seg.enabled = i < count;
        }
    }

    // Pace dot: a near-white core ("DotCore") plus a translucent halo ("DotGlow"). Both keep their
    // own colours; k (0..1) only scales brightness so the dot dims and pulses with the ring.
    private paintDot(k: number): void {
        for (let i = 0; i < this.dotVisuals.length; i++) {
            const rmv = this.dotVisuals[i];
            if (isNull(rmv)) continue;
            const mat = rmv.mainMaterial;
            if (isNull(mat) || !mat.mainPass) continue;
            const pass = mat.mainPass as any;
            if (rmv.getSceneObject().name.indexOf("Glow") >= 0) {
                pass.baseColorFactor = new vec4(0.3, 0.27, 0.2, 0.22 * k);
                pass.emissiveFactor = new vec3(1.0 * k, 0.9 * k, 0.65 * k);
            } else {
                pass.baseColorFactor = new vec4(0.45 * k, 0.44 * k, 0.4 * k, 1.0);
                pass.emissiveFactor = new vec3(1.0 * k, 0.97 * k, 0.88 * k);
            }
        }
    }

    private collectSegments(root: SceneObject): SceneObject[] {
        const out: SceneObject[] = [];
        const visit = (obj: SceneObject): void => {
            if (isNull(obj)) return;
            if (/^Seg\d+$/.test(obj.name)) out.push(obj);
            const n = obj.getChildrenCount();
            for (let c = 0; c < n; c++) visit(obj.getChild(c));
        };
        visit(root);
        out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        return out;
    }

    // The imported glTF material is opaque and exposes baseColorFactor / emissiveFactor
    // (it has no "baseColor"). The emissive channel carries most of the colour so the ring glows
    // regardless of scene lighting. The lit base is only 10%: scene lighting roughly doubles it and
    // adds it to the emissive, so emissive 0.8 + lit 0.2 comes out at the requested colour. A
    // stronger base clips the red channel and turns orange into yellow. The alpha channel is applied
    // as brightness: on an additive display a dimmer colour reads as more transparent.
    private paint(visuals: RenderMeshVisual[], color: vec4): void {
        const k = color.a;
        const base = new vec4(color.r * k * 0.1, color.g * k * 0.1, color.b * k * 0.1, 1.0);
        const emissive = new vec3(color.r * k * 0.8, color.g * k * 0.8, color.b * k * 0.8);
        for (let i = 0; i < visuals.length; i++) {
            const rmv = visuals[i];
            if (isNull(rmv)) continue;
            const mat = rmv.mainMaterial;
            if (isNull(mat) || !mat.mainPass) continue;
            const pass = mat.mainPass as any;
            pass.baseColorFactor = base;
            pass.emissiveFactor = emissive;
        }
    }

    private collectAndClone(root: SceneObject): RenderMeshVisual[] {
        const out: RenderMeshVisual[] = [];
        const visit = (obj: SceneObject): void => {
            if (isNull(obj)) return;
            const comps = obj.getComponents("Component.RenderMeshVisual") as RenderMeshVisual[];
            for (let i = 0; i < comps.length; i++) {
                const rmv = comps[i];
                if (isNull(rmv) || isNull(rmv.mainMaterial)) continue;
                rmv.mainMaterial = rmv.mainMaterial.clone();
                out.push(rmv);
            }
            const n = obj.getChildrenCount();
            for (let c = 0; c < n; c++) visit(obj.getChild(c));
        };
        visit(root);
        return out;
    }
}
