import { SCENARIOS } from "../data/scenarios";
import type {
  AlgorithmType,
  ScenarioConfig,
  SearchResult,
} from "../types/simulation";
import {
  buildGraphBitmasks,
  canActivateService,
  setBit,
} from "./bitmask";
import { heuristicEstimate, transitionCost } from "./costAndHeuristic";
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

export interface ConsistencyEntry {
  current_mask: number; // o string en binario: mask.toString(2)
  next_mask: number; // maskActual | (1 << i)
  act_id: number; // índice del servicio activado
  w_re: number; // max(0, W_crit - W_alcanzada(maskActual))
  current_h: number; // h(s)
  cost_plus_next_h: number; // c(s, ACTIVAR(i), s') + h(s')
  margin: number; // costo_mas_h_sig - h_actual
  is_consistent: number; // 1 si margen >= -1e-9, 0 si hay violación
}

export interface CsvExport {
  fileName: string;
  content: string;
}

const ALGORITHMS: AlgorithmType[] = ["ucs", "greedy", "astar"];

let csvExportSequence = 0;

// Nombre único: marca de tiempo + secuencia del proceso + sufijo aleatorio,
// para que ejecuciones repetidas (incluso en el mismo milisegundo) no se sobrescriban
export function createUniqueCsvFileName(prefix: string): string {
  csvExportSequence += 1;
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${timestamp}-${csvExportSequence}-${randomSuffix}.csv`;
}

function escapeCsv(val: string | number | boolean): string {
  const str = String(val);
  return str.includes(",") || str.includes('"') || str.includes("\n")
    ? `"${str.replace(/"/g, '""')}"`
    : str;
}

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

export function benchmarkToCsv(
  entries: BenchmarkEntry[],
  fileNamePrefix = "benchmark",
): CsvExport {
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

  return {
    fileName: createUniqueCsvFileName(fileNamePrefix),
    content: lines.join("\n"),
  };
}

export function collectConsistencyEntries(
  scenario: ScenarioConfig,
): ConsistencyEntry[] {
  const services = scenario.services;
  const n = services.length;
  const bitmasks = buildGraphBitmasks(services);

  let initialMask = 0;
  for (const id of scenario.initialActiveIds ?? []) {
    initialMask = setBit(initialMask, id);
  }

  const entries: ConsistencyEntry[] = [];
  const visited = new Set<number>([initialMask]);
  const queue: number[] = [initialMask];

  while (queue.length > 0) {
    const currentMask = queue.shift()!;
    const currentWeight = bitmasks.totalWeight[currentMask];
    const currentPower = bitmasks.totalPower[currentMask];

    // Los estados meta no se expanden, igual que en la búsqueda
    if (currentWeight >= scenario.targetWeight) {
      continue;
    }

    const currentH = heuristicEstimate(
      currentMask,
      currentWeight,
      currentPower,
      services,
      bitmasks,
      scenario,
    );
    const remainingWeight = Math.max(0, scenario.targetWeight - currentWeight);

    for (let i = 0; i < n; i++) {
      const check = canActivateService(
        i,
        currentMask,
        bitmasks.reqMask,
        currentPower,
        services[i].power,
        scenario.availablePower,
      );

      if (!check.ok) continue;

      const nextMask = setBit(currentMask, i);
      const nextWeight = bitmasks.totalWeight[nextMask];
      const nextPower = bitmasks.totalPower[nextMask];
      const nextH = heuristicEstimate(
        nextMask,
        nextWeight,
        nextPower,
        services,
        bitmasks,
        scenario,
      );
      const costPlusNextH =
        transitionCost(services[i], currentPower, scenario) + nextH;
      const margin = costPlusNextH - currentH;

      entries.push({
        current_mask: currentMask,
        next_mask: nextMask,
        act_id: i,
        w_re: remainingWeight,
        current_h: currentH,
        cost_plus_next_h: costPlusNextH,
        margin,
        is_consistent: margin >= -1e-9 ? 1 : 0,
      });

      if (!visited.has(nextMask)) {
        visited.add(nextMask);
        queue.push(nextMask);
      }
    }
  }

  return entries;
}

export function consistencyToCsv(entries: ConsistencyEntry[]): string {
  const headers = [
    "current_mask",
    "next_mask",
    "act_id",
    "remaining_weight",
    "current_h",
    "cost_plus_next_h",
    "margin",
    "is_consistent",
  ];

  const lines = [
    headers.join(","),
    ...entries.map((e) =>
      [
        e.current_mask,
        e.next_mask,
        e.act_id,
        e.w_re,
        e.current_h,
        e.cost_plus_next_h,
        e.margin,
        e.is_consistent,
      ]
        .map(escapeCsv)
        .join(","),
    ),
  ];

  return lines.join("\n");
}
