import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { PROJECTS } from "../projects";
import { COURSE, LESSONS, courseMechanisms, courseRobots } from "./course";
import { MECHANISMS } from "./mechanisms";

const twice = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);

test("every mechanism and robot is in one lesson, and every id in the course exists", () => {
  expect(courseMechanisms().sort()).toEqual(MECHANISMS.map(m => m.id).sort());
  expect(courseRobots().sort()).toEqual(PROJECTS.map(p => p.id).sort());
});

test("lessons and units have their own ids, and every lesson has a model", () => {
  expect(twice(LESSONS.map(l => l.id))).toEqual([]);
  expect(twice(COURSE.map(u => u.id))).toEqual([]);
  expect(LESSONS.filter(l => !l.mechanisms.length && !l.robots.length).map(l => l.id)).toEqual([]);
});

test("the film scripts belong to lessons or pages that exist", async () => {
  const { readdirSync } = await import("node:fs");
  const here = import.meta.dir, films = readdirSync(`${here}/../film/videos`).map(f => f.replace(/\.tsx$/, ""));
  const lost = films.filter(id => id !== "demo" && !LESSONS.some(l => l.id === id) && !(id.startsWith("docs-") && existsSync(`${here}/../../../src/content/docs/${id.slice(5)}.md`)));
  expect(lost).toEqual([]);
});
