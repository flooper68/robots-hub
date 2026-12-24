// Prints what a video says, for the voice. Usage: bun scripts/videos/words.mjs id
const { default: v } = await import(`../../app/src/film/videos/${process.argv[2]}.tsx`);
console.log(v.scenes.map(s => s.say).join('\n\n'));
