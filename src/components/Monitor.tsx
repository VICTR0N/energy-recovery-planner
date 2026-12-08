
import { useMemo, useState } from 'react'
import { runSearch } from '../core/searchEngine'
import { buildSearchGraphNodes } from '../core/searchGraphAdapter'
import { SCENARIOS } from '../data/scenarios'
import type { AlgorithmType, ScenarioConfig } from '../types/simulation'
import './MonitorUI.css'
import ScenarioSelector from './ScenarioSelector'
import SearchGraph from './SearchGraph'
import SearchPlayback from './SearchPlayback'

export default function Monitor() {
    const [currentStep, setCurrentStep] = useState(0)
    const [algorithm, setAlgorithm] = useState<AlgorithmType>('astar')
    const [scenario, setScenario] = useState<ScenarioConfig>(() => SCENARIOS[0])

    const searchResult = useMemo(
        () => runSearch(algorithm, scenario, true),
        [algorithm, scenario]
    )

    const searchNodes = useMemo(
        () => buildSearchGraphNodes(searchResult, scenario),
        [searchResult, scenario]
    )

    const totalSteps = searchResult.steps.length
    const safeStep = Math.min(currentStep, Math.max(0, totalSteps - 1))

    const handleScenarioChange = (nextScenario: ScenarioConfig) => {
        setScenario(nextScenario)
        setCurrentStep(0)
    }

    const handleAlgorithmChange = (nextAlgorithm: AlgorithmType) => {
        setAlgorithm(nextAlgorithm)
        setCurrentStep(0)
    }

    return (
        <div className="monitor">

            <header className="monitor-header">
                <h1>Sistema de recuperación de energía</h1>

                <div className="monitor-header-controls">
                    <label htmlFor="algorithm-select">Algoritmo</label>
                    <select
                        id="algorithm-select"
                        value={algorithm}
                        onChange={(e) =>
                            handleAlgorithmChange(e.target.value as AlgorithmType)
                        }
                    >
                        <option value="astar">A* (A-Star)</option>
                        <option value="greedy">Greedy (Voraz)</option>
                        <option value="ucs">UCS (Costo uniforme)</option>
                    </select>
                </div>
            </header>

            {/* Panel de escenario a la izquierda y grafo en el espacio principal. */}
            <main className="monitor-content">
                <aside className="scenario-panel">
                    <ScenarioSelector
                        value={scenario}
                        onChange={handleScenarioChange}
                    />
                </aside>

                <section className="graph-panel">
                    <div className="graph-panel-header">
                        <h2>GRAFO DE BÚSQUEDA</h2>
                        <span className="graph-summary">
                            {searchResult.foundGoal
                                ? `Meta alcanzada · Peso ${searchResult.recoveredWeight}/${scenario.targetWeight} · Costo ${searchResult.totalCost}`
                                : `Sin solución factible · Expandidos: ${searchResult.nodesExpanded}`}
                        </span>
                    </div>

                    <SearchGraph
                        nodes={searchNodes}
                        currentStep={safeStep}
                    />
                </section>
            </main>

            {/* Se conserva la reproducción en la parte inferior. */}
            <footer className="playback-panel">
                <SearchPlayback
                    totalSteps={totalSteps}
                    currentStep={safeStep}
                    onStepChange={setCurrentStep}
                />
            </footer>

        </div>
    )
}
