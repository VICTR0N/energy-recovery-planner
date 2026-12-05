import type { ScenarioConfig, ServiceItem } from "../types/simulation";
import { type GraphBitmasks, hasBit } from "./bitmask";

export function transitionCost(
  service: ServiceItem,
  currentPower: number,
  config: ScenarioConfig,
): number {
  const remainingCap = config.availablePower - currentPower;
  const denominator = Math.max(config.reserve, remainingCap);
  const energyPenalty =
    config.lambda * (service.power / Math.max(1e-9, denominator));
  return service.startupTime + energyPenalty;
}

export function unlockEfficiency(
  serviceIndex: number,
  activeMask: number,
  remainingCap: number,
  services: ServiceItem[],
  bitmasks: GraphBitmasks,
  beta: number,
): number {
  const srv = services[serviceIndex];
  // Servicios apagados descendientes de serviceIndex que caben en la capacidad remanente
  const candidatesMask = bitmasks.descMask[serviceIndex] & ~activeMask;

  let unlockedWeight = 0;
  for (let k = 0; k < services.length; k++) {
    if (
      (candidatesMask & (1 << k)) !== 0 &&
      services[k].power <= remainingCap
    ) {
      unlockedWeight += services[k].weight;
    }
  }

  const numerator = srv.weight + beta * unlockedWeight;
  return numerator / Math.max(1e-9, srv.power);
}

export function heuristicEstimate(
  activeMask: number,
  currentWeight: number,
  currentPower: number,
  services: ServiceItem[],
  bitmasks: GraphBitmasks,
  config: ScenarioConfig,
): number {
  const missingWeight = Math.max(0, config.targetWeight - currentWeight);
  if (missingWeight === 0) return 0;

  const remainingCap = Math.max(0, config.availablePower - currentPower);
  const rate = Math.max(1e-9, config.avgRate);

  let maxEffectiveRate = 0;
  for (let i = 0; i < services.length; i++) {
    if (!hasBit(activeMask, i) && services[i].power <= remainingCap) {
      const rho = unlockEfficiency(
        i,
        activeMask,
        remainingCap,
        services,
        bitmasks,
        config.beta,
      );
      const effective = rho * rate;
      if (effective > maxEffectiveRate) {
        maxEffectiveRate = effective;
      }
    }
  }

  // Si no hay ningún candidato que quepa en la energía restante, penalizamos alto
  if (maxEffectiveRate <= 1e-9) {
    return missingWeight * 100;
  }

  return missingWeight / maxEffectiveRate;
}
