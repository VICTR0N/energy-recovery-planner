export type AlgorithmType = "ucs" | "greedy" | "astar";

export interface ServiceItem {
  id: number; // 0 .. N-1
  name: string;
  weight: number; // priority
  power: number; // power consumption
  startupTime: number;
  dependsOn: number[]; // list of id of services that need to be active before this one
}

export interface ScenarioConfig {
  id: string;
  title: string;
  description: string;
  availablePower: number;
  reserve: number;
  targetWeight: number;
  beta: number; // weight of unlocked children nodes
  lambda: number; // weight of energy penalty
  avgRate: number;
  initialActiveIds?: number[];
  services: ServiceItem[];
}

export type StepType = "expand" | "generate" | "prune" | "goal";

export interface SearchStep {
  stepIndex: number;
  stepType: StepType;
  activeMask: number;
  activeServiceIds: number[];
  evaluatingId: number | null;
  frontierSize: number;
  expandedCount: number;
  elapsedTime: number;
  accumulatedCost: number;
  heuristicValue: number;
  priorityScore: number;
  note: string | null;
}

export interface SearchResult {
  algorithm: AlgorithmType;
  scenarioId: string;
  foundGoal: boolean;
  solutionOrder: number[]; // sequence of service IDs activated in order
  totalCost: number;
  recoveredWeight: number;
  usedPower: number;
  nodesExpanded: number;
  nodesGenerated: number;
  executionTimeMs: number;
  steps: SearchStep[];
}
