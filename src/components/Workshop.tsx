import { type ComponentRef, useCallback, useRef, useState } from "react";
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
  RotateCcw,
  Snowflake,
  Star,
  Trash2,
  Undo2,
  TreePine,
} from "lucide-react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Design, DrawingToolState, OrnamentShape } from "../types";
import type { StripePattern } from "../stripes";
import { ornamentSize } from "../ownership";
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
// Freehand tools drag a stroke. Stamps place one shape per tap.
const freehand = [
  ["brush", "Brush", Paintbrush],
  ["eraser", "Eraser", Eraser],
] as const;
const stamps = [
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

function StripeIcon({
  direction = 1,
}: {
  direction?: StripePattern["direction"];
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    >
      <path
        d="M4 6h16M2 12h20M4 18h16"
        transform={`rotate(${direction * 40} 12 12)`}
      />
    </svg>
  );
}

function StripeControls({
  pattern,
  change,
}: {
  pattern: StripePattern;
  change: (pattern: StripePattern) => void;
}) {
  return (
    <div className="stripe-controls">
      <div className="row">
        <span>Direction</span>
        <div className="directions" role="group" aria-label="Stripe direction">
          {(
            [
              [-1, "Rising spiral"],
              [0, "Horizontal bands"],
              [1, "Falling spiral"],
            ] as const
          ).map(([direction, label]) => (
            <button
              key={direction}
              className="tip"
              aria-label={label}
              data-tip={label}
              aria-pressed={pattern.direction === direction}
              onClick={() => change({ ...pattern, direction })}
            >
              <StripeIcon direction={direction} />
            </button>
          ))}
        </div>
      </div>
      <div className="stripe-sliders">
        <Slider
          label="Spacing"
          name="Stripe spacing"
          display={pattern.spacing + " px"}
          valueText={pattern.spacing + " pixels"}
          min={16}
          max={128}
          step={4}
          value={pattern.spacing}
          change={(spacing) => change({ ...pattern, spacing })}
        />
        <Slider
          label="Thickness"
          name="Stripe thickness"
          display={pattern.thickness + "%"}
          valueText={pattern.thickness + "% of spacing"}
          min={5}
          max={90}
          value={pattern.thickness}
          change={(thickness) => change({ ...pattern, thickness })}
        />
      </div>
    </div>
  );
}

// Every slider shares one layout: name and value above a full-width track.
function Slider({
  label,
  name = label,
  display,
  valueText = display,
  min,
  max,
  step = 1,
  value,
  change,
  className = "",
}: {
  label: string;
  name?: string;
  display: string;
  valueText?: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  change: (value: number) => void;
  className?: string;
}) {
  return (
    <label className={"slider " + className}>
      <span className="row">
        {label}
        <span className="value">{display}</span>
      </span>
      <input
        type="range"
        aria-label={name}
        aria-valuetext={valueText}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(e.target.valueAsNumber)}
      />
    </label>
  );
}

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
          className="tip"
          data-tip={name}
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
  const [size, setSize] = useState(initial?.size ?? ornamentSize.standard);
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
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null);
  const [stripePreview, setStripePreview] = useState<string | null>(null);
  const striping = stripePreview !== null;
  const visibleTexture = stripePreview ?? texture;
  const [pattern, setPattern] = useState<StripePattern>({
    color: colors.White,
    spacing: 64,
    thickness: 36,
    direction: 1,
  });

  function startStripes() {
    const contrast = base === colors.White ? colors.Ruby : colors.White;
    setPattern({
      ...pattern,
      color: tool.color === base ? contrast : tool.color,
    });
    setStripePreview(texture);
  }

  function applyStripes() {
    canvas.current?.applyStripes();
    setTexture(stripePreview);
    setStripePreview(null);
  }

  function hang() {
    if (visibleTexture === null || saving || offline) return;
    onSave({
      shape,
      size,
      baseColor: base,
      name: name.trim() || "Holiday " + shapes.find(([s]) => s === shape)![1],
      textureDataUrl: visibleTexture,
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
          <div className="preview-bar toolbar" role="group" aria-label="Shape">
            {shapes.map(([s, label, Icon]) => (
              <button
                key={s}
                className="tip"
                data-tip={label}
                aria-label={label}
                aria-pressed={shape === s}
                onClick={() => setShape(s)}
              >
                <Icon />
                <span>{label}</span>
              </button>
            ))}
            <button
              className="tip reset-view"
              data-tip="Reset view"
              aria-label="Reset view"
              onClick={() => orbit.current?.reset()}
            >
              <RotateCcw />
            </button>
          </div>
          <div className="preview">
            <Canvas
              frameloop="demand"
              camera={{ position: [0, 0.24, 2.95], fov: 36 }}
              dpr={[1, 2]}
            >
              <OrbitControls
                ref={orbit}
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
              {/* Leave room for the largest size, hanger included. */}
              <group scale={0.74 * size} position-y={-0.08}>
                <Ornament
                  spin="loop"
                  paused={rotating}
                  shape={shape}
                  baseColor={base}
                  textureDataUrl={visibleTexture ?? initial?.textureDataUrl}
                />
              </group>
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
          <div className="ornament-color">
            <span className="label">Ornament color</span>
            <Swatches label="Ornament" color={base} choose={setBase} />
          </div>
          <Slider
            className="ornament-size"
            label="Size"
            name="Ornament size"
            display={Math.round(size * 100) + "%"}
            valueText={Math.round(size * 100) + "% of standard size"}
            min={ornamentSize.min}
            max={ornamentSize.max}
            step={0.05}
            value={size}
            change={setSize}
          />
        </div>
        <div className="painting">
          {striping ? (
            <div className="stripe-actions toolbar">
              <span>
                <StripeIcon /> Stripes
              </span>
              <button onClick={() => setStripePreview(null)}>Cancel</button>
              <button className="apply-stripes" onClick={applyStripes}>
                <Check /> Apply stripes
              </button>
            </div>
          ) : (
            <div className="tools toolbar" role="toolbar" aria-label="Painting">
              {freehand.map(([id, label, Icon]) => (
                <button
                  key={id}
                  className="tip"
                  data-tip={label}
                  aria-label={label}
                  aria-pressed={tool.mode === id}
                  onClick={() => setTool({ ...tool, mode: id })}
                >
                  <Icon />
                </button>
              ))}
              <span className="divider" />
              {stamps.map(([id, label, Icon]) => (
                <button
                  key={id}
                  className="tip"
                  data-tip={label + " · tap to place"}
                  aria-label={label}
                  aria-pressed={tool.mode === id}
                  onClick={() => setTool({ ...tool, mode: id })}
                >
                  <Icon />
                </button>
              ))}
              <button
                className="tip"
                data-tip="Stripe pattern"
                aria-label="Stripe pattern"
                onClick={startStripes}
              >
                <StripeIcon />
              </button>
              <span className="divider history" />
              <button
                className="tip"
                data-tip="Undo"
                aria-label="Undo"
                onClick={() => canvas.current?.undo()}
              >
                <Undo2 />
              </button>
              <button
                className="tip"
                data-tip="Redo"
                aria-label="Redo"
                onClick={() => canvas.current?.redo()}
              >
                <Redo2 />
              </button>
              <button
                className="tip danger"
                data-tip="Clear painting · Undo brings it back"
                aria-label="Clear painting"
                onClick={() => canvas.current?.clear()}
              >
                <Trash2 />
              </button>
            </div>
          )}
          <div
            className={
              shape === "box" ? "canvas-wrap box-guide" : "canvas-wrap"
            }
          >
            <DrawingCanvas
              ref={canvas}
              tool={tool}
              stripes={striping ? pattern : undefined}
              baseColor={base}
              initialPaint={initial?.textureDataUrl}
              onLoadError={loadFailed}
              onPaint={setTexture}
              onPreview={setStripePreview}
            />
          </div>
          {!striping && (
            <p className="canvas-tip">
              {shape === "box"
                ? "The middle square covers the front and back."
                : shape === "cone"
                  ? "Paint along the top edge to color the cone’s tip."
                  : tool.mode === "brush" || tool.mode === "eraser"
                    ? "The left and right edges meet at the back."
                    : "Tap to stamp a " + tool.mode + " on your design."}
            </p>
          )}
          <div className="paint-color">
            <span className="label">
              {striping ? "Stripe color" : "Paint color"}
            </span>
            <Swatches
              label={striping ? "Stripe" : "Paint"}
              color={
                striping
                  ? pattern.color
                  : tool.mode === "eraser"
                    ? ""
                    : tool.color
              }
              choose={(color) => {
                if (striping) return setPattern({ ...pattern, color });
                setTool({
                  ...tool,
                  color,
                  mode: tool.mode === "eraser" ? "brush" : tool.mode,
                });
              }}
            />
          </div>
          <div className="paint-settings">
            {striping ? (
              <StripeControls pattern={pattern} change={setPattern} />
            ) : (
              <Slider
                label="Brush size"
                display={tool.brushSize + " px"}
                valueText={tool.brushSize + " pixels"}
                min={2}
                max={38}
                value={tool.brushSize}
                change={(brushSize) => setTool({ ...tool, brushSize })}
              />
            )}
          </div>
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
        <div className="footer-actions">
          <button className="secondary" onClick={onCancel}>
            Cancel
          </button>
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
        </div>
      </footer>
    </Dialog>
  );
}
