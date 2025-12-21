import { Canvas } from "@react-three/fiber";
import {
  Environment,
  Html,
  OrbitControls,
  Sparkles,
  Stars,
  TransformControls,
} from "@react-three/drei";
import { ChristmasTree } from "./components/Tree.tsx";
import type { OrnamentData } from "./types.ts";
import Ornament from "./components/Ornament.tsx";
import { useRef, useState } from "react";
import * as THREE from "three";
import { Move } from "lucide-react";

interface TreeSceneProps {
  ornaments: OrnamentData[];
  onUpdateOrnamentPosition: (
    id: string,
    position: [number, number, number],
  ) => void;
}

export default function TreeScene({
  ornaments,
  onUpdateOrnamentPosition,
}: TreeSceneProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handlePointerMissed = () => {
    setSelectedId(null);
  };

  return (
    <div className="relative w-full h-screen bg-slate-900 overflow-hidden text-sans">
      {selectedId && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur text-white px-4 py-2 rounded-full text-sm pointer-events-none z-10 flex items-center gap-2">
          <Move size={16} />
          Dragging enabled along axes
        </div>
      )}

      <Canvas
        shadows
        camera={{ position: [0, 5, 12], fov: 45 }}
        onPointerMissed={handlePointerMissed}
      >
        <OrbitControls
          makeDefault
          minPolarAngle={0}
          maxPolarAngle={Math.PI / 2 - 0.1}
          maxDistance={25}
          minDistance={4}
        />

        <Environment preset="night" blur={0.8} />
        <ambientLight intensity={0.4} color="#b0c4de" />
        <hemisphereLight
          intensity={0.5}
          color="#dbeafe"
          groundColor="#1e293b"
        />
        <color attach="background" args={["#0f172a"]} />
        <fog attach="fog" args={["#0f172a", 20, 60]} />

        <Stars
          radius={100}
          depth={50}
          count={5000}
          factor={4}
          saturation={0}
          fade
          speed={0.5}
        />
        <Sparkles
          count={300}
          scale={[20, 20, 20]}
          size={6}
          speed={0.3}
          opacity={0.7}
          color="#ffffff"
          position={[0, 5, 0]}
        />

        <ChristmasTree />

        <group>
          {ornaments.map((ornament) => (
            <InteractiveOrnament
              key={ornament.id}
              data={ornament}
              isSelected={selectedId === ornament.id}
              onSelect={() => setSelectedId(ornament.id)}
              onMoveEnd={(pos) => onUpdateOrnamentPosition(ornament.id, pos)}
            />
          ))}
        </group>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.01, 0]}>
          <circleGeometry args={[50, 64]} />
          <meshStandardMaterial color="#e2e8f0" roughness={1} metalness={0} />
        </mesh>
      </Canvas>
    </div>
  );
}

const InteractiveOrnament = ({
  data,
  isSelected,
  onSelect,
  onMoveEnd,
}: {
  data: OrnamentData;
  isSelected: boolean;
  onSelect: () => void;
  onMoveEnd: (pos: [number, number, number]) => void;
}) => {
  const meshRef = useRef<THREE.Object3D>(null!);
  const [hovered, setHovered] = useState(false);

  // When drag ends, update global state
  const handleTransformEnd = () => {
    if (meshRef.current) {
      const { x, y, z } = meshRef.current.position;
      onMoveEnd([x, y, z]);
    }
  };

  return (
    <>
      {isSelected && (
        <TransformControls
          object={meshRef}
          mode="translate"
          onMouseUp={handleTransformEnd} // Only update state on release
        />
      )}

      <group
        ref={meshRef}
        position={data.position}
        scale={0.25} // Scale down to fit tree
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "auto";
        }}
      >
        <Ornament
          shape={data.shape}
          baseColor={data.baseColor}
          textureDataUrl={data.textureDataUrl}
          hovered={hovered}
          selected={isSelected}
        />

        {/* Tooltip on Hover */}
        {hovered && !isSelected && (
          <Html position={[0, 2, 0]} center>
            <div className="bg-black/40 backdrop-blur-md p-4 rounded-xl border border-white/10 text-white pointer-events-auto shadow-xl text-xs font-bold whitespace-nowrap">
              {data.name}
            </div>
          </Html>
        )}
      </group>
    </>
  );
};
