import type { System } from "./ecs/System.js";
import { World } from "./ecs/World.js";
import { PhysicsSystem } from "./physics/PhysicsSystem.js";
import { RenderSystem } from "./render/RenderSystem.js";
import { ScriptSystem, type ScriptFactory } from "./scripting/ScriptSystem.js";
import { registerBuiltinScripts } from "./scripting/builtins.js";
import type { Scene } from "./scene/types.js";
import { validateScene } from "./scene/validate.js";

export interface EngineOptions {
  /** Canvas to render into. Omit for headless mode (no rendering). */
  canvas?: HTMLCanvasElement;
  /** Maximum delta-time per tick, in seconds. Default 0.1. */
  maxDt?: number;
}

/**
 * The top-level engine. Owns a World and a list of Systems, advances them on
 * a fixed-timestep loop driven by `requestAnimationFrame` (or manually in
 * headless mode via `step(dt)`).
 */
export class Engine {
  readonly world: World;
  readonly physics: PhysicsSystem;
  readonly scripts: ScriptSystem;
  readonly render: RenderSystem | null;
  private readonly systems: System[] = [];
  private rafHandle: number | null = null;
  private lastFrame = 0;
  private running = false;
  private readonly maxDt: number;

  constructor(scene: Scene, options: EngineOptions = {}) {
    this.maxDt = options.maxDt ?? 0.1;
    validateScene(scene);
    this.world = new World(scene);

    this.physics = new PhysicsSystem(scene.settings?.gravity ?? [0, -9.81, 0]);
    this.scripts = new ScriptSystem();
    registerBuiltinScripts((n, f) => this.scripts.register(n, f));
    this.render = options.canvas ? new RenderSystem(options.canvas) : null;

    this.systems.push(this.scripts, this.physics);
    if (this.render) this.systems.push(this.render);

    if (this.render) this.render.applySettings(scene.settings ?? {}, scene.assets ?? []);

    for (const s of this.systems) s.init?.(this.world);
  }

  registerScript(name: string, factory: ScriptFactory): void {
    this.scripts.register(name, factory);
  }

  /** Advance all systems by `dt` seconds (clamped to maxDt). */
  step(dt: number): void {
    const clamped = Math.min(Math.max(dt, 0), this.maxDt);
    for (const s of this.systems) s.update(this.world, clamped);
  }

  start(): void {
    if (this.running) return;
    if (typeof requestAnimationFrame !== "function") {
      throw new Error(
        "Engine.start() requires a browser environment; use step(dt) in headless mode",
      );
    }
    this.running = true;
    this.lastFrame = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = (now - this.lastFrame) / 1000;
      this.lastFrame = now;
      this.step(dt);
      this.rafHandle = requestAnimationFrame(tick);
    };
    this.rafHandle = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafHandle !== null && typeof cancelAnimationFrame === "function")
      cancelAnimationFrame(this.rafHandle);
    this.rafHandle = null;
  }

  dispose(): void {
    this.stop();
    for (const s of this.systems) s.dispose?.();
  }
}
