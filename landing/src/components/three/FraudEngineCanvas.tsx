import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Html, Lightformer, Sparkles } from '@react-three/drei';
import { createWinchWGeometry } from './winchWGeometry';

export type SignalId = 'communication' | 'device' | 'payment';

type NodeConfig = {
  id: SignalId;
  label: string;
  position: [number, number, number];
  control: [number, number, number];
};

const NODES: NodeConfig[] = [
  { id: 'communication', label: 'Communication', position: [-2.15, 1.05, 0.2], control: [-1.15, 1.35, 0.6] },
  { id: 'device', label: 'Device', position: [2.15, 1.0, 0.15], control: [1.15, 1.25, 0.55] },
  { id: 'payment', label: 'Payment', position: [0.0, -1.75, 0.55], control: [0.2, -0.95, 0.9] },
];

function SignalStream({
  node,
  active,
  reducedMotion,
  onSelect,
}: {
  node: NodeConfig;
  active: boolean;
  reducedMotion: boolean;
  onSelect: (id: SignalId) => void;
}) {
  const pulseRefs = useRef<(THREE.Mesh | null)[]>([]);
  const nodeRef = useRef<THREE.Mesh>(null);

  const { curve, tubeGeo } = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...node.position),
      new THREE.Vector3(...node.control),
      new THREE.Vector3(0, 0.05, 0),
    ]);
    const t = new THREE.TubeGeometry(c, 48, active ? 0.022 : 0.013, 8, false);
    return { curve: c, tubeGeo: t };
  }, [node.position, node.control, active]);

  useEffect(() => () => tubeGeo.dispose(), [tubeGeo]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (nodeRef.current && !reducedMotion) {
      nodeRef.current.rotation.y += delta * 0.5;
      nodeRef.current.rotation.x += delta * 0.25;
    }
    if (reducedMotion) return;
    pulseRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const progress = (t * (active ? 0.52 : 0.34) + idx * 0.33) % 1;
      const pt = curve.getPointAt(progress);
      mesh.position.copy(pt);
      const scale = Math.sin(progress * Math.PI) * (active ? 1.15 : 0.85);
      mesh.scale.setScalar(Math.max(0.01, scale));
    });
  });

  return (
    <group>
      {/* Curved energy conduit */}
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          color={active ? '#B58AF5' : '#642DE6'}
          emissive={active ? '#B58AF5' : '#4920B8'}
          emissiveIntensity={active ? 1.1 : 0.5}
          transparent
          opacity={active ? 0.78 : 0.36}
        />
      </mesh>

      {/* Glowing signal packets travelling toward the WINCH core */}
      {[0, 1, 2].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            pulseRefs.current[idx] = el;
          }}
          position={node.position}
        >
          <sphereGeometry args={[0.068, 16, 16]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive="#B58AF5"
            emissiveIntensity={2.4}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Floating 3D signal node */}
      <Float speed={reducedMotion ? 0 : 2.1} floatIntensity={reducedMotion ? 0 : 0.25} rotationIntensity={0}>
        <group position={node.position}>
          <mesh
            ref={nodeRef}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(node.id);
            }}
            onPointerOver={() => {
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <octahedronGeometry args={[0.34, 1]} />
            <meshPhysicalMaterial
              color={active ? '#B58AF5' : '#642DE6'}
              emissive={active ? '#642DE6' : '#4920B8'}
              emissiveIntensity={active ? 0.65 : 0.25}
              roughness={0.2}
              metalness={0.2}
              clearcoat={0.85}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2.2, 0, 0]}>
            <torusGeometry args={[0.48, 0.014, 12, 64]} />
            <meshStandardMaterial
              color="#B58AF5"
              emissive="#642DE6"
              emissiveIntensity={active ? 1.2 : 0.4}
              transparent
              opacity={active ? 0.8 : 0.35}
            />
          </mesh>
          <Html center position={[0, -0.62, 0]} distanceFactor={8.5} style={{ pointerEvents: 'none' }}>
            <div
              className={`whitespace-nowrap rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] transition-all ${
                active
                  ? 'border-[#B58AF5]/70 bg-[#160D32]/90 text-white shadow-[0_0_24px_rgba(100,45,230,0.55)]'
                  : 'border-white/15 bg-[#160D32]/75 text-white/75'
              }`}
            >
              {node.label}
            </div>
          </Html>
        </group>
      </Float>
    </group>
  );
}

function IntelligenceEngineScene({
  activeSignal,
  reducedMotion,
  onSelect,
}: {
  activeSignal: SignalId;
  reducedMotion: boolean;
  onSelect: (id: SignalId) => void;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const ring1 = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  const coreW = useMemo(() => createWinchWGeometry(0.86), []);

  useEffect(() => () => coreW.dispose(), [coreW]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (rootRef.current) {
      const targetY = state.pointer.x * 0.25;
      const targetX = -state.pointer.y * 0.16;
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, targetY, Math.min(1, delta * 3));
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, targetX, Math.min(1, delta * 3));
    }
    if (!reducedMotion) {
      if (ring1.current) {
        ring1.current.rotation.z = t * 0.28;
        ring1.current.rotation.x = 0.65 + Math.sin(t * 0.4) * 0.1;
      }
      if (ring2.current) {
        ring2.current.rotation.z = -t * 0.22;
        ring2.current.rotation.y = 0.75 + Math.cos(t * 0.35) * 0.1;
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* Central WINCH Intelligence Object */}
      <Float speed={reducedMotion ? 0 : 1.5} floatIntensity={reducedMotion ? 0 : 0.22} rotationIntensity={0.08}>
        <group position={[0, 0.05, 0]}>
          <mesh geometry={coreW}>
            <meshPhysicalMaterial
              vertexColors
              roughness={0.18}
              metalness={0.18}
              clearcoat={0.9}
              clearcoatRoughness={0.12}
              envMapIntensity={1.4}
            />
          </mesh>
          {/* Translucent glass intelligence shell */}
          <mesh>
            <icosahedronGeometry args={[1.18, 2]} />
            <meshPhysicalMaterial
              color="#B58AF5"
              roughness={0.12}
              metalness={0.05}
              transmission={0.78}
              thickness={0.4}
              transparent
              opacity={0.28}
            />
          </mesh>
          <mesh ref={ring1} rotation={[0.65, 0.2, 0]}>
            <torusGeometry args={[1.38, 0.015, 16, 100]} />
            <meshStandardMaterial color="#B58AF5" emissive="#642DE6" emissiveIntensity={1.1} transparent opacity={0.6} />
          </mesh>
          <mesh ref={ring2} rotation={[-0.45, 0.75, 0]}>
            <torusGeometry args={[1.56, 0.01, 16, 100]} />
            <meshStandardMaterial color="#642DE6" emissive="#B58AF5" emissiveIntensity={0.8} transparent opacity={0.4} />
          </mesh>
        </group>
      </Float>

      {NODES.map((n) => (
        <SignalStream
          key={n.id}
          node={n}
          active={activeSignal === n.id}
          reducedMotion={reducedMotion}
          onSelect={onSelect}
        />
      ))}

      {!reducedMotion && (
        <Sparkles count={36} scale={[7, 4.8, 3.5]} size={2} speed={0.22} opacity={0.45} color="#B58AF5" />
      )}
    </group>
  );
}

export default function FraudEngineCanvas({
  activeSignal,
  reducedMotion = false,
  onSelect,
}: {
  activeSignal: SignalId;
  reducedMotion?: boolean;
  onSelect: (id: SignalId) => void;
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0.05, 7.6], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <ambientLight intensity={0.45} color="#EDE6FF" />
      <directionalLight position={[4, 5, 5]} intensity={1.6} color="#FFFFFF" />
      <pointLight position={[0, 0, 2.5]} intensity={1.8} color="#642DE6" distance={9} />
      <pointLight position={[-3, 2, 2]} intensity={1.0} color="#B58AF5" distance={8} />

      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.4} color="#FFFFFF" scale={[6, 2, 1]} position={[0, 4, 3]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={2} color="#B58AF5" scale={5} position={[-5, 1, 2]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.8} color="#642DE6" scale={[5, 4, 1]} position={[5, -1, 2]} target={[0, 0, 0]} />
      </Environment>

      <IntelligenceEngineScene activeSignal={activeSignal} reducedMotion={reducedMotion} onSelect={onSelect} />
    </Canvas>
  );
}
