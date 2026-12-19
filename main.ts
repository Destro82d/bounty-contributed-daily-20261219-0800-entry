// Entry for the make.fun contributed house, edition
// bounty-contributed-daily-20261219-0800.
//
// The sponsored bounty named in BOUNTY.json beside this file is the real
// entry: "Money You Found: One Line", opened after this house edition
// opened. The house reads, from its own database, the fees that bounty's
// counted entrants paid, and scores this entry on that money once at
// least three counted people have paid.
//
// This program therefore has one narrow job: prove BOUNTY.json has the
// shape the gate expects, copy its exact bytes to the output folder, and
// read the copy back to confirm nothing changed in transit. Any surprise
// stops the run loudly instead of handing the gate a file it would refuse.
//
// Node 22 standard library only. No network, no clock, no randomness, so
// the same input always produces the same output bytes.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BOUNTY_FILE = "BOUNTY.json";
// A bounty address is https://make.fun/bounty/<slug>; a slug is lowercase
// letters, digits and single hyphens between them.
const ADDRESS = /^https:\/\/make\.fun\/bounty\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

class BadEntry extends Error {}

function refuse(reason: string): never {
  throw new BadEntry(reason);
}

// Check the contract the gate enforces: a JSON object whose "bounties"
// field is a non-empty list of distinct bounty addresses, and which does
// not also carry the single-bounty "url" form.
function validate(raw: Buffer): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.toString("utf8"));
  } catch {
    refuse(`${BOUNTY_FILE} is not valid JSON`);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    refuse(`${BOUNTY_FILE} must contain a JSON object`);
  }
  const fields = parsed as Record<string, unknown>;
  if ("url" in fields) {
    refuse(`${BOUNTY_FILE} must use "bounties" or "url", never both`);
  }
  const list = fields.bounties;
  if (!Array.isArray(list) || list.length === 0) {
    refuse(`${BOUNTY_FILE} must name at least one bounty`);
  }
  if (list.length > 100) {
    refuse(`${BOUNTY_FILE} names more than 100 bounties`);
  }
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item !== "string" || !ADDRESS.test(item)) {
      refuse(`not a make.fun bounty address: ${JSON.stringify(item)}`);
    }
    if (seen.has(item)) {
      refuse(`bounty named twice: ${item}`);
    }
    seen.add(item);
  }
  return list as string[];
}

function main(): void {
  // The grader mounts the repository at /bot and collects /output; the
  // environment overrides let the same program run in a plain checkout.
  const here = dirname(fileURLToPath(import.meta.url));
  const sourceDir = process.env.MAKEFUN_BOT_DIR ?? (here === "/" ? "/bot" : here);
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const sourcePath = resolve(join(sourceDir, BOUNTY_FILE));
  const raw = readFileSync(sourcePath);
  // The gate caps BOUNTY.json at 16384 bytes; refuse locally past that
  // instead of letting the house refuse the whole entry for it.
  if (raw.byteLength > 16384) {
    refuse(`${BOUNTY_FILE} is ${raw.byteLength} bytes, over the 16384 cap`);
  }
  const named = validate(raw);
  mkdirSync(outputDir, { recursive: true });
  const targetPath = join(outputDir, BOUNTY_FILE);
  writeFileSync(targetPath, raw);
  const written = readFileSync(targetPath);
  if (!written.equals(raw)) {
    refuse("the copied BOUNTY.json does not match the repository copy");
  }
  console.log(`handed over ${named.length} bounty address(es):`);
  for (const address of named) {
    console.log(`  ${address}`);
  }
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`entry refused locally: ${message}`);
  process.exit(1);
}
