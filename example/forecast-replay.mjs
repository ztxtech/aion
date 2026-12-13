import { checkForecast } from "../scripts/index.mjs";

const history = [18, 20, 22];
const last = history.at(-1);
const step = last - history.at(-2);
const tomorrow = last + step;

function replay(label, predict) {
  const values = predict(24);
  const fixedOriginReplay = predict(25);
  const result = checkForecast({ horizon: 2, variables: ["sales"], values, fixedOriginReplay });
  const verdict = result.ok ? "unchanged" : result.issues.join(", ");
  console.log(`${label}: [${values.flat()}] -> [${fixedOriginReplay.flat()}]  ${verdict}`);
}

console.log(`History [${history}]. Hidden observation at t+1: 24 -> 25.`);
replay("Uses the prediction", () => [[tomorrow], [tomorrow + step]]);
replay("Uses the hidden value", actual => [[tomorrow], [actual + step]]);
