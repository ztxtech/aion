import { initialize } from "./aion-session.mjs";
import { explore as updateExploration } from "./explore.mjs";
import { reflect as updateReflection } from "./reflect.mjs";

export { guide, listGuides } from "./guide.mjs";
export { selectChecks } from "./research-checks.mjs";
export { checkForecast } from "./forecast.mjs";
export { dispatch, status, report, review } from "./orca.mjs";

export function explore(event) {
  initialize(process.cwd());
  return updateExploration(event);
}

export function reflect(event) {
  initialize(process.cwd());
  return updateReflection(event);
}
