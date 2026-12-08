import type { ScenarioConfig, SearchResult } from '../types/simulation'
import type {
    SearchGraphNode,
    SearchNodeStatus,
} from '../components/SearchGraph'

/**
 * Convierte los pasos registrados por `runSearch` en nodos consumibles por `SearchGraph`,
 * reconstruyendo la relación padre-hijo y el estado de cada nodo paso a paso.
 */
export function buildSearchGraphNodes(
    result: SearchResult,
    config: ScenarioConfig
): SearchGraphNode[] {
    const { steps } = result
    if (steps.length === 0) return []

    const serviceById = new Map(config.services.map((s) => [s.id, s]))
    const nodesByMask = new Map<number, SearchGraphNode>()
    const orderedNodes: SearchGraphNode[] = []

    const getOrCreateNode = (
        mask: number,
        activeServiceIds: number[],
        elapsedTime: number,
        g: number,
        h: number,
        f: number,
        parentMask?: number,
        activatedServiceId?: number | null
    ): SearchGraphNode => {
        const existing = nodesByMask.get(mask)
        const parentId =
            parentMask !== undefined ? `M${parentMask}` : undefined
        const activatedService =
            activatedServiceId !== null && activatedServiceId !== undefined
                ? serviceById.get(activatedServiceId)?.name
                : undefined

        if (existing) {
            existing.elapsedTime = elapsedTime
            existing.g = g
            existing.h = h
            existing.f = f
            if (parentId !== undefined) existing.parentId = parentId
            if (activatedService !== undefined) {
                existing.activatedService = activatedService
            }
            return existing
        }

        const node: SearchGraphNode = {
            id: `M${mask}`,
            parentId,
            activatedService,
            activeServices: activeServiceIds.map(
                (id) => serviceById.get(id)?.name ?? `Servicio ${id}`
            ),
            elapsedTime,
            g,
            h,
            f,
            statusByStep: Array<SearchNodeStatus>(steps.length).fill('pending'),
        }

        nodesByMask.set(mask, node)
        orderedNodes.push(node)
        return node
    }

    // Registrar todos los nodos que aparecen en la búsqueda (raíz y generados)
    for (const step of steps) {
        if (step.stepType === 'prune') continue

        let parentMask: number | undefined
        if (
            step.stepType === 'generate' &&
            step.evaluatingId !== null
        ) {
            parentMask = step.activeMask & ~(1 << step.evaluatingId)
        }

        getOrCreateNode(
            step.activeMask,
            step.activeServiceIds,
            step.elapsedTime,
            step.accumulatedCost,
            step.heuristicValue,
            step.priorityScore,
            parentMask,
            step.stepType === 'generate' ? step.evaluatingId : null
        )
    }

    // Construir la línea temporal de estados por cada paso
    for (let t = 0; t < steps.length; t++) {
        if (t > 0) {
            for (const node of orderedNodes) {
                node.statusByStep[t] = node.statusByStep[t - 1]
            }
        }

        const step = steps[t]
        const node = nodesByMask.get(step.activeMask)
        if (!node) continue

        if (step.stepType === 'expand') {
            node.statusByStep[t] = t === 0 ? 'initial' : 'expanded'
        } else if (step.stepType === 'generate') {
            node.statusByStep[t] = 'frontier'
            if (node.parentId) {
                const parentNode = orderedNodes.find(
                    (n) => n.id === node.parentId
                )
                if (parentNode && parentNode.statusByStep[t] === 'initial') {
                    parentNode.statusByStep[t] = 'expanded'
                }
            }
        } else if (step.stepType === 'goal') {
            // Marcar nodos restantes en frontera como descartados
            for (const other of orderedNodes) {
                if (other.statusByStep[t] === 'frontier') {
                    other.statusByStep[t] = 'discarded'
                }
            }

            // Marcar la ruta solución desde el nodo meta hasta la raíz
            let cursor: SearchGraphNode | undefined = node
            while (cursor?.parentId) {
                const parent = orderedNodes.find(
                    (n) => n.id === cursor!.parentId
                )
                if (parent && parent.parentId) {
                    parent.statusByStep[t] = 'solution'
                }
                cursor = parent
            }

            node.statusByStep[t] = 'goal'
        }
    }

    return orderedNodes
}
