import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  addEntityCmd,
  getEntityCmd,
  initProject,
  listEntities,
  patchEntityCmd,
  removeEntityCmd,
  resolveProject,
  setComponentCmd,
  simulate,
} from "../api.js";

let tmp: string;

beforeEach(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "aige-"));
});

afterEach(async () => {
  await fs.rm(tmp, { recursive: true, force: true });
});

describe("agent api", () => {
  it("init -> list -> add -> patch -> set -> remove -> simulate", async () => {
    const project = resolveProject(tmp);
    await initProject(project, "Test");
    let entities = await listEntities(project);
    expect(entities.map((e) => e.id)).toContain("ground");

    await addEntityCmd(project, {
      id: "ball",
      components: {
        transform: { position: [0, 5, 0] },
        mesh: { geometry: "sphere", size: [0.5] },
        rigidBody: { type: "dynamic", mass: 1 },
      },
    });

    const ball = await getEntityCmd(project, "ball");
    expect(ball?.components.mesh?.geometry).toBe("sphere");

    await patchEntityCmd(project, "ball", { name: "The Ball" });
    expect((await getEntityCmd(project, "ball"))?.name).toBe("The Ball");

    await setComponentCmd(project, "ball", "transform", { position: [1, 5, 0] });
    expect(
      (await getEntityCmd(project, "ball"))?.components.transform?.position,
    ).toEqual([1, 5, 0]);

    const sim = await simulate(project, 1.0);
    expect(sim.ticks).toBeGreaterThan(0);
    const ballSim = sim.entities.find((e) => e.id === "ball");
    expect(ballSim?.position?.[1]).toBeLessThan(5);

    await removeEntityCmd(project, "ball");
    entities = await listEntities(project);
    expect(entities.find((e) => e.id === "ball")).toBeUndefined();
  });
});
