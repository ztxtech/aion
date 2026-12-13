const record = (value) => value !== null && typeof value === "object" &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));
const failure = (issue) => ({ ok: false, issues: [issue] });

export function checkForecast(input) {
  if (!record(input)) return failure("Expected a forecast object");
  const fields = ["horizon", "variables", "values", "bounds", "orderedPairs", "fixedOriginReplay"];
  const unknown = Object.keys(input).find((key) => !fields.includes(key));
  if (unknown !== undefined) return failure(`Unknown forecast field: ${unknown}`);

  const { horizon, variables, values, bounds = {}, orderedPairs = [], fixedOriginReplay } = input;
  if (!Number.isSafeInteger(horizon) || horizon < 1) return failure("Expected a positive integer horizon");
  if (!Array.isArray(variables) || !variables.length) return failure("Expected a nonempty variables array");
  const columns = new Map();
  for (const [column, name] of variables.entries()) {
    if (typeof name !== "string" || !name.trim()) return failure(`Invalid variables[${column}]`);
    if (columns.has(name)) return failure(`Duplicate variable: ${name}`);
    columns.set(name, column);
  }

  if (!record(bounds)) return failure("Expected bounds keyed by variable");
  for (const [name, limits] of Object.entries(bounds)) {
    if (!columns.has(name) || !record(limits)) return failure(`Invalid bounds for ${name}`);
    const keys = Object.keys(limits);
    if (!keys.length || keys.some((key) => !["lower", "upper"].includes(key) || !Number.isFinite(limits[key])) ||
        limits.lower > limits.upper) return failure(`Invalid bounds for ${name}`);
  }
  if (!Array.isArray(orderedPairs)) return failure("Expected an orderedPairs array");
  for (const [index, pair] of orderedPairs.entries()) {
    if (!Array.isArray(pair) || pair.length !== 2 || !columns.has(pair[0]) ||
        !columns.has(pair[1]) || pair[0] === pair[1]) return failure(`Invalid orderedPairs[${index}]`);
  }

  const matrices = { values };
  if (fixedOriginReplay !== undefined) matrices.fixedOriginReplay = fixedOriginReplay;
  for (const [field, matrix] of Object.entries(matrices)) {
    if (!Array.isArray(matrix) || matrix.length !== horizon) return failure(`${field} must have ${horizon} rows`);
    for (const [step, row] of matrix.entries()) {
      if (!Array.isArray(row) || row.length !== variables.length) {
        return failure(`${field}[${step}] must have ${variables.length} columns`);
      }
      for (const [column, value] of row.entries()) {
        if (!Number.isFinite(value)) return failure(`${field}[${step}][${column}] must be finite`);
      }
    }
  }

  const issues = [];
  for (const [step, row] of values.entries()) {
    for (const [name, column] of columns) {
      if (Object.hasOwn(bounds, name)) {
        const { lower, upper } = bounds[name];
        if (row[column] < lower || row[column] > upper) issues.push(`values[${step}] violates bounds for ${name}`);
      }
      if (fixedOriginReplay && fixedOriginReplay[step][column] !== row[column]) {
        issues.push(`fixedOriginReplay[${step}] changed ${name}`);
      }
    }
    for (const [left, right] of orderedPairs) {
      if (row[columns.get(left)] > row[columns.get(right)]) issues.push(`values[${step}] violates ${left} <= ${right}`);
    }
  }
  return { ok: issues.length === 0, issues };
}
