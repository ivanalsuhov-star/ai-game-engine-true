/**
 * Headless entry point — re-exports Engine and the scene tools, but
 * deliberately avoids touching three.js so this can be imported in pure
 * Node scripts (used by the agent CLI for validation/build).
 */
export * from "./scene/types.js";
export * from "./scene/validate.js";
export * from "./scene/operations.js";
export * from "./ecs/World.js";
export * from "./ecs/System.js";
export * from "./physics/PhysicsSystem.js";
export * from "./scripting/ScriptSystem.js";
export * from "./scripting/builtins.js";
export * from "./assets/AssetManager.js";

import { World } from "./ecs/World.js";
import { PhysicsSystem } from "./physics/PhysicsSystem.js";
import { ScriptSystem, type ScriptFactory } from "./scripting/ScriptSystem.js";
import { registerBuiltinScripts } from "./scripting/builtins.js";
import type { Scene } from "./scene/types.js";
import { validateScene } from "./scene/validate.js";

/**
 * Headless engine for tests, CI, and the agent CLI's `simulate` command. It
 * runs scripts and physics but never imports three.js.
 */
export class HeadlessEngine {
  readonly world: World;
  readonly physics: PhysicsSystem;
  readonly scripts: ScriptSystem;

  constructor(scene: Scene) {
    validateScene(scene);
    this.world = new World(scene);
    this.physics = new PhysicsSystem(scene.settings?.gravity ?? [0, -9.81, 0]);
    this.scripts = new ScriptSystem();
    registerBuiltinScripts((n, f) => this.scripts.register(n, f));
    this.scripts.init(this.world);
    this.physics.init(this.world);
  }

  registerScript(name: string, factory: ScriptFactory): void {
    this.scripts.register(name, factory);
  }

  step(dt: number): void {
    this.scripts.update(this.world, dt);
    this.physics.update(this.world, dt);
  }

  /** Run for `seconds` seconds at a fixed dt. Returns total ticks executed. */
  run(seconds: number, dt = 1 / 60): number {
    const ticks = Math.floor(seconds / dt);
    for (let i = 0; i < ticks; i++) this.step(dt);
    return ticks;
  }
}
