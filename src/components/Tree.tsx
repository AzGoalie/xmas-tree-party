import { ContactShadows } from "@react-three/drei";

const Trunk = () => {
  return (
    <mesh position={[0, 0.5, 0]}>
      <cylinderGeometry args={[0.4, 0.6, 2, 32]} />
      <meshStandardMaterial color="#5c4033" />
    </mesh>
  );
};

export const ChristmasTree = () => {
  return (
    <group position={[0, -2, 0]}>
      <Trunk />

      <mesh position={[0, 2.5, 0]}>
        <coneGeometry args={[2.5, 3, 16]} />
        <meshStandardMaterial color="#1a472a" roughness={0.8} />
      </mesh>

      <mesh position={[0, 4, 0]}>
        <coneGeometry args={[2, 2.5, 16]} />
        <meshStandardMaterial color="#1a472a" roughness={0.8} />
      </mesh>

      <mesh position={[0, 5.5, 0]}>
        <coneGeometry args={[1.2, 2, 16]} />
        <meshStandardMaterial color="#1a472a" roughness={0.8} />
      </mesh>

      <mesh position={[0, 6.6, 0]} rotation={[0, 0, Math.PI / 5]}>
        <dodecahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial
          color="#FFD700"
          emissive="#FFD700"
          emissiveIntensity={0.5}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>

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
