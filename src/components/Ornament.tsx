import React, { type FC, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrnamentShape } from "../types.ts";
import { useFrame } from "@react-three/fiber";

interface OrnamentProps {
  shape: OrnamentShape;
  baseColor: string;
  textureDataUrl?: string;
  hovered?: boolean;
  selected?: boolean;
}

const OrnamentCap: React.FC<{ yOffset: number }> = ({ yOffset }) => (
  <group position={[0, yOffset, 0]}>
    <mesh position={[0, 0.05, 0]}>
      <cylinderGeometry args={[0.15, 0.15, 0.15, 32, 1, true]} />
      <meshStandardMaterial color="#FFD700" metalness={0.9} roughness={0.1} />
    </mesh>
    <mesh position={[0, 0.05, 0]}>
      <cylinderGeometry args={[0.15, 0.15, 0.15, 32]} />
      <meshStandardMaterial color="#FFD700" metalness={0.9} roughness={0.1} />
    </mesh>
    <mesh position={[0, 0.15, 0]} rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[0.08, 0.02, 16, 32]} />
      <meshStandardMaterial color="#FFD700" metalness={0.9} roughness={0.1} />
    </mesh>
  </group>
);

const Ornament: FC<OrnamentProps> = ({
  shape,
  baseColor,
  textureDataUrl,
  hovered,
  selected,
}) => {
  const geometry = useMemo(() => {
    switch (shape) {
      case "box":
        return new THREE.BoxGeometry(1, 1, 1);
      case "octahedron":
        return new THREE.OctahedronGeometry(0.7);
      case "cone":
        return new THREE.ConeGeometry(0.5, 1.2, 32);
      case "icosphere":
        return new THREE.IcosahedronGeometry(0.6, 0);
      case "sphere":
      default:
        return new THREE.SphereGeometry(0.6, 32, 32);
    }
  }, [shape]);

  const capOffset = useMemo(() => {
    switch (shape) {
      case "box":
        return 0.5;
      case "octahedron":
        return 0.65;
      case "cone":
        return 0.6;
      case "icosphere":
        return 0.55;
      case "sphere":
      default:
        return 0.55;
    }
  }, [shape]);

  const meshRef = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.005;
    }
  });

  const texture = useMemo(() => {
    if (!textureDataUrl) return null;
    const tex = new THREE.TextureLoader().load(textureDataUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [textureDataUrl]);

  return (
    <group ref={meshRef}>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          color={texture ? "#ffffff" : baseColor}
          map={texture}
          roughness={0.3}
          metalness={0.1}
        />
      </mesh>

      <OrnamentCap yOffset={capOffset} />

      {(selected || hovered) && (
        <mesh geometry={geometry}>
          <meshBasicMaterial
            color={selected ? "#00ff00" : "#ffffff"}
            transparent
            opacity={0.2}
            side={THREE.BackSide}
            depthWrite={false}
          />
          <primitive
            object={geometry.clone()}
            scale={[1.1, 1.1, 1.1]}
            attach="geometry"
          />
        </mesh>
      )}
    </group>
  );
};

export default Ornament;
