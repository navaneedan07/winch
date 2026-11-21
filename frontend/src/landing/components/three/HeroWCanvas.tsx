import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Float, Lightformer, Sparkles } from '@react-three/drei';
import { createWinchWGeometry } from './winchWGeometry';

function WinchSculpture({ reducedMotion }: { reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => createWinchWGeometry(1.42), []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    // Mouse-following parallax + slow sculptural sway
    const targetRotY = state.pointer.x * 0.42 + (reducedMotion ? 0 : Math.sin(t * 0.45) * 0.22);
    const targetRotX = -state.pointer.y * 0.26 + (reducedMotion ? 0 : Math.cos(t * 0.35) * 0.08);
    const damp = Math.min(1, delta * 3.5);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, damp);
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, damp);

    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.z += delta * 0.12;
    }
  });

  return (
    <>
      <Float
        speed={reducedMotion ? 0 : 1.8}
        rotationIntensity={reducedMotion ? 0 : 0.14}
        floatIntensity={reducedMotion ? 0 : 0.45}
        floatingRange={[-0.14, 0.14]}
      >
        <group ref={groupRef} position={[0, 0.08, 0]}>
          {/* Official sculptural WINCH W */}
          <mesh geometry={geometry} castShadow receiveShadow>
            <meshPhysicalMaterial
              vertexColors
              roughness={0.22}
              metalness={0.14}
              clearcoat={0.78}
              clearcoatRoughness={0.14}
              reflectivity={0.9}
              envMapIntensity={1.35}
            />
          </mesh>

          {/* Subtle translucent architectural halo ring behind the W */}
          <mesh ref={ringRef} position={[0, -0.04, -0.5]} rotation={[0.18, 0, 0]}>
            <torusGeometry args={[1.82, 0.011, 16, 120]} />
            <meshStandardMaterial color="#B58AF5" emissive="#642DE6" emissiveIntensity={0.8} transparent opacity={0.35} />
          </mesh>
        </group>
      </Float>

      {/* Soft lavender/purple ambient particles */}
      {!reducedMotion && (
        <Sparkles
          count={46}
          scale={[6.2, 4.2, 3.6]}
          size={2.6}
          speed={0.28}
          opacity={0.55}
          color="#B58AF5"
        />
      )}

      <ContactShadows
        position={[0, -1.65, 0]}
        opacity={0.48}
        scale={7.5}
        blur={2.6}
        far={4}
        color="#0D0622"
      />
    </>
  );
}

export default function HeroWCanvas({ reducedMotion = false }: { reducedMotion?: boolean }) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0.06, 6.2], fov: 36 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <ambientLight intensity={0.45} color="#EDE6FF" />
      <directionalLight position={[4.5, 5.5, 5]} intensity={1.7} color="#FFFFFF" />
      <directionalLight position={[-5, -2, 3]} intensity={1.1} color="#B58AF5" />
      <pointLight position={[0, -2.2, 2.5]} intensity={1.4} color="#642DE6" distance={8} />

      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.6} color="#FFFFFF" scale={[6, 2, 1]} position={[0, 4.5, 3]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={2.2} color="#B58AF5" scale={5} position={[-5, 1.5, 2]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.0} color="#642DE6" scale={[5, 4, 1]} position={[5, -1, 2]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.2} color="#4920B8" scale={[8, 2, 1]} position={[0, -4, -2]} target={[0, 0, 0]} />
      </Environment>

      <WinchSculpture reducedMotion={reducedMotion} />
    </Canvas>
  );
}
