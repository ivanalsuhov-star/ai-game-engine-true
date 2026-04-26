import { describe, expect, it } from "vitest";
import {
  emptyScene,
  addEntity,
  removeEntity,
  updateComponent,
  updateEntity,
  getEntity,
  findByTag,
} from "../headless.js";

describe("scene operations", () => {
  it("addEntity / removeEntity / getEntity", () => {
    const s0 = emptyScene("S");
    const s1 = addEntity(s0, {
      id: "cube",
      components: { mesh: { geometry: "box" } },
      tags: ["enemy"],
    });
    expect(getEntity(s1, "cube")?.id).toBe("cube");
    expect(s0.entities.length).toBe(0); // immutability
    const s2 = removeEntity(s1, "cube");
    expect(getEntity(s2, "cube")).toBeUndefined();
  });

  it("addEntity rejects duplicates", () => {
    let s = addEntity(emptyScene(), { id: "a", components: {} });
    expect(() => addEntity(s, { id: "a", components: {} })).toThrow(/already exists/);
    s = addEntity(s, { id: "b", components: {} });
    expect(s.entities.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("updateComponent merges patch and removes on null", () => {
    let s = addEntity(emptyScene(), {
      id: "ball",
      components: { transform: { position: [0, 1, 0] } },
    });
    s = updateComponent(s, "ball", "transform", { rotation: [0, 0.5, 0] });
    const t = getEntity(s, "ball")?.components.transform;
    expect(t?.position).toEqual([0, 1, 0]);
    expect(t?.rotation).toEqual([0, 0.5, 0]);
    s = updateComponent(s, "ball", "transform", null);
    expect(getEntity(s, "ball")?.components.transform).toBeUndefined();
  });

  it("updateEntity preserves id", () => {
    let s = addEntity(emptyScene(), { id: "a", components: {} });
    s = updateEntity(s, "a", { id: "trying-to-change" as string, name: "Alpha" });
    expect(getEntity(s, "a")?.name).toBe("Alpha");
  });

  it("findByTag", () => {
    let s = addEntity(emptyScene(), { id: "a", components: {}, tags: ["enemy"] });
    s = addEntity(s, { id: "b", components: {}, tags: ["enemy", "boss"] });
    s = addEntity(s, { id: "c", components: {} });
    expect(findByTag(s, "enemy").map((e) => e.id)).toEqual(["a", "b"]);
    expect(findByTag(s, "boss").map((e) => e.id)).toEqual(["b"]);
  });
});
