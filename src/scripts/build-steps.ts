// "One part at a time": scrolling (or the slider) adds the forklift's build steps, and new parts drop into place.
import { atRest, createStage, reducedMotion, run } from './forklift';

const root = document.querySelector<HTMLElement>('[data-build]')!;
const slider = root.querySelector<HTMLInputElement>('input')!, panels = [...root.querySelectorAll<HTMLElement>('[data-step]')], canvas = root.querySelector('canvas')!;
const count = run.steps.length, DROP = 7, TIME = 0.45;
let current = 0;

const stage = await createStage(canvas, {
  target: [2, 7, 0], from: [36, 30, 52], fov: 26, grid: getComputedStyle(root).getPropertyValue('--grid').trim(),
  offset: (w, h) => (w > 900 ? { x: Math.min(0.17, 230 / w), y: 0, back: Math.max(1, 1.55 / (w / h)) } : { x: 0, y: 0.02, back: Math.max(1, 1.2 / (w / h)) }),
});
atRest(stage.model);
const { bodies, steps } = stage.model;
bodies.get('payload')!.visible = false;
/** For each step, how far its parts still have to drop (1 = up in the air, 0 = in place). */
const fall = new Map(run.steps.map(s => [String(s.step), 1]));

function choose(n: number) {
  const next = Math.min(count, Math.max(1, n));
  if (next === current) return;
  current = next;
  slider.value = String(next);
  slider.setAttribute('aria-valuetext', `Step ${next} of ${count}: ${run.steps[next - 1].title}`);
  panels.forEach(p => { p.hidden = +p.dataset.step! !== next; });
  stage.draw();
}
stage.onFrame = dt => {
  let moving = false;
  run.steps.forEach(({ step }, i) => {
    const key = String(step), on = i < current;
    let f = fall.get(key)!;
    f = on ? (reducedMotion() ? 0 : Math.max(0, f - dt / TIME)) : 1;
    fall.set(key, f);
    if (on && f > 0) moving = true;
    for (const o of steps.get(key) ?? []) { o.visible = on; o.position.y = DROP * f * f; }
  });
  return moving;
};
const track = () => {
  const r = root.getBoundingClientRect(), length = r.height - innerHeight;
  return { top: r.top, length };
};
const follow = () => { const { top, length } = track(); choose(1 + Math.floor(Math.min(0.9999, Math.max(0, -top / length)) * count)); };
addEventListener('scroll', follow, { passive: true });
addEventListener('resize', follow);
slider.addEventListener('input', () => {
  const { top, length } = track();
  scrollTo({ top: scrollY + top + ((+slider.value - 0.5) / count) * length, behavior: 'instant' });
});
follow(); stage.draw();
root.dataset.build = 'live';
