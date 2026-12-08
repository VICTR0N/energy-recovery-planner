
import { useMemo, useState } from 'react'

export type SearchNodeStatus =
    | 'pending'
    | 'initial'
    | 'frontier'
    | 'expanded'
    | 'discarded'
    | 'solution'
    | 'goal'

export interface SearchGraphNode {
    id: string
    parentId?: string
    activatedService?: string
    activeServices: string[]
    elapsedTime: number
    g: number
    h?: number
    f?: number
    statusByStep: SearchNodeStatus[]
}

interface SearchGraphProps {
    nodes: SearchGraphNode[]
    currentStep: number
}

const statusColors: Record<SearchNodeStatus, string> = {
    pending: '#405363',
    initial: '#65bce8',
    frontier: '#398dcc',
    expanded: '#e5b94f',
    discarded: '#687582',
    solution: '#20c997',
    goal: '#b58aff',
}

const statusLabels: Record<SearchNodeStatus, string> = {
    pending: 'Pendiente',
    initial: 'Estado inicial',
    frontier: 'En frontera',
    expanded: 'Expandido',
    discarded: 'Descartado',
    solution: 'Solución',
    goal: 'Estado meta',
}

export default function SearchGraph({
    nodes,
    currentStep,
}: SearchGraphProps) {
    const [selectedId, setSelectedId] = useState<string | null>(null)

    const layout = useMemo(() => {
        const positions = new Map<string, { x: number; y: number }>()
        const levels = new Map<string, number>()
        const children = new Map<string, SearchGraphNode[]>()

        nodes.forEach(node => {
            if (node.parentId) {
                const group = children.get(node.parentId) ?? []
                group.push(node)
                children.set(node.parentId, group)
            }
        })

        const roots = nodes.filter(node => !node.parentId)

        const assignLevel = (node: SearchGraphNode, level: number) => {
            if (levels.has(node.id)) return

            levels.set(node.id, level)

            const descendants = children.get(node.id) ?? []
            descendants.forEach(child => assignLevel(child, level + 1))
        }

        roots.forEach(root => assignLevel(root, 0))

        const grouped = new Map<number, SearchGraphNode[]>()

        nodes.forEach(node => {
            const level = levels.get(node.id) ?? 0
            const group = grouped.get(level) ?? []
            group.push(node)
            grouped.set(level, group)
        })

        const maxLevel = Math.max(0, ...grouped.keys())

        const maxNodesInLevel = Math.max(
            1,
            ...Array.from(grouped.values()).map(group => group.length)
        )

        const width = Math.max(700, (maxLevel + 1) * 230 + 100)
        const height = Math.max(280, maxNodesInLevel * 105 + 80)

        grouped.forEach((group, level) => {
            group.forEach((node, index) => {
                const spacing = height / (group.length + 1)

                positions.set(node.id, {
                    x: 55 + level * 230,
                    y: spacing * (index + 1),
                })
            })
        })

        return { positions, width, height }
    }, [nodes])

    const selectedNode = nodes.find(node => node.id === selectedId)

    const getStatus = (node: SearchGraphNode): SearchNodeStatus => {
        return node.statusByStep[
            Math.min(currentStep, node.statusByStep.length - 1)
        ] ?? 'pending'
    }

    if (nodes.length === 0) {
        return (
            <div className="search-graph-empty">
                <span>GRAFO DE BÚSQUEDA</span>
                <strong>Esperando ejecución del algoritmo</strong>
                <p>Los estados aparecerán aquí.</p>
            </div>
        )
    }

    return (
        <div className="search-graph">

            <div className="search-graph-viewport">
                <svg
                    viewBox={`0 0 ${layout.width} ${layout.height}`}
                    className="search-graph-svg"
                    preserveAspectRatio="xMidYMid meet"
                >
                    {/* Conexiones entre estados */}

                    {nodes.map(node => {
                        if (!node.parentId) return null

                        const from = layout.positions.get(node.parentId)
                        const to = layout.positions.get(node.id)

                        if (!from || !to) return null

                        const status = getStatus(node)

                        const isSolution =
                            status === 'solution' ||
                            status === 'goal'

                        return (
                            <line
                                key={`${node.parentId}-${node.id}`}
                                x1={from.x}
                                y1={from.y}
                                x2={to.x}
                                y2={to.y}
                                stroke={isSolution ? '#20c997' : '#31546b'}
                                strokeWidth={isSolution ? 3 : 1.5}
                            />
                        )
                    })}

                    {/* Nodos del árbol */}

                    {nodes.map(node => {
                        const position = layout.positions.get(node.id)

                        if (!position) return null

                        const status = getStatus(node)
                        const color = statusColors[status]
                        const selected = selectedId === node.id

                        return (
                            <g
                                key={node.id}
                                onClick={() => setSelectedId(node.id)}
                                style={{ cursor: 'pointer' }}
                            >
                                <circle
                                    cx={position.x}
                                    cy={position.y}
                                    r={selected ? 23 : 19}
                                    fill="#10283a"
                                    stroke={color}
                                    strokeWidth={selected ? 4 : 2.5}
                                />

                                <text
                                    x={position.x}
                                    y={position.y + 5}
                                    textAnchor="middle"
                                    fill="#e6f5ff"
                                    fontSize="12"
                                    fontWeight="bold"
                                >
                                    {node.id}
                                </text>

                                <text
                                    x={position.x}
                                    y={position.y + 36}
                                    textAnchor="middle"
                                    fill="#b9d8ec"
                                    fontSize="10"
                                >
                                    {node.activatedService ?? 'Estado inicial'}
                                </text>
                            </g>
                        )
                    })}
                </svg>
            </div>

            {/* Leyenda */}

            <div className="graph-legend">
                {(Object.keys(statusColors) as SearchNodeStatus[]).map(status => (
                    <div className="legend-item" key={status}>
                        <span
                            className="legend-dot"
                            style={{ background: statusColors[status] }}
                        />
                        {statusLabels[status]}
                    </div>
                ))}
            </div>

            {/* Información del nodo seleccionado */}

            {selectedNode && (
                <aside className="graph-node-info">
                    <button onClick={() => setSelectedId(null)}>×</button>

                    <h3>Estado {selectedNode.id}</h3>

                    <p>
                        <strong>Acción:</strong>{' '}
                        {selectedNode.activatedService ?? 'Estado inicial'}
                    </p>

                    <p>
                        <strong>Servicios activos:</strong>
                    </p>

                    <p>
                        {selectedNode.activeServices.length > 0
                            ? selectedNode.activeServices.join(', ')
                            : 'Ninguno'}
                    </p>

                    <p>
                        <strong>Tiempo:</strong> {selectedNode.elapsedTime}
                    </p>

                    <p>
                        <strong>Costo g(n):</strong> {selectedNode.g}
                    </p>

                    {selectedNode.h !== undefined && (
                        <p>
                            <strong>Heurística h(n):</strong> {selectedNode.h}
                        </p>
                    )}

                    {selectedNode.f !== undefined && (
                        <p>
                            <strong>Evaluación f(n):</strong> {selectedNode.f}
                        </p>
                    )}

                    <p>
                        <strong>Estado:</strong> {statusLabels[getStatus(selectedNode)]}
                    </p>
                </aside>
            )}

        </div>
    )
}
