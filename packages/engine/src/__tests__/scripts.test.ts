import { describe, expect, it } from "vitest";
import { addEntity, emptyScene, HeadlessEngine } from "../headless.js";

describe("ScriptSystem", () => {
  it("runs a script every tick and can mutate transform", () => {
    let scene = emptyScene("scripted");
    scene = addEntity(scene, {
      id: "spinner",
      components: {
        transform: { position: [0, 0, 0], rotation: [0, 0, 0] },
        script: { name: "spin", params: { speed: 1 } },
      },
    });
    const eng = new HeadlessEngine(scene);
    eng.registerScript("spin", () => ({
      update({ entity, dt, params }) {
        const speed = (params.speed as number) ?? 1;
        const tx = entity.components.transform!;
        const r = tx.rotation ?? [0, 0, 0];
        tx.rotation = [r[0]!, (r[1] ?? 0) + speed * dt, r[2]!];
      },
    }));
    eng.run(1.0); // 60 ticks
    const ry = eng.world.get("spinner")!.components.transform!.rotation![1]!;
    expect(ry).toBeGreaterThan(0.9);
    expect(ry).toBeLessThan(1.1);
  });

  it("init runs once before the first update", () => {
    let scene = emptyScene("once");
    scene = addEntity(scene, {
      id: "e",
      components: { script: { name: "counter" } },
    });
    const eng = new HeadlessEngine(scene);
    let initCalls = 0;
    let updateCalls = 0;
    eng.registerScript("counter", () => ({
      init() {
        initCalls++;
      },
      update() {
        updateCalls++;
      },
    }));
    eng.run(0.1, 0.01);
    expect(initCalls).toBe(1);
    expect(updateCalls).toBeGreaterThanOrEqual(10);
  });
});
