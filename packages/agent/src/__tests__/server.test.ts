import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { createApp } from "../server.js";
import { initProject, resolveProject } from "../api.js";

let tmp: string;

beforeEach(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "aige-srv-"));
  await initProject(resolveProject(tmp), "TestSrv");
});

afterEach(async () => {
  await fs.rm(tmp, { recursive: true, force: true });
});

describe("REST server", () => {
  it("GET /health works", async () => {
    const app = createApp({ projectRoot: tmp });
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("GET /scene returns the initialized scene", async () => {
    const app = createApp({ projectRoot: tmp });
    const res = await request(app).get("/scene");
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("TestSrv");
    expect(res.body.entities.length).toBeGreaterThan(0);
  });

  it("POST /scene/entities adds an entity", async () => {
    const app = createApp({ projectRoot: tmp });
    const res = await request(app)
      .post("/scene/entities")
      .send({
        id: "cube",
        components: { mesh: { geometry: "box", size: [1, 1, 1] } },
      });
    expect(res.status).toBe(200);
    const list = await request(app).get("/scene/entities");
    expect(list.body.map((e: { id: string }) => e.id)).toContain("cube");
  });

  it("PUT /scene/entities/:id/components/:name updates and reads", async () => {
    const app = createApp({ projectRoot: tmp });
    await request(app)
      .post("/scene/entities")
      .send({ id: "x", components: { transform: { position: [0, 0, 0] } } });
    const res = await request(app)
      .put("/scene/entities/x/components/transform")
      .send({ position: [1, 2, 3] });
    expect(res.status).toBe(200);
    expect(res.body.components.transform.position).toEqual([1, 2, 3]);
  });

  it("POST /simulate returns final entity positions", async () => {
    const app = createApp({ projectRoot: tmp });
    await request(app)
      .post("/scene/entities")
      .send({
        id: "ball",
        components: {
          transform: { position: [0, 5, 0] },
          mesh: { geometry: "sphere", size: [0.5] },
          rigidBody: { type: "dynamic", mass: 1 },
        },
      });
    const res = await request(app).post("/simulate").send({ seconds: 0.5 });
    expect(res.status).toBe(200);
    expect(res.body.ticks).toBeGreaterThan(0);
    const ball = (
      res.body.entities as { id: string; position: number[] }[]
    ).find((e) => e.id === "ball");
    expect(ball?.position?.[1]).toBeLessThan(5);
  });

  it("validation errors return 400", async () => {
    const app = createApp({ projectRoot: tmp });
    const res = await request(app)
      .post("/scene/entities")
      .send({ id: "bad", components: { rigidBody: { type: "ghost" } } });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/rigidBody\.type/);
  });

  it("404 for missing entity", async () => {
    const app = createApp({ projectRoot: tmp });
    const res = await request(app).get("/scene/entities/nope");
    expect(res.status).toBe(404);
  });
});
