import { useMemo } from "react";
import * as THREE from "three";
import type { OrbitControls } from "three-stdlib";

/** The floor every 3D scene stands on: y = 0, the same height the physics uses. */
const RADIUS = 110;
/** The camera stays this far above it (studs), a little more than its near plane. */
export const EYE = 0.9;

const vertex = `varying vec2 at; void main() { at = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * viewMatrix * vec4(at.x, modelMatrix[3].y, at.y, 1.0); }`;
// one line every 8 holes (64 mm), and the floor itself, both fading out into the page
const fragment = `
varying vec2 at;
uniform vec3 floorColor, lineColor;
void main() {
  vec2 w = fwidth(at / 8.0), d = abs(fract(at / 8.0 - 0.5) - 0.5);
  vec2 l = (1.0 - smoothstep(vec2(0.0), w * 1.3, d)) * (1.0 - smoothstep(0.15, 0.5, w)); // far lines melt together, so they go first
  float r = length(at) / ${RADIUS.toFixed(1)};
  gl_FragColor = vec4(mix(floorColor, lineColor, max(l.x, l.y)), 1.0 - smoothstep(0.3, 1.0, r));
  #include <colorspace_fragment>
}`;

export function Floor() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false,
    uniforms: { floorColor: { value: new THREE.Color("#eceef1") }, lineColor: { value: new THREE.Color("#dde0e5") } },
  }), []);
  return (
    <group rotation={[-Math.PI / 2, 0, 0]} userData={{ floor: true }}>
      <mesh position={[0, 0, -0.02]} material={material} renderOrder={-3}><circleGeometry args={[RADIUS, 64]} /></mesh>
      {/* the shadow the main light throws; the soft one under the model is the stage's */}
      <mesh receiveShadow renderOrder={-2}><planeGeometry args={[2 * RADIUS, 2 * RADIUS]} /><shadowMaterial transparent opacity={0.1} depthWrite={false} /></mesh>
    </group>
  );
}

/**
 * Keeps the view above the floor. What it looks at can't be moved below the floor or off its
 * middle, and turning stops where the camera would touch the floor. That is a limit on height,
 * not on angle, so a part high up can still be seen from underneath.
 */
export function keepAbove(c: Pick<OrbitControls, "target" | "object" | "maxPolarAngle">) {
  const t = c.target, cam = c.object.position;
  const x = THREE.MathUtils.clamp(t.x, -60, 60), y = Math.max(0, t.y), z = THREE.MathUtils.clamp(t.z, -60, 60);
  const move = new THREE.Vector3(x - t.x, y - t.y, z - t.z);
  if (move.lengthSq() > 0) { t.add(move); cam.add(move); }
  const dist = Math.max(1e-3, cam.distanceTo(t));
  c.maxPolarAngle = Math.acos(THREE.MathUtils.clamp((EYE - t.y) / dist, -1, 1));
  // zooming or a new view can still land below it in this frame
  if (cam.y < EYE) { cam.y = EYE; c.object.lookAt(t); }
}
