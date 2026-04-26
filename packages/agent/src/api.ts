/**
 * Programmatic API used by both the CLI and the REST server. Operates on a
 * Scene file at a given path.
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import {
  addEntity,
  emptyScene,
  getEntity,
  removeEntity,
  updateComponent,
  updateEntity,
  validateScene,
  HeadlessEngine,
  type ComponentMap,
  type EntityDef,
  type Scene,
} from "@aige/engine/headless";

export interface ProjectPaths {
  /** Project root directory. */
  root: string;
  /** Absolute path to the scene JSON file. */
  scenePath: string;
}

export function resolveProject(rootArg?: string): ProjectPaths {
  const root = path.resolve(rootArg ?? ".");
  const scenePath = path.join(root, "scene.json");
  return { root, scenePath };
}

export async function readScene(project: ProjectPaths): Promise<Scene> {
  const text = await fs.readFile(project.scenePath, "utf8");
  return validateScene(JSON.parse(text));
}

export async function writeScene(
  project: ProjectPaths,
  scene: Scene,
): Promise<void> {
  validateScene(scene);
  await fs.mkdir(path.dirname(project.scenePath), { recursive: true });
  await fs.writeFile(project.scenePath, JSON.stringify(scene, null, 2) + "\n", "utf8");
}

export async function initProject(
  project: ProjectPaths,
  name: string,
): Promise<Scene> {
  let scene = emptyScene(name);
  // Pre-populate a sensible starter scene so agents have something to work with.
  scene = addEntity(scene, {
    id: "main-camera",
    name: "Main Camera",
    components: {
      transform: { position: [0, 4, 8], rotation: [-0.3, 0, 0] },
      camera: { type: "perspective", fov: 60, active: true },
    },
  });
  scene = addEntity(scene, {
    id: "sun",
    name: "Sun",
    components: {
      transform: { position: [5, 10, 5] },
      light: { type: "directional", color: "#ffffff", intensity: 1 },
    },
  });
  scene = addEntity(scene, {
    id: "ambient",
    name: "Ambient",
    components: {
      light: { type: "ambient", color: "#ffffff", intensity: 0.4 },
    },
  });
  scene = addEntity(scene, {
    id: "ground",
    name: "Ground",
    components: {
      transform: { position: [0, -0.5, 0] },
      mesh: { geometry: "box", size: [20, 1, 20], material: { color: "#3a3a3a" } },
      rigidBody: { type: "static" },
    },
  });
  await writeScene(project, scene);
  return scene;
}

export async function listEntities(project: ProjectPaths): Promise<EntityDef[]> {
  const scene = await readScene(project);
  return scene.entities;
}

export async function addEntityCmd(
  project: ProjectPaths,
  entity: EntityDef,
): Promise<Scene> {
  const next = addEntity(await readScene(project), entity);
  await writeScene(project, next);
  return next;
}

export async function removeEntityCmd(
  project: ProjectPaths,
  id: string,
): Promise<Scene> {
  const next = removeEntity(await readScene(project), id);
  await writeScene(project, next);
  return next;
}

export async function patchEntityCmd(
  project: ProjectPaths,
  id: string,
  patch: Partial<EntityDef>,
): Promise<Scene> {
  const next = updateEntity(await readScene(project), id, patch);
  await writeScene(project, next);
  return next;
}

export async function setComponentCmd<K extends keyof ComponentMap>(
  project: ProjectPaths,
  id: string,
  componentName: K,
  patch: Partial<NonNullable<ComponentMap[K]>> | null,
): Promise<Scene> {
  const next = updateComponent(await readScene(project), id, componentName, patch);
  await writeScene(project, next);
  return next;
}

export async function getEntityCmd(
  project: ProjectPaths,
  id: string,
): Promise<EntityDef | undefined> {
  return getEntity(await readScene(project), id);
}

export interface SimulationResult {
  ticks: number;
  entities: { id: string; position?: number[]; rotation?: number[] }[];
}

export async function simulate(
  project: ProjectPaths,
  seconds: number,
  dt = 1 / 60,
): Promise<SimulationResult> {
  const scene = await readScene(project);
  const eng = new HeadlessEngine(scene);
  const ticks = eng.run(seconds, dt);
  return {
    ticks,
    entities: [...eng.world.entities.values()].map((e) => ({
      id: e.id,
      position: e.components.transform?.position?.slice(),
      rotation: e.components.transform?.rotation?.slice(),
    })),
  };
}
