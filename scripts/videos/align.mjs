// Finds when each sentence is spoken: the voice pauses between sentences, so the breaks are the pauses that fit the sentences' lengths best.
import { spawnSync } from 'node:child_process';

export const sentencesOf = say => say.split(/(?<=[.?!:])\s+/);
export function align(file, scenes) {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'silencedetect=noise=-38dB:d=0.1', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const seconds = (([, h, m, s]) => h * 3600 + m * 60 + +s)(/Duration: (\d+):(\d+):([\d.]+)/.exec(log));
  const gaps = []; let from = 0;
  for (const m of log.matchAll(/silence_(start|end): ([\d.-]+)/g)) if (m[1] === 'start') from = Math.max(0, +m[2]); else gaps.push({ a: from, b: +m[2] });
  const begin = gaps[0]?.a < 0.05 ? gaps[0].b : 0, finish = gaps.at(-1)?.b > seconds - 0.06 ? gaps.at(-1).a : seconds;
  const inner = gaps.filter(g => g.a > begin && g.b < finish), all = scenes.flatMap((s, scene) => sentencesOf(s.say).map(text => ({ scene, text })));
  // numbers and signs take longer to say than to write
  const weight = t => t.length + 3 * (t.match(/\d/g)?.length ?? 0) + 2 * (t.match(/,/g)?.length ?? 0), total = all.reduce((n, s) => n + weight(s.text), 0);
  const quiet = 0.45 * (all.length - 1), rate = (finish - begin - quiet) / total;
  // best[i][g]: the first i sentences end at gap g
  const N = all.length, G = inner.length; if (G < N - 1) throw new Error(`${file}: ${N} sentences but only ${G} pauses`);
  let best = new Array(G).fill(Infinity); const back = [];
  const cost = (i, a, b) => { const want = weight(all[i].text) * rate; return ((b - a - want) ** 2) / want; };
  for (let i = 0; i < N - 1; i++) {
    const now = new Array(G).fill(Infinity), via = new Array(G).fill(-1);
    for (let g = i; g < G; g++) {
      const prize = -1.2 * Math.min(0.7, inner[g].b - inner[g].a);
      if (i === 0) now[g] = cost(0, begin, inner[g].a) + prize;
      else for (let p = i - 1; p < g; p++) { const c = best[p] + cost(i, inner[p].b, inner[g].a) + prize; if (c < now[g]) { now[g] = c; via[g] = p; } }
    }
    best = now; back.push(via);
  }
  const cut = [];
  if (N > 1) { let g = best.map((c, k) => c + cost(N - 1, inner[k].b, finish)).reduce((m, c, k, a) => (c < a[m] ? k : m), 0); for (let i = N - 2; i >= 0; i--) { cut.unshift(g); g = back[i][g]; } }
  const spoken = all.map((s, i) => ({ ...s, start: i ? inner[cut[i - 1]].b : begin, end: i < N - 1 ? inner[cut[i]].a : finish }));
  // how far off the usual speed the strangest sentence is: a big number means the words and the voice don't match
  const worst = Math.max(...spoken.map(s => Math.abs(Math.log((s.end - s.start) / (weight(s.text) * rate)))));
  return { seconds, worst, scenes: scenes.map((_, k) => { const s = spoken.filter(x => x.scene === k); return { start: s[0].start, end: s.at(-1).end, sentences: s.map(({ start, end, text }) => ({ start, end, text })) }; }) };
}
