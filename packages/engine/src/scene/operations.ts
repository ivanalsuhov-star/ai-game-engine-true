/**
 * Pure functions for manipulating Scene JSON.
 *
 * These power both the editor's undo/redo history and the agent layer's
 * patch operations. Every function returns a new Scene object — never mutates.
 */

import type { Scene, EntityDef, ComponentMap } from "./types.js";
import { validateScene } from "./validate.js";

export function addEntity(scene: Scene, entity: EntityDef): Scene {
  if (scene.entities.some((e) => e.id === entity.id))
    throw new Error(`Entity with id "${entity.id}" already exists`);
  return validateScene({ ...scene, entities: [...scene.entities, entity] });
}

export function removeEntity(scene: Scene, id: string): Scene {
  return validateScene({
    ...scene,
    entities: scene.entities.filter((e) => e.id !== id),
  });
}

export function getEntity(scene: Scene, id: string): EntityDef | undefined {
  return scene.entities.find((e) => e.id === id);
}

export function updateEntity(
  scene: Scene,
  id: string,
  patch: Partial<EntityDef>,
): Scene {
  const idx = scene.entities.findIndex((e) => e.id === id);
  if (idx < 0) throw new Error(`Entity "${id}" not found`);
  const next = [...scene.entities];
  const existing = next[idx]!;
  next[idx] = {
    ...existing,
    ...patch,
    id: existing.id,
    components: patch.components ?? existing.components,
  };
  return validateScene({ ...scene, entities: next });
}

export function updateComponent<K extends keyof ComponentMap>(
  scene: Scene,
  id: string,
  componentName: K,
  patch: Partial<NonNullable<ComponentMap[K]>> | null,
): Scene {
  const idx = scene.entities.findIndex((e) => e.id === id);
  if (idx < 0) throw new Error(`Entity "${id}" not found`);
  const next = [...scene.entities];
  const entity = next[idx]!;
  const components: ComponentMap = { ...entity.components };
  if (patch === null) {
    delete components[componentName];
  } else {
    const existing = components[componentName];
    components[componentName] = {
      ...(existing as object),
      ...(patch as object),
    } as ComponentMap[K];
  }
  next[idx] = { ...entity, components };
  return validateScene({ ...scene, entities: next });
}

export function findByTag(scene: Scene, tag: string): EntityDef[] {
  return scene.entities.filter((e) => e.tags?.includes(tag));
}
