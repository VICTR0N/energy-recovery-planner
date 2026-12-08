import { benchmarkToCsv, runAllBenchmarks } from "../core/benchmark";

const results = runAllBenchmarks(undefined, 10);
const csvOutput = benchmarkToCsv(results);

console.log("\n--- CSV ---");
console.log(csvOutput);
