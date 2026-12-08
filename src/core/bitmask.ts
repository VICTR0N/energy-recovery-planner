import type { ServiceItem } from "../types/simulation";

export interface GraphBitmasks {
  reqMask: number[];
  descMask: number[];
  totalWeight: number[];
  totalPower: number[];
}

export function hasBit(mask: number, index: number): boolean {
  return (mask & (1 << index)) !== 0;
}

export function setBit(mask: number, index: number): number {
  return mask | (1 << index);
}

export function maskToIds(mask: number, count: number): number[] {
  const ids: number[] = [];
  for (let i = 0; i < count; i++) {
    if (hasBit(mask, i)) ids.push(i);
  }
  return ids;
}

export function buildGraphBitmasks(services: ServiceItem[]): GraphBitmasks {
  const n = services.length;
  const reqMask = new Array<number>(n).fill(0);
  const directChildren = Array.from({ length: n }, () => [] as number[]);

  for (const srv of services) {
    let rMask = 0;
    for (const depId of srv.dependsOn) {
      rMask = setBit(rMask, depId);
      if (directChildren[depId]) {
        directChildren[depId].push(srv.id);
      }
    }
    reqMask[srv.id] = rMask;
  }

  // BFS/DFS para obtener todos los descendientes alcanzables desde cada servicio i
  const descMask = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let visited = 0;
    const queue = [...directChildren[i]];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (!hasBit(visited, curr)) {
        visited = setBit(visited, curr);
        for (const nxt of directChildren[curr]) {
          if (!hasBit(visited, nxt)) queue.push(nxt);
        }
      }
    }
    descMask[i] = visited;
  }

  const totalWeight = new Array<number>(1 << n).fill(0);
  const totalPower = new Array<number>(1 << n).fill(0);

  for (let mask = 1; mask < 1 << n; mask++) {
    const lsb = mask & -mask;
    const idx = Math.log2(lsb);
    const prevMask = mask ^ lsb;
    totalWeight[mask] = totalWeight[prevMask] + services[idx].weight;
    totalPower[mask] = totalPower[prevMask] + services[idx].power;
  }

  return { reqMask, descMask, totalWeight, totalPower };
}

export function canActivateService(
  serviceIndex: number,
  activeMask: number,
  reqMask: number[],
  currentPower: number,
  servicePower: number,
  availablePower: number,
): { ok: boolean; reason?: string } {
  if (hasBit(activeMask, serviceIndex)) {
    return { ok: false, reason: "Ya está activo" };
  }
  const required = reqMask[serviceIndex];
  if ((activeMask & required) !== required) {
    return { ok: false, reason: "Faltan dependencias activas" };
  }
  if (currentPower + servicePower > availablePower) {
    return { ok: false, reason: "Excede potencia disponible" };
  }
  return { ok: true };
}
