import { createContext, useContext } from "react";
import * as THREE from "three";

/** 1 scene unit = one hole pitch = 8 mm. */
export const MM = 1 / 8;

/** Plastic colours used by the set's parts. */
/** Plastic colours of the parts, from the official spec sheet where it gives them (see docs/part-spec.md). */
export const PLASTIC = {
  white: "#f4f4f4", // White 01
  lightGrey: "#a0a5a9", // Medium Stone Grey 194
  darkGrey: "#6c6e68", // Dark Stone Grey
  black: "#1d1d20", // Black 26 (rendered a touch lighter than #000)
  yellow: "#fac80a", // Bright Yellow 24
  azure: "#58bfdf", // Medium Azure 322 (#68C3E2), slightly deeper as real plastic reads
  blue: "#1e5aa8", // Bright Blue 23
  red: "#b40000", // Bright Red 21
  magenta: "#901f76", // Bright Reddish Violet 124
  tan: "#e4cd9e", // Brick Yellow 5
  rubber: "#202224",
  wood: "#c2925a",
  cardboard: "#c99a5e",
} as const;

export type Finish = "plastic" | "matte" | "rubber" | "transparent" | "glow" | "decal" | "frosted";

const cache = new Map<string, THREE.Material>();
/** Every highlighted material, so one frame loop can pulse them all. */
export const highlightMaterials = new Set<THREE.MeshPhysicalMaterial>();

export type Look = "normal" | "highlight" | "ghost";

function create(color: string, finish: Finish, look: Look): THREE.Material {
  const highlight = look === "highlight";
  const c = new THREE.Color(color);
  let m: THREE.MeshPhysicalMaterial;
  switch (finish) {
    case "rubber":
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.75, metalness: 0 });
      break;
    case "matte":
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.6, metalness: 0 });
      break;
    case "transparent":
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, transmission: 0.6, thickness: 0.3, transparent: true, opacity: 0.85 });
      break;
    case "decal":
      // flat marks drawn on top of a face (hole openings, prints): never z-fight with it
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      break;
    case "frosted":
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.3 });
      break;
    case "glow":
      m = new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.3 });
      break;
    default:
      // ABS: smooth, slightly glossy (black a bit rougher, so its edges still catch light)
      m = c.getHSL({ h: 0, s: 0, l: 0 }).l < 0.15
        ? new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.45, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3 })
        : new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.25 });
  }
  if (look === "ghost") {
    // upcoming / dimmed parts: pale grey, see-through (design: #C9CCD2 at .28)
    m.color = new THREE.Color("#c9ccd2"); m.transparent = true; m.opacity = 0.28; m.depthWrite = false; m.transmission = 0; m.clearcoat = 0;
    return m;
  }
  if (highlight && finish !== "glow" && finish !== "decal") {
    // a soft blue glow; the blue outline does the rest
    m.emissive = c.clone().lerp(new THREE.Color("#2569c2"), 0.6);
    m.emissiveIntensity = 0.3;
    highlightMaterials.add(m);
  }
  return m;
}

/** Shared material lookup: parts never create their own materials. */
export function getMaterial(color: string, finish: Finish = "plastic", look: Look = "normal") {
  const key = `${color}|${finish}|${look}`;
  let m = cache.get(key);
  if (!m) cache.set(key, (m = create(color, finish, look)));
  return m;
}

/** "highlight" inside the parts added in the current step, "ghost" for faded parts in focus mode. */
export const LookContext = createContext<Look>("normal");

export function useMat(color: string, finish: Finish = "plastic") {
  return getMaterial(color, finish, useContext(LookContext));
}
