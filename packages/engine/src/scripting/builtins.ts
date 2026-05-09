/**
 * Built-in script library — registered automatically by `Engine` and
 * `HeadlessEngine` so AI agents and the editor can reference these scripts by
 * name without bringing their own JS code.
 *
 * All scripts read parameters from the entity's `script.params` bag.
 * Numeric defaults are documented per-script.
 */
import type { ScriptDef, ScriptFactory } from "./ScriptSystem.js";
import type { Vec3 } from "../scene/types.js";

const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

const str = (v: unknown, fallback: string): string =>
  typeof v === "string" ? v : fallback;

const bool = (v: unknown, fallback: boolean): boolean =>
  typeof v === "boolean" ? v : fallback;

const vec3 = (v: unknown, fallback: Vec3): Vec3 => {
  if (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((n) => typeof n === "number" && Number.isFinite(n))
  )
    return [v[0], v[1], v[2]];
  return fallback;
};

const ensureTransform = (e: { components: { transform?: { position?: Vec3; rotation?: Vec3; scale?: Vec3 } } }) => {
  if (!e.components.transform) e.components.transform = {};
  return e.components.transform;
};

/**
 * `spin` — rotate the entity around an axis at constant speed.
 * params: { axis?: "x"|"y"|"z" = "y", speed?: number = 1 (rad/s) }
 */
export const spinScript: ScriptFactory = () => ({
  update({ entity, dt, params }) {
    const axis = str(params.axis, "y");
    const speed = num(params.speed, 1);
    const tx = ensureTransform(entity);
    const r: Vec3 = tx.rotation ?? [0, 0, 0];
    const idx = axis === "x" ? 0 : axis === "z" ? 2 : 1;
    r[idx] = (r[idx] ?? 0) + speed * dt;
    tx.rotation = r;
  },
});

/**
 * `bob` — sinusoidal vertical (or arbitrary axis) bobbing on top of a base position.
 * params: { axis?: "x"|"y"|"z" = "y", amplitude?: number = 0.5, frequency?: number = 1, phase?: number = 0 }
 */
export const bobScript: ScriptFactory = () => {
  let base: Vec3 | null = null;
  return {
    init({ entity }) {
      const tx = ensureTransform(entity);
      base = [...(tx.position ?? [0, 0, 0])] as Vec3;
    },
    update({ entity, time, params }) {
      if (!base) return;
      const axis = str(params.axis, "y");
      const amp = num(params.amplitude, 0.5);
      const freq = num(params.frequency, 1);
      const phase = num(params.phase, 0);
      const idx = axis === "x" ? 0 : axis === "z" ? 2 : 1;
      const tx = ensureTransform(entity);
      const offset = Math.sin(time * freq * 2 * Math.PI + phase) * amp;
      const p: Vec3 = [...base];
      p[idx] = (p[idx] ?? 0) + offset;
      tx.position = p;
    },
  };
};

/**
 * `swing` — sinusoidal rotation around an axis, like a sword swing or pendulum.
 * params: { axis?: "x"|"y"|"z" = "z", amplitude?: number = 0.6 (rad), frequency?: number = 1, phase?: number = 0 }
 */
export const swingScript: ScriptFactory = () => {
  let base: Vec3 | null = null;
  return {
    init({ entity }) {
      const tx = ensureTransform(entity);
      base = [...(tx.rotation ?? [0, 0, 0])] as Vec3;
    },
    update({ entity, time, params }) {
      if (!base) return;
      const axis = str(params.axis, "z");
      const amp = num(params.amplitude, 0.6);
      const freq = num(params.frequency, 1);
      const phase = num(params.phase, 0);
      const idx = axis === "x" ? 0 : axis === "z" ? 2 : 1;
      const tx = ensureTransform(entity);
      const r: Vec3 = [...base];
      r[idx] = (r[idx] ?? 0) + Math.sin(time * freq * 2 * Math.PI + phase) * amp;
      tx.rotation = r;
    },
  };
};

/**
 * `tween-position` — linearly interpolate position from `from` (or current) to `to` over `duration` seconds.
 * params: { from?: Vec3, to: Vec3, duration?: number = 1, loop?: "none"|"restart"|"pingpong" = "none", delay?: number = 0 }
 */
export const tweenPositionScript: ScriptFactory = () => {
  let start: Vec3 | null = null;
  let end: Vec3 | null = null;
  let elapsed = 0;
  return {
    init({ entity, params }) {
      const tx = ensureTransform(entity);
      const cur = tx.position ?? [0, 0, 0];
      start = vec3(params.from, cur);
      end = vec3(params.to, cur);
    },
    update({ entity, dt, params }) {
      if (!start || !end) return;
      const duration = Math.max(0.001, num(params.duration, 1));
      const delay = num(params.delay, 0);
      const loop = str(params.loop, "none");
      elapsed += dt;
      const t = elapsed - delay;
      if (t < 0) return;
      let a = Math.min(1, t / duration);
      if (loop === "restart") a = (t / duration) % 1;
      else if (loop === "pingpong") {
        const c = (t / duration) % 2;
        a = c < 1 ? c : 2 - c;
      }
      const tx = ensureTransform(entity);
      tx.position = [
        start[0] + (end[0] - start[0]) * a,
        start[1] + (end[1] - start[1]) * a,
        start[2] + (end[2] - start[2]) * a,
      ];
    },
  };
};

/**
 * `march` — moves the entity along a 3D direction at `speed` until it reaches `untilDistance`.
 * After arrival, the entity holds position. Optionally rotates to face the direction.
 * params: { direction?: Vec3 = [0,0,-1], speed?: number = 1, untilDistance?: number = Infinity, faceMovement?: boolean = true, delay?: number = 0 }
 */
export const marchScript: ScriptFactory = () => {
  let origin: Vec3 | null = null;
  let traveled = 0;
  let elapsed = 0;
  return {
    init({ entity }) {
      const tx = ensureTransform(entity);
      origin = [...(tx.position ?? [0, 0, 0])] as Vec3;
    },
    update({ entity, dt, params }) {
      if (!origin) return;
      const dir = vec3(params.direction, [0, 0, -1]);
      const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
      const ux = dir[0] / len;
      const uy = dir[1] / len;
      const uz = dir[2] / len;
      const speed = num(params.speed, 1);
      const until = num(params.untilDistance, Number.POSITIVE_INFINITY);
      const delay = num(params.delay, 0);
      elapsed += dt;
      if (elapsed < delay) return;
      const stepDist = Math.min(speed * dt, Math.max(0, until - traveled));
      traveled += stepDist;
      const tx = ensureTransform(entity);
      tx.position = [
        origin[0] + ux * traveled,
        origin[1] + uy * traveled,
        origin[2] + uz * traveled,
      ];
      if (bool(params.faceMovement, true) && (ux !== 0 || uz !== 0)) {
        // Three.js objects look down -Z by default. To face direction (dx, dz)
        // (ground plane), yaw = atan2(dx, -dz).
        const yaw = Math.atan2(ux, -uz);
        const r: Vec3 = tx.rotation ?? [0, 0, 0];
        r[1] = yaw;
        tx.rotation = r;
      }
    },
  };
};

/**
 * `look-at` — rotates the entity's transform.rotation.y so it faces the target entity each tick.
 * params: { targetId: string, lockY?: boolean = true }
 */
export const lookAtScript: ScriptFactory = () => ({
  update({ entity, world, params }) {
    const targetId = str(params.targetId, "");
    if (!targetId) return;
    const target = world.get(targetId);
    if (!target) return;
    const a = entity.components.transform?.position ?? [0, 0, 0];
    const b = target.components.transform?.position ?? [0, 0, 0];
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    // Three.js default forward is -Z, so yaw = atan2(dx, -dz).
    const yaw = Math.atan2(dx, -dz);
    const tx = ensureTransform(entity);
    const r: Vec3 = tx.rotation ?? [0, 0, 0];
    r[1] = yaw;
    if (!bool(params.lockY, true)) {
      const dy = b[1] - a[1];
      const horiz = Math.hypot(dx, dz) || 1e-6;
      r[0] = Math.atan2(dy, horiz);
    }
    tx.rotation = r;
  },
});

/**
 * `orbit-camera` — orbits this entity around a target on a horizontal ring.
 * Designed for an entity that owns a CameraComponent. Sets position +
 * rotation each tick to keep the camera looking at the target.
 *
 * params: { target?: Vec3 = [0,0,0], targetId?: string, radius?: number = 10,
 *          height?: number = 6, speed?: number = 0.3 (rad/s),
 *          startAngle?: number = 0, pitch?: number (auto from height) }
 */
export const orbitCameraScript: ScriptFactory = () => ({
  update({ entity, world, time, params }) {
    let target = vec3(params.target, [0, 0, 0]);
    const targetId = str(params.targetId, "");
    if (targetId) {
      const t = world.get(targetId);
      if (t?.components.transform?.position) target = t.components.transform.position;
    }
    const radius = num(params.radius, 10);
    const height = num(params.height, 6);
    const speed = num(params.speed, 0.3);
    const startAngle = num(params.startAngle, 0);
    const angle = startAngle + time * speed;
    const px = target[0] + Math.sin(angle) * radius;
    const pz = target[2] + Math.cos(angle) * radius;
    const py = target[1] + height;
    const tx = ensureTransform(entity);
    tx.position = [px, py, pz];
    // Compute Euler XYZ rotation that orients a -Z-forward camera at target.
    // Local +Z (back of camera) = (cam - target) normalised; from there:
    //   yaw   = atan2(localZ.x, localZ.z)
    //   pitch = asin(localZ.y / |localZ|)
    const lzx = px - target[0];
    const lzy = py - target[1];
    const lzz = pz - target[2];
    const len = Math.hypot(lzx, lzy, lzz) || 1e-6;
    tx.rotation = [
      Math.asin(lzy / len), // pitch (positive when camera above target — look down)
      Math.atan2(lzx, lzz), // yaw
      0,
    ];
  },
});

/** All built-in scripts indexed by name. */
export const builtinScripts: Record<string, ScriptFactory> = {
  spin: spinScript,
  bob: bobScript,
  swing: swingScript,
  "tween-position": tweenPositionScript,
  march: marchScript,
  "look-at": lookAtScript,
  "orbit-camera": orbitCameraScript,
};

/** List of registered built-in script names (helpful for editor UI / docs). */
export const BUILTIN_SCRIPT_NAMES = Object.keys(builtinScripts);

/**
 * Register all built-ins on a ScriptSystem. Called by `Engine` and
 * `HeadlessEngine` constructors.
 */
export function registerBuiltinScripts(register: (name: string, factory: ScriptFactory) => void): void {
  for (const [name, factory] of Object.entries(builtinScripts)) {
    register(name, factory);
  }
}

// Re-export for the engine entry barrel.
export type { ScriptDef };
