import { describe, expect, it } from "vitest";
import { addEntity, emptyScene, HeadlessEngine, BUILTIN_SCRIPT_NAMES } from "../headless.js";

describe("built-in scripts", () => {
  it("registers spin / bob / swing / tween-position / march / look-at / orbit-camera", () => {
    expect(BUILTIN_SCRIPT_NAMES).toEqual(
      expect.arrayContaining([
        "spin",
        "bob",
        "swing",
        "tween-position",
        "march",
        "look-at",
        "orbit-camera",
      ]),
    );
    const eng = new HeadlessEngine(emptyScene("test"));
    for (const n of BUILTIN_SCRIPT_NAMES) {
      expect(eng.scripts.has(n)).toBe(true);
    }
  });

  it("`spin` rotates the entity at the given speed", () => {
    let s = emptyScene("spin");
    s = addEntity(s, {
      id: "thing",
      components: {
        transform: { rotation: [0, 0, 0] },
        script: { name: "spin", params: { axis: "y", speed: 2 } },
      },
    });
    const eng = new HeadlessEngine(s);
    eng.run(1, 1 / 60);
    const ry = eng.world.get("thing")!.components.transform!.rotation![1]!;
    expect(ry).toBeGreaterThan(1.9);
    expect(ry).toBeLessThan(2.1);
  });

  it("`march` moves the entity along direction at speed and stops at untilDistance", () => {
    let s = emptyScene("march");
    s = addEntity(s, {
      id: "soldier",
      components: {
        transform: { position: [0, 0, 0] },
        script: {
          name: "march",
          params: { direction: [0, 0, -1], speed: 4, untilDistance: 5 },
        },
      },
    });
    const eng = new HeadlessEngine(s);
    eng.run(2, 1 / 60); // would travel 8 unbounded; capped at 5.
    const p = eng.world.get("soldier")!.components.transform!.position!;
    expect(p[0]).toBeCloseTo(0, 4);
    expect(p[2]).toBeCloseTo(-5, 1);
  });

  it("`bob` returns to base position after a full period", () => {
    let s = emptyScene("bob");
    s = addEntity(s, {
      id: "torch",
      components: {
        transform: { position: [3, 1, 0] },
        script: {
          name: "bob",
          params: { axis: "y", amplitude: 0.5, frequency: 1 },
        },
      },
    });
    const eng = new HeadlessEngine(s);
    eng.run(1, 1 / 60); // exactly 1 period.
    const p = eng.world.get("torch")!.components.transform!.position!;
    expect(p[0]).toBe(3);
    expect(p[1]).toBeCloseTo(1, 1);
    expect(p[2]).toBe(0);
  });

  it("`look-at` rotates entity to face a target", () => {
    let s = emptyScene("face");
    s = addEntity(s, {
      id: "watcher",
      components: {
        transform: { position: [0, 0, 0], rotation: [0, 0, 0] },
        script: { name: "look-at", params: { targetId: "target" } },
      },
    });
    s = addEntity(s, {
      id: "target",
      components: { transform: { position: [10, 0, 0] } },
    });
    const eng = new HeadlessEngine(s);
    eng.run(0.1, 1 / 60);
    const yaw = eng.world.get("watcher")!.components.transform!.rotation![1]!;
    // dx=10, dz=0 -> atan2(10, 0) = +π/2.
    expect(yaw).toBeCloseTo(Math.PI / 2, 4);
  });

  it("`tween-position` linearly interpolates from current to `to` over duration", () => {
    let s = emptyScene("tween");
    s = addEntity(s, {
      id: "boulder",
      components: {
        transform: { position: [0, 5, 0] },
        script: {
          name: "tween-position",
          params: { to: [0, 0, 0], duration: 1 },
        },
      },
    });
    const eng = new HeadlessEngine(s);
    eng.run(0.5, 1 / 60);
    const half = eng.world.get("boulder")!.components.transform!.position![1]!;
    expect(half).toBeGreaterThan(2.4);
    expect(half).toBeLessThan(2.6);
    eng.run(0.6, 1 / 60); // total > duration, clamped at to=[0,0,0]
    const end = eng.world.get("boulder")!.components.transform!.position![1]!;
    expect(end).toBeCloseTo(0, 4);
  });
});
