// The landing page's 3D forklift: the workshop's own model (public/landing/forklift.glb) and one recorded run of its
// program (src/data/forklift-run.json). Both come from scripts/landing/export-model.mjs. 1 unit = 1 hole = 8 mm.
import {
  AmbientLight, CanvasTexture, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, NeutralToneMapping, PerspectiveCamera,
  PCFShadowMap, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, Scene, ShadowMaterial, SRGBColorSpace, Vector3, WebGLRenderer, type Object3D,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import run from '../data/forklift-run.json';

export { run };
const POSE = 7;
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let loading: Promise<Group> | undefined;
const load = () => (loading ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/landing/forklift.glb').then(g => g.scene));

export interface Forklift { root: Group; bodies: Map<string, Object3D>; steps: Map<string, Object3D[]> }

async function forklift(): Promise<Forklift> {
  const root = (await load()).clone(true);
  const bodies = new Map<string, Object3D>(), steps = new Map<string, Object3D[]>();
  root.traverse(o => {
    const [kind, id] = String(o.userData.name ?? o.name).split(':');
    if (kind === 'body') bodies.set(id, o);
    if (kind === 'step') steps.set(id, [...(steps.get(id) ?? []), o]);
    if ((o as Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return { root, bodies, steps };
}

const a = new Quaternion(), b = new Quaternion();
/** Puts every body where the simulator had it `seconds` into the run. */
export function pose({ bodies }: Forklift, seconds: number) {
  const at = Math.min(Math.max(seconds, 0), run.seconds) * run.fps, i = Math.min(Math.floor(at), run.frames - 2), k = Math.min(1, at - i);
  for (const [id, o] of bodies) {
    const p = (run.poses as Record<string, number[]>)[id];
    if (!p) continue;
    const m = p.length === POSE ? 0 : i * POSE, n = p.length === POSE ? 0 : m + POSE;
    o.position.set(p[m] + (p[n] - p[m]) * k, p[m + 1] + (p[n + 1] - p[m + 1]) * k, p[m + 2] + (p[n + 2] - p[m + 2]) * k);
    o.quaternion.copy(a.set(p[m + 3], p[m + 4], p[m + 5], p[m + 6]).slerp(b.set(p[n + 3], p[n + 4], p[n + 5], p[n + 6]), k));
  }
}
/** Every body where it was built. */
export function atRest({ bodies }: Forklift) { for (const o of bodies.values()) { o.position.set(0, 0, 0); o.quaternion.identity(); } }

/** A table top drawn as the kit's hole grid, fading out with distance. */
function holeGrid(colour: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = colour; g.beginPath(); g.arc(32, 32, 17, 0, Math.PI * 2); g.fill();
  const holes = new CanvasTexture(c);
  holes.wrapS = holes.wrapT = RepeatWrapping; holes.anisotropy = 8; holes.colorSpace = SRGBColorSpace;
  const size = 260;
  holes.repeat.set(size / 2, size / 2);
  const material = new MeshBasicMaterial({ map: holes, transparent: true, depthWrite: false, toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloor;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = position.xy;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloor;').replace('#include <opaque_fragment>', 'diffuseColor.a *= 1.0 - smoothstep(18.0, 95.0, length(vFloor));\n#include <opaque_fragment>');
  };
  const plane = new Mesh(new PlaneGeometry(size, size), material);
  plane.rotation.x = -Math.PI / 2; plane.position.y = -0.03;
  return plane;
}

export interface Stage {
  model: Forklift; scene: Scene; camera: PerspectiveCamera; controls: OrbitControls; renderer: WebGLRenderer;
  /** Draw again soon; call it after changing anything. */
  draw(): void;
  /** Called before each drawn frame with the seconds since the last. Return true to keep drawing. */
  onFrame: ((dt: number) => boolean) | null;
}

export async function createStage(canvas: HTMLCanvasElement, options: {
  target: [number, number, number]; from: [number, number, number]; fov?: number; grid: string; shadow?: number;
  /** Shift of the picture's centre, as shares of the canvas, for a given size. */
  offset?: (width: number, height: number) => { x: number; y: number; back: number };
}): Promise<Stage> {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const model = await forklift();
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  pmrem.dispose();
  scene.add(new AmbientLight('#ffffff', 0.35), new HemisphereLight('#ffffff', '#b9c2c8', 0.5));
  const sun = new DirectionalLight('#ffffff', 2);
  sun.position.set(-20, 42, 26); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 140 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
  const rim = new DirectionalLight('#e6f4ff', 0.7);
  rim.position.set(25, 15, -20);
  const shade = new Mesh(new PlaneGeometry(260, 260), new ShadowMaterial({ opacity: options.shadow ?? 0.26 }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = -0.02; shade.receiveShadow = true;
  scene.add(sun, rim, shade, holeGrid(options.grid), model.root);

  const camera = new PerspectiveCamera(options.fov ?? 28, 1, 1, 500);
  const target = new Vector3(...options.target), offset = new Vector3(...options.from).sub(target);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target); controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
  controls.minPolarAngle = 0.5; controls.maxPolarAngle = 1.5;
  // one finger still scrolls the page up and down; sideways turns the model
  canvas.style.touchAction = 'pan-y';

  let frame = 0, last = 0, visible = false, touched = false;
  const stage: Stage = { model, scene, camera, controls, renderer, onFrame: null, draw() { if (!frame && visible && !document.hidden) { last = 0; frame = requestAnimationFrame(tick); } } };
  function tick(now: number) {
    frame = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const more = stage.onFrame?.(dt) ?? false, moving = controls.update();
    renderer.render(scene, camera);
    if ((more || moving) && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  controls.addEventListener('change', stage.draw);
  controls.addEventListener('start', () => { touched = true; });
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const { x = 0, y = 0, back = 1 } = options.offset?.(w, h) ?? {};
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (!touched) camera.position.copy(controls.target).addScaledVector(offset, back);
    camera.setViewOffset(w, h, -x * w, -y * h, w, h);
    stage.draw();
  };
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(entries => { visible = entries.at(-1)!.isIntersecting; stage.draw(); }, { rootMargin: '100px' }).observe(canvas);
  document.addEventListener('visibilitychange', stage.draw);
  resize();
  return stage;
}
