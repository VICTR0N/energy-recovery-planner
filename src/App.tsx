import { Html } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import Monitor from './components/Monitor'
// Control de cámara: escuchando en window para que el <Html> no bloquee el movimiento
function MouseLook() {
    const { camera } = useThree()

    useEffect(() => {
        const handleMouseMove = (event: PointerEvent) => {
            const y = (event.clientY / window.innerHeight) * 2 - 1

            camera.rotation.order = 'YXZ'
            camera.rotation.y = 0
            camera.rotation.x = y < 0
                ? -y * 0.18
                : -y * 0.35
        }

        window.addEventListener('pointermove', handleMouseMove)
        return () => window.removeEventListener('pointermove', handleMouseMove)
    }, [camera])

    return null
}

function Suelo() {
    return (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]}>
            <planeGeometry args={[20, 20]} />
            <meshStandardMaterial color="#55534e" roughness={0.95} />
        </mesh>
    )
}

function Paredes() {
    return (
        <group>
            <mesh position={[0, 2, -5]}>
                <boxGeometry args={[15, 8, 0.2]} />
                <meshStandardMaterial color="#77736b" roughness={0.95} />
            </mesh>
            <mesh position={[0, -0.83, -4.86]}>
                <boxGeometry args={[15, 0.3, 0.12]} />
                <meshStandardMaterial color="#292d2e" metalness={0.4} roughness={0.7} />
            </mesh>
        </group>
    )
}

function Escritorio() {
    return (
        <group position={[0, 0, -2.8]}>
            <mesh position={[0, -0.5, 0]}>
                <boxGeometry args={[5, 1, 2]} />
                <meshStandardMaterial color="#292e30" metalness={0.3} roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.25, 0.5]} rotation={[Math.PI / 6, 0, 0]}>
                <boxGeometry args={[5, 0.12, 1.8]} />
                <meshStandardMaterial color="#444746" metalness={0.4} roughness={0.6} />
            </mesh>
            <mesh position={[0, -1.02, 0]}>
                <boxGeometry args={[4.7, 0.08, 1.8]} />
                <meshStandardMaterial color="#202526" metalness={0.4} roughness={0.7} />
            </mesh>
        </group>
    )
}


function PantallaPrincipal() {
    const [listo, setListo] = useState(false)

    // Espera 1 frame para asegurar que la cámara ya calculó su posición tras el refresh
    useEffect(() => {
        const id = requestAnimationFrame(() => setListo(true))
        return () => cancelAnimationFrame(id)
    }, [])

    return (
        <group position={[0, 2.8, -4.85]}>
            {/* Marco del monitor */}
            <mesh>
                <boxGeometry args={[7.4, 4.3, 0.18]} />
                <meshStandardMaterial color="#111516" metalness={0.45} roughness={0.4} />
            </mesh>

            {/* Superficie luminosa */}
            <mesh position={[0, 0, 0.1]}>
                <planeGeometry args={[6.9, 3.8]} />
                <meshStandardMaterial
                    color="#071521"
                    emissive="#17618e"
                    emissiveIntensity={1.1}
                    roughness={0.25}
                />
            </mesh>

            {/* HTML del monitor montado después de sincronizar la cámara */}
            {listo && (
                <Html
                    position={[0, 0, 0.11]}
                    transform
                    distanceFactor={2.51}
                >
                    <Monitor />
                </Html>
            )}

            {/* Luz rectangular declarativa (evita fallos de memoria al recargar) */}
            <rectAreaLight
                color="#398dcc"
                intensity={5}
                width={6.5}
                height={3.5}
                position={[0, 0, 0.5]}
                rotation={[-0.5, 0, 0]}
            />
        </group>
    )
}

function App() {
    useEffect(() => {
        RectAreaLightUniformsLib.init()
    }, [])

    return (
        <div style={{ width: '100vw', height: '100vh', overflow: 'hidden' }}>
            <Canvas
                dpr={[1, 2]}
                camera={{
                    position: [0, 1.4, 0.5],
                    rotation: [0, 0, 0],
                    fov: 52
                }}
                onCreated={({ camera }) => {
                    camera.updateProjectionMatrix()
                    camera.updateMatrixWorld()
                }}
            >
                <color attach="background" args={['#202326']} />
                <ambientLight intensity={1.5} />
                <directionalLight position={[3, 8, 4]} intensity={2.2} color="#fff1dc" />
                <directionalLight position={[-4, 4, 3]} intensity={0.8} color="#d5e5ff" />

                <MouseLook />
                <Suelo />
                <Paredes />
                <Escritorio />
                <PantallaPrincipal />
            </Canvas>
        </div>
    )
}

export default App
