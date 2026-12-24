// Writes src/library/mechanisms/all.ts and src/projects/all.ts: every mechanism and robot file, in the order of the course
// (src/library/course.ts), then any that isn't in it yet, by name. Also ../src/data/models.json, for the docs pages that
// list them all.  bun scripts/index-models.ts
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = new URL("../src/library/mechanisms/", import.meta.url).pathname, courseFile = new URL("../src/library/course.ts", import.meta.url).pathname;
const files = readdirSync(dir).filter(f => /\.ts$/.test(f) && !["index.ts", "all.ts"].includes(f)).map(f => f.replace(/\.ts$/, ""));
const course: string[] = existsSync(courseFile) ? (await import(courseFile)).courseMechanisms() : [];
const order = [...course.filter(id => files.includes(id)), ...files.filter(f => !course.includes(f)).sort()];
const name = (id: string) => "m_" + id.replace(/\W/g, "_");
writeFileSync(dir + "all.ts", `// Written by scripts/index-models.ts.\nimport type { Mechanism } from "../mech/kit";\n${order.map(id => `import ${name(id)} from "./${id}";`).join("\n")}\n\nexport const MECHANISMS: Mechanism[] = [\n${order.map(id => `  ${name(id)},`).join("\n")}\n];\n`);
console.log(`${order.length} mechanisms${course.length ? `, ${order.length - course.filter(id => files.includes(id)).length} not in the course` : ""}`);

// a robot's file is any in src/projects with a default export; its name is the robot's id
const robots = new URL("../src/projects/", import.meta.url).pathname;
const has = readdirSync(robots).filter(f => /\.ts$/.test(f) && /^export default /m.test(readFileSync(robots + f, "utf8"))).map(f => f.replace(/\.ts$/, ""));
const path: string[] = existsSync(courseFile) ? (await import(courseFile)).courseRobots() : [];
const inOrder = [...path.filter(id => has.includes(id)), ...has.filter(f => !path.includes(f)).sort()];
writeFileSync(robots + "all.ts", `// Written by scripts/index-models.ts.\nimport type { Project } from "./types";\n${inOrder.map(id => `import r_${id} from "./${id}";`).join("\n")}\n\nexport const PROJECTS: Project[] = [${inOrder.map(id => `r_${id}`).join(", ")}];\n`);
console.log(`${inOrder.length} robots`);

// after the lists, because it reads them
const { catalogue } = await import("./catalogue");
writeFileSync(new URL("../../src/data/models.json", import.meta.url).pathname, catalogue());
