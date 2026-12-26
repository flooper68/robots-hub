import { beforeAll, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Notes } from "../components/Score";
import { usePython } from "../sim/python";
import { Slide } from "../sim/slide";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import trombone, { NOTES } from "./trombone";

const LAST = Math.max(...trombone.placements.map(p => p.step));
const make = () => { const w = new World(trombone, LAST, { atStart: true }); w.hold(null); return w; };
const run = (w: World, seconds: number, dt = 1 / 60) => { for (let i = 0; i < Math.round(seconds / dt); i++) w.frame(dt); };
const [notes, glide, again] = trombone.programs.map(p => (w: World) => p.check!(w));
const tone = Object.fromEntries(NOTES.map(n => [n.name, n.tone])), mmOf = (name: string) => NOTES.findIndex(n => n.name === name) * 24;

/** Somebody pulls the slide to a note and blows, and a hub that plays what `hub` says. `work` keeps the program at work. */
interface Played { note: string; long?: number; hub?: (string | number)[]; stop?: boolean; rest?: number; late?: number }
const play = (list: Played[], w = make(), dt = 1 / 60) => {
  void w.hub.sleep(1e6);
  for (const { note, long = 0.4, hub = [note], stop = true, rest = 0.2, late = 0 } of list) {
    w.slideTo(mmOf(note)); run(w, 0.5, dt);
    w.hold(0); run(w, Math.max(late, dt), dt); // a program sees it a frame later
    for (const x of hub) { const f = typeof x === "number" ? x : tone[x]; if (f) void w.hub.beep(f, 60000); run(w, (long - Math.max(late, dt)) / hub.length, dt); }
    w.hold(null); if (stop) w.hub.hush();
    run(w, rest, dt);
  }
  return w;
};
const TUNE = ["G", "G", "G", "D", "E", "E", "D", "B", "B", "A", "A", "G"].map(note => ({ note }));

test("the slide goes along the rails, and nothing else of the robot can move", () => {
  const w = make(), moving = [...w.mech.joints].filter(j => j.type !== "fixed");
  expect(moving.map(j => j.type)).toEqual(["prismatic"]);
  // a rail with a stop on it holds what has cross holes and lets round holes slide; without `rail` it would hold both
  const stiff = { ...trombone, placements: trombone.placements.map(p => (p.args?.rail ? { ...p, args: { ...p.args, rail: undefined } } : p)) } as typeof trombone;
  expect([...new World(stiff, LAST).mech.joints].filter(j => j.type !== "fixed")).toHaveLength(0);
});

test("the sensor reads 56 mm with the slide in, and 24 mm more for each note", () => {
  const w = make(), read: number[] = [];
  for (let k = 0; k < 5; k++) { w.slideTo(24 * k); run(w, 0.6); read.push(w.hub.distance("A")); }
  expect(read).toEqual([56, 80, 104, 128, 152]);
  w.slideTo(1000); run(w, 1); expect(w.slide!.mm).toBe(104); expect(w.hub.distance("A")).toBe(160);
  w.slideTo(-5); run(w, 1); expect(w.slide!.mm).toBe(0);
});

test("a hand moves the slide smoothly, at the same speed on every screen", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    const w = make(); w.slideTo(100);
    let last = 0, most = 0;
    for (let t = 0; t < 0.2; t += dt) { w.frame(dt); most = Math.max(most, (w.slide!.mm - last) / dt); last = w.slide!.mm; }
    expect(most).toBeGreaterThan(250); expect(most).toBeLessThan(405);
    expect(last).toBeGreaterThan(30); expect(last).toBeLessThan(75);
    run(w, 0.4, dt); expect(w.slide!.mm).toBe(100);
  }
});

test("visitors play by themselves once a program looks, and stay away as soon as somebody else pulls or blows", () => {
  const fresh = () => new World(trombone, LAST, { atStart: true });
  const w = fresh(); run(w, 3); expect(w.slide!.mm).toBe(0); expect(w.slide!.seen()).toBe(0);
  void w.hub.sleep(1e6); w.hub.force("C"); run(w, 1.05); expect(w.slide!.mm).toBeCloseTo(48, 0); expect(w.hub.force("C")).toBeGreaterThan(0); expect(w.slide!.seen()).toBe(1);
  run(w, 14); expect(w.slide!.blows(w.workedAt)).toHaveLength(13); expect(w.slide!.seen()).toBe(0);
  expect(w.coarse).toBeCloseTo(1 / 60); w.resetToStart(); expect([w.slide!.mm, w.slide!.log.length, w.slide!.own, w.slide!.seen(), w.coarse]).toEqual([0, 0, false, 0, 0]);

  const pulled = fresh(); void pulled.hub.sleep(1e6); pulled.hub.force("C"); run(pulled, 1.05); pulled.slideTo(10); run(pulled, 4);
  expect(pulled.slide!.mm).toBe(10); expect(pulled.slide!.blows(pulled.workedAt).length).toBeLessThan(2); expect(pulled.slide!.seen()).toBe(1);
  pulled.resetToStart(); expect([pulled.slide!.own, pulled.slide!.seen()]).toEqual([false, 0]);
  const idle = fresh(); idle.slideTo(50); run(idle, 1); expect(idle.slide!.mm).toBe(50); expect(idle.slide!.log).toEqual([]); // no program is at work
  const early = fresh(); void early.hub.sleep(1e6); early.hub.distance("A"); run(early, 3); expect(early.slide!.mm).toBe(0); // the hand on the slide waits for the one that blows
  early.hub.force("C"); run(early, 1.05); expect(early.slide!.mm).toBeCloseTo(48, 0); expect(early.hub.force("C")).toBeGreaterThan(0);
  const blown = fresh(); void blown.hub.sleep(1e6); blown.hub.force("C"); blown.hold(0); run(blown, 4);
  expect(blown.slide!.blows(blown.workedAt)).toHaveLength(1); expect(blown.slide!.mm).toBe(0);
});

test("the slide remembers what the player did, and says so when it no longer can", () => {
  const s = new Slide({ on: 0, ask: "", way: [1, 0, 0], most: 100, visitors: [[1, 0], [2, 50]] });
  expect(s.when(5)).toEqual({ t: 0, mm: 0, blown: false }); expect(s.blows(9)).toEqual([]);
  s.step(0.3, 0.3); expect(s.seen()).toBe(0); s.step(0.3, 0.5); expect(s.seen()).toBe(1); // the hand is there before it pulls
  s.step(1, 1.5); expect(s.mm).toBe(25); s.note(1.5, false); s.step(1, 1.6); s.note(1.6, true); s.note(1.7, true); s.note(2, false); s.step(1, 5); s.note(3, true);
  expect(s.mm).toBe(50); expect(s.log).toHaveLength(4);
  expect(s.when(1.55).blown).toBe(false); expect(s.when(1.6).blown).toBe(true); expect(s.when(2.5).mm).toBeCloseTo(32.4, 1); expect(s.when(99).mm).toBe(50);
  expect(s.blows(9)).toEqual([{ from: 1.6, to: 2 }, { from: 3, to: 9 }]);
  for (let i = 0; i < 100001; i++) s.note(4 + i, i % 2 === 1);
  expect(s.full).toBe(true); expect(s.log).toHaveLength(100000);
  s.reset(); expect([s.full, s.log.length, s.mm]).toEqual([false, 0, 0]);
});

test("five notes: right for the place, as long as the blow, and quiet in between", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) expect(notes(play(TUNE, make(), dt))).toBeUndefined();
  expect(notes(make())).toBe("Somebody blew 0 times, not counting very short taps. It takes 12 blows or more.");
  expect(notes(play(TUNE.slice(0, 1)))).toContain("blew 1 time,");
  expect(notes(play(TUNE.map((x, i) => ({ note: i % 2 ? "G" : "B" }))))).toBe("The slide was at only 2 of the five notes. Play three different ones or more.");
  const but = (k: number, x: Partial<Played>) => notes(play(TUNE.map((n, i) => (i === k ? { ...n, ...x } : n))));
  expect(but(3, { hub: ["E"] })).toBe("In blow 4 the hub played E. The slide was at D.");
  expect(but(3, { hub: [147] })).toBe("In blow 4 the hub played a tone of 147 Hz. The slide was at D.");
  expect(but(3, { hub: ["D", "E"] })).toBe("In blow 4 the hub played E. The slide was at D.");
  expect(but(4, { hub: [0] })).toBe("The hub was silent for a part of blow 5. It should sound as long as the blow lasts.");
  expect(but(4, { late: 0.2 })).toContain("silent for a part of blow 5");
  expect(but(4, { late: 0.1 })).toBeUndefined();
  expect(but(11, { stop: false })).toBe("The hub played while nobody blew. It should be quiet then.");
  expect(but(5, { stop: false })).toBe("The hub played while nobody blew. It should be quiet then.");
});

test("a tap is no blow, and a tone for it does no harm", () => {
  expect(notes(play([...TUNE, { note: "E", long: 0.1 }]))).toBeUndefined();
  expect(notes(play([...TUNE.slice(1), { note: "E", long: 0.1 }]))).toContain("blew 11 times");
});

test("while the slide moves during a blow, the hub may keep the first note or follow", () => {
  const during = (follow: boolean, freq?: number) => { const w = play(TUNE); w.slideTo(mmOf("B")); run(w, 0.5); w.hold(0); w.frame(1 / 60); let last = 0; for (let i = 0; i < 60; i++) { w.slideTo(Math.min(96, i * 2)); const f = freq ?? NOTES[follow ? Math.round(w.slide!.mm / 24) : 0].tone; if (f !== last) void w.hub.beep(f, 60000); last = f; w.frame(1 / 60); } w.hold(null); w.hub.hush(); run(w, 0.2); return notes(w); };
  expect(during(true)).toBeUndefined(); expect(during(false)).toBeUndefined(); expect(during(true, tone.G)).toBe("In blow 13 the hub played G. The slide was at B.");
});

const slid = (freq: (mm: number) => number, { from = 0, to = 96, every = 1, dt = 1 / 60, stop = true } = {}) => {
  const w = make(); void w.hub.sleep(1e6); w.slideTo(from); run(w, 0.5, dt); w.hold(0); w.frame(dt);
  for (let i = 0; i < Math.round(1.2 / dt); i++) { w.slideTo(from + (to - from) * Math.min(1, (i * dt) / 1)); if (i % every === 0) void w.hub.beep(freq(w.slide!.mm + 56), 1000); w.frame(dt); }
  w.hold(null); if (stop) w.hub.hush(); run(w, 0.3, dt);
  return w;
};
test("a glide: further out is lower, all the way, in one blow", () => {
  const line = (mm: number) => 606 - 2 * mm;
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) expect(glide(slid(line, { dt }))).toBeUndefined();
  expect(glide(slid(line, { from: 96, to: 0 }))).toBeUndefined();
  expect(glide(slid(mm => 60000 / mm))).toBeUndefined();
  expect(glide(make())).toBe("Nobody has blown yet, not counting very short taps.");
  expect(glide(slid(mm => 2 * mm))).toContain("Further out should always sound lower.");
  expect(glide(slid(() => 440))).toMatch(/^With the slide \d+ mm out the hub played 440 Hz, and \d+ mm out 440 Hz\. Further out/);
  expect(glide(slid(mm => line(mm > 80 && mm < 110 ? 80 : mm)))).toContain("Further out should always sound lower."); // it sticks for 30 mm
  expect(glide(slid(line, { to: 40 }))).toBe("The slide hasn't moved by 48 mm or more in one blow. Hold the mouthpiece pressed and pull.");
  expect(glide(slid(line, { every: 9 }))).toMatch(/only \d+ different tones in one blow\. A glide has 12 or more/);
  expect(glide(slid(line, { stop: false }))).toBe("The hub played while nobody blew. It should be quiet then.");
});

/** The tune once more, played by the hub alone. */
const back = (w: World, list: [note: string, long: number, rest: number][], wait = 2) => { run(w, wait); for (const [note, long, rest] of list) { run(w, rest); void w.hub.beep(tone[note], long * 1000); run(w, long); } return w; };
test("playing it back: every note, as long as it was, with the same rests", () => {
  const five: Played[] = [{ note: "G", long: 0.4 }, { note: "B", long: 0.8 }, { note: "A", long: 0.4 }, { note: "A", long: 0.4 }, { note: "G", long: 1 }];
  // from one blow to the next there are 0.2 s of rest and 0.5 s of pulling
  const same: [string, number, number][] = five.map((x, i) => [x.note, x.long!, i ? 0.7 : 0]);
  const but = (k: number, x: [string, number, number]) => again(back(play(five), same.map((n, i) => (i === k ? x : n))));
  expect(again(back(play(five), same))).toBeUndefined();
  expect(again(back(play(five), same, 0.2))).toBeUndefined();
  expect(again(play(five))).toBe("The hub hasn't played the tune back.");
  expect(again(play(five.slice(0, 4)))).toBe("Somebody blew 4 times, not counting very short taps. It takes 5 blows or more.");
  expect(again(back(play(five), same.slice(0, 4)))).toBe("Somebody played 5 notes, and the hub played back 4.");
  expect(but(1, ["A", 0.8, 0.7])).toBe("Note 2 was B. The hub played back A.");
  expect(but(1, ["B", 0.4, 0.7])).toBe("Note 2 lasted 0.8 s, and 0.4 s when the hub played it back.");
  expect(but(2, ["A", 0.4, 0.2])).toBe("Between notes 2 and 3 there were 0.7 s, and 0.2 s when the hub played them back.");
  expect(but(2, ["A", 0.45, 0.65])).toBeUndefined();
  // a very short tap may be played back, or left out
  const tapped = [...five.slice(0, 2), { note: "B", long: 0.1 }, ...five.slice(2)];
  expect(again(back(play(tapped), [...same.slice(0, 2), ["B", 0.1, 0.7], ...same.slice(2)]))).toBeUndefined();
  expect(again(back(play([...five, { note: "D", long: 0.08 }]), [...same, ["D", 0.08, 0.7]]))).toBeUndefined();
  expect(again(back(play([...five, { note: "D", long: 0.08 }]), same))).toBeUndefined();
  expect(again(play([...five, { note: "D", long: 0.08 }]))).toBe("The hub hasn't played the tune back.");
  expect(again(back(play(tapped), same.map(([n, long, rest], i) => [n, long, i === 2 ? 1.5 : rest])))).toBeUndefined();
});

test("a run too long to look back at isn't judged", () => {
  const w = play(TUNE); w.slide!.full = true;
  for (const check of [notes, glide]) expect(check(w)).toContain("ran for so long");
});

test("the hub's speaker plays one tone at a time", async () => {
  const w = make(), { hub } = w, heard: boolean[] = [];
  hub.onEvent = e => { if (e.type === "beep") heard.push(e.glides); };
  let ended = 0; void hub.beep(440, 1000).then(() => { ended = hub.time; });
  run(w, 0.5); void hub.beep(330, 200); run(w, 0.05); await Promise.resolve();
  expect(hub.played[0].ms).toBeCloseTo(500, 0); expect(ended).toBeGreaterThan(0.49); expect(ended).toBeLessThan(0.56); // whoever waited goes on
  run(w, 0.5); expect(hub.played[1].ms).toBe(200); // it ended by itself, and stays as it was
  expect(hub.hush()).toBe(false); expect(hub.played[1].ms).toBe(200);
  void hub.beep(294, 5000); run(w, 0.25); expect(hub.hush()).toBe(true); expect(hub.played[2].ms).toBeCloseTo(250, 0); expect(hub.busy).toBe(true); run(w, 0.05); expect(hub.busy).toBe(false);
  void hub.beep(294, 5000); run(w, 1 / 60); void hub.beep(296, 5000); run(w, 1 / 60); hub.stopAll(); expect(hub.played[4].ms).toBeLessThan(20);
  expect(heard).toEqual([false, false, false, false, true]); // only small steps close together are a glide
});

/** One of the programs as the page runs it, `dt` seconds of the simulation in each picture, with the visitors or with `player`, who is asked before each picture. */
beforeAll(async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
}, 60000);
const codes = trombone.programs.map(p => p.code);
const live = async (k: number, dt: number, { code = codes[k], player }: { code?: string; player?: (w: World, t: number) => void } = {}) => {
  const w = new World(trombone, LAST, { atStart: true }), frame = w.frame.bind(w);
  w.frame = () => { player?.(w, w.hub.time); frame(dt); };
  const ran = await runHeadless(w, code, () => "", 60);
  return ran.error ?? (ran.finished ? trombone.programs[k].check!(w) : "it never ended");
};
test("the programs reach their goals at every speed of the page", async () => {
  // 144 pictures a second, 30, and 30 at double speed; `verify` runs them with 60
  for (const [dt, k] of [[1 / 144, 0], [1 / 30, 0], [1 / 30, 1], [1 / 15, 1], [1 / 15, 2]]) expect([dt, k, await live(k, dt)]).toEqual([dt, k, undefined]);
}, 120000);

test("somebody may blow while the slide is still on its way", async () => {
  // out and in, and a blow 0.1 s after the hand has begun to pull
  const hasty = (n: number) => (w: World, t: number) => {
    const i = Math.floor(t / 0.8), on = t % 0.8;
    if (i >= n) { w.hold(null); return; }
    w.slideTo([0, 96, 24, 72, 0, 48][i % 6]); w.hold(on > 0.1 && on < 0.6 ? 0 : null);
  };
  expect(await live(0, 1 / 30, { player: hasty(12) })).toBeUndefined();
  for (const dt of [1 / 30, 1 / 15]) expect([dt, await live(2, dt, { player: hasty(6) })]).toEqual([dt, undefined]);
}, 120000);

test("one short beep after the other sounds as long as the blow, though a picture may lie between two", async () => {
  const beeps = `import distance_sensor, force_sensor, runloop\nfrom hub import port, sound\nTONES = [${NOTES.map(n => n.tone)}]\nasync def main():\n    for i in range(700):\n        if force_sensor.pressed(port.C):\n            await sound.beep(WHAT)\n        else:\n            await runloop.sleep_ms(10)\nrunloop.run(main())\n`;
  const note = beeps.replace("WHAT", "TONES[max(0, min(4, round((distance_sensor.distance(port.A) - 56) / 24)))], 100"), slide = beeps.replace("WHAT", "606 - 2 * distance_sensor.distance(port.A), 50");
  expect(await live(0, 1 / 144, { code: note })).toBeUndefined(); expect(await live(0, 1 / 30, { code: note })).toBeUndefined(); expect(await live(1, 1 / 60, { code: slide })).toBeUndefined();
  // a rest that somebody can hear is another matter
  expect(await live(0, 1 / 60, { code: note.replace("100)", "100)\n            await runloop.sleep_ms(80)") })).toContain("The hub was silent for a part of blow");
}, 120000);

test("a program that never plays is refused, however short the blows are", async () => {
  const mute = codes[0].replace(/sound\.beep\(.*\)/, "pass"); expect(mute).not.toBe(codes[0]);
  const quick = (long: number) => (w: World, t: number) => { w.slideTo([0, 24, 48][Math.floor(t / 0.8) % 3]); w.hold(t < 12 * 0.8 && t % 0.8 > 0.3 && t % 0.8 < 0.3 + long ? 0 : null); };
  for (const [dt, long] of [[1 / 60, 0.17], [1 / 15, 0.33]]) {
    expect(await live(0, dt, { code: mute, player: quick(long) })).toContain("The hub was silent for a part of blow 1.");
    expect(await live(0, dt, { player: quick(long) })).toBeUndefined();
  }
}, 120000);

test("in the browser a tone ends with the clock of the simulation, and soon when that stands still", () => {
  /** A stand-in for the browser's sound: when each tone began and ended, in seconds of its own clock. */
  const tones: { freq: number; from: number; to: number }[] = [], audio = { currentTime: 0 };
  class Fake {
    destination = {};
    get currentTime() { return audio.currentTime; }
    createGain() { return { gain: { value: 0, setTargetAtTime() {} }, connect() {} }; }
    createOscillator() { const x = { freq: 0, from: 0, to: Infinity }; return { frequency: { set value(f: number) { x.freq = f; } }, connect() {}, start() { x.from = audio.currentTime; tones.push(x); }, stop(t = audio.currentTime) { x.to = t; } }; }
  }
  const had = (globalThis as Record<string, unknown>).AudioContext; (globalThis as Record<string, unknown>).AudioContext = Fake;
  try {
    for (const speed of [1, 2]) {
      tones.length = 0; audio.currentTime = 0;
      const w = make(), on = (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) { audio.currentTime += 1 / 60; w.frame(speed / 60); } };
      void w.hub.beep(440, 1000); on(1.2 / speed); void w.hub.beep(330, 1000); on(0.6 / speed); const cut = audio.currentTime; w.hub.stopAll();
      expect(tones.map(x => x.freq)).toEqual([440, 330]);
      expect(tones[0].to).toBeGreaterThan(0.99 / speed); expect(tones[0].to).toBeLessThan(1 / speed + 0.06); expect(tones[1].to).toBeLessThan(cut + 0.04);
      // one slow picture in the middle doesn't break it
      tones.length = 0; void w.hub.beep(392, 60000); for (let i = 0; i < 12; i++) { on(0.1 + i / 60); audio.currentTime += 0.25; w.frame(1 / 30); } expect(tones).toHaveLength(1); w.hub.hush();
      // the tab is hidden: no pictures any more. When it is back, the tone goes on
      tones.length = 0; void w.hub.beep(294, 60000); on(1); const away = audio.currentTime; audio.currentTime += 20;
      expect(tones).toHaveLength(1); expect(tones[0].to).toBeLessThan(away + 0.31);
      on(0.5); expect(tones).toHaveLength(2); w.hub.hush(); expect(tones[1].to).toBeLessThan(audio.currentTime + 0.04);
      tones.length = 0; void w.hub.beep(0, 500); void w.hub.beep(440, 500, 0); on(0.2); expect(tones).toHaveLength(0);
    }
  } finally { (globalThis as Record<string, unknown>).AudioContext = had; }
});

test("the strip shows the notes, the lowest at the bottom", () => {
  const w = play(TUNE.slice(0, 4)), html = renderToStaticMarkup(createElement(Notes, { world: w }));
  expect(html).toContain("Notes played: 4"); const high = (name: string) => +new RegExp(`y="([\\d.]+)"[^>]*>${name}<`).exec(html)![1];
  expect(["B", "A", "G", "E", "D"].map(high)).toEqual(["B", "A", "G", "E", "D"].map(high).sort((a, b) => a - b)); expect(high("B")).toBeLessThan(high("D"));
});
