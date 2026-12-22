import { useEffect, useState } from "react";
import type { Project } from "../projects/types";
import { Dynamics, loadRapier } from "./dynamics";
import type { World } from "./World";

/**
 * Put a robot that runs on the physics engine (project.engine "dynamic") onto it:
 * the whole robot stands on its wheels, drives by friction and pushes loose things.
 * Returns "off" for robots on exact kinematics, "loading" until the engine is ready.
 */
export function usePhysics(world: World, project: Project, step: number): "off" | "loading" | "on" {
  const dynamic = project.engine === "dynamic";
  const [state, setState] = useState<"off" | "loading" | "on">(dynamic ? "loading" : "off");
  useEffect(() => {
    if (!dynamic) { setState("off"); return; }
    let dead = false;
    setState("loading");
    loadRapier().then(R => {
      if (dead) return;
      const P = project.placements;
      world.useDynamics(new Dynamics(R, world.mech, P, i => P[i].step <= step, { freeRoot: true, start: project.start }));
      setState("on");
    });
    return () => { dead = true; world.useDynamics(null); };
  }, [world, project, step, dynamic]);
  return state;
}
