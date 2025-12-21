import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { DrawingToolState } from "../types.ts";

interface DrawingCanvasProps {
  toolState: DrawingToolState;
  baseColor: string;
  onTextureUpdate: (dataUrl: string) => void;
  initialImage?: string | null;
}

export interface DrawingCanvasHandle {
  clear: () => void;
  getTexture: () => string;
  drawImage: (src: string) => void;
  undo: () => void;
}

const DrawingCanvas = forwardRef<DrawingCanvasHandle, DrawingCanvasProps>(
  ({ toolState, baseColor, onTextureUpdate }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const lastPos = useRef<{ x: number; y: number } | null>(null);

    // History stack stores the state of the drawing layer (transparent PNGs)
    const historyRef = useRef<string[]>([]);

    // Helper to combine base color and drawing layer into final texture
    const generateComposite = (drawingCanvas: HTMLCanvasElement) => {
      const compositeCanvas = document.createElement("canvas");
      compositeCanvas.width = drawingCanvas.width;
      compositeCanvas.height = drawingCanvas.height;
      const ctx = compositeCanvas.getContext("2d");
      if (!ctx) return "";

      // 1. Fill Background
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, compositeCanvas.width, compositeCanvas.height);

      // 2. Draw the transparent drawing layer
      ctx.drawImage(drawingCanvas, 0, 0);

      return compositeCanvas.toDataURL();
    };

    const updateTexture = () => {
      if (canvasRef.current) {
        const dataUrl = generateComposite(canvasRef.current);
        onTextureUpdate(dataUrl);
      }
    };

    const saveToHistory = () => {
      if (canvasRef.current) {
        const dataUrl = canvasRef.current.toDataURL(); // Save just the drawing layer
        const last = historyRef.current[historyRef.current.length - 1];
        if (last !== dataUrl) {
          historyRef.current.push(dataUrl);
        }
      }
    };

    const restoreFromHistory = (dataUrl: string) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          updateTexture();
        };
        img.src = dataUrl;
      }
    };

    // Effect: When base color changes, update the output texture without changing drawing
    useEffect(() => {
      updateTexture();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [baseColor]);

    // Initialize canvas
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Start transparent
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const initial = canvas.toDataURL();
      historyRef.current = [initial];
      updateTexture();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useImperativeHandle(ref, () => ({
      clear: () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (canvas && ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          updateTexture();
          saveToHistory();
        }
      },
      getTexture: () => {
        if (canvasRef.current) return generateComposite(canvasRef.current);
        return "";
      },
      drawImage: (src: string) => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (canvas && ctx) {
          const img = new Image();
          img.onload = () => {
            // When drawing an image (like AI pattern), we draw it onto the drawing layer.
            // It might be opaque, covering the base color.
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            updateTexture();
            saveToHistory();
          };
          img.src = src;
        }
      },
      undo: () => {
        if (historyRef.current.length > 1) {
          historyRef.current.pop();
          const prevState = historyRef.current[historyRef.current.length - 1];
          restoreFromHistory(prevState);
        }
      },
    }));

    const getPos = (
      e:
        | React.MouseEvent<HTMLCanvasElement>
        | React.TouchEvent<HTMLCanvasElement>,
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();

      let clientX, clientY;
      if ("touches" in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else {
        clientX = (e as React.MouseEvent).clientX;
        clientY = (e as React.MouseEvent).clientY;
      }

      return {
        x: (clientX - rect.left) * (canvas.width / rect.width),
        y: (clientY - rect.top) * (canvas.height / rect.height),
      };
    };

    const startDrawing = (
      e:
        | React.MouseEvent<HTMLCanvasElement>
        | React.TouchEvent<HTMLCanvasElement>,
    ) => {
      e.preventDefault();
      setIsDrawing(true);
      lastPos.current = getPos(e);
    };

    const draw = (
      e:
        | React.MouseEvent<HTMLCanvasElement>
        | React.TouchEvent<HTMLCanvasElement>,
    ) => {
      e.preventDefault();
      if (!isDrawing || !lastPos.current || !canvasRef.current) return;

      const ctx = canvasRef.current.getContext("2d");
      if (!ctx) return;

      const currentPos = getPos(e);

      ctx.beginPath();
      ctx.moveTo(lastPos.current.x, lastPos.current.y);
      ctx.lineTo(currentPos.x, currentPos.y);

      if (toolState.mode === "eraser") {
        ctx.globalCompositeOperation = "destination-out";
        ctx.lineWidth = toolState.brushSize * 2; // Eraser slightly larger usually feels better
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = toolState.color;
        ctx.lineWidth = toolState.brushSize;
      }

      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();

      // Reset composite operation to default
      ctx.globalCompositeOperation = "source-over";

      lastPos.current = currentPos;
    };

    const stopDrawing = () => {
      if (isDrawing) {
        setIsDrawing(false);
        lastPos.current = null;
        updateTexture();
        saveToHistory();
      }
    };

    return (
      <div
        className="relative shadow-inner rounded-lg overflow-hidden touch-none"
        style={{ backgroundColor: baseColor }}
      >
        {/* Show base color behind transparent canvas */}
        <canvas
          ref={canvasRef}
          width={512}
          height={512}
          className="w-full h-auto touch-none cursor-crosshair block"
          style={{ maxWidth: "100%", aspectRatio: "1/1" }}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
      </div>
    );
  },
);

DrawingCanvas.displayName = "DrawingCanvas";

export default DrawingCanvas;
