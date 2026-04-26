import type { System } from "../ecs/System.js";
import type { World, RuntimeEntity } from "../ecs/World.js";

/**
 * The context passed to a script's update function. Scripts read & mutate the
 * entity's components directly — the renderer & physics systems see the
 * changes on the next tick.
 */
export interface ScriptContext {
  entity: RuntimeEntity;
  world: World;
  /** Seconds since the previous tick. */
  dt: number;
  /** Total elapsed seconds. */
  time: number;
  params: Record<string, unknown>;
}

export interface ScriptDef {
  init?(ctx: ScriptContext): void;
  update?(ctx: ScriptContext): void;
}

export type ScriptFactory = () => ScriptDef;

/**
 * Runs ScriptComponents. Scripts are registered on the engine by name; agents
 * and the editor reference them with `{ script: { name: "...", params: {} } }`.
 */
export class ScriptSystem implements System {
  readonly name = "ScriptSystem";
  private readonly registry = new Map<string, ScriptFactory>();
  private readonly instances = new Map<string, ScriptDef>();

  register(name: string, factory: ScriptFactory): void {
    this.registry.set(name, factory);
  }

  has(name: string): boolean {
    return this.registry.has(name);
  }

  init(world: World): void {
    void world;
  }

  update(world: World, dt: number): void {
    world.time += dt;
    for (const e of world.entities.values()) {
      const sc = e.components.script;
      if (!sc) continue;
      let inst = this.instances.get(e.id);
      if (!inst) {
        const factory = this.registry.get(sc.name);
        if (!factory) continue;
        inst = factory();
        this.instances.set(e.id, inst);
        inst.init?.({
          entity: e,
          world,
          dt,
          time: world.time,
          params: sc.params ?? {},
        });
      }
      inst.update?.({
        entity: e,
        world,
        dt,
        time: world.time,
        params: sc.params ?? {},
      });
    }
    // Drop instances for removed entities.
    for (const id of this.instances.keys()) {
      if (!world.entities.has(id)) this.instances.delete(id);
    }
  }
}
