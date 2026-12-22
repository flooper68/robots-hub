import * as THREE from "three";
import type { V3 } from "../projects/types";

/** Euler angles that turn the part's x and y axes into the given directions. */
export function orient(xTo: V3, yTo: V3): V3 {
  const x = new THREE.Vector3(...xTo), y = new THREE.Vector3(...yTo), z = x.clone().cross(y);
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return [e.x, e.y, e.z];
}
