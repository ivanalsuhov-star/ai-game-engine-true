import { useEffect, useRef } from "react";
import { Engine, type Scene } from "@aige/engine";
import * as THREE from "three";

export interface ViewportProps {
  scene: Scene;
  playing: boolean;
  selectedId: string | null;
}

/**
 * The Viewport hosts a live `Engine` instance. When `playing` is false the
 * engine still renders (so users can see their edits) but physics doesn't
 * advance time. We rebuild the engine whenever the scene changes — for the
 * sizes of scenes the editor handles this is cheap and avoids divergence.
 */
export function Viewport({ scene, playing, selectedId }: ViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Build a fresh engine from the current scene.
    if (engineRef.current) engineRef.current.dispose();
    const engine = new Engine(scene, { canvas });
    engineRef.current = engine;

    const resize = () => engine.render?.resize();
    resize();
    window.addEventListener("resize", resize);

    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      // Always render; only advance physics & scripts when playing.
      if (playing) {
        engine.step(dt);
      } else if (engine.render) {
        engine.render.update(engine.world);
      }
      // Highlight the selected entity by tweaking emissive on its mesh.
      if (engine.render) applySelectionHighlight(engine, selectedId);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("resize", resize);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, [scene, playing, selectedId]);

  return <canvas ref={canvasRef} />;
}

function applySelectionHighlight(engine: Engine, selectedId: string | null) {
  const renderer = engine.render;
  if (!renderer) return;
  const setEmissive = (obj: THREE.Object3D, hex: number) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material;
    if (mat instanceof THREE.MeshStandardMaterial) {
      mat.emissive.setHex(hex);
    }
  };
  for (const child of renderer.threeScene.children) setEmissive(child, 0x000000);
  if (!selectedId) return;
  if (!engine.world.get(selectedId)) return;
  // Map entity id -> Object3D by index (renderer adds in iteration order).
  const idx = [...engine.world.entities.keys()].indexOf(selectedId);
  const target = renderer.threeScene.children[idx];
  if (target) setEmissive(target, 0x224466);
}
