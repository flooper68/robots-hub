/**
 * The loader is part of index.html (see ../loader.ts), so it shows before this code has
 * arrived. These two fill in its progress and take it away.
 */
const boot = () => document.getElementById("boot");

export function bootProgress(done: number, total: number) {
  const b = boot();
  if (!b) return;
  b.classList.add("counting");
  b.style.setProperty("--p", String(total ? done / total : 0));
  b.querySelector(".boot-label")!.textContent = "Loading parts";
  b.querySelector(".boot-count")!.textContent = `${done} of ${total}`;
  const bar = b.querySelector('[role="progressbar"]')!;
  bar.setAttribute("aria-valuemax", String(total));
  bar.setAttribute("aria-valuenow", String(done));
}

/** Fade the loader out once the screen behind it has been drawn. */
export function bootDone() {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const b = boot();
    if (!b) return;
    b.classList.add("done");
    setTimeout(() => b.remove(), 260);
  }));
}
