import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh } from "three";
import { ContactShadows } from "@react-three/drei";

// Component for the tree trunk
const Trunk = () => {
  return (
    <mesh position={[0, 0.5, 0]}>
      <cylinderGeometry args={[0.4, 0.6, 2, 32]} />
      <meshStandardMaterial color="#5c4033" />
    </mesh>
  );
};

// Component for a single layer of the tree foliage
interface TreeLayerProps {
  position: [number, number, number];
  scale: [number, number, number];
  color: string;
}
const TreeLayer = ({ position, scale, color }: TreeLayerProps) => {
  return (
    <mesh position={position} scale={scale}>
      <coneGeometry args={[1.5, 2, 8]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
};

const Star = ({ position }: { position: [number, number, number] }) => {
  const meshRef = useRef<Mesh>(null);

  // Rotate the star
  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.5;
    }
  });

  return (
    <mesh ref={meshRef} position={position}>
      <octahedronGeometry args={[0.3, 0]} />
      <meshStandardMaterial
        color="yellow"
        emissive="yellow"
        emissiveIntensity={0.5}
        metalness={0.8}
        roughness={0.2}
      />
    </mesh>
  );
};

export const ChristmasTree = () => {
  return (
    <group position={[0, -2, 0]}>
      <Trunk />

      <TreeLayer position={[0, 2, 0]} scale={[1.5, 1, 1.5]} color="#0f5f13" />
      <TreeLayer position={[0, 3.5, 0]} scale={[1.2, 1, 1.2]} color="#147d19" />
      <TreeLayer position={[0, 4.8, 0]} scale={[0.9, 1, 0.9]} color="#1a9c20" />

      <Star position={[0, 6, 0]} />

      <ContactShadows
        opacity={1}
        scale={20}
        blur={5}
        far={10}
        resolution={256}
        color="#000000"
        frames={1}
      />
    </group>
  );
};
