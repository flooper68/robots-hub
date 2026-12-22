// Written by scripts/index-models.ts.
import type { Project } from "./types";
import r_buggy from "./buggy";
import r_rover from "./rover";
import r_windmill from "./windmill";
import r_forklift from "./forklift";
import r_grabber from "./grabber";

export const PROJECTS: Project[] = [r_buggy, r_rover, r_windmill, r_forklift, r_grabber];
