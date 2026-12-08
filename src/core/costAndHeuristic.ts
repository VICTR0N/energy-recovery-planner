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

/**
 * Peso recuperado por unidad de costo al activar serviceIndex, más un bono β por el peso
 * de sus descendientes apagados que aún caben en la capacidad remanente.
 *
 * El denominador es transitionCost con la potencia actual: como la capacidad remanente solo
 * disminuye, ese valor es una cota inferior del costo real de activar el servicio más adelante.
 * El bono β solo aumenta la razón (y por lo tanto reduce h), así que la heurística sigue
 * siendo admisible y consistente para cualquier β >= 0.
 */
export function unlockEfficiency(
  serviceIndex: number,
  activeMask: number,
  currentPower: number,
  services: ServiceItem[],
  bitmasks: GraphBitmasks,
  config: ScenarioConfig,
): number {
  const srv = services[serviceIndex];
  const remainingCap = Math.max(0, config.availablePower - currentPower);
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

  const numerator = srv.weight + config.beta * unlockedWeight;
  const minCost = transitionCost(srv, currentPower, config);
  return numerator / Math.max(1e-9, minCost);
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

  // Relajación: ignora dependencias y supone que todo el peso faltante se recupera
  // a la mejor razón peso/costo disponible, lo que nunca sobreestima el costo real.
  let maxEfficiency = 0;
  for (let i = 0; i < services.length; i++) {
    if (!hasBit(activeMask, i) && services[i].power <= remainingCap) {
      const rho = unlockEfficiency(
        i,
        activeMask,
        currentPower,
        services,
        bitmasks,
        config,
      );
      if (rho > maxEfficiency) {
        maxEfficiency = rho;
      }
    }
  }

  // Si ningún servicio cabe en la energía restante, el estado no puede llegar a la meta:
  // cualquier valor es admisible, así que penalizamos alto
  if (maxEfficiency <= 1e-9) {
    return missingWeight * 100;
  }

  return missingWeight / maxEfficiency;
}
