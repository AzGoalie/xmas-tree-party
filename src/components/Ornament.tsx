import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { createOrnamentGeometry } from "../ornamentGeometry";
import type { OrnamentData, OrnamentShape } from "../types";

interface OrnamentProps {
  shape: OrnamentShape;
  baseColor: string;
  textureDataUrl?: string;
  textureVersion?: OrnamentData["textureVersion"];
  hovered?: boolean;
  selected?: boolean;
  spin?: "hover" | "select" | "loop";
  paused?: boolean;
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const turnSeconds = 6;
const previewSeconds = 10;

const heights = {
  sphere: 0.57,
  box: 0.5,
  cone: 0.6,
  octahedron: 0.66,
  icosphere: 0.6,
};

export default function Ornament({
  shape,
  baseColor,
  textureDataUrl,
  textureVersion = 2,
  hovered,
  selected,
  spin,
  paused = false,
}: OrnamentProps) {
  const invalidate = useThree((s) => s.invalidate);
  const model = useRef<THREE.Group>(null);
  const elapsed = useRef<number | null>(null);
  const autoSpin = spin === "loop";

  useLayoutEffect(() => {
    if (!spin) {
      // End the old turn before the next ornament can start its own.
      if (elapsed.current !== null && model.current) {
        elapsed.current = null;
        model.current.rotation.y = 0;
        invalidate();
      }
      return;
    }
    if (paused) return;
    // Demand rendering needs a first frame to start or resume a turn.
    if (autoSpin || elapsed.current !== null) {
      invalidate();
      return;
    }
    if (reducedMotion.matches) return;
    const start = () => {
      elapsed.current = 0;
      invalidate();
    };
    if (spin === "select") return start();
    const timer = window.setTimeout(start, 250);
    return () => window.clearTimeout(timer);
  }, [spin, autoSpin, paused, invalidate]);

  useEffect(() => {
    if (!autoSpin) return;
    const refresh = () => invalidate();
    reducedMotion.addEventListener("change", refresh);
    return () => reducedMotion.removeEventListener("change", refresh);
  }, [autoSpin, invalidate]);

  useFrame((_, delta) => {
    const group = model.current;
    if (!group || !spin || paused || (!autoSpin && elapsed.current === null))
      return;
    if (reducedMotion.matches) {
      elapsed.current = null;
      group.rotation.y = 0;
      return;
    }
    // The first frame after an idle canvas can include all of its idle time.
    const dt = Math.min(delta, 0.05);
    if (autoSpin) {
      group.rotation.y =
        (group.rotation.y + (dt * 2 * Math.PI) / previewSeconds) %
        (2 * Math.PI);
    } else {
      elapsed.current = (elapsed.current ?? 0) + dt;
      const progress = elapsed.current / turnSeconds;
      if (progress >= 1) {
        group.rotation.y = 0;
        elapsed.current = null;
        return;
      }
      group.rotation.y =
        2 * Math.PI * THREE.MathUtils.smoothstep(progress, 0, 1);
    }
    invalidate();
  });

  const texture = useMemo(() => {
    if (!textureDataUrl) return null;
    const layer = document.createElement("canvas");
    // Wait for the image dimensions before the first GPU upload.
    const map = new THREE.Texture(layer);
    const image = new Image();
    image.onload = () => {
      // Composite at display time so reopening a design preserves the paint
      // independently of the base. Older opaque textures still render as-is.
      layer.width = image.width;
      layer.height = image.height;
      const ctx = layer.getContext("2d")!;
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, layer.width, layer.height);
      ctx.drawImage(image, 0, 0);
      map.needsUpdate = true;
      invalidate();
    };
    image.src = textureDataUrl;
    map.colorSpace = THREE.SRGBColorSpace;
    if (textureVersion === 2) map.wrapS = THREE.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  }, [textureDataUrl, textureVersion, baseColor, invalidate]);
  const geometry = useMemo(
    () => createOrnamentGeometry(shape, textureVersion),
    [shape, textureVersion],
  );
  const hasCaps = geometry.groups.length > 0;
  useEffect(() => () => texture?.dispose(), [texture]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group ref={model}>
      <mesh key={shape} geometry={geometry}>
        <meshStandardMaterial
          attach={hasCaps ? "material-0" : "material"}
          key={texture ? "paint" : "plain"}
          color={texture ? "white" : baseColor}
          map={texture}
          roughness={0.24}
          metalness={0.13}
        />
        {hasCaps && (
          <meshStandardMaterial
            attach="material-1"
            color={baseColor}
            roughness={0.24}
            metalness={0.13}
          />
        )}
      </mesh>
      <group position-y={heights[shape]}>
        <mesh position-y={0.04}>
          <cylinderGeometry args={[0.117, 0.147, 0.14, 16]} />
          <meshStandardMaterial
            color="#ffbc35"
            metalness={0.35}
            roughness={0.25}
            flatShading
          />
        </mesh>
        <mesh position-y={0.175}>
          <torusGeometry args={[0.084, 0.019, 10, 28]} />
          <meshStandardMaterial color="#ffc64d" metalness={0.35} />
        </mesh>
      </group>
      {(selected || hovered) && (
        <mesh geometry={geometry} scale={1.09}>
          <meshBasicMaterial
            color={selected ? "#ffe098" : "#ffffff"}
            side={THREE.BackSide}
          />
        </mesh>
      )}
    </group>
  );
}
