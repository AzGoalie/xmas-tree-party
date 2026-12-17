import { useCallback, useRef, useState } from "react";
import {
  Box,
  Check,
  Circle,
  Cone,
  Diamond,
  Eraser,
  Gem,
  Heart,
  Paintbrush,
  Redo2,
  Rotate3D,
  Snowflake,
  Star,
  Trash2,
  Undo2,
  TreePine,
} from "lucide-react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Design, DrawingToolState, OrnamentShape } from "../types";
import Dialog from "./Dialog";
import Ornament from "./Ornament";
import DrawingCanvas, { type DrawingCanvasHandle } from "./DrawingCanvas";
import "./workshop.css";

const shapes = [
  ["sphere", "Bauble", Circle],
  ["box", "Box", Box],
  ["octahedron", "Crystal", Diamond],
  ["cone", "Cone", Cone],
  ["icosphere", "Gem", Gem],
] as const;
const tools = [
  ["brush", "Brush", Paintbrush],
  ["eraser", "Eraser", Eraser],
  ["star", "Star stamp", Star],
  ["heart", "Heart stamp", Heart],
  ["snowflake", "Snowflake stamp", Snowflake],
] as const;
const colors = {
  Ruby: "#d9402b",
  Amber: "#f5ad2d",
  Pine: "#226547",
  Aqua: "#459d90",
  Blue: "#34639c",
  Violet: "#8e5698",
  Rose: "#f3818e",
  White: "#ffffff",
  Ink: "#202e2a",
};
function Swatches({
  label,
  color,
  choose,
}: {
  label: string;
  color: string;
  choose: (value: string) => void;
}) {
  return (
    <div className="swatches" role="group" aria-label={label}>
      {Object.entries(colors).map(([name, hex]) => (
        <button
          key={name}
          aria-label={label + " " + name}
          title={name}
          style={{ background: hex }}
          aria-pressed={color === hex}
          onClick={() => choose(hex)}
        />
      ))}
    </div>
  );
}

interface Props {
  onCancel: () => void;
  onSave: (data: Design) => void;
  initial?: Design;
  saving: boolean;
  error: string;
  offline: boolean;
}

export default function Workshop({
  onCancel,
  onSave,
  offline,
  initial,
  saving,
  error,
}: Props) {
  const [painting, setPainting] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [shape, setShape] = useState<OrnamentShape>(initial?.shape ?? "sphere");
  const [texture, setTexture] = useState<string | null>(
    initial?.textureDataUrl ? null : "",
  );
  const [failed, setFailed] = useState(false);
  const loadFailed = useCallback(() => setFailed(true), []);
  const [name, setName] = useState(initial?.name ?? "");
  const [base, setBase] = useState(initial?.baseColor ?? colors.Ruby);
  const [tool, setTool] = useState<DrawingToolState>({
    color: colors.White,
    mode: "brush",
    brushSize: 12,
  });
  const canvas = useRef<DrawingCanvasHandle>(null);

  function hang() {
    if (texture === null || saving || offline) return;
    onSave({
      shape,
      baseColor: base,
      name: name.trim() || "Holiday " + shapes.find(([s]) => s === shape)![1],
      textureDataUrl: texture,
    });
  }

  return (
    <Dialog
      className="workshop"
      title={initial ? "Edit ornament" : "Ornament workshop"}
      onClose={onCancel}
      dismissOnBackdrop={false}
    >
      <div
        inert={texture === null || saving}
        className={painting ? "bench paint-mode" : "bench design-mode"}
      >
        <div className="design">
          <div className="preview">
            <Canvas
              frameloop="demand"
              camera={{ position: [0, 0.24, 2.95], fov: 36 }}
              dpr={[1, 2]}
            >
              <OrbitControls
                enablePan={false}
                enableZoom={false}
                onStart={() => setRotating(true)}
                onEnd={() => setRotating(false)}
              />
              <hemisphereLight intensity={1.9} groundColor="#aabcdb" />
              <directionalLight position={[3, 4, 4]} intensity={2} />
              <directionalLight
                position={[-3, 2, -2]}
                intensity={2.8}
                color="#ffe6c1"
              />
              <Ornament
                spin="loop"
                paused={rotating}
                shape={shape}
                baseColor={base}
                textureDataUrl={texture ?? initial?.textureDataUrl}
              />
            </Canvas>
            <span>
              <Rotate3D />
              Drag to rotate
            </span>
          </div>
          <div className="mobile-tools">
            <button aria-pressed={!painting} onClick={() => setPainting(false)}>
              Shape & color
            </button>
            <button aria-pressed={painting} onClick={() => setPainting(true)}>
              <Paintbrush />
              Paint
            </button>
          </div>
          <div>
            <span className="label">Shape</span>
            <div className="shapes">
              {shapes.map(([s, label, Icon]) => (
                <button
                  key={s}
                  aria-pressed={shape === s}
                  onClick={() => setShape(s)}
                >
                  <Icon />
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Base color</span>
            <Swatches label="Base" color={base} choose={setBase} />
          </div>
        </div>
        <div className="painting">
          <div>
            <div className="tools">
              {tools.map(([id, label, Icon]) => (
                <button
                  aria-label={label}
                  key={id}
                  title={label}
                  aria-pressed={tool.mode === id}
                  onClick={() => setTool({ ...tool, mode: id })}
                >
                  <Icon />
                </button>
              ))}
              <button
                aria-label="Undo"
                title="Undo"
                onClick={() => canvas.current?.undo()}
              >
                <Undo2 />
              </button>
              <button
                aria-label="Redo"
                title="Redo"
                onClick={() => canvas.current?.redo()}
              >
                <Redo2 />
              </button>
              <button
                aria-label="Clear painting"
                title="Clear painting"
                onClick={() => canvas.current?.clear()}
              >
                <Trash2 />
              </button>
            </div>
            <div className={shape === "box" ? "box-guide" : undefined}>
              <DrawingCanvas
                ref={canvas}
                tool={tool}
                baseColor={base}
                initialPaint={initial?.textureDataUrl}
                onLoadError={loadFailed}
                onPaint={setTexture}
              />
            </div>
            <p>
              {shape === "box"
                ? "The middle square covers the front and back."
                : shape === "cone"
                  ? "Paint along the top edge to color the cone’s tip."
                  : tool.mode === "brush" || tool.mode === "eraser"
                    ? "The left and right edges meet at the back."
                    : "Tap to stamp a " + tool.mode + " on your design."}
            </p>
          </div>
          <div>
            <span className="label">Paint color</span>
            <Swatches
              label="Paint"
              color={tool.mode === "eraser" ? "" : tool.color}
              choose={(color) =>
                setTool({
                  ...tool,
                  color,
                  mode: tool.mode === "eraser" ? "brush" : tool.mode,
                })
              }
            />
          </div>
          <label className="size row">
            Size
            <input
              type="range"
              min={2}
              max={38}
              value={tool.brushSize}
              onChange={(e) =>
                setTool({ ...tool, brushSize: e.target.valueAsNumber })
              }
            />
            <span>{tool.brushSize}</span>
          </label>
        </div>
      </div>
      {(failed || error) && (
        <p role="alert">
          {failed
            ? "Couldn’t open the painting. Close the workshop and try again."
            : error}
        </p>
      )}
      <footer>
        <input
          type="text"
          aria-label="Ornament name"
          value={name}
          disabled={saving}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          placeholder="Name your ornament (optional)"
        />
        <button
          className="primary"
          onClick={hang}
          disabled={offline || texture === null || saving}
        >
          {initial ? <Check /> : <TreePine />}
          {offline
            ? "Reconnecting…"
            : saving
              ? "Saving…"
              : initial
                ? "Save changes"
                : "Hang on tree"}
        </button>
      </footer>
    </Dialog>
  );
}
