#!/usr/bin/env node
// CLI: interactively prompt for a new administrator password and print its
// shared-format scrypt hash. Never writes the password to disk.

import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { hashPassword } from "../src/admin-auth.mjs";

const rl = createInterface({ input: stdin, output: stdout });
const password = await rl.question("New administrator password: ");
rl.close();

try {
  const hash = hashPassword(password);
  console.log(hash);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
