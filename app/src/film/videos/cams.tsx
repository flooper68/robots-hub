import type { Look, Video } from "../types";

const near: Look = { tag: "frame", hole: [6, 0.4, 0], zoom: 1.5, az: -10, el: -6 };

/** The cam's holes (the axle, the corner, the end of its short leg) and the lever's pin, 8 to the right, from the model. The lever lies 0.9 hole above the highest of them. */
const CAM = [[0, 0], [0, -3], [1, -3]], REST = Math.asin(0.9 / 8);
const turned = (deg: number) => { const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180); return CAM.map(([x, y]) => [x * c + y * s, y * c - x * s]); };
const lever = (deg: number) => Math.max(...turned(deg).map(([x, y]) => Math.atan2(y, 8 - x) + Math.asin(0.9 / Math.hypot(8 - x, y))));
const height = (deg: number) => 96 * (Math.sin(lever(deg)) - Math.sin(REST));
/** One turn of the cam on a strip: the lever's height at each angle, and the cam itself at the same moment. */
function Timetable({ at }: { at: number }) {
  const a = lever(at), c = turned(at).map(([x, y]) => [150 + x * 30, 330 - y * 30]), P = [150 + 240, 330], end = [P[0] - 360 * Math.cos(a), P[1] - 360 * Math.sin(a)];
  const X = (d: number) => 560 + d * 1.6, Y = (h: number) => 390 - h * 5.6, x = X(at), y = Y(height(at));
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540">
      <polyline points={c.map(p => p.join(",")).join(" ")} fill="none" stroke="#f2c230" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />
      <line x1={P[0]} y1={P[1]} x2={end[0]} y2={end[1]} stroke="#58bfdf" strokeWidth="26" strokeLinecap="round" />
      <circle cx={c[0][0]} cy={c[0][1]} r="8" fill="#18191b" /><circle cx={P[0]} cy={P[1]} r="8" fill="#18191b" />
      <rect x={X(0)} y={Y(44)} width={X(360) - X(0)} height={Y(0) - Y(44)} fill="#fff" rx="8" />
      {[0, 90, 180, 270, 360].map(d => <g key={d}><line x1={X(d)} y1={Y(44)} x2={X(d)} y2={Y(0)} stroke="#18191b" strokeOpacity="0.15" strokeWidth="2" /><text x={X(d)} y={Y(0) + 34} textAnchor="middle" fontSize="23" fontWeight="600" fill="#18191b">{d}°</text></g>)}
      <polyline points={Array.from({ length: 181 }, (_, i) => `${X(2 * i)},${Y(height(2 * i))}`).join(" ")} fill="none" stroke="#2569C2" strokeWidth="7" strokeLinejoin="round" />
      <line x1={x} y1={y} x2={x} y2={Y(0)} stroke="#18191b" strokeWidth="3" /><circle cx={x} cy={y} r="13" fill="#f2c94c" stroke="#18191b" strokeWidth="3" />
      <text x={X(0)} y={Y(44) - 18} fontSize="26" fontWeight="700" fill="#18191b">Height of the lever’s end, in one turn of the cam</text>
    </svg>
  );
}

const video: Video = {
  id: "cams", kicker: "Lesson 10.1", title: "Cams",
  scenes: [
    { show: "mech:cam", say: "Some things have to happen once in every turn, at the right moment. In a car engine, a valve has to open and shut again. A cam can do that.",
      acts: [{ look: { hole: [0, 2, 0], zoom: 1.2 } }, { turn: { to: 360, over: 9, steady: true } }] },
    { say: "The cam is the yellow part. It sticks out on one side of its axle. The blue lever lies on it by its own weight, and follows it up and down.", hold: 0.6,
      acts: [
        { look: near },
        { on: "The cam is", label: { tag: "cam", hole: [0, 1, 0.5], text: "Cam", by: [-170, 70] } },
        { on: "The blue lever", label: { tag: "lever", hole: [6, 0, 0.5], text: "Lever", by: [30, -130] } },
      ] },
    { say: "Turn it slowly. First the corner of the cam comes under the lever and lifts it. Then the lever comes down again, twice as fast. For the rest of the turn it lies still.", hold: 0.6,
      acts: [{ readouts: ["Lever end up"] }, { on: "Turn it slowly", turn: { to: 720, over: 11, steady: true } }] },
    { say: "Why? The lever lies on whatever part of the cam is on top. The end at the axle is round, so while that end is on top, the lever stays still. The corner is further from the axle. When it comes to the top, it lifts the lever.", hold: 0.6,
      acts: [
        { on: "The end at", label: { tag: "cam", hole: [0, 3, 0.5], text: "Round end", by: [-190, 110] } }, { on: "so while", turn: { to: 800, over: 2.6 } },
        { on: "The corner is", unlabel: true }, { on: "The corner is", label: { tag: "cam", hole: [0, 0, 0.5], text: "Corner", by: [-150, -40] } }, { on: "When it comes", turn: { to: 940, over: 3 } },
      ] },
    { show: "card", card: (_, t) => <Timetable at={360 * Math.min(1, Math.max(0, (t - 0.6) / 6.6))} />, say: "So the shape of the cam is a timetable for one turn. It decides when the lever rises, how high, and for how long.", hold: 0.8 },
    { card: (_, t) => <Timetable at={360 - 360 * Math.min(1, Math.max(0, (t - 1.2) / 7.4))} />, say: "Turn the cam backwards, and the timetable runs backwards too. Now the quick part is the rise, and the slow part is the fall.", hold: 1 },
    { show: "mech:cam", say: "Try it: run the program Eight steps. It turns the cam forty-five degrees at a time. In how many of the eight steps does the lever move?", hold: 1.2,
      acts: [{ reset: true }, { look: { hole: [0, 1.5, 0], zoom: 1.1, over: 0.1 } }, { readouts: ["Lever end up"] }, { tryit: "Run the program “Eight steps”. It turns the cam 45° at a time. In how many of the eight steps does the lever move?" }] },
  ],
};
export default video;
