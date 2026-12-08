
import { useState } from 'react'
import './MonitorUI.css'
import SearchGraph, { type SearchGraphNode } from './SearchGraph'
import SearchPlayback from './SearchPlayback'

// Datos temporales de demostración.
// Después se conectarán con los resultados reales de los algoritmos.

const searchNodes: SearchGraphNode[] = [
    {
        id: 'S0',
        activeServices: ['Servidor principal'],
        elapsedTime: 0,
        g: 0,
        statusByStep: ['initial', 'expanded', 'expanded', 'expanded'],
    },
    {
        id: 'S1',
        parentId: 'S0',
        activatedService: 'Refrigeración',
        activeServices: ['Servidor principal', 'Refrigeración'],
        elapsedTime: 3,
        g: 3,
        h: 8,
        f: 11,
        statusByStep: ['pending', 'frontier', 'expanded', 'expanded'],
    },
    {
        id: 'S2',
        parentId: 'S1',
        activatedService: 'Almacenamiento',
        activeServices: [
            'Servidor principal',
            'Refrigeración',
            'Almacenamiento',
        ],
        elapsedTime: 7,
        g: 7,
        h: 0,
        f: 7,
        statusByStep: ['pending', 'pending', 'frontier', 'solution'],
    },
    {
        id: 'S3',
        parentId: 'S1',
        activatedService: 'Respaldo secundario',
        activeServices: [
            'Servidor principal',
            'Refrigeración',
            'Respaldo secundario',
        ],
        elapsedTime: 5,
        g: 5,
        h: 6,
        f: 11,
        statusByStep: ['pending', 'pending', 'discarded', 'discarded'],
    },
]

export default function Monitor() {
    const [currentStep, setCurrentStep] = useState(0)

    return (
        <div className="monitor">

            <header className="monitor-header">
                <h1>Sistema de recuperación de energía</h1>
            </header>

            {/* El grafo ocupa todo el espacio principal. */}
            <main className="monitor-content">
                <section className="graph-panel">
                    <h2>GRAFO DE BÚSQUEDA</h2>

                    <SearchGraph
                        nodes={searchNodes}
                        currentStep={currentStep}
                    />
                </section>
            </main>

            {/* Se conserva la reproducción en la parte inferior. */}
            <footer className="playback-panel">
                <SearchPlayback
                    totalSteps={4}
                    currentStep={currentStep}
                    onStepChange={setCurrentStep}
                />
            </footer>

        </div>
    )
}
