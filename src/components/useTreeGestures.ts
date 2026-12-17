import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { type Camera, type Mesh, Raycaster, Vector2, Vector3 } from "three";
import { dragPosition, onTree, type OrnamentSelection } from "../placement";
import type { OrnamentData } from "../types";
import type { TreeControls } from "./TreeCamera";
import type { TouchPair } from "../treeView";

type Position = OrnamentData["position"];
type Event = ReactPointerEvent<HTMLDivElement>;
type Point = { x: number; y: number };
type Hit = { ornament: OrnamentData; center: Vector3 } | { branch: Position };
type Gesture = { start: Point; hit?: Hit; pan: boolean; moving: boolean };
const location = (e: { clientX: number; clientY: number }) => ({
  x: e.clientX,
  y: e.clientY,
});
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function touchPair(pointers: Map<number, Point>): TouchPair {
  const [a, b] = pointers.values();
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: gap(a, b) };
}

function zoomAnchor(
  point: Point,
  rect: DOMRect,
  camera: Camera,
  surface: Mesh,
  ornaments: OrnamentData[],
): Position | undefined {
  const cursor = new Vector2(
    (2 * (point.x - rect.left)) / rect.width - 1,
    1 - (2 * (point.y - rect.top)) / rect.height,
  );
  const caster = new Raycaster();
  caster.setFromCamera(cursor, camera);
  const branch = caster.intersectObject(surface)[0];
  let depth = (branch?.distance ?? Infinity) + 0.32;
  let anchor = branch?.point.toArray();
  const center = new Vector3();
  for (const { position } of ornaments) {
    center.fromArray(position);
    const distance = center.distanceTo(camera.position);
    if (distance < depth && caster.ray.distanceToPoint(center) < 0.32) {
      anchor = position;
      depth = distance;
    }
  }
  return anchor;
}

export function useTreeGestures(
  ornaments: OrnamentData[],
  selected: string | undefined,
  onSelect: (selection?: OrnamentSelection) => void,
  onPlace: (id: string, position: Position) => void,
) {
  const controls = useRef<TreeControls>(null);
  const surface = useRef<Mesh>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const hit = useRef<Hit | undefined>(undefined);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const pinch = useRef<((pair: TouchPair) => void) | null>(null);
  const lastTap = useRef<{ id: string; point: Point; time: number } | null>(
    null,
  );
  const [preview, setPreview] = useState<{ id: string; position?: Position }>();

  // Three.js identifies the surface under the pointer. The surrounding
  // element owns capture, including when another finger joins the gesture.
  function pressOrnament(e: ThreeEvent<PointerEvent>, ornament: OrnamentData) {
    e.stopPropagation();
    hit.current = {
      ornament,
      center: new Vector3(...ornament.position).project(e.camera),
    };
  }
  function pressBranch(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    hit.current = {
      branch: onTree(Math.atan2(e.point.x, e.point.z), e.point.y),
    };
  }

  function cancel() {
    gesture.current = null;
    lastTap.current = null;
    pointers.current.clear();
    pinch.current = null;
    setPreview(undefined);
  }

  useEffect(() => {
    const el = canvas.current!;
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const c = controls.current;
      if (!c || !surface.current || pointers.current.size) return;
      const pixels =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1);
      const factor = Math.exp(Math.max(-0.4, Math.min(0.4, pixels * 0.0018)));
      const anchor =
        factor < 1
          ? zoomAnchor(
              location(e),
              el.getBoundingClientRect(),
              c.camera,
              surface.current,
              ornaments,
            )
          : undefined;
      lastTap.current = null;
      c.zoom(factor, anchor);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        cancel();
        onSelect();
      }
    }
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("blur", cancel);
    window.addEventListener("keydown", escape);
    return () => {
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("keydown", escape);
    };
  }, [ornaments, onSelect]);

  function down(e: Event) {
    const pressed = hit.current;
    hit.current = undefined;
    if (!controls.current || (e.button !== 0 && e.button !== 2)) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const point = location(e);
    pointers.current.set(e.pointerId, point);
    controls.current.stop();
    if (pointers.current.size > 1) {
      // A pinch takes priority even when the first finger hit an ornament.
      gesture.current = null;
      lastTap.current = null;
      setPreview(undefined);
      pinch.current = null;
      if (pointers.current.size === 2 && surface.current) {
        const start = touchPair(pointers.current);
        const anchor = zoomAnchor(
          start,
          e.currentTarget.getBoundingClientRect(),
          controls.current.camera,
          surface.current,
          ornaments,
        );
        pinch.current = controls.current.beginPinch(start, anchor);
      }
      return;
    }
    const pan = e.button === 2 || e.shiftKey;
    if (pan || !pressed || !("ornament" in pressed)) lastTap.current = null;
    gesture.current = { start: point, hit: pressed, pan, moving: false };
  }

  function placement(g: Gesture, point: Point, el: HTMLDivElement) {
    if (
      !controls.current ||
      !surface.current ||
      !g.hit ||
      !("ornament" in g.hit)
    )
      return;
    return dragPosition(
      controls.current.camera,
      surface.current,
      g.hit.center,
      point.x - g.start.x,
      point.y - g.start.y,
      el.getBoundingClientRect(),
    );
  }

  function move(e: Event) {
    const c = controls.current;
    const active = pointers.current;
    const previous = active.get(e.pointerId);
    if (!previous || !c) return;
    const point = location(e);
    active.set(e.pointerId, point);
    if (active.size === 2 && pinch.current) {
      pinch.current(touchPair(active));
      return;
    }
    const g = gesture.current;
    if (!g) return;
    if (!g.moving && gap(g.start, point) < 5) return;
    const from = g.moving ? previous : g.start;
    if (g.pan) c.panPixels(point.y - from.y);
    else if (
      g.hit &&
      "ornament" in g.hit &&
      g.hit.ornament.access !== "guest"
    ) {
      const id = g.hit.ornament.id;
      if (!g.moving) onSelect({ id, mode: "move" });
      setPreview({ id, position: placement(g, point, e.currentTarget) });
    } else c.orbit(point.x - from.x, point.y - from.y);
    g.moving = true;
    lastTap.current = null;
  }

  function up(e: Event) {
    if (!pointers.current.delete(e.pointerId)) return;
    pinch.current = null;
    const g = gesture.current;
    gesture.current = null;
    setPreview(undefined);
    if (!g || g.pan) return;
    const point = location(e);
    const moved = g.moving || gap(g.start, point) >= 5;
    if (g.hit && "ornament" in g.hit) {
      const { id, position } = g.hit.ornament;
      if (moved) {
        if (g.hit.ornament.access === "guest") return;
        const drop = placement(g, point, e.currentTarget);
        if (drop) onPlace(id, drop);
        return;
      }
      const tap = lastTap.current;
      if (
        tap?.id === id &&
        e.timeStamp - tap.time < 380 &&
        gap(point, tap.point) < 24
      ) {
        lastTap.current = null;
        controls.current?.focus(position, true);
        onSelect({ id, mode: "inspect" });
      } else {
        lastTap.current = { id, point, time: e.timeStamp };
        onSelect(selected === id ? undefined : { id, mode: "inspect" });
      }
    } else if (!moved) {
      const current = ornaments.find((o) => o.id === selected);
      if (g.hit && current && current.access !== "guest")
        onPlace(current.id, g.hit.branch);
      else onSelect();
    }
  }

  function lost(e: Event) {
    if (pointers.current.has(e.pointerId)) cancel();
  }
  return {
    controls,
    canvas,
    surface,
    preview,
    pressOrnament,
    pressBranch,
    down,
    move,
    up,
    lost,
  };
}
