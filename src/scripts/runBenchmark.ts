import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cwd } from "node:process";
import { benchmarkToCsv, runAllBenchmarks } from "../core/benchmark";

const results = runAllBenchmarks(undefined, 10);
const { fileName, content } = benchmarkToCsv(results);

const outputDir = join(cwd(), "output");
mkdirSync(outputDir, { recursive: true });
const filePath = join(outputDir, fileName);
writeFileSync(filePath, `${content}\n`, "utf8");

console.log(`\nCSV guardado en ${filePath}`);
