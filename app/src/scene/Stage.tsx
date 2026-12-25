import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { ReactNode, useEffect, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { highlightMaterials } from "../parts/materials";
import type { V3 } from "../projects/types";
import { Floor, keepAbove } from "./Floor";

export interface CameraSpec { pos: V3; target: V3 }

/** Moves the camera when the view changes (new step, tray, reset button). */
function CameraRig({ spec, resetKey, autoRotate }: { spec: CameraSpec; resetKey: number | string; autoRotate: boolean }) {
  const { camera, size } = useThree();
  const controls = useRef<OrbitControlsImpl>(null);
  // a narrow view (a panel dragged smaller) backs the camera off so the model still fits across
  const back = Math.max(1, Math.pow(1.45 / Math.max(0.3, size.width / Math.max(1, size.height)), 0.7));
  useEffect(() => {
    const t = new THREE.Vector3(...spec.target);
    camera.position.copy(new THREE.Vector3(...spec.pos).sub(t).multiplyScalar(back).add(t));
    controls.current?.target.copy(t);
    controls.current?.update();
    // only when the view really changes, not on every re-render of the page
  }, [resetKey, spec.pos.join(), spec.target.join(), camera, Math.round(back * 20)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    // for scripts/lift-test.mjs: point the camera somewhere specific
    (window as unknown as { __cam: (p: V3, t: V3) => void }).__cam = (p, t) => {
      camera.position.set(...p); controls.current?.target.set(...t); controls.current?.update();
    };
  }, [camera]);
  // after the controls have moved the camera, before the frame is drawn
  useFrame(() => { if (controls.current) keepAbove(controls.current); });
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={6}
      maxDistance={140}
      autoRotate={autoRotate}
      autoRotateSpeed={0.8}
    />
  );
}

/** Development only: lets scripts/landing/*.mjs read the scene (for the website's 3D model and videos). */
function DevHandle() {
  const state = useThree();
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __stage: unknown }).__stage = { ...state, THREE }; }, [state]);
  return null;
}

/** Pulses every highlighted material together. */
function HighlightPulse() {
  useFrame(({ clock }) => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const v = reduced ? 0.14 : 0.1 + 0.08 * Math.sin(clock.elapsedTime * 3);
    highlightMaterials.forEach(m => (m.emissiveIntensity = v));
  });
  return null;
}

/** The light that casts the shadows, `far` holes round one place. It lives inside the canvas: outside, the light isn't there yet when the effect runs. */
function Sun({ x, z, far }: { x: number; z: number; far: number }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  useEffect(() => { const t = sun.current!.target; t.position.set(x, 0, z); t.updateMatrixWorld(); }, [x, z]);
  // three reads the edges of the area only once, when it first draws the shadows
  useEffect(() => sun.current!.shadow.camera.updateProjectionMatrix(), [far]);
  return (
    <directionalLight
      ref={sun}
      position={[x - 20, 40, z + 25]}
      intensity={1.6}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-far}
      shadow-camera-right={far}
      shadow-camera-top={far}
      shadow-camera-bottom={-far}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
    />
  );
}

export function Stage({ children, camera, resetKey, autoRotate = false, shadowSize = 80, shadowAt }: {
  children: ReactNode; camera: CameraSpec; resetKey: number | string; autoRotate?: boolean; shadowSize?: number;
  /** The middle of the place where things cast a shadow, for a robot that goes far from its start. That place is wider then. */
  shadowAt?: V3;
}) {
  const [sx, , sz] = shadowAt ?? [0, 0, 0], wide = shadowAt ? 1.6 : 1;
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 35, near: 0.5, far: 500, position: camera.pos }}
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0, preserveDrawingBuffer: true }}
    >
      <hemisphereLight args={["#ffffff", "#b9c2c8", 0.4]} />
      <Sun x={sx} z={sz} far={40 * wide} />
      <directionalLight position={[25, 15, -20]} intensity={0.45} color="#e6f4ff" />
      {/* Studio reflections built locally: no HDR download */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={1.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-12, 4, 6]} rotation-y={Math.PI / 2} scale={[12, 6, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[12, 3, -6]} rotation-y={-Math.PI / 2} scale={[12, 6, 1]} />
        <Lightformer form="ring" color="#bfe8ff" intensity={0.6} position={[0, 2, -14]} scale={6} />
      </Environment>
      <Floor />
      <ContactShadows position={[sx, 0.005, sz]} opacity={0.42} scale={shadowSize * wide} blur={2.2} far={18} resolution={1024} color="#1b2a33" />
      <HighlightPulse />
      <DevHandle />
      <CameraRig spec={camera} resetKey={resetKey} autoRotate={autoRotate} />
      {children}
    </Canvas>
  );
}
