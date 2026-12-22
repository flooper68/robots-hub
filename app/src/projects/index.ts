import { forklift } from "./forklift";
import { rover } from "./rover";
import { grabber } from "./grabber";
import { windmill } from "./windmill";
import type { Project } from "./types";

/** Every buildable robot. Add a new project file and list it here. */
export const PROJECTS: Project[] = [forklift, rover, windmill, grabber];

export const COMING_SOON = [
  { name: "Robot arm", blurb: "Grabs blocks and moves them around." },
  { name: "Line follower", blurb: "Follows a black line with the colour sensor." },
];
