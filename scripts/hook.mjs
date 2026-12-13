import { session } from "./aion-session.mjs";

try {
  const [event, root] = process.argv.slice(2);
  session(event, root);
} catch (error) {
  console.error(`AION hook: ${error.message}`);
  process.exitCode = 1;
}
