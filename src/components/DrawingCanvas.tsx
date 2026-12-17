import {
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent,
  type Ref,
} from "react";
import type { DrawingToolState } from "../types";

interface Props {
  tool: DrawingToolState;
  baseColor: string;
  initialPaint?: string;
  onPaint: (texture: string) => void;
  onLoadError: () => void;
  ref: Ref<DrawingCanvasHandle>;
}
export interface DrawingCanvasHandle {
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
  baseColor,
  initialPaint,
  onPaint,
  onLoadError,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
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
    <canvas
      ref={canvas}
      width={width}
      height={height}
      className="paint"
      aria-label="Paint your ornament here"
      style={{ backgroundColor: baseColor }}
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
  );
}
