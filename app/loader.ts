import type { Plugin } from "vite";
import { gearPath, holePath } from "./src/gear";

/**
 * The loader: a 7-hole beam with three meshed gears (28, 20 and 12 teeth), turning at the
 * speeds their teeth give them. It is written into index.html, so it shows before the app's
 * code arrives. Each part is a stack of flat shapes in CSS 3D and only transforms move, which
 * the browser animates apart from the page's own work: it keeps turning while parts are read.
 * (Not opacity on the gears: a see-through group is drawn flat.)
 * src/boot.ts fills in the progress and removes it.
 */
const MM = 3.6;                       // pixels a millimetre
const STUD = 8 * MM;                  // hole spacing
const W = 7 * STUD, H = STUD;         // the beam
const GAP = 1.5;                      // pixels between the layers of a stack

const mix = (a: string, b: string, t: number) => "#" + [1, 3, 5].map(i => {
  const x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16);
  return Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
}).join("");
const f = (n: number) => +n.toFixed(2);

/** One flat shape of a stack, `z` pixels up. */
const layer = (w: number, h: number, z: number, body: string, box = `${f(-w / 2)} ${f(-h / 2)} ${f(w)} ${f(h)}`) =>
  `<svg width="${f(w)}" height="${f(h)}" viewBox="${box}" style="transform:translate(-50%,-50%) translateZ(${f(z)}px)">${body}</svg>`;

function beam() {
  const n = 9, r = H / 2 - .5;
  const holes = Array.from({ length: 7 }, (_, i) => holePath(f((i - 3) * STUD), 0, 2.5 * MM)).join("");
  const outline = `M${f(-W / 2 + H / 2)} ${-r}H${f(W / 2 - H / 2)}a${r} ${r} 0 0 1 0 ${2 * r}H${f(-W / 2 + H / 2)}a${r} ${r} 0 0 1 0 ${-2 * r}z`;
  let s = "";
  for (let i = 0; i < n; i++) {
    const top = i === n - 1;
    s += layer(W, H, i * GAP, `<path fill-rule="evenodd" fill="${top ? "#34373d" : mix("#0f1012", "#202226", i / n)}" d="${outline}${holes}"/>`
      + (top ? Array.from({ length: 7 }, (_, k) => `<circle cx="${f((k - 3) * STUD)}" r="${f(3.05 * MM)}" fill="none" stroke="#4a4e56" stroke-width="1.6"/>`).join("") : ""));
  }
  return s;
}

function gear(teeth: number, hole: number, dark: string, light: string, order: number) {
  const n = 9, size = (teeth + 2) * MM + 2, base = 9 * GAP + 1;
  // bigger gears have a ring of round holes, like the real ones
  const ring = teeth >= 20 ? { r: (teeth === 28 ? 8.6 : 6.1) * MM, d: (teeth === 28 ? 2.1 : 1.3) * MM, n: teeth === 28 ? 6 : 4 } : null;
  const holes = ring ? Array.from({ length: ring.n }, (_, i) => {
    const a = (i + .5) / ring.n * Math.PI * 2;
    return holePath(f(Math.cos(a) * ring.r), f(Math.sin(a) * ring.r), f(ring.d));
  }).join("") : "";
  let s = "";
  for (let i = 0; i < n; i++) {
    const top = i === n - 1, z = i / (n - 1) * 2 - 1;            // −1 at the bottom face, 1 at the top
    const tooth = 1 - Math.abs(z) * .55;                         // the teeth taper to both faces
    s += layer(size, size, base + i * GAP, `<path fill-rule="evenodd" fill="${top ? light : mix(dark, light, i / n * .6)}" d="${gearPath(teeth, MM, tooth)}${holes}"/>`
      + (top ? `<circle r="${f(3.7 * MM)}" fill="${mix(light, "#ffffff", .28)}"/>` : ""));
  }
  // the axle through it: a cross, a little higher than the gear
  const a = 2.35 * MM, b = .92 * MM;
  const cross = `M${f(-b)} ${f(-a)}H${f(b)}V${f(-b)}H${f(a)}V${f(b)}H${f(b)}V${f(a)}H${f(-b)}V${f(b)}H${f(-a)}V${f(-b)}H${f(-b)}z`;
  for (let i = 0; i < 5; i++) s += layer(5 * MM, 5 * MM, base + (n - 1 + i) * GAP + .5, `<path fill="${i === 4 ? "#8b9099" : "#5b5f67"}" d="${cross}"/>`);
  // neighbours turn opposite ways, slower the more teeth; the middle one starts half a tooth on, so they mesh
  const from = order === 1 ? 180 / teeth : 0, turn = order % 2 ? -360 : 360;
  return `<div class="boot-gear" style="left:${f((hole - 3) * STUD)}px;--i:${order}"><div class="boot-turn" style="--a:${from}deg;--b:${from + turn}deg;animation-duration:${f(teeth * .26)}s">${s}</div></div>`;
}

const CSS = `
#boot{position:fixed;inset:0;z-index:100;display:grid;place-content:center;justify-items:center;background:#fff;color:#18191b;font:400 13px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;transition:opacity .22s ease-out}
#boot.done{opacity:0;pointer-events:none}
#boot>*{animation:boot-in .3s .12s both ease-out}
.boot-stage{position:relative;width:min(300px,86vw);height:214px}
.boot-stage div{position:absolute;transform-style:preserve-3d}
.boot-model{left:50%;top:54%;width:0;height:0;transform:rotateX(52deg) rotateZ(-32deg)}
.boot-stage svg{position:absolute;left:0;top:0;display:block}
.boot-shadow{left:-128px;top:-46px;width:256px;height:108px;border-radius:54px;background:rgba(24,25,27,.2);filter:blur(16px);transform:translate3d(-6px,14px,-10px)}
.boot-gear{top:0;animation:boot-drop .5s calc(.2s + var(--i)*.13s) both cubic-bezier(.3,1.25,.5,1)}
.boot-turn{left:0;top:0;animation:boot-turn 8s linear infinite}
.boot-text{display:flex;gap:7px;margin-top:14px;font-weight:500}
.boot-count{color:#6e727a;font-weight:400;font-variant-numeric:tabular-nums}
.boot-bar{width:176px;height:3px;margin-top:11px;border-radius:2px;background:#ebebee;overflow:hidden}
.boot-bar i{display:block;height:100%;border-radius:2px;background:#2569c2;transform-origin:0 50%;animation:boot-slide 1.5s ease-in-out infinite}
.counting .boot-bar i{animation:none;transform:scaleX(var(--p,0));transition:transform .18s linear}
#boot a{color:#2569c2}
#boot.failed .boot-turn,#boot.failed .boot-bar{animation-play-state:paused}
#boot.failed .boot-bar{visibility:hidden}
@keyframes boot-in{from{opacity:0}}
@keyframes boot-drop{from{transform:translateZ(90px) scale3d(.01,.01,.01)}}
@keyframes boot-turn{from{transform:rotate(var(--a))}to{transform:rotate(var(--b))}}
@keyframes boot-slide{from{transform:translateX(-60%) scaleX(.4)}to{transform:translateX(110%) scaleX(.4)}}
@media (prefers-reduced-motion:reduce){.boot-gear{animation:none}.boot-turn{animation:none;transform:rotate(var(--a))}.boot-bar i{animation:none;transform:scaleX(0)}}
`;

// a file that doesn't arrive, or code that fails before the first screen, would leave the gears turning for ever
const SCRIPT = `
addEventListener("error",function(e){var b=document.getElementById("boot"),t=e.target;
if(!b||b.className.indexOf("failed")>=0||!(e.error||t&&t.tagName==="SCRIPT"))return;b.classList.add("failed");
b.querySelector(".boot-label").textContent="The workshop didn't load.";
var a=document.createElement("a");a.href="";a.textContent="Try again";a.onclick=function(x){x.preventDefault();location.reload()};
b.querySelector(".boot-count").replaceChildren(a)},true);
`;

const markup = () => `<div id="boot">
<div class="boot-stage" aria-hidden="true"><div class="boot-model"><div class="boot-shadow"></div>${beam()}${gear(28, 1, "#b98a12", "#f2c94c", 0)}${gear(20, 4, "#173f78", "#3f82d8", 1)}${gear(12, 6, "#8d9199", "#eceef1", 2)}</div></div>
<div class="boot-text"><span class="boot-label" role="status">Loading the workshop</span><span class="boot-count"></span></div>
<div class="boot-bar" role="progressbar" aria-label="Loading"><i></i></div>
<noscript>The workshop needs JavaScript.</noscript>
</div>`;

export function loader(): Plugin {
  return {
    name: "loader",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        // stylesheets in the head hold back the first paint; after the loader they only hold back the app
        const sheets: string[] = [];
        html = html.replace(/[ \t]*<link\b[^>]*rel="stylesheet"[^>]*>\n?/g, m => { sheets.push(m.trim()); return ""; });
        return html
          .replace("</head>", () => `<style>${CSS}</style>\n<script>${SCRIPT}</script>\n</head>`)
          .replace("<!-- loader -->", () => `${markup()}\n${sheets.join("\n")}`);
      },
    },
  };
}
