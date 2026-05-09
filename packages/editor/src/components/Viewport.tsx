import { useCallback, useEffect, useRef, useState } from "react";
import { Engine, type Scene } from "@aige/engine";
import * as THREE from "three";
import { HUD } from "./HUD";

export interface ViewportProps {
  scene: Scene;
  playing: boolean;
  selectedId: string | null;
}

type Pos = { x: number; y: number; visible: boolean };

/**
 * The Viewport hosts a live `Engine` instance. When `playing` is false the
 * engine still renders (so users can see their edits) but physics doesn't
 * advance time. We rebuild the engine whenever the scene changes — for the
 * sizes of scenes the editor handles this is cheap and avoids divergence.
 */
export function Viewport({ scene, playing, selectedId }: ViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [dims, setDims] = useState({ w: 800, h: 600 });

  // Resolve screen positions for the HUD. Stable callback so HUD's effect doesn't churn.
  const resolveHUD = useCallback((): Map<string, Pos> => {
    const e = engineRef.current;
    if (!e?.render) return new Map();
    return new Map(e.render.screenPositions);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;

    if (engineRef.current) engineRef.current.dispose();
    const engine = new Engine(scene, { canvas });
    engineRef.current = engine;

    const resize = () => {
      engine.render?.resize();
      setDims({
        w: wrapper.clientWidth || 800,
        h: wrapper.clientHeight || 600,
      });
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapper);
    window.addEventListener("resize", resize);

    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (playing) {
        engine.step(dt);
      } else if (engine.render) {
        engine.render.update(engine.world);
      }
      if (engine.render) applySelectionHighlight(engine, selectedId);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("resize", resize);
      ro.disconnect();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, [scene, playing, selectedId]);

  const ui = scene.ui ?? [];
  return (
    <div
      ref={wrapperRef}
      style={{ position: "relative", width: "100%", height: "100%" }}
    >
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />
      {ui.length > 0 && (
        <HUD ui={ui} resolve={resolveHUD} width={dims.w} height={dims.h} />
      )}
    </div>
  );
}

function applySelectionHighlight(engine: Engine, selectedId: string | null) {
  const renderer = engine.render;
  if (!renderer) return;
  // Reset all standard materials' emissive each frame.
  renderer.threeScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        // Only stomp the emissive we set ourselves; preserve scene-specified emissive.
        if ((mat as THREE.MeshStandardMaterial & { __aigeBaseEmissive?: THREE.Color }).__aigeBaseEmissive) {
          mat.emissive.copy(
            (mat as THREE.MeshStandardMaterial & { __aigeBaseEmissive: THREE.Color }).__aigeBaseEmissive,
          );
        } else {
          (mat as THREE.MeshStandardMaterial & { __aigeBaseEmissive: THREE.Color }).__aigeBaseEmissive =
            mat.emissive.clone();
        }
      }
    }
  });
  if (!selectedId) return;
  const target = renderer.getObject(selectedId);
  if (!target) return;
  target.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial) mat.emissive.setHex(0x224466);
    }
  });
}
