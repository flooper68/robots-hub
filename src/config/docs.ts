/** Docs navigation, in reading order. Every file in src/content/docs must appear here (checked by the build). */
export type DocGroup = { title: string; pages: { id: string; label: string }[] };
export const docs: DocGroup[] = [
  { title: 'Start', pages: [
    { id: 'index', label: 'Overview' },
    { id: 'first-robot', label: 'Build your first robot' },
    { id: 'course', label: 'The course' },
    { id: 'programs', label: 'Write and run a program' },
    { id: 'make-a-plan', label: 'Make your own plan' },
    { id: 'make-a-mechanism', label: 'Make your own mechanism' },
    { id: 'make-a-library', label: 'Make a library with an agent' },
    { id: 'ask-an-agent', label: 'Programs and lessons with an agent' },
  ] },
  { title: 'The models', pages: [
    { id: 'robots', label: 'All the robots' },
    { id: 'mechanisms', label: 'All the mechanisms' },
  ] },
  { title: 'The simulator', pages: [
    { id: 'simulation', label: 'How the simulation works' },
    { id: 'limits', label: 'What it does not tell you' },
  ] },
  { title: 'The code', pages: [
    { id: 'run-locally', label: 'Run it locally' },
    { id: 'add-a-robot', label: 'Add a robot' },
    { id: 'structure', label: 'Project structure' },
  ] },
];
export const flatDocs = docs.flatMap(g => g.pages);
export const docHref = (id: string) => (id === 'index' ? '/docs/' : `/docs/${id}/`);
