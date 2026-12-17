import { Canvas } from "@react-three/fiber";
import {
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Minus,
  Plus,
  RotateCcw,
  Rotate3D,
  MoveVertical,
  Pencil,
  ZoomIn,
  Move,
} from "lucide-react";
import { Suspense, useImperativeHandle, useState, type Ref } from "react";
import type { OrnamentData } from "../types";
import { ornamentSize } from "../ownership";
import { canopy, spinTarget, type OrnamentSelection } from "../placement";
import { homeDistance } from "../treeView";
import { useTreeGestures } from "./useTreeGestures";
import TreeCamera, { canvasScale } from "./TreeCamera";
import Dialog from "./Dialog";
import Ornament from "./Ornament";
import { ChristmasTree } from "./Tree";
import "./Interior.css";

export interface TreeView {
  show: (position: OrnamentData["position"], inspect?: boolean) => void;
}
interface SceneProps {
  ref: Ref<TreeView>;
  onFirstFrame?: () => void;
  ornaments: OrnamentData[];
  selection?: OrnamentSelection;
  onSelect: (selection?: OrnamentSelection) => void;
  onPlace: (id: string, position: OrnamentData["position"]) => void;
  onRotate: (angle: number) => void;
}

export default function TreeScene({
  ref,
  onFirstFrame,
  ornaments,
  selection,
  onSelect,
  onRotate,
  onPlace,
}: SceneProps) {
  const [hover, setHover] = useState<string>();
  const [help, setHelp] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const selected = selection?.id;
  const movable =
    selected && ornaments.find((o) => o.id === selected)?.access !== "guest";
  const spinning = spinTarget(selection, hover);
  const {
    controls,
    canvas,
    surface,
    preview,
    pressBranch,
    pressOrnament,
    down,
    move,
    up,
    lost,
  } = useTreeGestures(ornaments, selected, onSelect, onPlace);
  useImperativeHandle(
    ref,
    () => ({
      show(position, inspect = false) {
        controls.current?.focus(position, inspect);
      },
    }),
    [controls],
  );

  return (
    <>
      <div
        className="scene"
        style={{
          cursor: preview
            ? preview.position
              ? "grabbing"
              : "not-allowed"
            : hover
              ? "pointer"
              : movable
                ? "crosshair"
                : "grab",
        }}
      >
        <div className="interior" aria-hidden="true">
          <div className="wall" />
          <div className="floor" />
        </div>
        <div
          className="tree-canvas"
          style={{ height: canvasScale * 100 + "%" }}
          ref={canvas}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={(e) => {
            setHover(undefined);
            up(e);
          }}
          onPointerCancel={lost}
          onLostPointerCapture={lost}
        >
          <Canvas
            camera={{ position: [0, 2.35, 12], fov: 38 }}
            dpr={[1, 2]}
            frameloop="demand"
          >
            <TreeCamera
              ref={controls}
              onChange={(angle, distance) => {
                const close = distance < homeDistance - 0.001;
                if (close !== zoomed) setZoomed(close);
                onRotate(angle);
              }}
            />
            <hemisphereLight
              intensity={1.65}
              color="#fff6eb"
              groundColor="#97b6ff"
            />
            <directionalLight position={[4, 7, 5]} intensity={2.1} />
            <directionalLight
              position={[-3, 3, -4]}
              intensity={1.8}
              color="#ffe097"
            />
            <Suspense fallback={null}>
              <ChristmasTree onFirstFrame={onFirstFrame} />
            </Suspense>
            {/* The continuous outer surface catches taps between individual branch tips. */}
            <mesh
              ref={surface}
              position-y={canopy.centerY}
              onPointerOver={(e) => e.stopPropagation()}
              onPointerDown={pressBranch}
            >
              <cylinderGeometry
                args={[
                  canopy.topRadius,
                  canopy.bottomRadius,
                  canopy.height,
                  64,
                  1,
                  true,
                ]}
              />
              <meshBasicMaterial visible={false} />
            </mesh>
            {ornaments.map((o) => {
              const position =
                preview?.id === o.id && preview.position
                  ? preview.position
                  : o.position;
              return (
                <group
                  key={o.id}
                  position={position}
                  scale={0.47 * (o.size ?? ornamentSize.standard)}
                  rotation-y={Math.atan2(position[0], position[2])}
                  onPointerDown={(e) => pressOrnament(e, o)}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    if (!selected && !e.buttons && e.pointerType !== "touch")
                      setHover(o.id);
                  }}
                  onPointerOut={() => setHover(undefined)}
                >
                  <Ornament
                    {...o}
                    hovered={!preview && hover === o.id}
                    selected={selected === o.id}
                    spin={
                      spinning === o.id
                        ? selected
                          ? "select"
                          : "hover"
                        : undefined
                    }
                  />
                </group>
              );
            })}
          </Canvas>
        </div>
      </div>
      <div className="view-controls" role="group" aria-label="Tree view">
        {zoomed && (
          <>
            <button
              aria-label="Pan up"
              title="Pan up"
              onClick={() => controls.current?.pan(0.65)}
            >
              <ChevronUp />
            </button>
            <button
              aria-label="Pan down"
              title="Pan down"
              onClick={() => controls.current?.pan(-0.65)}
            >
              <ChevronDown />
            </button>
          </>
        )}
        <button
          aria-label="Zoom in"
          title="Zoom in"
          onClick={() => controls.current?.zoom(0.82)}
        >
          <Plus />
        </button>
        <button
          aria-label="Zoom out"
          title="Zoom out"
          onClick={() => controls.current?.zoom(1.22)}
        >
          <Minus />
        </button>
        <button
          aria-label="Reset view"
          title="Reset view"
          onClick={() => controls.current?.reset()}
        >
          <RotateCcw />
        </button>
        <button
          aria-label="Tree controls"
          title="Tree controls"
          onClick={() => setHelp(true)}
        >
          <CircleHelp />
        </button>
      </div>
      {help && (
        <Dialog title="Tree controls" onClose={() => setHelp(false)}>
          <div className="steps">
            <div>
              <Rotate3D />
              <p>
                <strong>Rotate and tilt</strong>Drag the tree with your mouse or
                one finger, even when zoomed in.
              </p>
            </div>
            <div>
              <MoveVertical />
              <p>
                <strong>Pan up or down</strong>Hold Shift while dragging, drag
                with the right mouse button, or slide two fingers up or down.
              </p>
            </div>
            <div>
              <ZoomIn />
              <p>
                <strong>Look closer</strong>Scroll over a branch or pinch to
                zoom. Double-click or double-tap an ornament to bring it into
                focus.
              </p>
            </div>
            <div>
              <Move />
              <p>
                <strong>Move your ornaments</strong>Drag an ornament or select
                it and tap a branch. Use the arrow keys for small adjustments.
                Anyone can move older shared ornaments.
              </p>
            </div>
            <div>
              <Pencil />
              <p>
                <strong>Come back to your work</strong>Use this browser to edit
                or delete your ornaments. Clearing site data removes your
                access.
              </p>
            </div>
          </div>
          <button className="primary" onClick={() => setHelp(false)}>
            Got it
          </button>
        </Dialog>
      )}
    </>
  );
}
