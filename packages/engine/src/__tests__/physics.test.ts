import { describe, expect, it } from "vitest";
import { addEntity, emptyScene, HeadlessEngine } from "../headless.js";

describe("PhysicsSystem (headless)", () => {
  it("dynamic body falls under gravity", () => {
    let scene = emptyScene("falling");
    scene = addEntity(scene, {
      id: "ball",
      components: {
        transform: { position: [0, 10, 0] },
        mesh: { geometry: "sphere", size: [0.5] },
        rigidBody: { type: "dynamic", mass: 1 },
      },
    });
    const eng = new HeadlessEngine(scene);
    eng.run(1.0); // 1 second
    const y = eng.world.get("ball")!.components.transform!.position![1]!;
    // Free-fall in 1s ≈ -4.9; with damping/timestep should still be < 8.
    expect(y).toBeLessThan(8);
    expect(y).toBeGreaterThan(-100);
  });

  it("static body does not move", () => {
    let scene = emptyScene("static");
    scene = addEntity(scene, {
      id: "ground",
      components: {
        transform: { position: [0, 0, 0] },
        mesh: { geometry: "box", size: [10, 1, 10] },
        rigidBody: { type: "static" },
      },
    });
    const eng = new HeadlessEngine(scene);
    eng.run(0.5);
    expect(eng.world.get("ground")!.components.transform!.position).toEqual([0, 0, 0]);
  });

  it("ball lands on ground (collision works)", () => {
    let scene = emptyScene("collide");
    scene = addEntity(scene, {
      id: "ground",
      components: {
        transform: { position: [0, 0, 0] },
        mesh: { geometry: "box", size: [50, 1, 50] },
        rigidBody: { type: "static" },
      },
    });
    scene = addEntity(scene, {
      id: "ball",
      components: {
        transform: { position: [0, 5, 0] },
        mesh: { geometry: "sphere", size: [0.5] },
        rigidBody: { type: "dynamic", mass: 1, restitution: 0.0 },
      },
    });
    const eng = new HeadlessEngine(scene);
    eng.run(3.0);
    const y = eng.world.get("ball")!.components.transform!.position![1]!;
    // Ball center should rest near the top of the ground (y≈1.0) ± a margin.
    expect(y).toBeGreaterThan(0.5);
    expect(y).toBeLessThan(2.0);
  });
});
