import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  Camera,
  Maximize2,
  Minimize2,
  Orbit,
  Shield,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { AlertItem, RiskAssessmentResponse } from "../api";
import { PRESET_LIST } from "../data/presets";
import { getRiskThreeColorHex } from "../utils/formatters";
import {
  buildAiClusterNode,
  buildAmbientStarfield,
  buildBankVaultNode,
  buildCalibrationFloor,
  buildConduitWithPackets,
  buildDeviceNode,
  buildShieldCoreNode,
  buildSparkBurstSystem,
  createResourceTracker,
  OledDisplayParams,
  renderPhoneOledCanvas,
} from "../utils/threeBuilders";

type NodeId = "device" | "shield" | "bank" | "ai";
type CameraPresetId = "overview" | NodeId;

export interface Winch3DSceneProps {
  readonly assessment: RiskAssessmentResponse | null;
  readonly latestAlert: AlertItem | null;
  readonly amount: number;
  readonly beneficiaryId: string;
  readonly callState: "ACTIVE" | "INACTIVE" | "UNKNOWN";
  readonly screenShare: "TRUE" | "FALSE" | "UNKNOWN";
  readonly otpDuringCall: boolean;
  readonly isScoring: boolean;
  readonly pulseSeq: number;
  readonly selectedPreset: string;
  readonly onTriggerPreset: (presetKey: string) => void;
  readonly theaterMode: boolean;
  readonly onToggleTheaterMode: () => void;
}

const NODE_POSITIONS: Record<NodeId, THREE.Vector3> = {
  device: new THREE.Vector3(-5.1, 0.25, 0.4),
  shield: new THREE.Vector3(0, 0.2, 0),
  bank: new THREE.Vector3(5.1, 1.15, -0.3),
  ai: new THREE.Vector3(4.8, -1.15, 0.85),
};

const CAMERA_VIEWS: Record<
  CameraPresetId,
  { pos: THREE.Vector3; target: THREE.Vector3; label: string }
> = {
  overview: {
    pos: new THREE.Vector3(0, 3.3, 12.4),
    target: new THREE.Vector3(0, -0.05, 0),
    label: "Overview",
  },
  device: {
    pos: new THREE.Vector3(-3.8, 2.0, 5.2),
    target: new THREE.Vector3(-5.1, 0.25, 0.4),
    label: "Device",
  },
  shield: {
    pos: new THREE.Vector3(0.4, 2.0, 5.4),
    target: new THREE.Vector3(0, 0.2, 0),
    label: "Shield Core",
  },
  bank: {
    pos: new THREE.Vector3(4.1, 2.6, 5.0),
    target: new THREE.Vector3(5.1, 1.15, -0.3),
    label: "Bank Vault",
  },
  ai: {
    pos: new THREE.Vector3(3.7, 0.25, 5.2),
    target: new THREE.Vector3(4.8, -1.15, 0.85),
    label: "Gemma 4 AI",
  },
};

const PIN_META: Array<{ id: NodeId; title: string; subtitle: string }> = [
  { id: "device", title: "Customer Device", subtitle: "Audio & Display Sensors" },
  { id: "shield", title: "WINCH Sync Core", subtitle: "<50ms Calibrated ML" },
  { id: "bank", title: "Issuing Bank Vault", subtitle: "Final Decision Owner" },
  { id: "ai", title: "Gemma 4 + RAG", subtitle: "Async Copilot & 1930" },
];

/**
 * Resolve threat HUD badge styling from the current synchronous risk assessment.
 */
function resolveThreatBadge(assessment: RiskAssessmentResponse | null) {
  if (!assessment) {
    return {
      label: "SHIELD STANDBY",
      cls: "bg-[#D6A84F]/15 border-[#D6A84F]/40 text-[#E8C782]",
      dot: "bg-[#D6A84F]",
    };
  }
  if (assessment.risk_level === "HIGH") {
    return {
      label: "HIGH • INTERVENE",
      cls: "bg-[#E5484D]/18 border-[#E5484D]/45 text-[#FCA5A5]",
      dot: "bg-[#E5484D]",
    };
  }
  if (assessment.risk_level === "MEDIUM") {
    return {
      label: "MEDIUM • WARN",
      cls: "bg-[#E5A93C]/18 border-[#E5A93C]/45 text-[#FDE68A]",
      dot: "bg-[#E5A93C]",
    };
  }
  return {
    label: "LOW • ALLOW",
    cls: "bg-[#1F9D73]/18 border-[#1F9D73]/45 text-[#6EE7B7]",
    dot: "bg-[#1F9D73]",
  };
}

/**
 * Project 3D hardware node anchors to 2D DOM pins without triggering React re-renders.
 */
function updateProjectedPins(
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  pinRefs: Record<NodeId, HTMLButtonElement | null>,
  scratchVec: THREE.Vector3
): void {
  (Object.keys(NODE_POSITIONS) as NodeId[]).forEach((id) => {
    const el = pinRefs[id];
    if (!el) return;
    scratchVec.copy(NODE_POSITIONS[id]);
    scratchVec.y +=
      id === "device" ? -1.52 : id === "shield" ? 2.2 : id === "bank" ? 1.92 : 1.48;
    scratchVec.project(camera);
    if (scratchVec.z > 1) {
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
      return;
    }
    const x = (scratchVec.x * 0.5 + 0.5) * width;
    const y = (-scratchVec.y * 0.5 + 0.5) * height;
    el.style.opacity = "1";
    el.style.pointerEvents = "auto";
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
  });
}

/**
 * Interactive Three.js PBR 3D Command Stage visualizing the device, WINCH sync core,
 * issuing-bank vault, and async Gemma 4 + Playbook RAG architecture.
 */
export default function Winch3DScene({
  assessment,
  latestAlert,
  amount,
  beneficiaryId,
  callState,
  screenShare,
  otpDuringCall,
  isScoring,
  pulseSeq,
  selectedPreset,
  onTriggerPreset,
  theaterMode,
  onToggleTheaterMode,
}: Winch3DSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pinRefs = useRef<Record<NodeId, HTMLButtonElement | null>>({
    device: null,
    shield: null,
    bank: null,
    ai: null,
  });

  const oledCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const oledTextureRef = useRef<THREE.CanvasTexture | null>(null);

  const [webglFailed, setWebglFailed] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [cameraView, setCameraView] = useState<CameraPresetId>("overview");
  const [inspectedNode, setInspectedNode] = useState<NodeId | null>(null);

  const stateRef = useRef({
    assessment,
    latestAlert,
    callState,
    screenShare,
    otpDuringCall,
    isScoring,
    pulseSeq,
    autoOrbit,
  });
  stateRef.current = {
    assessment,
    latestAlert,
    callState,
    screenShare,
    otpDuringCall,
    isScoring,
    pulseSeq,
    autoOrbit,
  };

  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: CAMERA_VIEWS.overview.pos.clone(),
    target: CAMERA_VIEWS.overview.target.clone(),
  });

  const handleSelectCamera = (preset: CameraPresetId) => {
    setCameraView(preset);
    const view = CAMERA_VIEWS[preset];
    cameraGoalRef.current = {
      active: true,
      pos: view.pos.clone(),
      target: view.target.clone(),
    };
  };

  useEffect(() => {
    const canvas = oledCanvasRef.current;
    const texture = oledTextureRef.current;
    if (!canvas || !texture) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const params: OledDisplayParams = {
      amount,
      beneficiaryId,
      callState,
      screenShare,
      assessment,
    };
    renderPhoneOledCanvas(ctx, params);
    texture.needsUpdate = true;
  }, [amount, beneficiaryId, callState, screenShare, assessment]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 440);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x080a0f, 0.028);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;

    const camera = new THREE.PerspectiveCamera(
      45,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 440),
      0.1,
      100
    );
    camera.position.copy(CAMERA_VIEWS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 5.5;
    controls.maxDistance = 19;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minPolarAngle = 0.25;
    controls.target.copy(CAMERA_VIEWS.overview.target);

    const onControlsStart = () => {
      cameraGoalRef.current.active = false;
    };
    controls.addEventListener("start", onControlsStart);

    // Studio key + cool rim + dynamic core accent lights
    scene.add(new THREE.AmbientLight(0xd1d5db, 0.35));
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
    keyLight.position.set(7, 11, 8);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x94a3b8, 0.7);
    rimLight.position.set(-8, 6, -6);
    scene.add(rimLight);
    const coreAccentLight = new THREE.PointLight(0xd6a84f, 1.8, 18);
    coreAccentLight.position.set(0, 2.4, 2.2);
    scene.add(coreAccentLight);

    const { track, disposeAll } = createResourceTracker();
    const hitMeshes: THREE.Object3D[] = [];

    const starField = buildAmbientStarfield(scene, track);
    const { radarRings } = buildCalibrationFloor(scene, track);
    const deviceHandles = buildDeviceNode(
      scene,
      track,
      NODE_POSITIONS.device,
      { amount, beneficiaryId, callState, screenShare, assessment },
      hitMeshes
    );
    oledCanvasRef.current = deviceHandles.oledCanvas;
    oledTextureRef.current = deviceHandles.oledTexture;

    const shieldHandles = buildShieldCoreNode(scene, track, NODE_POSITIONS.shield, hitMeshes);
    const bankHandles = buildBankVaultNode(scene, track, NODE_POSITIONS.bank, hitMeshes);
    const aiHandles = buildAiClusterNode(scene, track, NODE_POSITIONS.ai, hitMeshes);

    const conduitIn = buildConduitWithPackets(
      scene,
      track,
      NODE_POSITIONS.device,
      new THREE.Vector3(-2.6, 1.75, 0.85),
      NODE_POSITIONS.shield,
      0xd6a84f,
      0.36,
      5
    );
    const conduitBank = buildConduitWithPackets(
      scene,
      track,
      NODE_POSITIONS.shield,
      new THREE.Vector3(2.6, 2.05, -0.35),
      NODE_POSITIONS.bank,
      0x1f9d73,
      0.34,
      4
    );
    const conduitAi = buildConduitWithPackets(
      scene,
      track,
      NODE_POSITIONS.shield,
      new THREE.Vector3(2.2, -1.35, 0.85),
      NODE_POSITIONS.ai,
      0xd6a84f,
      0.28,
      4
    );
    const sparkSystem = buildSparkBurstSystem(scene, track);

    // Raycasting setup
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hoveredNode: NodeId | null = null;
    let downX = 0;
    let downY = 0;

    const getHitNode = (clientX: number, clientY: number): NodeId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointer.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.nodeId) {
        return hits[0].object.userData.nodeId as NodeId;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      const hit = getHitNode(e.clientX, e.clientY);
      hoveredNode = hit;
      renderer.domElement.style.cursor = hit ? "pointer" : "grab";
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const hit = getHitNode(e.clientX, e.clientY);
      if (hit) setInspectedNode(hit);
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 800;
      const h = Math.max(1, container.clientHeight || 440);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let prevTime = performance.now();
    let lastPulseSeen = stateRef.current.pulseSeq;
    let shockAge = 99;
    let sparkAge = 99;
    const targetColor = new THREE.Color(0xd6a84f);
    const liveColor = new THREE.Color(0xd6a84f);
    const scratchVec = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;
      const elapsed = now * 0.001;

      const s = stateRef.current;
      const riskRatio = s.assessment ? s.assessment.risk_index / 100 : 0.2;
      const rec = s.assessment?.recommendation || "ALLOW";
      const isBlocked = rec === "INTERVENE";
      const isWarn = rec === "WARN";

      if (s.pulseSeq !== lastPulseSeen) {
        lastPulseSeen = s.pulseSeq;
        shockAge = 0;
        if (isBlocked || isWarn) {
          sparkAge = 0;
          for (let i = 0; i < sparkSystem.count; i++) {
            sparkSystem.positions[i * 3] = NODE_POSITIONS.shield.x;
            sparkSystem.positions[i * 3 + 1] = NODE_POSITIONS.shield.y;
            sparkSystem.positions[i * 3 + 2] = NODE_POSITIONS.shield.z;
          }
          sparkSystem.geometry.attributes.position.needsUpdate = true;
        }
      }

      targetColor.setHex(getRiskThreeColorHex(s.assessment?.risk_level));
      liveColor.lerp(targetColor, 0.08);

      controls.autoRotate = s.autoOrbit && !cameraGoalRef.current.active;
      controls.autoRotateSpeed = 0.45;
      if (cameraGoalRef.current.active) {
        camera.position.lerp(cameraGoalRef.current.pos, 0.08);
        controls.target.lerp(cameraGoalRef.current.target, 0.08);
        if (
          camera.position.distanceTo(cameraGoalRef.current.pos) < 0.05 &&
          controls.target.distanceTo(cameraGoalRef.current.target) < 0.05
        ) {
          cameraGoalRef.current.active = false;
        }
      }
      controls.update();

      starField.rotation.y += dt * 0.018;
      radarRings.forEach((rm, idx) => {
        const mat = rm.material as THREE.MeshBasicMaterial;
        mat.color.copy(liveColor);
        const pulse = 1 + Math.sin(elapsed * 1.2 - idx * 0.8) * 0.016;
        rm.scale.set(pulse, 1, pulse);
      });

      // Animate device node
      deviceHandles.group.position.y = NODE_POSITIONS.device.y + Math.sin(elapsed * 1.4) * 0.07;
      deviceHandles.screenMat.emissiveIntensity = hoveredNode === "device" ? 0.92 : 0.68;
      deviceHandles.callWaveRings.forEach((ring, i) => {
        const mat = ring.material as THREE.MeshBasicMaterial;
        if (s.callState === "ACTIVE") {
          const wave = (elapsed * 1.25 + i * 0.33) % 1;
          const sc = 0.78 + wave * 0.98;
          ring.scale.set(sc, sc, 1);
          mat.color.setHex(0xe5484d);
          mat.opacity = (1 - wave) * 0.72;
        } else if (s.callState === "UNKNOWN") {
          ring.scale.set(1.04, 1.04, 1);
          mat.color.setHex(0xe5a93c);
          mat.opacity = i === 0 ? 0.38 : 0;
        } else {
          mat.opacity = 0;
        }
      });
      deviceHandles.mirrorMat.opacity =
        s.screenShare === "TRUE"
          ? 0.28 + Math.sin(elapsed * 5) * 0.09
          : s.screenShare === "UNKNOWN"
          ? 0.1
          : 0;
      deviceHandles.mirrorPlane.position.z = 0.45 + Math.sin(elapsed * 2.2) * 0.04;

      // Animate WINCH aperture core
      const spinMult = 1 + riskRatio * 2.5 + (s.isScoring ? 2.2 : 0);
      shieldHandles.coreMesh.rotation.y += dt * 0.5 * spinMult;
      shieldHandles.coreMesh.rotation.x += dt * 0.22 * spinMult;
      shieldHandles.collarMesh.rotation.y -= dt * 0.28 * spinMult;
      shieldHandles.coreMat.color.copy(liveColor);
      shieldHandles.coreMat.emissive.copy(liveColor);
      shieldHandles.coreMat.emissiveIntensity =
        hoveredNode === "shield" ? 0.78 : 0.36 + riskRatio * 0.3;
      coreAccentLight.color.copy(liveColor);

      shieldHandles.gyroRings.forEach((g, idx) => {
        const mat = g.material as THREE.MeshStandardMaterial;
        mat.emissive.copy(liveColor);
        mat.emissiveIntensity = idx === 1 ? 0.35 : 0.18;
        g.rotation.x += dt * (0.35 + idx * 0.2) * spinMult;
        g.rotation.y += dt * (0.45 - idx * 0.15) * spinMult;
      });

      if (shockAge < 1.2) {
        shockAge += dt;
        const progress = shockAge / 1.2;
        const sc = 1 + progress * 3.6;
        shieldHandles.shockwaveRing.scale.set(sc, 1, sc);
        shieldHandles.shockMat.color.copy(liveColor);
        shieldHandles.shockMat.opacity = (1 - progress) * 0.8;
      } else {
        shieldHandles.shockMat.opacity = 0;
      }

      // Animate bank vault node
      bankHandles.vaultCore.rotation.y += dt * 0.75;
      bankHandles.vaultCore.position.y = 1.38 + Math.sin(elapsed * 1.8) * 0.06;
      bankHandles.vaultCoreMat.emissiveIntensity = hoveredNode === "bank" ? 0.8 : 0.45;
      bankHandles.vaultCoreMat.color.setHex(isBlocked ? 0xe5a93c : 0x1f9d73);
      bankHandles.vaultCoreMat.emissive.setHex(isBlocked ? 0xe5a93c : 0x1f9d73);

      // Animate AI crystal cluster
      const aiActive = Boolean(s.latestAlert?.analyst_brief) || isBlocked || isWarn;
      aiHandles.group.rotation.y += dt * (aiActive ? 0.45 : 0.2);
      aiHandles.coreMesh.rotation.x += dt * 0.3;
      aiHandles.coreMat.emissiveIntensity =
        hoveredNode === "ai" ? 0.65 : aiActive ? 0.42 : 0.22;
      aiHandles.synapseMat.opacity = aiActive ? 0.56 + Math.sin(elapsed * 4) * 0.15 : 0.26;
      aiHandles.satMeshes.forEach((sat, idx) => {
        sat.position
          .copy(aiHandles.satOffsets[idx])
          .multiplyScalar(1 + Math.sin(elapsed * 2 + idx) * 0.06);
      });

      // Animate flowing packets along Bezier conduits
      const inSpeed = 0.32 + riskRatio * 0.42 + (s.isScoring ? 0.45 : 0);
      conduitIn.tubeMat.color.copy(liveColor);
      conduitIn.packets.forEach((pk) => {
        pk.phase = (pk.phase + dt * inSpeed) % 1;
        pk.mesh.position.copy(conduitIn.curve.getPoint(pk.phase));
        pk.mat.color.copy(liveColor);
      });

      conduitBank.tubeMat.color.setHex(isBlocked ? 0x4b5563 : 0x1f9d73);
      conduitBank.tubeMat.opacity = isBlocked ? 0.14 : 0.38;
      conduitBank.packets.forEach((pk) => {
        if (isBlocked) {
          pk.mesh.visible = false;
        } else {
          pk.mesh.visible = true;
          pk.phase = (pk.phase + dt * (isWarn ? 0.16 : 0.38)) % 1;
          pk.mesh.position.copy(conduitBank.curve.getPoint(pk.phase));
        }
      });

      conduitAi.tubeMat.opacity = aiActive ? 0.45 : 0.18;
      conduitAi.packets.forEach((pk) => {
        pk.mesh.visible = aiActive || s.isScoring;
        pk.phase = (pk.phase + dt * (aiActive ? 0.46 : 0.18)) % 1;
        pk.mesh.position.copy(conduitAi.curve.getPoint(pk.phase));
      });

      if (sparkAge < 1.1) {
        sparkAge += dt;
        const progress = sparkAge / 1.1;
        for (let i = 0; i < sparkSystem.count; i++) {
          sparkSystem.positions[i * 3] += sparkSystem.velocities[i].x * dt;
          sparkSystem.positions[i * 3 + 1] += sparkSystem.velocities[i].y * dt;
          sparkSystem.positions[i * 3 + 2] += sparkSystem.velocities[i].z * dt;
        }
        sparkSystem.geometry.attributes.position.needsUpdate = true;
        sparkSystem.material.color.copy(liveColor);
        sparkSystem.material.opacity = (1 - progress) * 0.9;
      } else {
        sparkSystem.material.opacity = 0;
      }

      renderer.render(scene, camera);

      updateProjectedPins(
        camera,
        container.clientWidth || 800,
        container.clientHeight || 440,
        pinRefs.current,
        scratchVec
      );
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", onControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      disposeAll();
      envRT.dispose();
      roomEnv.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const threatBadge = resolveThreatBadge(assessment);

  return (
    <section
      className={`relative w-full overflow-hidden rounded-3xl bg-[#1A1026] border border-[var(--sakura-border-strong)] shadow-xl transition-all duration-300 ${
        theaterMode ? "h-[78vh] min-h-[540px]" : "h-[450px] md:h-[490px]"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#140A1E]/90 to-transparent z-[1]"
      />

      {webglFailed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-xs text-[#F9E8F2] gap-2">
          <ShieldAlert className="w-8 h-8 text-[#F472B6]" />
          <p className="font-semibold">3D WebGL viewport unavailable on this GPU context.</p>
          <p className="text-[#C4B5CD]">
            Use the Stage Trigger Dock below or the Visual Shield Map &amp; Phone Simulator to score
            transactions live.
          </p>
        </div>
      ) : (
        <div ref={mountRef} className="absolute inset-0" />
      )}

      {!webglFailed && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-[2]">
          {PIN_META.map((pin) => (
            <button
              key={pin.id}
              ref={(el) => {
                pinRefs.current[pin.id] = el;
              }}
              type="button"
              onClick={() => setInspectedNode(pin.id)}
              className={`absolute top-0 left-0 px-2.5 py-1 rounded-full webgl-hud-pill text-left transition-colors hover:border-[#F472B6]/80 cursor-pointer ${
                inspectedNode === pin.id ? "border-[#F472B6] bg-[#2D1845]" : ""
              }`}
              style={{ opacity: 0 }}
            >
              <div className="text-[10px] font-semibold text-[#FDF2F8] leading-tight whitespace-nowrap">
                {pin.title}
              </div>
              <div className="text-[9px] text-[#F9A8D4] font-mono leading-tight whitespace-nowrap">
                {pin.subtitle}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-start justify-between gap-2 z-10">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div
            className={`px-3 py-1.5 rounded-full border backdrop-blur-md text-[11px] font-mono font-semibold flex items-center gap-2 ${threatBadge.cls}`}
          >
            <span className={`h-2 w-2 rounded-full ${threatBadge.dot}`} />
            {threatBadge.label}
          </div>

          <div className="webgl-hud-pill px-3 py-1.5 rounded-full text-[11px] font-mono tabular-nums flex items-center gap-2">
            <span className="text-[#C4B5CD]">INDEX</span>
            <span className="text-[#FDF2F8] font-semibold">
              {assessment ? assessment.risk_index : "--"}
            </span>
            <span className="text-white/15">|</span>
            <span className="text-[#6EE7B7] font-medium">
              {assessment ? `${assessment.latency_ms} ms` : "<50 ms"}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="hidden sm:flex items-center gap-1 webgl-hud-pill p-1 rounded-full">
            <Camera className="w-3.5 h-3.5 text-[#F472B6] ml-2 mr-1" />
            {(Object.keys(CAMERA_VIEWS) as CameraPresetId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectCamera(id)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono transition cursor-pointer ${
                  cameraView === id
                    ? "bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white font-bold"
                    : "text-[#E9D5FF] hover:bg-white/10"
                }`}
              >
                {CAMERA_VIEWS[id].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAutoOrbit((v) => !v)}
            className={`webgl-hud-pill px-2.5 py-1.5 rounded-full text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
              autoOrbit ? "text-[#F9A8D4] border-[#F472B6]/60" : "text-[#C4B5CD]"
            }`}
            title="Toggle 3D auto-orbit"
          >
            <Orbit className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{autoOrbit ? "Orbit On" : "Orbit Off"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheaterMode}
            className="webgl-hud-pill px-2.5 py-1.5 rounded-full text-[10px] font-mono text-[#FDF2F8] hover:border-[#F472B6] flex items-center gap-1 cursor-pointer"
            title={theaterMode ? "Exit Theater Mode" : "Expand 3D Theater Mode"}
          >
            {theaterMode ? (
              <Minimize2 className="w-3.5 h-3.5 text-[#F472B6]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-[#F472B6]" />
            )}
            <span className="hidden md:inline">{theaterMode ? "Compact" : "Theater"}</span>
          </button>
        </div>
      </div>

      {/* Floating 3D Node Inspector Card */}
      {inspectedNode && (
        <div className="absolute top-16 right-4 w-72 max-w-[calc(100%-2rem)] webgl-hud-pill rounded-2xl p-3.5 text-xs space-y-2 z-20 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-[#F9A8D4] flex items-center gap-1.5">
              {inspectedNode === "ai" ? (
                <Sparkles className="w-4 h-4 text-[#F472B6]" />
              ) : (
                <Shield className="w-4 h-4 text-[#F472B6]" />
              )}
              {PIN_META.find((p) => p.id === inspectedNode)?.title}
            </div>
            <button
              type="button"
              onClick={() => setInspectedNode(null)}
              className="p-1 rounded-lg hover:bg-white/10 text-[#C4B5CD] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {inspectedNode === "device" && (
            <div className="space-y-1 text-[11px] text-[#E9D5FF]">
              <div>
                Call Sensor: <strong className="font-mono text-white">{callState}</strong>
              </div>
              <div>
                Screen Share: <strong className="font-mono text-white">{screenShare}</strong>
              </div>
              <div>
                OTP During Call:{" "}
                <strong className="font-mono text-white">{String(otpDuringCall)}</strong>
              </div>
              <p className="text-[#C4B5CD] pt-1">
                Captures tri-state handset audio &amp; virtual-display cues without call recording or
                SMS access.
              </p>
            </div>
          )}

          {inspectedNode === "shield" && (
            <div className="space-y-1 text-[11px] text-[#E9D5FF]">
              <div>
                Risk Index:{" "}
                <strong className="font-mono text-white">
                  {assessment
                    ? `${assessment.risk_index}/100 (${assessment.risk_level})`
                    : "Standby"}
                </strong>
              </div>
              <div>
                Signal Coverage:{" "}
                <strong className="font-mono text-[#F9A8D4]">
                  {assessment ? `${Math.round(assessment.signal_coverage * 100)}%` : "100%"}
                </strong>
              </div>
              {assessment?.reason_codes?.length ? (
                <div className="flex flex-wrap gap-1 pt-1">
                  {assessment.reason_codes.slice(0, 3).map((rc) => (
                    <span
                      key={rc}
                      className="px-1.5 py-0.5 rounded bg-black/35 font-mono text-[9px] text-[#FDF2F8]"
                    >
                      {rc}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          {inspectedNode === "bank" && (
            <div className="space-y-1 text-[11px] text-[#E9D5FF]">
              <div>
                Decision Owner:{" "}
                <strong className="font-mono text-[#6EE7B7]">
                  {assessment?.decision_owner || "ISSUING_BANK"}
                </strong>
              </div>
              <div>
                Recommendation:{" "}
                <strong className="font-mono text-white">
                  {assessment?.recommendation || "ALLOW"}
                </strong>
              </div>
              <p className="text-[#C4B5CD] pt-1">
                WINCH advises in &lt;50 ms; the issuing bank retains final debit authorization
                ownership.
              </p>
            </div>
          )}

          {inspectedNode === "ai" && (
            <div className="space-y-1 text-[11px] text-[#E9D5FF]">
              <div>
                Model:{" "}
                <strong className="font-mono text-[#F9A8D4]">
                  {latestAlert?.analyst_brief?.model_used || "gemma-4-26b-a4b-it-maas"}
                </strong>
              </div>
              <p className="text-[#E9D5FF]">
                {latestAlert?.analyst_brief?.headline ||
                  "Runs strictly off the hot path via Pub/Sub + Playbook RAG."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Bottom Floating Live Stage Scenario Dock */}
      <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center z-10">
        <div className="pointer-events-auto webgl-hud-pill rounded-2xl p-1.5 flex flex-wrap items-center justify-center gap-1.5 max-w-full">
          <span className="hidden lg:inline-block px-2 text-[10px] font-mono uppercase tracking-wider text-[#C4B5CD]">
            Stage Trigger:
          </span>
          {PRESET_LIST.map((p) => {
            const active = selectedPreset === p.key;
            return (
              <button
                key={p.key}
                type="button"
                disabled={isScoring}
                onClick={() => onTriggerPreset(p.key)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                  active
                    ? "bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white shadow-md"
                    : "bg-white/8 text-[#FDF2F8] hover:bg-white/15 border border-white/10"
                }`}
              >
                <span>{p.shortLabel}</span>
                <span
                  className={`text-[9px] font-mono px-1 rounded ${
                    active ? "bg-black/25 text-white" : "bg-black/35 text-[#F9A8D4]"
                  }`}
                >
                  {p.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
