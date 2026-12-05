import type {
  AlgorithmType,
  ScenarioConfig,
  SearchResult,
  SearchStep,
} from "../types/simulation";
import {
  buildGraphBitmasks,
  canActivateService,
  maskToIds,
  setBit,
} from "./bitmask";
import { heuristicEstimate, transitionCost } from "./costAndHeuristic";

interface SearchNode {
  activeMask: number;
  gCost: number;
  hCost: number;
  priority: number;
  order: number[];
  parent: SearchNode | null;
}

export function runSearch(
  algorithm: AlgorithmType,
  config: ScenarioConfig,
  recordSteps = true,
): SearchResult {
  const startPerf = performance.now();
  const services = config.services;
  const n = services.length;
  const bitmasks = buildGraphBitmasks(services);

  let initialMask = 0;
  for (const id of config.initialActiveIds ?? []) {
    initialMask = setBit(initialMask, id);
  }

  const initialWeight = bitmasks.totalWeight[initialMask];
  const initialPower = bitmasks.totalPower[initialMask];
  const initialH = heuristicEstimate(
    initialMask,
    initialWeight,
    initialPower,
    services,
    bitmasks,
    config,
  );

  const computePriority = (g: number, h: number): number => {
    switch (algorithm) {
      case "ucs":
        return g;
      case "greedy":
        return h;
      case "astar":
        return g + h;
    }
  };

  const frontier: SearchNode[] = [
    {
      activeMask: initialMask,
      gCost: 0,
      hCost: initialH,
      priority: computePriority(0, initialH),
      order: [],
      parent: null,
    },
  ];

  // Mejor costo g registrado para cada máscara de bits
  const bestGCost = new Map<number, number>([[initialMask, 0]]);
  const closed = new Set<number>();
  const steps: SearchStep[] = [];

  let nodesExpanded = 0;
  let nodesGenerated = 1;
  let goalNode: SearchNode | null = null;

  const pushStep = (
    stepType: SearchStep["stepType"],
    node: SearchNode,
    evaluatingId: number | null,
    note: string,
  ) => {
    if (!recordSteps) return;
    const w = bitmasks.totalWeight[node.activeMask];
    const p = bitmasks.totalPower[node.activeMask];
    const elapsed = node.order.reduce(
      (acc, idx) => acc + services[idx].startupTime,
      0,
    );
    steps.push({
      stepIndex: steps.length,
      stepType,
      activeMask: node.activeMask,
      activeServiceIds: maskToIds(node.activeMask, n),
      evaluatingId,
      frontierSize: frontier.length,
      expandedCount: nodesExpanded,
      elapsedTime: elapsed,
      accumulatedCost: Number(node.gCost.toFixed(3)),
      heuristicValue: Number(node.hCost.toFixed(3)),
      priorityScore: Number(node.priority.toFixed(3)),
      note,
    });
  };

  while (frontier.length > 0) {
    frontier.sort((a, b) => a.priority - b.priority);
    const current = frontier.shift()!;

    if (algorithm !== "greedy" && closed.has(current.activeMask)) {
      continue;
    }

    const currentWeight = bitmasks.totalWeight[current.activeMask];
    const currentPower = bitmasks.totalPower[current.activeMask];

    // Condición de meta: se alcanzó la prioridad crítica requerida
    if (currentWeight >= config.targetWeight) {
      goalNode = current;
      pushStep(
        "goal",
        current,
        null,
        `Meta alcanzada: prioridad ${currentWeight}/${config.targetWeight} con costo ${current.gCost.toFixed(2)}`,
      );
      break;
    }

    closed.add(current.activeMask);
    nodesExpanded++;
    pushStep(
      "expand",
      current,
      null,
      `Expandiendo estado (prioridad ${currentWeight}/${config.targetWeight}, potencia ${currentPower}/${config.availablePower} kW)`,
    );

    for (let i = 0; i < n; i++) {
      const check = canActivateService(
        i,
        current.activeMask,
        bitmasks.reqMask,
        currentPower,
        services[i].power,
        config.availablePower,
      );

      if (!check.ok) {
        if (recordSteps && !((current.activeMask & (1 << i)) !== 0)) {
          pushStep(
            "prune",
            current,
            i,
            `Servicio ${services[i].name} no elegible: ${check.reason}`,
          );
        }
        continue;
      }

      const nextMask = setBit(current.activeMask, i);
      const stepCost = transitionCost(services[i], currentPower, config);
      const nextG = current.gCost + stepCost;

      const prevBestG = bestGCost.get(nextMask);
      if (
        prevBestG !== undefined &&
        nextG >= prevBestG &&
        algorithm !== "greedy"
      ) {
        continue;
      }

      bestGCost.set(nextMask, nextG);
      const nextWeight = bitmasks.totalWeight[nextMask];
      const nextPower = bitmasks.totalPower[nextMask];
      const nextH = heuristicEstimate(
        nextMask,
        nextWeight,
        nextPower,
        services,
        bitmasks,
        config,
      );

      const child: SearchNode = {
        activeMask: nextMask,
        gCost: nextG,
        hCost: nextH,
        priority: computePriority(nextG, nextH),
        order: [...current.order, i],
        parent: current,
      };

      frontier.push(child);
      nodesGenerated++;
      pushStep(
        "generate",
        child,
        i,
        `Generado activando ${services[i].name} (g=${nextG.toFixed(2)}, h=${nextH.toFixed(2)})`,
      );
    }
  }

  const endPerf = performance.now();
  const finalMask = goalNode ? goalNode.activeMask : initialMask;

  return {
    algorithm,
    scenarioId: config.id,
    foundGoal: goalNode !== null,
    solutionOrder: goalNode ? goalNode.order : [],
    totalCost: goalNode ? Number(goalNode.gCost.toFixed(3)) : 0,
    recoveredWeight: bitmasks.totalWeight[finalMask],
    usedPower: bitmasks.totalPower[finalMask],
    nodesExpanded,
    nodesGenerated,
    executionTimeMs: Number((endPerf - startPerf).toFixed(3)),
    steps,
  };
}
