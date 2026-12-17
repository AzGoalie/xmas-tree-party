import { useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";

const tau = 2 * Math.PI;
const { sin, cos } = Math;
const rugUrl = import.meta.env.BASE_URL + "rug.svg";
useTexture.preload(rugUrl);

// Narrow the last few tiers into the socket beneath the star.
function branchRadius(y: number) {
  return 2.1 - y * 0.442 - 0.085 * THREE.MathUtils.smoothstep(y, 3.4, 4.45);
}

// Batch the faceted sprays into one mesh. Each bough fans out from the trunk
// with shorter tips on either side and lighter color at the outer edges.
function foliage() {
  const points: number[] = [],
    colors: number[] = [];
  const palette = ["#0b523e", "#147054", "#0e634c", "#228259", "#176748"].map(
    (c) => new THREE.Color(c),
  );
  let seed = 211;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let height = -1.12;
  for (let layer = 0; height < 4.36; layer++) {
    const radius = branchRadius(height);
    const scale = Math.min(1, radius / 0.9);
    const count = Math.round(9 + radius * 9);
    for (let i = 0; i < count; i++) {
      const angle = tau * (i / count + layer * 0.381);
      const length = radius * (0.93 + 0.1 * random());
      const y = height + random() * 0.17 * scale;
      const lift = Math.min(0.87, length * 0.83, 4.48 - y);
      const point = (r: number, w: number, h: number) => [
        sin(angle) * r + cos(angle) * w,
        y + h,
        cos(angle) * r - sin(angle) * w,
      ];
      const width = Math.min(0.4, length * 0.42);
      for (let j = -3; j <= 3; j++) {
        const t = j / 3;
        const color = palette[Math.floor(random() * palette.length)];
        const end = length - Math.abs(t) * width * 0.75;
        const root = point(end * 0.31, 0, lift);
        const tip = point(
          end,
          width * t,
          scale * (0.16 * Math.abs(t) - random() * 0.07),
        );
        const peak = point(
          end * 0.78,
          width * t * 0.74,
          lift * 0.44 + random() * 0.08 * scale,
        );
        for (const s of [-1, 1]) {
          const side = point(
            end * 0.72,
            width * (t * 0.77 + s * 0.32),
            lift * 0.21,
          );
          points.push(...root, ...side, ...peak, ...peak, ...side, ...tip);
          for (const f of [0.25, 0.45, 0.95, 0.95, 0.45, 1.35]) {
            colors.push(color.r * f, color.g * f, color.b * f);
          }
        }
      }
    }
    // Keep the shorter boughs overlapping as the tree tapers.
    height += Math.min(0.295, radius * 0.45);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function star() {
  const vertices: number[] = [],
    colors: number[] = [];
  const outline = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 0.53 : 0.24;
    return [sin((i * tau) / 10) * r, cos((i * tau) / 10) * r, 0];
  });
  outline.forEach((v, i) => {
    // Both raised centers meet at the same rim, with outward-facing triangles.
    const next = outline[(i + 1) % outline.length];
    vertices.push(0, 0, 0.18, ...next, ...v, 0, 0, -0.18, ...v, ...next);
    for (const facet of [i, i + 1]) {
      const color = new THREE.Color(facet % 2 ? "#eb9025" : "#ffce42");
      colors.push(1, 0.61, 0.035, ...color.toArray(), ...color.toArray());
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function fairyLights() {
  const path: THREE.Vector3[] = [];
  const bulbs: number[] = [];
  // Start half a turn behind the star, tucked into the upper branches.
  for (let i = -60; i <= 720; i++) {
    const a = (i / 720) * tau * 6;
    const level = 3.97 - (i / 720) * (i < 0 ? 2.4 : 4.95);
    const crown = THREE.MathUtils.smoothstep(level, 2.65, 4);
    const y = level + (0.11 - 0.06 * crown) * cos(5 * a);
    const r =
      (branchRadius(y) - 0.01 + 0.06 * crown) *
      THREE.MathUtils.smoothstep(i, -60, -44);
    const p = new THREE.Vector3(sin(a) * r, y, cos(a) * r);
    path.push(p);
    const spacing = i < 0 ? 15 : i < 220 ? 10 : 6;
    if (i > -60 && i % spacing === 0) bulbs.push(...p.toArray());
  }
  const points = new THREE.BufferGeometry();
  points.setAttribute("position", new THREE.Float32BufferAttribute(bulbs, 3));
  return { points, wire: new THREE.CatmullRomCurve3(path) };
}

function Present({
  x,
  z,
  size,
  color,
}: {
  x: number;
  z: number;
  size: number;
  color: string;
}) {
  return (
    <group
      position={[x, -2 + size * 0.45, z]}
      scale={size}
      rotation-y={x * 0.26}
    >
      <mesh>
        <boxGeometry args={[1, 0.9, 1]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {[0, Math.PI / 2].map((a) => (
        <group rotation-y={a} key={a}>
          <mesh>
            <boxGeometry args={[0.15, 0.92, 1.01]} />
            <meshStandardMaterial color="#ffde94" />
          </mesh>
          <mesh
            position={[0.14, 0.55, 0]}
            rotation-z={0.4}
            scale={[1.8, 0.8, 1]}
          >
            <torusGeometry args={[0.095, 0.033, 6, 18]} />
            <meshStandardMaterial color="#ffcc56" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function configureRug(texture: THREE.Texture) {
  // Preserve the woven border at the shallow viewing angle of the floor.
  texture.anisotropy = 8;
  texture.needsUpdate = true;
}

export function ChristmasTree({ onFirstFrame }: { onFirstFrame?: () => void }) {
  const rug = useTexture(rugUrl, configureRug);
  const branches = useMemo(() => foliage(), []);
  const topper = useMemo(() => star(), []);
  const { wire, points } = useMemo(() => fairyLights(), []);
  const shadow = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.95, "#ffffff00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, []);
  return (
    <>
      <mesh position-y={-2.035} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[6.88, 6.88]} />
        <meshBasicMaterial map={rug} transparent depthWrite={false} />
      </mesh>
      <mesh
        position-y={-2.025}
        rotation-x={-Math.PI / 2}
        renderOrder={1}
        scale={[6.3, 6.3, 1]}
      >
        <planeGeometry />
        <meshBasicMaterial
          map={shadow}
          color="#694023"
          opacity={0.68}
          transparent
          depthWrite={false}
        />
      </mesh>
      <mesh position-y={-1.63}>
        <cylinderGeometry args={[0.77, 0.6, 0.78, 20]} />
        <meshStandardMaterial color="#aa422c" />
      </mesh>
      <mesh position-y={-1.27}>
        <cylinderGeometry args={[0.81, 0.8, 0.16, 20]} />
        <meshStandardMaterial color="#da5037" />
      </mesh>
      <mesh position-y={-1.5}>
        <cylinderGeometry args={[0.33, 0.46, 1.12, 12]} />
        <meshStandardMaterial color="#70311c" />
      </mesh>
      <mesh position-y={1.78}>
        <coneGeometry args={[1.72, 5.45, 32]} />
        <meshBasicMaterial color="#073428" />
      </mesh>
      <mesh geometry={branches} onAfterRender={onFirstFrame}>
        <meshBasicMaterial vertexColors side={THREE.DoubleSide} />
      </mesh>
      <mesh>
        <tubeGeometry args={[wire, 720, 0.012, 5, false]} />
        <meshBasicMaterial color="#d09130" />
      </mesh>
      <points geometry={points}>
        <pointsMaterial
          map={shadow}
          alphaTest={0.5}
          color="#ffcc47"
          size={0.43}
        />
      </points>
      <mesh position-y={4.49}>
        <cylinderGeometry args={[0.045, 0.08, 0.18, 10]} />
        <meshStandardMaterial color="#eaa133" flatShading />
      </mesh>
      <mesh geometry={topper} position={[0, 4.76, 0]}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <Present x={-1.36} z={0.92} size={0.86} color="#df4325" />
      <Present x={-0.77} z={1.46} size={0.52} color="#417e5f" />
      <Present x={1.21} z={1.48} size={0.72} color="#548b74" />
      <Present x={1.8} z={1.32} size={0.47} color="#f4ae23" />
      <Present x={0.65} z={1.78} size={0.49} color="#dc4025" />
    </>
  );
}
