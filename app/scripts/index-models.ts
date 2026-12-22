// Writes src/library/mechanisms/all.ts: every mechanism file, in the order of the course
// (src/library/course.ts), then any that isn't in it yet, by name.  bun scripts/index-models.ts
import { existsSync, readdirSync, writeFileSync } from "node:fs";
const dir = new URL("../src/library/mechanisms/", import.meta.url).pathname, courseFile = new URL("../src/library/course.ts", import.meta.url).pathname;
const files = readdirSync(dir).filter(f => /\.ts$/.test(f) && !["index.ts", "all.ts"].includes(f)).map(f => f.replace(/\.ts$/, ""));
const course: string[] = existsSync(courseFile) ? (await import(courseFile)).courseMechanisms() : [];
const order = [...course.filter(id => files.includes(id)), ...files.filter(f => !course.includes(f)).sort()];
const name = (id: string) => "m_" + id.replace(/\W/g, "_");
writeFileSync(dir + "all.ts", `// Written by scripts/index-models.ts.\nimport type { Mechanism } from "../mech/kit";\n${order.map(id => `import ${name(id)} from "./${id}";`).join("\n")}\n\nexport const MECHANISMS: Mechanism[] = [\n${order.map(id => `  ${name(id)},`).join("\n")}\n];\n`);
console.log(`${order.length} mechanisms${course.length ? `, ${order.length - course.filter(id => files.includes(id)).length} not in the course` : ""}`);
