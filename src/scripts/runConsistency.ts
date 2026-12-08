import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cwd } from "node:process";
import {
  collectConsistencyEntries,
  consistencyToCsv,
} from "../core/benchmark";
import { SCENARIOS } from "../data/scenarios";

const outputDir = join(cwd(), "output");
mkdirSync(outputDir, { recursive: true });

for (const scenario of SCENARIOS) {
  const entries = collectConsistencyEntries(scenario);
  const violations = entries.filter((entry) => entry.is_consistent === 0).length;
  const filePath = join(outputDir, `consistency-${scenario.id}.csv`);

  writeFileSync(filePath, `${consistencyToCsv(entries)}\n`, "utf8");

  console.log(
    `${scenario.id}: ${entries.length} transitions, ${violations} consistency violations -> ${filePath}`,
  );
}
