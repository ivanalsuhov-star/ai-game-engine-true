import { useEffect, useRef, useState } from "react";
import type { Scene, UIElement } from "@aige/engine";

type Pos = { x: number; y: number; visible: boolean };

export interface HUDProps {
  ui: UIElement[];
  /** Called each frame. Returns the projected screen pos for an entity, or null. */
  resolve: () => Map<string, Pos>;
  width: number;
  height: number;
}

/**
 * Overlay drawn above the viewport canvas. Reads `scene.ui[]` and resolves
 * anchor positions every frame from the latest render projection.
 */
export function HUD({ ui, resolve, width, height }: HUDProps) {
  const [tick, setTick] = useState(0);
  const positionsRef = useRef<Map<string, Pos>>(new Map());

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      positionsRef.current = resolve();
      setTick((t) => t + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [resolve]);

  const positions = positionsRef.current;
  void tick;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      {ui.map((el) => renderElement(el, positions, width, height))}
    </div>
  );
}

function screenAnchor(corner: NonNullable<UIElement["screen"]>, w: number, h: number): Pos {
  switch (corner) {
    case "top-left":
      return { x: 12, y: 12, visible: true };
    case "top-right":
      return { x: w - 12, y: 12, visible: true };
    case "bottom-left":
      return { x: 12, y: h - 12, visible: true };
    case "bottom-right":
      return { x: w - 12, y: h - 12, visible: true };
    case "top":
      return { x: w / 2, y: 24, visible: true };
    case "bottom":
      return { x: w / 2, y: h - 24, visible: true };
  }
}

function renderElement(
  el: UIElement,
  positions: Map<string, Pos>,
  width: number,
  height: number,
) {
  if (el.visible === false) return null;
  let pos: Pos | null = null;
  if (el.followEntity) pos = positions.get(el.followEntity) ?? null;
  if (!pos && el.screen) pos = screenAnchor(el.screen, width, height);
  if (!pos || !pos.visible) return null;
  const ox = el.offset?.[0] ?? 0;
  const oy = el.offset?.[1] ?? 0;
  const x = pos.x + ox;
  const y = pos.y + oy;

  if (el.kind === "label") {
    return (
      <div
        key={el.id}
        style={{
          position: "absolute",
          left: x,
          top: y,
          transform: "translate(-50%, -100%)",
          color: el.color ?? "#ffffff",
          background: el.background ?? "rgba(0,0,0,0.6)",
          padding: "2px 8px",
          borderRadius: 4,
          fontSize: el.size ?? 12,
          fontFamily: "system-ui, sans-serif",
          fontWeight: 600,
          whiteSpace: "nowrap",
          textShadow: "0 1px 2px rgba(0,0,0,0.8)",
        }}
      >
        {el.text}
      </div>
    );
  }
  if (el.kind === "hpbar") {
    const w = el.width ?? 80;
    const h = 8;
    const pct = Math.max(0, Math.min(1, el.value / Math.max(1, el.max)));
    return (
      <div
        key={el.id}
        style={{
          position: "absolute",
          left: x,
          top: y,
          transform: "translate(-50%, -100%)",
          width: w,
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        {el.label && (
          <div
            style={{
              color: "#ffffff",
              fontSize: 11,
              fontWeight: 700,
              marginBottom: 2,
              textShadow: "0 1px 2px rgba(0,0,0,0.9)",
            }}
          >
            {el.label}
          </div>
        )}
        <div
          style={{
            width: w,
            height: h,
            background: el.trackColor ?? "rgba(20,20,20,0.85)",
            border: "1px solid rgba(255,255,255,0.4)",
            borderRadius: 2,
            overflow: "hidden",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              width: `${pct * 100}%`,
              height: "100%",
              background: el.color ?? "#dd3333",
              transition: "width 80ms linear",
            }}
          />
        </div>
      </div>
    );
  }
  return null;
}

export type { Scene };
