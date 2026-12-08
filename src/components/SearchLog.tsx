import { useEffect, useMemo, useRef } from 'react'
import type { SearchStep, ServiceItem } from '../types/simulation'

interface SearchLogProps {
    steps: SearchStep[]
    services: ServiceItem[]
    currentStep: number
}

const STEP_LABELS: Record<SearchStep['stepType'], string> = {
    expand: 'EXPANSIÓN',
    generate: 'GENERACIÓN',
    prune: 'PODA',
    goal: 'META',
}

const STEP_DESCRIPTIONS: Record<SearchStep['stepType'], string> = {
    expand: 'Expande el estado actual',
    generate: 'Genera un estado sucesor',
    prune: 'Descarta una activación no elegible',
    goal: 'Alcanza el estado meta',
}

export default function SearchLog({
    steps,
    services,
    currentStep,
}: SearchLogProps) {
    const logRef = useRef<HTMLDivElement>(null)

    const serviceNameById = useMemo(
        () => new Map(services.map((service) => [service.id, service.name])),
        [services]
    )

    const visibleSteps = useMemo(
        () => steps.slice(0, Math.max(0, currentStep + 1)),
        [steps, currentStep]
    )

    useEffect(() => {
        const log = logRef.current
        if (!log) return
        log.scrollTop = log.scrollHeight
    }, [currentStep, visibleSteps.length])

    return (
        <section className="search-log" aria-label="Log de pasos de búsqueda">
            <div className="search-log-header">
                <span>LOG DE PASOS</span>
                <span>
                    {visibleSteps.length} / {steps.length}
                </span>
            </div>

            <div
                ref={logRef}
                className="search-log-lines"
                role="log"
                aria-live="polite"
            >
                {visibleSteps.length === 0 ? (
                    <p className="search-log-empty">
                        Esperando pasos de búsqueda…
                    </p>
                ) : (
                    visibleSteps.map((step) => {
                        const evaluatedName =
                            step.evaluatingId !== null
                                ? serviceNameById.get(step.evaluatingId) ??
                                  `ID-${step.evaluatingId}`
                                : undefined

                        const activeNames = step.activeServiceIds
                            .map((id) => serviceNameById.get(id) ?? `ID-${id}`)
                            .join(', ')

                        const serviceLabel =
                            evaluatedName !== undefined
                                ? `Servicio: ${evaluatedName}`
                                : `Activos: ${activeNames || 'ninguno'}`

                        return (
                            <div
                                key={step.stepIndex}
                                className={`search-log-line search-log-line-${step.stepType}`}
                            >
                                <span className="search-log-index">
                                    #{String(step.stepIndex + 1).padStart(3, '0')}
                                </span>
                                <span className="search-log-type">
                                    [{STEP_LABELS[step.stepType]}]
                                </span>
                                <span className="search-log-description">
                                    {STEP_DESCRIPTIONS[step.stepType]}
                                </span>
                                <span className="search-log-service">
                                    {serviceLabel}
                                </span>
                                <span className="search-log-metrics">
                                    g={step.accumulatedCost} h={step.heuristicValue}{' '}
                                    f={step.priorityScore}
                                </span>
                                {step.note && (
                                    <span className="search-log-note">
                                        {step.note}
                                    </span>
                                )}
                            </div>
                        )
                    })
                )}
            </div>
        </section>
    )
}
