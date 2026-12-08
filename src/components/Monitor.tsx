
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { runSearch } from '../core/searchEngine'
import { buildSearchGraphNodes } from '../core/searchGraphAdapter'
import { SCENARIOS } from '../data/scenarios'
import type { AlgorithmType, ScenarioConfig } from '../types/simulation'
import './MonitorUI.css'
import ScenarioSelector from './ScenarioSelector'
import SearchGraph from './SearchGraph'
import SearchLog from './SearchLog'
import SearchPlayback from './SearchPlayback'

const SCENARIO_AUTOPLAY_DELAY_MS = 300

export default function Monitor() {
    const [currentStep, setCurrentStep] = useState(0)
    const [algorithm, setAlgorithm] = useState<AlgorithmType>('astar')
    const [scenario, setScenario] = useState<ScenarioConfig>(() => SCENARIOS[0])
    const [isPlaying, setIsPlaying] = useState(false)
    const [playbackSession, setPlaybackSession] = useState(0)
    const autoPlayTimerRef = useRef<number | null>(null)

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

    const clearPendingAutoPlay = useCallback(() => {
        if (autoPlayTimerRef.current !== null) {
            window.clearTimeout(autoPlayTimerRef.current)
            autoPlayTimerRef.current = null
        }
    }, [])

    const startPlayback = useCallback(() => {
        clearPendingAutoPlay()
        setCurrentStep(0)
        setPlaybackSession((session) => session + 1)
        setIsPlaying(true)
    }, [clearPendingAutoPlay])

    const scheduleScenarioAutoPlay = useCallback(() => {
        clearPendingAutoPlay()
        setIsPlaying(false)
        setCurrentStep(0)

        autoPlayTimerRef.current = window.setTimeout(() => {
            autoPlayTimerRef.current = null
            setPlaybackSession((session) => session + 1)
            setIsPlaying(true)
        }, SCENARIO_AUTOPLAY_DELAY_MS)
    }, [clearPendingAutoPlay])

    useEffect(() => {
        return () => {
            if (autoPlayTimerRef.current !== null) {
                window.clearTimeout(autoPlayTimerRef.current)
            }
        }
    }, [])

    const handleScenarioChange = useCallback(
        (nextScenario: ScenarioConfig) => {
            setScenario(nextScenario)
            scheduleScenarioAutoPlay()
        },
        [scheduleScenarioAutoPlay]
    )

    const handleAlgorithmChange = useCallback(
        (nextAlgorithm: AlgorithmType) => {
            setAlgorithm(nextAlgorithm)
            startPlayback()
        },
        [startPlayback]
    )

    const handleStepChange = useCallback((step: number) => {
        setCurrentStep(step)
    }, [])

    const handlePlayingChange = useCallback((playing: boolean) => {
        setIsPlaying(playing)
    }, [])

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
                                ? `Meta alcanzada · Tiempo de algoritmo: ${searchResult.executionTimeMs}ms · Nodos Expandidos: ${searchResult.nodesExpanded} · Peso ${searchResult.recoveredWeight}/${scenario.targetWeight} · Costo ${searchResult.totalCost}`
                                : `Sin solución factible · Nodos Expandidos: ${searchResult.nodesExpanded}`}
                        </span>
                    </div>

                    <div className="graph-log-split">
                        <div className="graph-view">
                            <SearchGraph
                                nodes={searchNodes}
                                currentStep={safeStep}
                            />
                        </div>

                        <SearchLog
                            steps={searchResult.steps}
                            services={scenario.services}
                            currentStep={safeStep}
                        />
                    </div>
                </section>
            </main>

            {/* Se conserva la reproducción en la parte inferior. */}
            <footer className="playback-panel">
                <SearchPlayback
                    totalSteps={totalSteps}
                    currentStep={safeStep}
                    isPlaying={isPlaying}
                    playbackSession={playbackSession}
                    onManualAction={clearPendingAutoPlay}
                    onPlayingChange={handlePlayingChange}
                    onStepChange={handleStepChange}
                />
            </footer>

        </div>
    )
}
