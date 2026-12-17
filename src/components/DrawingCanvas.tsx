import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type PointerEvent,
  type Ref,
} from "react";
import type { DrawingToolState } from "../types";
import { stripeBands, type StripePattern } from "../stripes";

interface Props {
  tool: DrawingToolState;
  stripes?: StripePattern;
  baseColor: string;
  initialPaint?: string;
  onPaint: (texture: string) => void;
  onPreview: (texture: string) => void;
  onLoadError: () => void;
  ref: Ref<DrawingCanvasHandle>;
}
export interface DrawingCanvasHandle {
  applyStripes: () => void;
  clear: () => void;
  undo: () => void;
  redo: () => void;
}

const width = 512,
  height = 256;

function paintLayer(canvas: HTMLCanvasElement) {
  const png = canvas.toDataURL();
  return png.length < 110000 ? png : canvas.toDataURL("image/webp", 0.85);
}

function stamp(
  ctx: CanvasRenderingContext2D,
  tool: DrawingToolState,
  x: number,
  y: number,
) {
  ctx.save();
  ctx.translate(x, y);
  const size = 14 + tool.brushSize * 1.5;
  ctx.scale(size, size);
  ctx.fillStyle = ctx.strokeStyle = tool.color;
  ctx.beginPath();
  if (tool.mode === "star") {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 0.44 : 1;
      ctx.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
    ctx.fill();
  } else if (tool.mode === "heart") {
    ctx.moveTo(0, 0.85);
    ctx.bezierCurveTo(-2, -0.55, -0.48, -1.25, 0, -0.5);
    ctx.bezierCurveTo(0.48, -1.25, 2, -0.55, 0, 0.85);
    ctx.fill();
  } else {
    ctx.lineWidth = 0.105;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 1);
      ctx.moveTo(-0.24, 0.76);
      ctx.lineTo(0, 0.54);
      ctx.lineTo(0.24, 0.76);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export default function DrawingCanvas({
  ref,
  tool,
  stripes,
  baseColor,
  initialPaint,
  onPaint,
  onPreview,
  onLoadError,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const undo = useRef<ImageData[]>([]);
  const redo = useRef<ImageData[]>([]);
  const context = () =>
    canvas.current!.getContext("2d", { willReadFrequently: true })!;
  const snapshot = () => context().getImageData(0, 0, width, height);
  const update = () => onPaint(paintLayer(canvas.current!));
  useEffect(() => {
    if (!initialPaint) return;
    const image = new Image();
    image.onload = () => {
      context().drawImage(image, 0, 0, width, height);
      onPaint(initialPaint);
    };
    image.onerror = onLoadError;
    image.src = initialPaint;
    return () => {
      image.onload = image.onerror = null;
    };
  }, [initialPaint, onPaint, onLoadError]);

  // Keep the original paint untouched while adjusting a pattern. The 3D
  // preview and the save button both use the same composite shown here.
  useLayoutEffect(() => {
    if (!stripes) return;
    const layer = preview.current!;
    const ctx = layer.getContext("2d")!;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(canvas.current!, 0, 0);
    ctx.fillStyle = stripes.color;
    ctx.beginPath();
    for (const { left, right, size } of stripeBands(height, stripes)) {
      ctx.moveTo(0, left);
      ctx.lineTo(width, right);
      ctx.lineTo(width, right + size);
      ctx.lineTo(0, left + size);
      ctx.closePath();
    }
    ctx.fill();
    onPreview(paintLayer(layer));
  }, [stripes, onPreview]);

  function save() {
    undo.current.push(snapshot());
    if (undo.current.length > 30) undo.current.shift();
    redo.current = [];
  }
  function restore(from: ImageData[], to: ImageData[]) {
    const prev = from.pop();
    if (!prev) return;
    to.push(snapshot());
    context().putImageData(prev, 0, 0);
    update();
  }
  useImperativeHandle(ref, () => ({
    applyStripes() {
      if (!preview.current) return;
      save();
      const ctx = context();
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(preview.current, 0, 0);
    },
    clear() {
      save();
      context().clearRect(0, 0, width, height);
      update();
    },
    undo() {
      restore(undo.current, redo.current);
    },
    redo() {
      restore(redo.current, undo.current);
    },
  }));

  function paint(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !e.isPrimary) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * width) / rect.width;
    const y = ((e.clientY - rect.top) * height) / rect.height;
    const inside = x >= 0 && x < width && y >= 0 && y < height;
    if (!inside && !last.current) return;
    const ctx = context();
    if (tool.mode === "brush" || tool.mode === "eraser") {
      ctx.globalCompositeOperation =
        tool.mode === "eraser" ? "destination-out" : "source-over";
      ctx.strokeStyle = tool.color;
      ctx.lineCap = "round";
      ctx.lineWidth = tool.brushSize;
      ctx.beginPath();
      ctx.moveTo(last.current?.x ?? x, last.current?.y ?? y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
      // Let the canvas clip the exit segment, then start fresh on reentry.
      last.current = inside ? { x, y } : null;
    } else if (e.type === "pointerdown") {
      stamp(ctx, tool, x, y);
    }
  }

  return (
    <>
      <canvas
        ref={canvas}
        width={width}
        height={height}
        className="paint"
        aria-label="Paint your ornament here"
        style={{
          backgroundColor: baseColor,
          display: stripes ? "none" : undefined,
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          save();
          paint(e);
        }}
        onPointerMove={paint}
        onLostPointerCapture={(e) => {
          if (e.isPrimary) {
            last.current = null;
            update();
          }
        }}
      />
      {stripes && (
        <canvas
          ref={preview}
          width={width}
          height={height}
          className="stripe-preview"
          aria-label="Stripe pattern preview"
          style={{ backgroundColor: baseColor }}
        />
      )}
    </>
  );
}
