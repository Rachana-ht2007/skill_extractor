import { Component, Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import {
  Environment,
  Float,
  Lightformer,
  MeshTransmissionMaterial,
} from '@react-three/drei'
import * as THREE from 'three'

const KNOT_RADIUS = 1.28
const TUBE_RADIUS = 0.22

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return null
    }
    return this.props.children
  }
}

function AmbientSculpture({ isScanning = false, pointerRef }) {
  const parallaxGroupRef = useRef(null)
  const knotRef = useRef(null)
  const highlightRef = useRef(null)
  const speedRef = useRef(0.14)

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const elapsed = state.clock.elapsedTime
    const targetSpeed = isScanning ? 0.65 : 0.14
    speedRef.current = THREE.MathUtils.lerp(speedRef.current, targetSpeed, dt * 2.5)

    if (knotRef.current) {
      knotRef.current.rotation.y += dt * speedRef.current
      knotRef.current.rotation.x += dt * speedRef.current * 0.45
      knotRef.current.rotation.z += dt * speedRef.current * 0.2
    }

    if (highlightRef.current && knotRef.current) {
      highlightRef.current.rotation.copy(knotRef.current.rotation)
    }

    if (parallaxGroupRef.current) {
      const px = pointerRef.current?.x ?? 0
      const py = pointerRef.current?.y ?? 0

      // Graceful ambient drift + subtle mouse-move parallax
      const targetPosX = 1.45 + px * 0.35 + Math.sin(elapsed * 0.32) * 0.18
      const targetPosY = 0.08 + py * 0.25 + Math.cos(elapsed * 0.26) * 0.16
      parallaxGroupRef.current.position.x = THREE.MathUtils.lerp(
        parallaxGroupRef.current.position.x,
        targetPosX,
        dt * 2.4,
      )
      parallaxGroupRef.current.position.y = THREE.MathUtils.lerp(
        parallaxGroupRef.current.position.y,
        targetPosY,
        dt * 2.4,
      )

      const targetRotY = px * 0.22
      const targetRotX = -py * 0.16
      parallaxGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        parallaxGroupRef.current.rotation.y,
        targetRotY,
        dt * 2.4,
      )
      parallaxGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        parallaxGroupRef.current.rotation.x,
        targetRotX,
        dt * 2.4,
      )

      const targetScale = isScanning
        ? 1.04 + Math.sin(elapsed * 3.4) * 0.025
        : 1
      const nextScale = THREE.MathUtils.lerp(
        parallaxGroupRef.current.scale.x,
        targetScale,
        dt * 3,
      )
      parallaxGroupRef.current.scale.setScalar(nextScale)
    }
  })

  return (
    <group ref={parallaxGroupRef} position={[1.45, 0.08, -0.4]}>
      <Float
        speed={isScanning ? 2.2 : 1.1}
        rotationIntensity={isScanning ? 0.22 : 0.12}
        floatIntensity={isScanning ? 0.42 : 0.28}
      >
        {/* Sculptural frosted-glass TorusKnot */}
        <mesh ref={knotRef}>
          <torusKnotGeometry args={[KNOT_RADIUS, TUBE_RADIUS, 240, 48, 2, 3]} />
          <MeshTransmissionMaterial
            backside
            samples={6}
            resolution={256}
            transmission={0.92}
            roughness={0.14}
            thickness={0.85}
            ior={1.45}
            chromaticAberration={0.025}
            anisotropy={0.18}
            distortion={0.06}
            distortionScale={0.18}
            temporalDistortion={0.08}
            clearcoat={1}
            clearcoatRoughness={0.1}
            color="#E0F2FE"
            attenuationColor={isScanning ? '#86EFAC' : '#7DD3FC'}
            attenuationDistance={3.2}
          />
        </mesh>

        {/* Delicate low-opacity edge highlight mesh */}
        <mesh ref={highlightRef}>
          <torusKnotGeometry
            args={[KNOT_RADIUS + 0.004, TUBE_RADIUS + 0.003, 72, 16, 2, 3]}
          />
          <meshBasicMaterial
            wireframe
            transparent
            opacity={isScanning ? 0.14 : 0.06}
            color={isScanning ? '#059669' : '#0284C7'}
          />
        </mesh>
      </Float>
    </group>
  )
}

export default function SkillOrb3D({ isScanning = false, className = '' }) {
  const pointerRef = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const handlePointerMove = (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1
      const ny = -((e.clientY / window.innerHeight) * 2 - 1)
      pointerRef.current = { x: nx, y: ny }
    }
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', handlePointerMove)
  }, [])

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden select-none ${className}`}
      aria-hidden="true"
    >
      <WebGLErrorBoundary>
        <Canvas
          dpr={[1, 1.75]}
          camera={{ position: [0, 0, 5.8], fov: 42 }}
          gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        >
          <ambientLight intensity={0.95} color="#EEF8FA" />
          <directionalLight position={[5, 6, 5]} intensity={1.55} color="#7DD3FC" />
          <directionalLight position={[-5, -4, 3]} intensity={1.25} color="#86EFAC" />
          <pointLight
            position={[2, 1, 3]}
            intensity={isScanning ? 1.4 : 0.75}
            color={isScanning ? '#86EFAC' : '#7DD3FC'}
          />

          <Suspense fallback={null}>
            {/* Local studio Lightformers for clean frosted glass reflections */}
            <Environment resolution={128} frames={1}>
              <Lightformer
                form="circle"
                intensity={2.6}
                color="#7DD3FC"
                position={[4, 4, 4]}
                scale={5}
              />
              <Lightformer
                form="rect"
                intensity={2.2}
                color="#86EFAC"
                position={[-5, -2, 3]}
                scale={[6, 4, 1]}
              />
              <Lightformer
                form="ring"
                intensity={1.6}
                color="#E0F2FE"
                position={[0, 4, -4]}
                scale={6}
              />
            </Environment>
            <AmbientSculpture isScanning={isScanning} pointerRef={pointerRef} />
          </Suspense>
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  )
}