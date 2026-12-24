import type { Video } from "../types";

const video: Video = {
  id: "docs-make-a-plan", kicker: "Docs", title: "Make your own plan",
  scenes: [
    { show: "app", say: "A plan is a robot of your own. The quickest way to learn is to change one that works. So press New plan, and start from a copy of the windmill.", hold: 0.6,
      acts: [{ go: "#/build" }, { on: "So press", click: "text=New plan" }, { on: "of the windmill", wait: -0.4, click: "dialog .startcard:nth-of-type(5)" }] },
    { say: "This is the editor. The parts you can add are on the left. The build steps are on the right.", hold: 0.6,
      acts: [{ wait: -0.1, click: "dialog .btn.primary" }, { on: "The parts you", point: ".palettesearch" }, { on: "The build steps", point: "text=Pins in the hub" }] },
    { say: "Open the step with the sails. Its parts are listed below. Choose one of the long beams.", hold: 0.8, acts: [{ click: "text=Sails" }, { on: "Its parts are", wheel: { sel: ".steplist", by: 420 } }, { on: "Choose one", click: "text=Beam 11 (magenta)" }] },
    { say: "Give it another colour. Under Size you can make it longer or shorter.", hold: 0.8, acts: [{ click: "[aria-label=yellow]" }, { on: "Under Size", point: "text=Size" }] },
    { say: "To add a part, take it from the left. Here it is a long pin, to hold a beam of your own. The blue rings show every hole where it fits. Click one to put it there.", hold: 1.2,
      acts: [{ wheel: { sel: ".editstage canvas", by: -700 } }, { wait: 0.7, click: "text=Long pin" }, { on: "Click one", click: "at=0.589,0.672 .editstage" }, { on: "Click one", wait: 1.8, key: "Escape" }] },
    { say: "The button at the top still says Everything is joined. If a part hangs loose, it says so there.", hold: 0.6, acts: [{ point: ".checkchip" }, { on: "Everything is joined", see: "text=Everything is joined" }] },
    { say: "Build it opens your plan like any other robot, one step at a time. Export saves it as a file. Do that for plans you want to keep, because they live only in this browser.", hold: 0.8,
      acts: [{ point: "text=Build it" }, { on: "Export saves", point: "text=Export" }] },
    { say: "Try it: copy the windmill, and make one of the long beams two holes longer. The button still says Everything is joined. Is the axle still in the middle hole of the beam?", hold: 1,
      acts: [{ click: "text=Sails" }, { wait: 0.8, wheel: { sel: ".steplist", by: 420 } }, { on: "and make one", click: "text=Beam 11 (magenta)" }, { on: "The button still", point: "text=Size" }] },
  ],
};
export default video;
