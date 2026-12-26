// Shares the haggling tool with other sites. It shows only what a visitor to this page can also find out by haggling here.
import { weighOffer } from "../weigh-offer.js";
export function registerActions(actions) { actions.register(weighOffer({ availability: "bridge", callerOrigins: ["*"] })); }
