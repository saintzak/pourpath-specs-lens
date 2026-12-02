// PourPathSceneContracts: stable names, shared types and loud ref validation.
// Owns: SceneObject naming contract, RingState type, validateRefs().
// Must not: create scene content.

export type RingState = "white" | "amber" | "pulse" | "dim" | "hidden";

export const SCENE_NAMES = {
    counter: "Counter",
    scale: "Scale",
    dripper: "Dripper",
    kettle: "Kettle",
    pourRing: "PourRing",
    paceDot: "PaceDot",
    timeArc: "TimeArc",
    ui: "PourPathUI",
    main: "PourPathMain",
} as const;

/** Final asset paths (documentation; requireAsset needs string literals in each owner file). */
export const ASSET_PATHS = {
    meshes: "Assets/GeneratedMeshes/<Name>.glb",
    sfx: ["ButtonClick.wav", "SlowCue.wav", "DoneChime.wav"],
} as const;

/** Returns true when every ref is non-null; otherwise logs each missing name loudly. */
export function validateRefs(owner: string, refs: { [name: string]: unknown }): boolean {
    let ok = true;
    for (const name of Object.keys(refs)) {
        const v = refs[name];
        if (v === null || v === undefined || isNull(v as SceneObject)) {
            print(owner + ": required @input '" + name + "' is not wired. Check bootstrap wiring.");
            ok = false;
        }
    }
    return ok;
}
