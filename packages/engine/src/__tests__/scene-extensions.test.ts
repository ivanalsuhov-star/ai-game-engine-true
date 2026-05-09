import { describe, expect, it } from "vitest";
import { validateScene, SceneValidationError, emptyScene, addEntity } from "../headless.js";

describe("Scene validation: skybox / fog / hierarchy / ui", () => {
  it("accepts a gradient skybox + linear fog + valid ui", () => {
    const s = {
      version: 1 as const,
      name: "ext",
      settings: {
        skybox: { kind: "gradient" as const, top: "#1a3a6a", bottom: "#fdb172", middle: "#f08c4f", middleStop: 0.4 },
        fog: { kind: "linear" as const, color: "#998877", near: 5, far: 80 },
      },
      entities: [
        { id: "anchor", components: { transform: { position: [0, 0, 0] } } },
      ],
      ui: [
        { id: "title", kind: "label" as const, text: "Battle of Mount Hyjal", screen: "top" as const },
        { id: "boss-hp", kind: "hpbar" as const, value: 800, max: 1000, label: "Warchief", followEntity: "anchor" },
      ],
    };
    expect(() => validateScene(s)).not.toThrow();
  });

  it("rejects a gradient skybox missing colors", () => {
    expect(() =>
      validateScene({
        version: 1,
        name: "bad",
        settings: { skybox: { kind: "gradient", top: "#fff" } as unknown as object },
        entities: [],
      } as unknown as object),
    ).toThrow(SceneValidationError);
  });

  it("rejects fog with non-string color", () => {
    expect(() =>
      validateScene({
        version: 1,
        name: "bad",
        settings: { fog: { color: 123 } as unknown as { color: string } },
        entities: [],
      } as unknown as object),
    ).toThrow(SceneValidationError);
  });

  it("rejects an entity that has BOTH parent and rigidBody", () => {
    const bad = {
      version: 1 as const,
      name: "hier",
      entities: [
        { id: "unit", components: {} },
        {
          id: "axe",
          parent: "unit",
          components: { rigidBody: { type: "dynamic" as const } },
        },
      ],
    };
    expect(() => validateScene(bad)).toThrow(/cannot also have rigidBody/);
  });

  it("rejects ui.followEntity that does not exist", () => {
    expect(() =>
      validateScene({
        version: 1,
        name: "u",
        entities: [],
        ui: [{ id: "x", kind: "label", text: "hi", followEntity: "ghost" }],
      } as unknown as object),
    ).toThrow(/followEntity "ghost" not found/);
  });

  it("rejects mesh with geometry='model' but no modelAsset", () => {
    expect(() =>
      validateScene({
        version: 1,
        name: "m",
        entities: [
          {
            id: "x",
            components: { mesh: { geometry: "model" } },
          },
        ],
      } as unknown as object),
    ).toThrow(/modelAsset is required/);
  });

  it("accepts hemisphere and spot light components", () => {
    let s = emptyScene("lights");
    s = addEntity(s, {
      id: "hemi",
      components: { light: { type: "hemisphere", color: "#88aaff", groundColor: "#553322" } },
    });
    s = addEntity(s, {
      id: "spot",
      components: { light: { type: "spot", color: "#ffeecc", angle: 0.5, penumbra: 0.2 } },
    });
    expect(() => validateScene(s)).not.toThrow();
  });

  it("accepts capsule mesh", () => {
    let s = emptyScene("cap");
    s = addEntity(s, {
      id: "warrior",
      components: { mesh: { geometry: "capsule", size: [0.4, 1.2] } },
    });
    expect(() => validateScene(s)).not.toThrow();
  });
});
