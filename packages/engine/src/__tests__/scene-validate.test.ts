import { describe, expect, it } from "vitest";
import { emptyScene, validateScene, isScene, SceneValidationError } from "../headless.js";

describe("validateScene", () => {
  it("accepts an empty scene", () => {
    expect(validateScene(emptyScene("X"))).toBeDefined();
  });

  it("rejects wrong version", () => {
    expect(() => validateScene({ version: 2, name: "x", entities: [] })).toThrow(
      SceneValidationError,
    );
  });

  it("rejects duplicate entity ids", () => {
    expect(() =>
      validateScene({
        version: 1,
        name: "x",
        entities: [
          { id: "a", components: {} },
          { id: "a", components: {} },
        ],
      }),
    ).toThrow(/duplicate entity id/);
  });

  it("rejects bad vec3", () => {
    expect(() =>
      validateScene({
        version: 1,
        name: "x",
        entities: [
          {
            id: "a",
            components: { transform: { position: [1, 2] as unknown as [number, number, number] } },
          },
        ],
      }),
    ).toThrow(SceneValidationError);
  });

  it("rejects unresolved parent", () => {
    expect(() =>
      validateScene({
        version: 1,
        name: "x",
        entities: [{ id: "a", parent: "missing", components: {} }],
      }),
    ).toThrow(/parent "missing" not found/);
  });

  it("rejects unknown rigidBody.type", () => {
    expect(() =>
      validateScene({
        version: 1,
        name: "x",
        entities: [
          { id: "a", components: { rigidBody: { type: "ghostly" as never } } },
        ],
      }),
    ).toThrow(/rigidBody\.type/);
  });

  it("isScene returns boolean", () => {
    expect(isScene(emptyScene())).toBe(true);
    expect(isScene({})).toBe(false);
  });
});
