// The hero: the forklift replaying one recorded simulator run in real time.
import { Box3, Vector3 } from 'three';
import { atRest, createStage, pose, reducedMotion, run } from './forklift';

const HOLD = 2.2, FADE = 0.25;
const root = document.querySelector<HTMLElement>('[data-hero]')!;
const find = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
const canvas = find<HTMLCanvasElement>('canvas'), play = find<HTMLButtonElement>('[data-play]'), clock = find('[data-clock]'), message = find('[data-message]');
const lines = [...root.querySelectorAll<HTMLElement>('[data-from]')].map(el => ({ el, from: +el.dataset.from!, to: +el.dataset.to! }));

/** On a phone the robot stands between the text and the timeline: that middle, as a share of the height below the centre. */
const gap = (h: number) => ((find('.hero-copy').getBoundingClientRect().bottom + find('.run').getBoundingClientRect().top) / 2 - canvas.getBoundingClientRect().top) / h - 0.5;

const stage = await createStage(canvas, {
  target: [0, 6.5, 0], from: [38, 28, 58], fov: 24, grid: 'rgba(24,25,27,.085)',
  offset: (w, h) => (w > 900 ? { x: Math.min(0.225, 310 / w), y: 0.02, back: Math.max(1.1, 1.95 / (w / h)) } : { x: 0, y: gap(h), back: 1.05 + 0.74 * (h / w) }),
});
// the camera keeps the point between the robot and the pallet in the middle
atRest(stage.model);
const centre = (body: string) => { const o = stage.model.bodies.get(body)!; return { o, at: new Box3().setFromObject(o).getCenter(new Vector3()) }; };
const watched = [centre('0'), centre('payload')], middle = new Vector3(), move = new Vector3();
function follow() {
  middle.set(0, 0, 0);
  for (const { o, at } of watched) middle.add(move.copy(at).applyQuaternion(o.quaternion).add(o.position));
  middle.multiplyScalar(1 / watched.length);
  move.set(middle.x, stage.controls.target.y, middle.z).sub(stage.controls.target);
  stage.controls.target.add(move); stage.camera.position.add(move);
}
let time = reducedMotion() ? 3.6 : 0, playing = !reducedMotion(), shown = '';

function show() {
  const t = Math.min(time, run.seconds);
  pose(stage.model, t);
  follow();
  const label = `${t.toFixed(1)} s`;
  if (label === shown) return;
  shown = label;
  clock.textContent = label;
  message.textContent = String(run.messages.findLast(([at]) => (at as number) <= t + 0.05)?.[1] ?? '');
  for (const l of lines) l.el.toggleAttribute('data-now', t >= l.from && t < l.to);
}
const button = () => { play.textContent = playing ? 'Pause' : 'Play'; };
stage.onFrame = dt => {
  if (playing) time += dt;
  if (time > run.seconds + HOLD) time = 0;
  // the jump back to the start happens while the picture is faded out
  const out = Math.min(1, Math.max(0, (run.seconds + HOLD - time) / FADE), playing ? 0.15 + time / FADE : 1);
  canvas.style.opacity = String(out);
  show();
  return playing;
};
for (const l of lines) l.el.addEventListener('click', () => { time = l.from; show(); stage.draw(); });
play.addEventListener('click', () => {
  playing = !playing;
  if (playing && time >= run.seconds) time = 0;
  button(); stage.draw();
});
button(); show(); stage.draw();
root.dataset.hero = 'live';
