import { useFrame, useThree } from "@react-three/fiber";
import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import { MathUtils, type Camera } from "three";
import {
  applyView,
  focusView,
  homeView,
  pinchView,
  type TouchPair,
  viewHeight,
  zoomView,
} from "../treeView";
import type { OrnamentData } from "../types";

export const canvasScale = 1.2;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export interface TreeControls {
  camera: Camera;
  stop(): void;
  orbit(dx: number, dy: number): void;
  pan(amount: number): void;
  panPixels(dy: number): void;
  beginPinch(
    start: TouchPair,
    anchor?: OrnamentData["position"],
  ): (pair: TouchPair) => void;
  zoom(factor: number, point?: OrnamentData["position"]): void;
  focus(point: OrnamentData["position"], inspect: boolean): void;
  reset(): void;
}

interface Props {
  ref: Ref<TreeControls>;
  onChange: (angle: number, distance: number) => void;
}

export default function TreeCamera({ ref, onChange }: Props) {
  const { size, camera, invalidate } = useThree();
  const current = useRef({ ...homeView });
  const goal = useRef({ ...homeView });
  const speed = useRef(15);

  useLayoutEffect(() => {
    if ("fov" in camera) {
      // Frame the tree between the controls, with extra canvas below for the rug.
      const height = size.height / canvasScale;
      const halfHeight = Math.max(4.54, (3.1 * height) / size.width);
      camera.setViewOffset(size.width, height, 0, 0, size.width, size.height);
      camera.setFocalLength((camera.getFilmHeight() * 6) / halfHeight);
      applyView(camera, current.current);
      invalidate();
    }
  }, [size, camera, invalidate]);

  useImperativeHandle(ref, () => {
    function move(next: typeof homeView, response = 15) {
      speed.current = response;
      goal.current = next;
      invalidate();
    }
    function pan(amount: number) {
      const v = goal.current;
      move({ ...v, height: viewHeight(v.distance, v.height + amount, true) });
    }
    function unitsPerPixel(distance: number) {
      const depth = distance - 1.55;
      return (2 * depth) / (camera.projectionMatrix.elements[5] * size.height);
    }
    return {
      camera,
      stop() {
        goal.current = { ...current.current };
      },
      orbit(dx, dy) {
        const v = goal.current;
        const scale = (2 * Math.PI) / size.height;
        move({
          ...v,
          angle: v.angle - dx * scale,
          tilt: MathUtils.clamp(v.tilt + dy * scale, 0.03, 0.4),
        });
      },
      pan,
      panPixels(dy) {
        pan(dy * unitsPerPixel(goal.current.distance));
      },
      beginPinch(start, anchor) {
        const view = { ...current.current };
        const scale = unitsPerPixel(view.distance);
        return (pair) => move(pinchView(view, start, pair, scale, anchor));
      },
      zoom(factor, point) {
        move(zoomView(goal.current, factor, point));
      },
      focus(point, inspect) {
        move(focusView(current.current, point, inspect), 8);
      },
      reset() {
        move(
          {
            ...homeView,
            angle:
              Math.round(current.current.angle / (2 * Math.PI)) * 2 * Math.PI,
          },
          9,
        );
      },
    };
  }, [camera, invalidate, size.height]);

  useFrame((_, delta) => {
    const view = current.current,
      next = goal.current;
    let changed = false;
    for (const key of ["angle", "tilt", "distance", "height"] as const) {
      if (view[key] === next[key]) continue;
      changed = true;
      // Cap the first delta after demand rendering has been idle.
      view[key] =
        reducedMotion.matches || Math.abs(next[key] - view[key]) < 0.0001
          ? next[key]
          : MathUtils.damp(
              view[key],
              next[key],
              speed.current,
              Math.min(delta, 0.05),
            );
    }
    if (!changed) return;
    applyView(camera, view);
    onChange(view.angle, view.distance);
    invalidate();
  });
  return null;
}
