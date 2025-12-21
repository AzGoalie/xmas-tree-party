import React, { useRef, useState } from "react";
import type {
  DrawingToolState,
  OrnamentData,
  OrnamentShape,
} from "../types.ts";
import DrawingCanvas, { type DrawingCanvasHandle } from "./DrawingCanvas";
import {
  Check,
  Eraser,
  PaintBucket,
  Palette,
  Tag,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Stage } from "@react-three/drei";
import Ornament from "./Ornament.tsx";

interface WorkshopProps {
  onCancel: () => void;
  onSave: (data: OrnamentData) => void;
}

const SHAPES: { id: OrnamentShape; label: string }[] = [
  { id: "sphere", label: "Classic Bauble" },
  { id: "box", label: "Gift Box" },
  { id: "octahedron", label: "Crystal Drop" },
  { id: "cone", label: "Pine Cone" },
  { id: "icosphere", label: "Star Sphere" },
];

const BRUSH_COLORS = [
  "#ffffff", // White
  "#000000", // Black
  "#dc2626", // Red
  "#16a34a", // Green
  "#ca8a04", // Gold
  "#2563eb", // Blue
  "#9333ea", // Purple
];

const BASE_COLORS = [
  "#dc2626", // Red
  "#16a34a", // Green
  "#ca8a04", // Gold
  "#1e3a8a", // Dark Blue
  "#581c87", // Dark Purple
  "#f3f4f6", // Silver/White
  "#1f2937", // Black/Charcoal
];

const Workshop: React.FC<WorkshopProps> = ({ onCancel, onSave }) => {
  const [shape, setShape] = useState<OrnamentShape>("sphere");
  const [textureUrl, setTextureUrl] = useState<string>("");
  const [name, setName] = useState("My Holiday Ornament");

  const [baseColor, setBaseColor] = useState("#dc2626");

  const [toolState, setToolState] = useState<DrawingToolState>({
    color: "#ffffff",
    brushSize: 5,
    mode: "brush",
  });

  const canvasRef = useRef<DrawingCanvasHandle>(null);

  const handleClear = () => {
    canvasRef.current?.clear();
  };

  const handleUndo = () => {
    canvasRef.current?.undo();
  };

  const handleSave = () => {
    const angle = Math.random() * Math.PI * 2;
    const height = 1 + Math.random() * 4; // Height between 1 and 5
    const radius = 2.5 - height * 0.3; // Taper radius as we go up
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    const newOrnament: OrnamentData = {
      id: crypto.randomUUID(),
      name,
      shape,
      baseColor,
      textureDataUrl: textureUrl,
      position: [x, height, z],
    };

    onSave(newOrnament);
  };

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="rounded-xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col md:flex-row overflow-y-auto md:overflow-hidden border border-gray-800">
        {/* Left Panel */}
        <div className="flex-col p-6 bg-gray-900 md:flex-1 md:flex md:overflow-y-auto min-h-min">
          {/* Header */}
          <div className="flex justify-between items-center mb-6 top-0 z-20  backdrop-blur py-2 -mt-2 md:static md:bg-transparent md:p-0 md:m-0 md:mb-6">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <Palette className="w-6 h-6 text-red-500" />
              Ornament Workshop
            </h2>
            <button
              onClick={onCancel}
              className="p-2 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 flex flex-col gap-6">
            {/* Drawing Area Container */}
            <div className="flex justify-center bg-gray-900 p-4 rounded-xl shadow-sm border border-gray-800">
              <div className="w-full max-w-100">
                <DrawingCanvas
                  ref={canvasRef}
                  toolState={toolState}
                  baseColor={baseColor}
                  onTextureUpdate={setTextureUrl}
                />
              </div>
            </div>

            {/* Tools Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Tool Settings */}
              <div className="space-y-4 p-4 bg-gray-900 rounded-lg border border-gray-800 shadow-sm">
                <h3 className="font-semibold text-gray-300 flex items-center gap-2 text-sm uppercase tracking-wide">
                  <PaintBucket className="w-4 h-4" /> Base Color
                </h3>
                <div className="flex flex-wrap gap-2 mb-4">
                  {BASE_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setBaseColor(c)}
                      className={`w-8 h-8 rounded-full border-2 transition-transform shadow-sm hover:scale-105 ${
                        baseColor === c
                          ? "border-white scale-110 ring-2 ring-offset-2 ring-offset-gray-900 ring-gray-400"
                          : "border-gray-700"
                      }`}
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>

                <div className="border-t border-gray-800 my-2"></div>

                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-semibold text-gray-300 text-sm uppercase tracking-wide">
                    Paint Tools
                  </h3>
                  <div className="flex gap-2 bg-gray-800 p-1 rounded-lg border border-gray-700">
                    <button
                      onClick={() =>
                        setToolState((s) => ({ ...s, mode: "brush" }))
                      }
                      className={`p-1.5 rounded-md transition-all ${
                        toolState.mode === "brush"
                          ? "bg-gray-600 shadow text-white"
                          : "text-gray-400 hover:text-gray-200"
                      }`}
                      title="Brush"
                    >
                      <Palette className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() =>
                        setToolState((s) => ({ ...s, mode: "eraser" }))
                      }
                      className={`p-1.5 rounded-md transition-all ${
                        toolState.mode === "eraser"
                          ? "bg-gray-600 shadow text-white"
                          : "text-gray-400 hover:text-gray-200"
                      }`}
                      title="Eraser"
                    >
                      <Eraser className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {BRUSH_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() =>
                        setToolState((s) => ({ ...s, color: c, mode: "brush" }))
                      }
                      className={`w-8 h-8 rounded-full border-2 transition-transform shadow-sm hover:scale-105 ${
                        toolState.color === c && toolState.mode === "brush"
                          ? "border-white scale-110 ring-2 ring-offset-2 ring-offset-gray-900 ring-gray-400"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
              </div>

              {/* Controls */}
              <div className="space-y-4 p-4 bg-gray-900 rounded-lg border border-gray-800 shadow-sm flex flex-col justify-between">
                <div>
                  <h3 className="font-semibold text-gray-300 mb-3 text-sm uppercase tracking-wide">
                    Brush Size
                  </h3>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-gray-600"></div>
                    <input
                      type="range"
                      min="2"
                      max="40"
                      value={toolState.brushSize}
                      onChange={(e) =>
                        setToolState((s) => ({
                          ...s,
                          brushSize: Number(e.target.value),
                        }))
                      }
                      className="flex-1 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-gray-200"
                    />
                    <div className="w-6 h-6 rounded-full bg-gray-700 border border-gray-600 flex items-center justify-center text-[10px] text-white font-bold">
                      {toolState.brushSize}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 mt-4 md:mt-0">
                  <button
                    onClick={handleUndo}
                    className="flex-1 flex items-center justify-center gap-2 py-3 px-3 text-sm font-medium text-gray-300 bg-gray-800 hover:bg-gray-700 hover:text-white rounded-lg transition-colors border border-gray-700"
                  >
                    <Undo2 className="w-4 h-4" /> Undo
                  </button>
                  <button
                    onClick={handleClear}
                    className="flex-1 flex items-center justify-center gap-2 py-3 px-3 text-sm font-medium text-red-400 bg-red-900/20 hover:bg-red-900/40 rounded-lg transition-colors border border-red-900/30"
                  >
                    <Trash2 className="w-4 h-4" /> Clear
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel (Preview) - Kept mostly same but ensured seamless connection */}
        <div className="w-full md:w-80 bg-gray-900 p-6 flex flex-col border-l border-gray-800 text-white shrink-0">
          <h3 className="text-lg font-semibold mb-4 text-gray-200 flex items-center gap-2">
            <span>3D Preview</span>
            <div className="h-px bg-gray-800 flex-1"></div>
          </h3>

          <div className="h-64 bg-black/40 rounded-xl overflow-hidden mb-6 shadow-inner ring-1 ring-white/10 relative group">
            {textureUrl && (
              <>
                <Canvas
                  shadows
                  camera={{ position: [0, 2, 4], fov: 45 }}
                  dpr={[1, 2]}
                >
                  <OrbitControls enablePan={false} />
                  <Stage
                    environment="night"
                    intensity={0.6}
                    adjustCamera={false}
                  >
                    <mesh position={[0, 0, 0]}>
                      <Ornament
                        shape={shape}
                        baseColor={baseColor}
                        textureDataUrl={textureUrl}
                      />
                    </mesh>
                  </Stage>
                  <ambientLight intensity={0.5} />
                </Canvas>
              </>
            )}
            <div className="absolute bottom-2 right-2 text-[10px] text-gray-400 bg-black/60 px-2 py-0.5 rounded backdrop-blur-sm pointer-events-none opacity-50 group-hover:opacity-100 transition-opacity">
              Live Preview
            </div>
          </div>

          <div className="space-y-6 flex-1 flex flex-col">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">
                Base Shape
              </label>
              <div className="grid grid-cols-3 gap-2">
                {SHAPES.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setShape(s.id)}
                    className={`py-2 px-1 text-xs font-medium rounded-lg border transition-all ${
                      shape === s.id
                        ? "bg-green-600 border-green-500 text-white shadow-lg shadow-green-900/20"
                        : "bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700 hover:text-gray-200"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2 uppercase tracking-wide">
                Ornament Name
              </label>
              <div className="relative group">
                <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-green-500 transition-colors" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={30}
                  className="w-full pl-9 pr-3 py-3 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-transparent placeholder-gray-600 transition-all"
                  placeholder="e.g. Grandma's Bauble"
                />
              </div>
            </div>

            <div className="flex-1 md:min-h-8"></div>

            <button
              onClick={handleSave}
              className="w-full py-4 bg-green-600 hover:bg-green-500 text-white rounded-xl font-bold text-lg shadow-lg shadow-green-900/50 flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] hover:shadow-green-900/70 active:scale-[0.98]"
            >
              <Check className="w-6 h-6" />
              Finish
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Workshop;
