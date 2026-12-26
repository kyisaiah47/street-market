// Other sites may ask where stalls stand. They see the starting plan; the live square stays in the visitor's own page.
import { checkSpot } from "../site-actions.js";
export function registerActions(actions) { actions.register(checkSpot({ availability: "bridge", callerOrigins: ["*"] })); }
