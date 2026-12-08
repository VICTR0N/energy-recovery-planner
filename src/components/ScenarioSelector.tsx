import { useState } from 'react'
import { collectConsistencyEntries, consistencyToCsv } from '../core/benchmark'
import { SCENARIOS } from '../data/scenarios'
import type { ScenarioConfig } from '../types/simulation'

type EditableScenarioParam =
    | 'availablePower'
    | 'reserve'
    | 'targetWeight'
    | 'beta'
    | 'lambda'
    | 'avgRate'

interface ParamFieldConfig {
    key: EditableScenarioParam
    label: string
    unit?: string
    min: number
    step: number
}

const PARAM_FIELDS: ParamFieldConfig[] = [
    {
        key: 'availablePower',
        label: 'Potencia (power)',
        unit: 'kW',
        min: 0,
        step: 1,
    },
    {
        key: 'reserve',
        label: 'Reserva (reserve)',
        unit: 'kW',
        min: 0,
        step: 1,
    },
    {
        key: 'targetWeight',
        label: 'Peso objetivo (targetWeight)',
        min: 0,
        step: 1,
    },
    {
        key: 'beta',
        label: 'Beta (β)',
        min: 0,
        step: 0.05,
    },
    {
        key: 'lambda',
        label: 'Lambda (λ)',
        min: 0,
        step: 0.05,
    },
    {
        key: 'avgRate',
        label: 'Tasa prom. (avgRate)',
        min: 0.01,
        step: 0.05,
    },
]

let consistencyExportSequence = 0

function sanitizeFileSegment(value: string): string {
    const sanitized = value
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
    return sanitized || 'scenario'
}

function createConsistencyFileName(scenarioId: string): string {
    consistencyExportSequence += 1
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const randomSuffix = Math.random().toString(36).slice(2, 8)
    return `consistency-${sanitizeFileSegment(scenarioId)}-${timestamp}-${consistencyExportSequence}-${randomSuffix}.csv`
}

function downloadCsv(filename: string, csv: string): void {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
}

export interface ScenarioSelectorProps {
    scenarios?: ScenarioConfig[]
    value?: ScenarioConfig
    onChange?: (scenario: ScenarioConfig) => void
}

export default function ScenarioSelector({
    scenarios = SCENARIOS,
    value,
    onChange,
}: ScenarioSelectorProps) {
    const [internalScenario, setInternalScenario] = useState<ScenarioConfig>(
        () => value ?? scenarios[0]
    )

    const currentScenario = value ?? internalScenario

    const commitScenario = (next: ScenarioConfig) => {
        if (value === undefined) {
            setInternalScenario(next)
        }
        onChange?.(next)
    }

    const handleScenarioChange = (scenarioId: string) => {
        const found = scenarios.find((s) => s.id === scenarioId)
        if (!found) return
        commitScenario({
            ...found,
            services: found.services.map((srv) => ({
                ...srv,
                dependsOn: [...srv.dependsOn],
            })),
        })
    }

    const handleParamChange = (
        field: ParamFieldConfig,
        rawValue: string
    ) => {
        const parsed = Number(rawValue)
        if (!Number.isFinite(parsed)) return

        const clamped = Math.max(field.min, parsed)
        commitScenario({
            ...currentScenario,
            [field.key]: clamped,
        })
    }

    const handleReset = () => {
        const base = scenarios.find((s) => s.id === currentScenario.id)
        if (!base) return
        commitScenario({
            ...base,
            services: base.services.map((srv) => ({
                ...srv,
                dependsOn: [...srv.dependsOn],
            })),
        })
    }

    const handleExportConsistency = () => {
        const entries = collectConsistencyEntries(currentScenario)
        const csv = consistencyToCsv(entries)
        downloadCsv(createConsistencyFileName(currentScenario.id), `${csv}\n`)
    }

    return (
        <div className="scenario-selector">
            <div className="scenario-header">
                <h2>ESCENARIO Y PARÁMETROS</h2>
                <div className="scenario-header-actions">
                    <button
                        type="button"
                        className="scenario-export-btn"
                        onClick={handleExportConsistency}
                        title="Exportar métricas de consistencia del escenario actual"
                    >
                        Exportar CSV
                    </button>
                    <button
                        type="button"
                        className="scenario-reset-btn"
                        onClick={handleReset}
                        title="Restablecer valores originales del escenario"
                    >
                        Restablecer
                    </button>
                </div>
            </div>

            <div className="scenario-field">
                <label htmlFor="scenario-select">Escenario</label>
                <select
                    id="scenario-select"
                    value={currentScenario.id}
                    onChange={(e) => handleScenarioChange(e.target.value)}
                >
                    {scenarios.map((scenario) => (
                        <option key={scenario.id} value={scenario.id}>
                            {scenario.title}
                        </option>
                    ))}
                </select>
            </div>

            <p className="scenario-description">{currentScenario.description}</p>

            <div className="scenario-params-grid">
                {PARAM_FIELDS.map((field) => {
                    const inputId = `scenario-param-${field.key}`
                    return (
                        <div key={field.key} className="scenario-param-item">
                            <label htmlFor={inputId}>
                                {field.label}
                                {field.unit ? ` (${field.unit})` : ''}
                            </label>
                            <input
                                id={inputId}
                                type="number"
                                min={field.min}
                                step={field.step}
                                value={currentScenario[field.key]}
                                onChange={(e) =>
                                    handleParamChange(field, e.target.value)
                                }
                            />
                        </div>
                    )
                })}
            </div>

            <div className="scenario-meta">
                <span>Servicios: {currentScenario.services.length}</span>
                <span>
                    Peso total:{' '}
                    {currentScenario.services.reduce(
                        (acc, srv) => acc + srv.weight,
                        0
                    )}
                </span>
            </div>
        </div>
    )
}
