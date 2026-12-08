import { useEffect, useState } from 'react'

interface SearchPlaybackProps {
    totalSteps: number
    currentStep: number
    onStepChange: (step: number) => void
}

export default function SearchPlayback({
    totalSteps,
    currentStep,
    onStepChange,
}: SearchPlaybackProps) {
    const [isPlaying, setIsPlaying] = useState(false)
    const [speed, setSpeed] = useState(1)

    const hasSteps = totalSteps > 0
    const lastStep = Math.max(0, totalSteps - 1)

    useEffect(() => {
        if (!isPlaying || !hasSteps) return

        if (currentStep >= lastStep) {
            setIsPlaying(false)
            return
        }

        const timeout = window.setTimeout(() => {
            onStepChange(currentStep + 1)
        }, 1000 / speed)

        return () => window.clearTimeout(timeout)
    }, [isPlaying, currentStep, lastStep, hasSteps, speed, onStepChange])

    const play = () => {
        if (!hasSteps) return

        if (currentStep >= lastStep) {
            onStepChange(0)
        }

        setIsPlaying(true)
    }

    const pause = () => setIsPlaying(false)

    const next = () => {
        setIsPlaying(false)
        onStepChange(Math.min(currentStep + 1, lastStep))
    }

    const previous = () => {
        setIsPlaying(false)
        onStepChange(Math.max(currentStep - 1, 0))
    }

    const restart = () => {
        setIsPlaying(false)
        onStepChange(0)
    }

    const changeStep = (value: number) => {
        setIsPlaying(false)
        onStepChange(value)
    }

    return (
        <div className="search-playback">
            <div className="playback-top">
                <h2>REPRODUCIR BÚSQUEDA</h2>

                <span className="playback-status">
                    {!hasSteps
                        ? 'ESPERANDO EJECUCIÓN'
                        : isPlaying
                            ? 'REPRODUCIENDO'
                            : 'PAUSADO'}
                </span>
            </div>

            <div className="playback-bottom">
                <div className="playback-controls">
                    <button
                        onClick={restart}
                        disabled={!hasSteps}
                        title="Reiniciar"
                    >
                        ↺
                    </button>

                    <button
                        onClick={previous}
                        disabled={!hasSteps || currentStep === 0}
                        title="Paso anterior"
                    >
                        ◀
                    </button>

                    <button
                        className="play-button"
                        onClick={isPlaying ? pause : play}
                        disabled={!hasSteps}
                        title={isPlaying ? 'Pausar' : 'Reproducir'}
                    >
                        {isPlaying ? 'Ⅱ' : '▶'}
                    </button>

                    <button
                        onClick={next}
                        disabled={!hasSteps || currentStep >= lastStep}
                        title="Siguiente paso"
                    >
                        ▶
                    </button>
                </div>

                <div className="playback-progress">
                    <input
                        type="range"
                        min={0}
                        max={lastStep}
                        value={currentStep}
                        disabled={!hasSteps}
                        onChange={event =>
                            changeStep(Number(event.target.value))
                        }
                    />
                </div>

                <div className="playback-options">
                    <select
                        value={speed}
                        onChange={event =>
                            setSpeed(Number(event.target.value))
                        }
                        disabled={!hasSteps}
                    >
                        <option value={0.5}>0.5x</option>
                        <option value={1}>1x</option>
                        <option value={2}>2x</option>
                        <option value={4}>4x</option>
                    </select>

                    <span>
                        {hasSteps
                            ? `${currentStep + 1} / ${totalSteps}`
                            : '-- / --'}
                    </span>
                </div>
            </div>
        </div>
    )
}
