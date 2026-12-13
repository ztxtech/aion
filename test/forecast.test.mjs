import assert from "node:assert/strict";
import test from "node:test";
import { checkForecast } from "../scripts/forecast.mjs";

const forecast = {
  horizon: 2,
  variables: ["maxTemp", "minTemp"],
  values: [[8, -2], [10, 10]],
  bounds: { minTemp: { lower: -2 }, maxTemp: { lower: 0, upper: 10 } },
  orderedPairs: [["minTemp", "maxTemp"]],
};

test("accepts inclusive bounds, named order and unconstrained negative values", () => {
  const success = { ok: true, issues: [] };
  assert.deepEqual(checkForecast(forecast), success);
  assert.deepEqual(checkForecast({ horizon: 1, variables: ["delta"], values: [[-100]] }), success);
});

test("rejects invalid horizon, variable schema, shape and sparse or nonfinite values", () => {
  const base = { horizon: 2, variables: forecast.variables, values: forecast.values };
  assert.equal(checkForecast(null).ok, false);
  for (const horizon of [undefined, 0, -1, 1.5, "2", 1, 3]) {
    assert.equal(checkForecast({ ...base, horizon }).ok, false);
  }
  for (const variables of [[], ["maxTemp", "maxTemp"], [" ", "minTemp"], [1, "minTemp"], Array(2)]) {
    assert.equal(checkForecast({ ...base, variables }).ok, false);
  }
  for (const values of [null, [8, 9], [[1, 2], [3]], [[1, 2, 3], [4, 5, 6]], Array(2), [Array(2), [2, 1]]]) {
    assert.equal(checkForecast({ ...base, values }).ok, false);
  }
  for (const invalid of [NaN, Infinity, -Infinity, null, "1"]) {
    assert.equal(checkForecast({ ...base, values: [[2, invalid], [2, 1]] }).ok, false);
  }
});

test("rejects malformed constraints and unknown names without running callbacks", () => {
  const callback = () => assert.fail("unexpected callback");
  for (const bounds of [null, [], { typo: { lower: 0 } }, { minTemp: {} }, { minTemp: { low: 0 } },
    { minTemp: { lower: 2, upper: 1 } }, { maxTemp: { upper: Infinity } }, { minTemp: { lower: callback } }]) {
    assert.equal(checkForecast({ ...forecast, bounds }).ok, false);
  }
  for (const orderedPairs of [null, callback, [null], [["minTemp"]], [["minTemp", "unknown"]],
    [["minTemp", "minTemp"]], [["minTemp", "maxTemp", "extra"]]]) {
    assert.equal(checkForecast({ ...forecast, orderedPairs }).ok, false);
  }
  assert.equal(checkForecast({ ...forecast, constraints: callback }).ok, false);
});

test("reports supplied constraint violations by time step without changing the input", () => {
  const input = { ...forecast, values: [[11, -3], [8, 9]] };
  const original = structuredClone(input);
  assert.deepEqual(checkForecast(input), { ok: false, issues: [
    "values[0] violates bounds for maxTemp",
    "values[0] violates bounds for minTemp",
    "values[1] violates minTemp <= maxTemp",
  ] });
  assert.deepEqual(input, original);
});

test("compares explicit fixed-origin replay at exact precision and validates its shape", () => {
  assert.equal(checkForecast({ ...forecast, fixedOriginReplay: structuredClone(forecast.values) }).ok, true);
  const fixedOriginReplay = [[8, -2 + Number.EPSILON], [10, 10]];
  assert.deepEqual(checkForecast({ ...forecast, fixedOriginReplay }), {
    ok: false, issues: ["fixedOriginReplay[0] changed minTemp"],
  });
  for (const invalid of [null, [], [[8, -2], [10]], [[8, NaN], [10, 10]], () => assert.fail()]) {
    assert.equal(checkForecast({ ...forecast, fixedOriginReplay: invalid }).ok, false);
  }
});
