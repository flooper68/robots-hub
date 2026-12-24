import type { Video } from "../types";

const video: Video = {
  id: "docs-make-a-mechanism", kicker: "Docs", title: "Make your own mechanism",
  scenes: [
    { show: "app", say: "A mechanism is a small machine with one idea. Here you make one from a motor and two gears. Press New mechanism, and start from a motor on a frame.", hold: 0.8,
      acts: [{ go: "#/mechanisms" }, { on: "Press New", click: "text=New mechanism" }, { on: "a motor on a frame", wait: 0.8, click: "dialog .btn.primary" }] },
    { say: "The motor already has an axle in it. Take a small gear from the left, with twelve teeth. Blue rings show where it fits. Click the ring on the axle, and the gear is there.", hold: 1.6,
      acts: [{ wait: 0.3, wheel: { sel: ".editstage canvas", by: -700 } }, { on: "Take a small", click: ".palettesearch input" }, { on: "Take a small", wait: 0.8, type: "gear 12" }, { on: "with twelve", wait: 0.8, click: ".palettecard" }, { on: "Click the ring", click: "at=0.445,0.32 .editstage" }] },
    { say: "The big gear will have thirty-six teeth. It needs an axle of its own, in the long beam. How far away? Together the gears have forty-eight teeth. On these parts, sixteen teeth together need a distance of one hole. Three times sixteen is forty-eight, so the axles are three holes apart.", hold: 1.2,
      acts: [{ key: "Escape" }, { wait: 0.3, click: ".palettesearch input" }, { wait: 1.1, key: "ControlOrMeta+A" }, { wait: 1.3, type: "axle 5" }, { on: "It needs an axle", click: ".palettecard" }, { on: "Together the", point: "at=0.476,0.30 .editstage" }, { on: "Together the", big: <>12 + 36 = 48 teeth</> }, { on: "Three times sixteen", big: <>12 + 36 = 48 teeth <small>48 ÷ 16 = 3 holes apart</small></> }, { on: "so the axles", click: "at=0.564,0.291 .editstage" }] },
    { say: "Now hold the big gear over it. The square bracket keys slide it in, until its teeth meet the small gear's. Then put it down. The button at the top says Everything is joined.", hold: 2.2,
      acts: [{ key: "Escape" }, { big: null }, { wait: 0.3, click: ".palettesearch input" }, { wait: 1.1, key: "ControlOrMeta+A" }, { wait: 1.3, type: "gear 36" }, { wait: 2.2, click: ".palettecard" }, { wait: 3.4, point: "at=0.589,0.321 .editstage" }, { on: "slide it in", wait: 0.6, key: "[" }, { on: "slide it in", wait: 1.4, key: "[" }, { on: "Then put it", key: "Enter" }, { on: "Everything is joined", point: ".checkchip" }, { on: "Everything is joined", wait: 1, see: "text=Everything is joined" }] },
    { say: "Try it opens its page. Turn the motor once. The big gear goes a third of the way round. If it stayed still, the teeth wouldn't meet.", hold: 1.6,
      acts: [{ key: "Escape" }, { wait: 0.2, click: "text=Try it" }, { on: "Turn the motor", drag: { sel: "input[type=range]", to: 0.75, over: 2.4 } }, { on: "If it stayed", see: "text=120°" }, { on: "If it stayed", wait: 0.1, zoom: ".readgrid" }] },
    { say: "Go back to edit it, and say what it does under About it. Your mechanisms are kept in this browser. Export saves one as a file.", hold: 0.6,
      acts: [{ zoom: null }, { wait: 0.3, click: "text=Edit" }, { on: "under About it", wait: -0.6, click: "text=About it" }, { on: "Export saves", point: "text=Export" }] },
    { say: "Try it: swap the two gears. Click each one, and choose its teeth under Size. The axles stay where they are. When the motor turns once, how many times does the small gear turn?", hold: 1.4, acts: [{ on: "Click each one", click: "at=0.51,0.37 .editstage" }, { on: "Click each one", wait: 1.2, point: "text=Size" }, { on: "When the motor", click: "text=Try it" }] },
  ],
};
export default video;
