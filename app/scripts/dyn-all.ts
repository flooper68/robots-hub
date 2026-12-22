// Every mechanism on the physics engine: sweep the hand motor out and back, and report
// how closely it follows the exact kinematics (big gaps: parts colliding or a jam).
import { modelOf } from "../src/library/models";
import { MECHANISMS } from "../src/library/mechanisms";
import { World } from "../src/sim/World";
import { Dynamics, loadRapier } from "../src/sim/dynamics";
import { dynOptions } from "../src/library/mech/kit";
const R = await loadRapier();
const ids = process.argv.slice(2).length ? process.argv.slice(2) : MECHANISMS.map(m => m.id);
for (const id of ids) {
  const def = MECHANISMS.find(m => m.id === id)!, m = modelOf(id)!, P = m.project.placements;
  const kin = new World(m.project, m.step), dyn = new World(m.project, m.step);
  dyn.useDynamics(new Dynamics(R, dyn.mech, P, i => P[i].step <= m.step, dynOptions(def, m)));
  const port = def.hand.port, lo = Math.max(def.hand.min, -360), hi = Math.min(def.hand.max, 360);
  let worst = 0, at = 0, stuck = "";
  const seq = [...Array(60).keys()].map(k => (hi * k) / 59).concat([...Array(60).keys()].map(k => hi + ((lo - hi) * k) / 59));
  for (const a of seq) {
    kin.setMotor(port, a); kin.tick(0);
    dyn.hub.motors[port as "A"]!.angle = a;
    for (let k = 0; k < 4; k++) dyn.tick(1 / 60);
    for (const j of kin.mech.joints) {
      const d = Math.abs((kin.solver.value.get(j.child) ?? 0) - (dyn.solver.value.get(j.child) ?? 0));
      if (d > worst) { worst = d; at = a; }
    }
    const got = dyn.hub.angles()[port] ?? 0;
    if (!stuck && Math.abs(got - a) > 5) stuck = `motor stuck at ${got.toFixed(0)}° (asked ${a.toFixed(0)}°)`;
  }
  console.log(`${worst > 0.15 || stuck ? "✗" : "✓"} ${id.padEnd(12)} ${def.engine === "dynamic" ? "(dyn) " : ""}max diff ${worst.toFixed(2)} at ${port}=${at.toFixed(0)} ${stuck}`);
}
