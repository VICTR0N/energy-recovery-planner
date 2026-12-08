import type {
  AlgorithmType,
  ScenarioConfig,
  SearchResult,
  SearchStep,
  ServiceItem,
} from "../types/simulation";
import {
  buildGraphBitmasks,
  canActivateService,
  type GraphBitmasks,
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

type PriorityFn = (gCost: number, hCost: number) => number;

type StepRecorder = (
  stepType: SearchStep["stepType"],
  node: SearchNode,
  evaluatingId: number | null,
  note: string,
) => void;

interface SearchState {
  algorithm: AlgorithmType;
  config: ScenarioConfig;
  services: ServiceItem[];
  n: number;
  bitmasks: GraphBitmasks;
  recordSteps: boolean;
  priority: PriorityFn;
  frontier: SearchNode[];
  bestGCost: Map<number, number>;
  closed: Set<number>;
  steps: SearchStep[];
  nodesExpanded: number;
  nodesGenerated: number;
}

function createPriorityFn(algorithm: AlgorithmType): PriorityFn {
  switch (algorithm) {
    case "ucs":
      return (gCost) => gCost;
    case "greedy":
      return (_gCost, hCost) => hCost;
    case "astar":
      return (gCost, hCost) => gCost + hCost;
  }
}

function resolveInitialMask(initialActiveIds: number[] = []): number {
  let initialMask = 0;
  for (const id of initialActiveIds) {
    initialMask = setBit(initialMask, id);
  }
  return initialMask;
}

function createInitialNode(
  activeMask: number,
  hCost: number,
  priority: PriorityFn,
): SearchNode {
  return {
    activeMask,
    gCost: 0,
    hCost,
    priority: priority(0, hCost),
    order: [],
    parent: null,
  };
}

function createSearchState(
  algorithm: AlgorithmType,
  config: ScenarioConfig,
  recordSteps: boolean,
): SearchState {
  const services = config.services;
  const n = services.length;
  const bitmasks = buildGraphBitmasks(services);
  const priority = createPriorityFn(algorithm);

  const initialMask = resolveInitialMask(config.initialActiveIds);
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

  return {
    algorithm,
    config,
    services,
    n,
    bitmasks,
    recordSteps,
    priority,
    // Mejor costo g registrado para cada máscara de bits
    frontier: [createInitialNode(initialMask, initialH, priority)],
    bestGCost: new Map<number, number>([[initialMask, 0]]),
    closed: new Set<number>(),
    steps: [],
    nodesExpanded: 0,
    nodesGenerated: 1,
  };
}

function createStepRecorder(state: SearchState): StepRecorder {
  return (stepType, node, evaluatingId, note) => {
    if (!state.recordSteps) return;

    const elapsed = node.order.reduce(
      (acc, idx) => acc + state.services[idx].startupTime,
      0,
    );
    state.steps.push({
      stepIndex: state.steps.length,
      stepType,
      activeMask: node.activeMask,
      activeServiceIds: maskToIds(node.activeMask, state.n),
      evaluatingId,
      frontierSize: state.frontier.length,
      expandedCount: state.nodesExpanded,
      elapsedTime: elapsed,
      accumulatedCost: Number(node.gCost.toFixed(3)),
      heuristicValue: Number(node.hCost.toFixed(3)),
      priorityScore: Number(node.priority.toFixed(3)),
      note,
    });
  };
}

function isGoalReached(
  currentWeight: number,
  config: ScenarioConfig,
): boolean {
  return currentWeight >= config.targetWeight;
}

function tryGenerateChild(
  state: SearchState,
  current: SearchNode,
  serviceIndex: number,
  recordStep: StepRecorder,
): void {
  const service = state.services[serviceIndex];
  const currentPower = state.bitmasks.totalPower[current.activeMask];

  const check = canActivateService(
    serviceIndex,
    current.activeMask,
    state.bitmasks.reqMask,
    currentPower,
    service.power,
    state.config.availablePower,
  );

  if (!check.ok) {
    if (state.recordSteps && (current.activeMask & (1 << serviceIndex)) === 0) {
      recordStep(
        "prune",
        current,
        serviceIndex,
        `Servicio ${service.name} no elegible: ${check.reason}`,
      );
    }
    return;
  }

  const nextMask = setBit(current.activeMask, serviceIndex);
  const stepCost = transitionCost(service, currentPower, state.config);
  const nextG = current.gCost + stepCost;

  const prevBestG = state.bestGCost.get(nextMask);
  if (
    prevBestG !== undefined &&
    nextG >= prevBestG &&
    state.algorithm !== "greedy"
  ) {
    return;
  }

  state.bestGCost.set(nextMask, nextG);
  const nextWeight = state.bitmasks.totalWeight[nextMask];
  const nextPower = state.bitmasks.totalPower[nextMask];
  const nextH = heuristicEstimate(
    nextMask,
    nextWeight,
    nextPower,
    state.services,
    state.bitmasks,
    state.config,
  );

  const child: SearchNode = {
    activeMask: nextMask,
    gCost: nextG,
    hCost: nextH,
    priority: state.priority(nextG, nextH),
    order: [...current.order, serviceIndex],
    parent: current,
  };

  state.frontier.push(child);
  state.nodesGenerated++;
  recordStep(
    "generate",
    child,
    serviceIndex,
    `Generado activando ${service.name} (g=${nextG.toFixed(2)}, h=${nextH.toFixed(2)})`,
  );
}

function expandNode(
  state: SearchState,
  current: SearchNode,
  recordStep: StepRecorder,
): void {
  for (let i = 0; i < state.n; i++) {
    tryGenerateChild(state, current, i, recordStep);
  }
}

function buildSearchResult(
  state: SearchState,
  goalNode: SearchNode | null,
  startPerf: number,
  initialMask: number,
): SearchResult {
  const endPerf = performance.now();
  const finalMask = goalNode ? goalNode.activeMask : initialMask;

  return {
    algorithm: state.algorithm,
    scenarioId: state.config.id,
    foundGoal: goalNode !== null,
    solutionOrder: goalNode ? goalNode.order : [],
    totalCost: goalNode ? Number(goalNode.gCost.toFixed(3)) : 0,
    recoveredWeight: state.bitmasks.totalWeight[finalMask],
    usedPower: state.bitmasks.totalPower[finalMask],
    nodesExpanded: state.nodesExpanded,
    nodesGenerated: state.nodesGenerated,
    executionTimeMs: Number((endPerf - startPerf).toFixed(3)),
    steps: state.steps,
  };
}

export function runSearch(
  algorithm: AlgorithmType,
  config: ScenarioConfig,
  recordSteps = true,
): SearchResult {
  const startPerf = performance.now();
  const state = createSearchState(algorithm, config, recordSteps);
  const recordStep = createStepRecorder(state);
  const initialMask = state.frontier[0].activeMask;

  let goalNode: SearchNode | null = null;

  while (state.frontier.length > 0) {
    state.frontier.sort((a, b) => a.priority - b.priority);
    const current = state.frontier.shift()!;

    if (state.algorithm !== "greedy" && state.closed.has(current.activeMask)) {
      continue;
    }

    const currentWeight = state.bitmasks.totalWeight[current.activeMask];
    const currentPower = state.bitmasks.totalPower[current.activeMask];

    // Condición de meta: se alcanzó la prioridad crítica requerida
    if (isGoalReached(currentWeight, state.config)) {
      goalNode = current;
      recordStep(
        "goal",
        current,
        null,
        `Meta alcanzada: prioridad ${currentWeight}/${state.config.targetWeight} con costo ${current.gCost.toFixed(2)}`,
      );
      break;
    }

    state.closed.add(current.activeMask);
    state.nodesExpanded++;
    recordStep(
      "expand",
      current,
      null,
      `Expandiendo estado (prioridad ${currentWeight}/${state.config.targetWeight}, potencia ${currentPower}/${state.config.availablePower} kW)`,
    );

    expandNode(state, current, recordStep);
  }

  return buildSearchResult(state, goalNode, startPerf, initialMask);
}
