import * as CANNON from "cannon-es";
import type { System } from "../ecs/System.js";
import type { World } from "../ecs/World.js";
import type {
  GeometryKind,
  RigidBodyComponent,
  Vec3,
} from "../scene/types.js";

function shapeFor(
  geom: GeometryKind | undefined,
  size: number[] | undefined,
): CANNON.Shape {
  switch (geom) {
    case "sphere": {
      const r = size?.[0] ?? 0.5;
      return new CANNON.Sphere(r);
    }
    case "plane":
      return new CANNON.Plane();
    case "cylinder": {
      const r = size?.[0] ?? 0.5;
      const h = size?.[1] ?? 1;
      return new CANNON.Cylinder(r, r, h, 16);
    }
    case "box":
    default: {
      const [x, y, z] = size ?? [1, 1, 1];
      return new CANNON.Box(new CANNON.Vec3((x ?? 1) / 2, (y ?? 1) / 2, (z ?? 1) / 2));
    }
  }
}

function massFor(rb: RigidBodyComponent): number {
  if (rb.type === "static" || rb.type === "kinematic") return 0;
  return rb.mass ?? 1;
}

/**
 * Drives the cannon-es physics world from the ECS scene. Every entity with a
 * `rigidBody` component gets a CANNON.Body. After each step we copy positions
 * and rotations back into the entity's `transform` component so other systems
 * (renderer, scripts) see the new state.
 */
export class PhysicsSystem implements System {
  readonly name = "PhysicsSystem";
  readonly cannonWorld: CANNON.World;
  private readonly bodies = new Map<string, CANNON.Body>();

  constructor(gravity: Vec3 = [0, -9.81, 0]) {
    this.cannonWorld = new CANNON.World({
      gravity: new CANNON.Vec3(gravity[0], gravity[1], gravity[2]),
    });
    this.cannonWorld.broadphase = new CANNON.SAPBroadphase(this.cannonWorld);
    this.cannonWorld.allowSleep = true;
  }

  init(world: World): void {
    for (const e of world.entities.values()) this.ensureBody(e.id, world);
  }

  private ensureBody(id: string, world: World): CANNON.Body | undefined {
    const e = world.get(id);
    if (!e) return;
    const rb = e.components.rigidBody;
    if (!rb) return;
    const existing = this.bodies.get(id);
    if (existing) return existing;

    const mesh = e.components.mesh;
    const tx = e.components.transform ?? {};
    const shape = shapeFor(rb.shape ?? mesh?.geometry, rb.shapeSize ?? mesh?.size);

    const body = new CANNON.Body({
      mass: massFor(rb),
      type:
        rb.type === "static"
          ? CANNON.Body.STATIC
          : rb.type === "kinematic"
            ? CANNON.Body.KINEMATIC
            : CANNON.Body.DYNAMIC,
      shape,
      linearDamping: rb.linearDamping ?? 0.01,
      angularDamping: rb.angularDamping ?? 0.01,
      material: new CANNON.Material({
        friction: rb.friction ?? 0.4,
        restitution: rb.restitution ?? 0.2,
      }),
    });
    const [px, py, pz] = tx.position ?? [0, 0, 0];
    body.position.set(px ?? 0, py ?? 0, pz ?? 0);
    const [rx, ry, rz] = tx.rotation ?? [0, 0, 0];
    body.quaternion.setFromEuler(rx ?? 0, ry ?? 0, rz ?? 0);

    this.cannonWorld.addBody(body);
    this.bodies.set(id, body);
    return body;
  }

  update(world: World, dt: number): void {
    // Add bodies for entities created since last tick.
    for (const e of world.entities.values()) this.ensureBody(e.id, world);

    // Remove bodies for entities that no longer exist.
    for (const [id, body] of this.bodies) {
      if (!world.entities.has(id)) {
        this.cannonWorld.removeBody(body);
        this.bodies.delete(id);
      }
    }

    // Step.
    this.cannonWorld.step(1 / 60, dt, 3);

    // Sync body -> transform for dynamic/kinematic bodies.
    for (const [id, body] of this.bodies) {
      const e = world.get(id);
      if (!e) continue;
      const rb = e.components.rigidBody;
      if (!rb || rb.type === "static") continue;
      const tx = e.components.transform ?? (e.components.transform = {});
      tx.position = [body.position.x, body.position.y, body.position.z];
      const euler = new CANNON.Vec3();
      body.quaternion.toEuler(euler);
      tx.rotation = [euler.x, euler.y, euler.z];
    }
  }

  getBody(id: string): CANNON.Body | undefined {
    return this.bodies.get(id);
  }

  dispose(): void {
    for (const body of this.bodies.values()) this.cannonWorld.removeBody(body);
    this.bodies.clear();
  }
}
