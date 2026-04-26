import type { ComponentMap, EntityDef, Scene } from "../scene/types.js";

/**
 * Runtime ECS world. Built from a Scene and mutated each tick.
 *
 * Entities are addressed by their string id (matching the Scene file) so
 * agents and the editor can target the same entity that's been spawned at
 * runtime.
 */
export interface RuntimeEntity {
  id: string;
  name: string;
  parent?: string;
  components: ComponentMap;
  tags: Set<string>;
}

export class World {
  readonly entities = new Map<string, RuntimeEntity>();
  /** Wall-clock total time the world has been running, in seconds. */
  time = 0;

  constructor(public readonly scene: Scene) {
    for (const e of scene.entities) this.add(e);
  }

  add(def: EntityDef): RuntimeEntity {
    if (this.entities.has(def.id))
      throw new Error(`Entity "${def.id}" already exists in world`);
    const e: RuntimeEntity = {
      id: def.id,
      name: def.name ?? def.id,
      parent: def.parent,
      components: structuredClone(def.components),
      tags: new Set(def.tags ?? []),
    };
    this.entities.set(def.id, e);
    return e;
  }

  remove(id: string): void {
    this.entities.delete(id);
  }

  get(id: string): RuntimeEntity | undefined {
    return this.entities.get(id);
  }

  /** Iterate entities that have all the named components. */
  *query(...names: (keyof ComponentMap)[]): IterableIterator<RuntimeEntity> {
    for (const e of this.entities.values()) {
      let ok = true;
      for (const n of names) {
        if (!e.components[n]) {
          ok = false;
          break;
        }
      }
      if (ok) yield e;
    }
  }

  /** Snapshot the current world back to a Scene (after edits at runtime). */
  toScene(): Scene {
    return {
      ...this.scene,
      entities: [...this.entities.values()].map((e) => ({
        id: e.id,
        name: e.name,
        parent: e.parent,
        components: structuredClone(e.components),
        tags: e.tags.size > 0 ? [...e.tags] : undefined,
      })),
    };
  }
}
