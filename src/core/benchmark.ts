import { SCENARIOS } from "../data/scenarios";
import type {
  AlgorithmType,
  ScenarioConfig,
  SearchResult,
} from "../types/simulation";
import { runSearch } from "./searchEngine";

export interface BenchmarkEntry {
  scenarioId: string;
  scenarioTitle: string;
  algorithm: AlgorithmType;
  foundGoal: boolean;
  totalCost: number;
  recoveredWeight: number;
  targetWeight: number;
  usedPower: number;
  availablePower: number;
  nodesExpanded: number;
  nodesGenerated: number;
  executionTimeMs: number;
  solutionNames: string[];
}

const ALGORITHMS: AlgorithmType[] = ["ucs", "greedy", "astar"];

export function benchmarkScenario(
  scenario: ScenarioConfig,
  runsPerCombo = 5,
): BenchmarkEntry[] {
  const serviceNameById = new Map(scenario.services.map((s) => [s.id, s.name]));
  const entries: BenchmarkEntry[] = [];

  for (const algorithm of ALGORITHMS) {
    // Pequeño calentamiento para estabilizar medición en JS/TS
    // runSearch(algorithm, scenario, false);

    let timeSum = 0;
    let lastResult: SearchResult | null = null;

    for (let r = 0; r < runsPerCombo; r++) {
      const res = runSearch(algorithm, scenario, false);
      timeSum += res.executionTimeMs;
      lastResult = res;
    }

    if (!lastResult) continue;

    entries.push({
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      algorithm,
      foundGoal: lastResult.foundGoal,
      totalCost: lastResult.totalCost,
      recoveredWeight: lastResult.recoveredWeight,
      targetWeight: scenario.targetWeight,
      usedPower: lastResult.usedPower,
      availablePower: scenario.availablePower,
      nodesExpanded: lastResult.nodesExpanded,
      nodesGenerated: lastResult.nodesGenerated,
      executionTimeMs: Number((timeSum / runsPerCombo).toFixed(4)),
      solutionNames: lastResult.solutionOrder.map(
        (id) => serviceNameById.get(id) ?? `ID-${id}`,
      ),
    });
  }

  return entries;
}

export function runAllBenchmarks(
  scenarios: ScenarioConfig[] = SCENARIOS,
  runsPerCombo = 5,
): BenchmarkEntry[] {
  const allEntries: BenchmarkEntry[] = [];

  for (const scenario of scenarios) {
    console.log(
      `\n============================================================`,
    );
    console.log(`ESCENARIO: ${scenario.title} (${scenario.id})`);
    console.log(
      `Meta: ${scenario.targetWeight} | Potencia: ${scenario.availablePower} kW | ε=${scenario.reserve} | β=${scenario.beta} | λ=${scenario.lambda}`,
    );
    console.log(`============================================================`);

    const scenarioEntries = benchmarkScenario(scenario, runsPerCombo);
    allEntries.push(...scenarioEntries);

    console.table(
      scenarioEntries.map((e) => ({
        Algoritmo: e.algorithm.toUpperCase(),
        Meta: e.foundGoal ? "SÍ" : "NO",
        Costo: e.totalCost,
        Prioridad: `${e.recoveredWeight}/${e.targetWeight}`,
        Potencia: `${e.usedPower}/${e.availablePower}`,
        Expandidos: e.nodesExpanded,
        Generados: e.nodesGenerated,
        "Tiempo (ms)": e.executionTimeMs,
        Secuencia: e.solutionNames.join(" -> ") || "-",
      })),
    );
  }

  return allEntries;
}

export function benchmarkToCsv(entries: BenchmarkEntry[]): string {
  const headers = [
    "scenarioId",
    "scenarioTitle",
    "algorithm",
    "foundGoal",
    "totalCost",
    "recoveredWeight",
    "targetWeight",
    "usedPower",
    "availablePower",
    "nodesExpanded",
    "nodesGenerated",
    "executionTimeMs",
    "solutionSequence",
  ];

  const escapeCsv = (val: string | number | boolean) => {
    const str = String(val);
    return str.includes(",") || str.includes('"') || str.includes("\n")
      ? `"${str.replace(/"/g, '""')}"`
      : str;
  };

  const lines = [
    headers.join(","),
    ...entries.map((e) =>
      [
        e.scenarioId,
        e.scenarioTitle,
        e.algorithm,
        e.foundGoal,
        e.totalCost,
        e.recoveredWeight,
        e.targetWeight,
        e.usedPower,
        e.availablePower,
        e.nodesExpanded,
        e.nodesGenerated,
        e.executionTimeMs,
        e.solutionNames.join(" > "),
      ]
        .map(escapeCsv)
        .join(","),
    ),
  ];

  return lines.join("\n");
}
