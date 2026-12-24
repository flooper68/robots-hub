// What the site's docs say about every robot and mechanism, taken from the models themselves.
import { COURSE } from "../src/library/course";
import { MECHANISMS } from "../src/library/mechanisms";
import { modelOf } from "../src/library/models";
import { buildSteps } from "../src/progress";
import { PROJECTS } from "../src/projects";
import type { Placement } from "../src/projects/types";

const count = (ps: Placement[]) => ps.filter(p => !p.prop && p.part !== "cable").length;

export function catalogue(): string {
  const robots = PROJECTS.map(p => ({
    id: p.id, name: p.name, about: p.blurb, level: p.level, time: p.time, parts: count(p.placements), steps: buildSteps(p).length,
    motors: p.placements.filter(x => x.part === "motorM" || x.part === "motorL").length,
  }));
  const units = COURSE.map(u => ({
    id: u.id, title: u.title, about: u.about,
    mechanisms: u.lessons.flatMap(l => l.mechanisms).map(id => {
      const m = MECHANISMS.find(m => m.id === id)!, model = modelOf(id)!;
      return { id, name: m.name, about: m.oneLiner, parts: count(model.project.placements.filter(p => p.step <= model.step)) };
    }),
  })).filter(u => u.mechanisms.length);
  return JSON.stringify({ robots, units }, null, 1) + "\n";
}
