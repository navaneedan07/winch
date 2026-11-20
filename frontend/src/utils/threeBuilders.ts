import * as THREE from "three";
import { RiskAssessmentResponse } from "../api";

export interface OledDisplayParams {
  amount: number;
  beneficiaryId: string;
  callState: "ACTIVE" | "INACTIVE" | "UNKNOWN";
  screenShare: "TRUE" | "FALSE" | "UNKNOWN";
  assessment: RiskAssessmentResponse | null;
}

export type ResourceTrackerFn = <T extends { dispose: () => void }>(resource: T) => T;

export interface ResourceTracker {
  track: ResourceTrackerFn;
  disposeAll: () => void;
}

export interface DeviceNodeHandles {
  group: THREE.Group;
  screenMat: THREE.MeshStandardMaterial;
  callWaveRings: THREE.Mesh[];
  mirrorPlane: THREE.Mesh;
  mirrorMat: THREE.MeshPhysicalMaterial;
  oledCanvas: HTMLCanvasElement;
  oledTexture: THREE.CanvasTexture;
}

export interface ShieldCoreHandles {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  collarMesh: THREE.Mesh;
  gyroRings: THREE.Mesh[];
  shockwaveRing: THREE.Mesh;
  shockMat: THREE.MeshBasicMaterial;
}

export interface BankVaultHandles {
  group: THREE.Group;
  vaultCore: THREE.Mesh;
  vaultCoreMat: THREE.MeshStandardMaterial;
}

export interface AiClusterHandles {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshPhysicalMaterial;
  synapseMat: THREE.LineBasicMaterial;
  satMeshes: THREE.Mesh[];
  satOffsets: THREE.Vector3[];
}

export interface ConduitHandles {
  curve: THREE.QuadraticBezierCurve3;
  tubeMat: THREE.MeshBasicMaterial;
  packets: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }>;
}

export interface SparkBurstHandles {
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
  positions: Float32Array;
  velocities: THREE.Vector3[];
  count: number;
}

/**
 * Create a scoped resource tracker to dispose Three.js geometries, materials, and textures.
 */
export function createResourceTracker(): ResourceTracker {
  const disposables: Array<{ dispose: () => void }> = [];
  return {
    track<T extends { dispose: () => void }>(resource: T): T {
      disposables.push(resource);
      return resource;
    },
    disposeAll(): void {
      disposables.forEach((item) => item.dispose());
    },
  };
}

/**
 * Construct a rounded rectangular 2D silhouette for extruded smartphone hardware.
 */
export function createRoundedPhoneShape(
  width: number,
  height: number,
  radius: number
): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);
  return shape;
}

/**
 * Paint the live payment, sensor, and issuing-bank decision screen onto the 3D phone canvas.
 */
export function renderPhoneOledCanvas(
  ctx: CanvasRenderingContext2D,
  params: OledDisplayParams
): void {
  const W = 512;
  const H = 960;
  const { amount, beneficiaryId, callState, screenShare, assessment } = params;

  ctx.fillStyle = "#080A0F";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#0F131B";
  ctx.fillRect(28, 36, W - 56, 78);
  ctx.strokeStyle = "rgba(214, 168, 79, 0.38)";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 36, W - 56, 78);

  ctx.fillStyle = "#D6A84F";
  ctx.font = "bold 24px monospace";
  ctx.fillText("WINCH PAY", 52, 84);

  const sensorColor =
    screenShare === "TRUE" || callState === "ACTIVE"
      ? "#E5484D"
      : callState === "UNKNOWN"
      ? "#E5A93C"
      : "#1F9D73";
  const sensorLabel =
    screenShare === "TRUE"
      ? "MIRROR ACTIVE"
      : callState === "ACTIVE"
      ? "CALL ACTIVE"
      : callState === "UNKNOWN"
      ? "CALL UNKNOWN"
      : "SIGNAL CLEAR";

  ctx.fillStyle = "rgba(22, 28, 39, 0.95)";
  ctx.fillRect(28, 144, W - 56, 62);
  ctx.fillStyle = sensorColor;
  ctx.beginPath();
  ctx.arc(62, 175, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#F3F4F6";
  ctx.font = "bold 22px monospace";
  ctx.fillText(sensorLabel, 88, 183);

  ctx.fillStyle = "#0F131B";
  ctx.fillRect(28, 240, W - 56, 260);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.strokeRect(28, 240, W - 56, 260);

  ctx.fillStyle = "#9CA3AF";
  ctx.font = "22px sans-serif";
  ctx.fillText("TRANSFER AMOUNT", 54, 294);

  ctx.fillStyle = "#F3F4F6";
  ctx.font = "bold 62px monospace";
  ctx.fillText(`INR ${amount.toLocaleString("en-IN")}`, 54, 378);

  ctx.fillStyle = "#D6A84F";
  ctx.font = "24px monospace";
  ctx.fillText(`TO: ${beneficiaryId.slice(0, 18)}`, 54, 456);

  const recColor = !assessment
    ? "#D6A84F"
    : assessment.risk_level === "HIGH"
    ? "#E5484D"
    : assessment.risk_level === "MEDIUM"
    ? "#E5A93C"
    : "#1F9D73";
  const recText = !assessment
    ? "AWAITING RISK CHECK"
    : `${assessment.risk_level} • ${assessment.recommendation} (${assessment.risk_index})`;

  ctx.fillStyle = "#161C27";
  ctx.fillRect(28, 540, W - 56, 140);
  ctx.strokeStyle = recColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 540, W - 56, 140);

  ctx.fillStyle = "#9CA3AF";
  ctx.font = "20px monospace";
  ctx.fillText("ISSUING BANK POLICY", 54, 590);

  ctx.fillStyle = recColor;
  ctx.font = "bold 30px monospace";
  ctx.fillText(recText, 54, 646);

  ctx.fillStyle = "#6B7280";
  ctx.font = "20px monospace";
  ctx.fillText("ZERO CALL RECORDING • FLAG_SECURE", 54, 886);
}

/**
 * Build subtle ambient telemetry dust particles suspended across the studio backdrop.
 */
export function buildAmbientStarfield(
  scene: THREE.Scene,
  track: ResourceTrackerFn,
  count = 480
): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 40;
    positions[i * 3 + 1] = Math.random() * 15 - 4;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 34 - 2;
  }
  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = track(
    new THREE.PointsMaterial({
      color: 0xd6a84f,
      size: 0.045,
      transparent: true,
      opacity: 0.36,
    })
  );
  const starField = new THREE.Points(geo, mat);
  scene.add(starField);
  return starField;
}

/**
 * Build the architectural coordinate floor grid and concentric calibration radar rings.
 */
export function buildCalibrationFloor(
  scene: THREE.Scene,
  track: ResourceTrackerFn
): { floorGroup: THREE.Group; radarRings: THREE.Mesh[] } {
  const floorGroup = new THREE.Group();
  floorGroup.position.y = -3.05;
  const grid = new THREE.GridHelper(32, 32, 0x2a2f3a, 0x12161f);
  floorGroup.add(grid);

  const radarRings: THREE.Mesh[] = [];
  [2.6, 5.2, 8.2].forEach((radius, idx) => {
    const rGeo = track(new THREE.RingGeometry(radius - 0.025, radius, 72));
    rGeo.rotateX(-Math.PI / 2);
    const rMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xd6a84f,
        transparent: true,
        opacity: 0.24 - idx * 0.05,
        side: THREE.DoubleSide,
      })
    );
    const ringMesh = new THREE.Mesh(rGeo, rMat);
    ringMesh.position.y = 0.02 + idx * 0.005;
    floorGroup.add(ringMesh);
    radarRings.push(ringMesh);
  });
  scene.add(floorGroup);
  return { floorGroup, radarRings };
}

/**
 * Build the chamfered brushed-titanium customer smartphone node with live OLED display.
 */
export function buildDeviceNode(
  scene: THREE.Scene,
  track: ResourceTrackerFn,
  position: THREE.Vector3,
  initialOled: OledDisplayParams,
  hitMeshes: THREE.Object3D[]
): DeviceNodeHandles {
  const group = new THREE.Group();
  group.position.copy(position);

  const phoneShape = createRoundedPhoneShape(1.16, 2.24, 0.14);
  const phoneGeo = track(
    new THREE.ExtrudeGeometry(phoneShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 3,
    })
  );
  phoneGeo.center();
  const bodyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262d3b,
      metalness: 0.88,
      roughness: 0.28,
    })
  );
  const phoneBody = new THREE.Mesh(phoneGeo, bodyMat);
  phoneBody.userData.nodeId = "device";
  group.add(phoneBody);
  hitMeshes.push(phoneBody);

  const trimGeo = track(new THREE.BoxGeometry(1.24, 0.42, 0.05));
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6a84f,
      metalness: 0.9,
      roughness: 0.22,
    })
  );
  const trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.set(0, 0.55, -0.02);
  group.add(trimMesh);

  const oledCanvas = document.createElement("canvas");
  oledCanvas.width = 512;
  oledCanvas.height = 960;
  const ctx = oledCanvas.getContext("2d");
  if (ctx) {
    renderPhoneOledCanvas(ctx, initialOled);
  }
  const oledTexture = track(new THREE.CanvasTexture(oledCanvas));
  oledTexture.colorSpace = THREE.SRGBColorSpace;

  const screenGeo = track(new THREE.PlaneGeometry(1.02, 1.98));
  const screenMat = track(
    new THREE.MeshStandardMaterial({
      map: oledTexture,
      emissiveMap: oledTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.68,
      roughness: 0.16,
      metalness: 0.1,
    })
  );
  const phoneScreen = new THREE.Mesh(screenGeo, screenMat);
  phoneScreen.position.z = 0.115;
  phoneScreen.userData.nodeId = "device";
  group.add(phoneScreen);
  hitMeshes.push(phoneScreen);

  const callWaveRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const wGeo = track(new THREE.TorusGeometry(0.96 + i * 0.34, 0.018, 12, 56));
    const wMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xe5484d,
        transparent: true,
        opacity: 0.0,
      })
    );
    const wMesh = new THREE.Mesh(wGeo, wMat);
    wMesh.position.set(0, 0.55, 0);
    group.add(wMesh);
    callWaveRings.push(wMesh);
  }

  const mirrorGeo = track(new THREE.BoxGeometry(1.38, 2.34, 0.03));
  const mirrorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe5484d,
      transparent: true,
      opacity: 0.0,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
    })
  );
  const mirrorPlane = new THREE.Mesh(mirrorGeo, mirrorMat);
  mirrorPlane.position.set(0, 0, 0.45);
  group.add(mirrorPlane);
  scene.add(group);

  return {
    group,
    screenMat,
    callWaveRings,
    mirrorPlane,
    mirrorMat,
    oledCanvas,
    oledTexture,
  };
}

/**
 * Build the WINCH synchronous defense core inside a refractive smoked-crystal dome.
 */
export function buildShieldCoreNode(
  scene: THREE.Scene,
  track: ResourceTrackerFn,
  position: THREE.Vector3,
  hitMeshes: THREE.Object3D[]
): ShieldCoreHandles {
  const group = new THREE.Group();
  group.position.copy(position);

  const coreGeo = track(new THREE.IcosahedronGeometry(0.84, 0));
  const coreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6a84f,
      emissive: 0xd6a84f,
      emissiveIntensity: 0.35,
      metalness: 0.88,
      roughness: 0.22,
      flatShading: true,
    })
  );
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.userData.nodeId = "shield";
  group.add(coreMesh);
  hitMeshes.push(coreMesh);

  const collarGeo = track(new THREE.CylinderGeometry(1.18, 1.18, 0.18, 8, 1, true));
  const collarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.92,
      roughness: 0.25,
      side: THREE.DoubleSide,
    })
  );
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.userData.nodeId = "shield";
  group.add(collarMesh);

  const domeGeo = track(new THREE.SphereGeometry(1.42, 42, 42));
  const domeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      metalness: 0.08,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transmission: 0.62,
      thickness: 0.9,
      ior: 1.48,
      transparent: true,
      opacity: 0.88,
    })
  );
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.userData.nodeId = "shield";
  group.add(domeMesh);
  hitMeshes.push(domeMesh);

  const gyroRings: THREE.Mesh[] = [];
  [1.76, 2.02, 2.28].forEach((radius, idx) => {
    const gGeo = track(new THREE.TorusGeometry(radius, 0.024, 16, 72));
    const gMat = track(
      new THREE.MeshStandardMaterial({
        color: idx === 1 ? 0xd6a84f : 0x64748b,
        metalness: 0.9,
        roughness: 0.22,
        emissive: 0xd6a84f,
        emissiveIntensity: 0.2,
      })
    );
    const gMesh = new THREE.Mesh(gGeo, gMat);
    gMesh.rotation.set(idx * 0.72, idx * 1.05, 0);
    group.add(gMesh);
    gyroRings.push(gMesh);
  });

  const shockGeo = track(new THREE.RingGeometry(1.42, 1.54, 64));
  shockGeo.rotateX(-Math.PI / 2);
  const shockMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xd6a84f,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    })
  );
  const shockwaveRing = new THREE.Mesh(shockGeo, shockMat);
  group.add(shockwaveRing);
  scene.add(group);

  return { group, coreMesh, coreMat, collarMesh, gyroRings, shockwaveRing, shockMat };
}

/**
 * Build the tiered brushed-titanium Issuing Bank Vault monolith node.
 */
export function buildBankVaultNode(
  scene: THREE.Scene,
  track: ResourceTrackerFn,
  position: THREE.Vector3,
  hitMeshes: THREE.Object3D[]
): BankVaultHandles {
  const group = new THREE.Group();
  group.position.copy(position);

  const tierBaseGeo = track(new THREE.CylinderGeometry(1.1, 1.24, 0.55, 8));
  const tierTopGeo = track(new THREE.CylinderGeometry(0.84, 0.98, 1.25, 8));
  const vaultMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.88,
      roughness: 0.24,
    })
  );
  const tierBase = new THREE.Mesh(tierBaseGeo, vaultMat);
  tierBase.position.y = -0.6;
  tierBase.userData.nodeId = "bank";
  group.add(tierBase);

  const vaultMesh = new THREE.Mesh(tierTopGeo, vaultMat);
  vaultMesh.position.y = 0.3;
  vaultMesh.userData.nodeId = "bank";
  group.add(vaultMesh);
  hitMeshes.push(vaultMesh);

  const vaultCoreGeo = track(new THREE.OctahedronGeometry(0.48, 0));
  const vaultCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1f9d73,
      emissive: 0x1f9d73,
      emissiveIntensity: 0.45,
      metalness: 0.82,
      roughness: 0.18,
    })
  );
  const vaultCore = new THREE.Mesh(vaultCoreGeo, vaultCoreMat);
  vaultCore.position.y = 1.38;
  vaultCore.userData.nodeId = "bank";
  group.add(vaultCore);
  hitMeshes.push(vaultCore);

  const crownGeo = track(new THREE.TorusGeometry(1.16, 0.025, 14, 56));
  crownGeo.rotateX(Math.PI / 2);
  const crownMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6a84f,
      metalness: 0.92,
      roughness: 0.2,
    })
  );
  const crownMesh = new THREE.Mesh(crownGeo, crownMat);
  crownMesh.position.y = 0.88;
  group.add(crownMesh);
  scene.add(group);

  return { group, vaultCore, vaultCoreMat };
}

/**
 * Build the async Gemma 4 + Playbook RAG smoked-glass geodesic crystal cluster.
 */
export function buildAiClusterNode(
  scene: THREE.Scene,
  track: ResourceTrackerFn,
  position: THREE.Vector3,
  hitMeshes: THREE.Object3D[]
): AiClusterHandles {
  const group = new THREE.Group();
  group.position.copy(position);

  const coreGeo = track(new THREE.OctahedronGeometry(0.68, 1));
  const coreMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x161c27,
      metalness: 0.3,
      roughness: 0.12,
      clearcoat: 1.0,
      emissive: 0xd6a84f,
      emissiveIntensity: 0.28,
    })
  );
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.userData.nodeId = "ai";
  group.add(coreMesh);
  hitMeshes.push(coreMesh);

  const satOffsets: THREE.Vector3[] = [];
  const satMeshes: THREE.Mesh[] = [];
  const satGeo = track(new THREE.OctahedronGeometry(0.11, 0));
  const satMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6a84f,
      metalness: 0.9,
      roughness: 0.2,
    })
  );
  const synapsePoints: THREE.Vector3[] = [];

  for (let i = 0; i < 8; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 8);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const radius = 1.24;
    const offset = new THREE.Vector3(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
    satOffsets.push(offset);
    const sat = new THREE.Mesh(satGeo, satMat);
    sat.position.copy(offset);
    sat.userData.nodeId = "ai";
    group.add(sat);
    satMeshes.push(sat);
    synapsePoints.push(new THREE.Vector3(0, 0, 0), offset.clone());
  }

  const synapseGeo = track(new THREE.BufferGeometry().setFromPoints(synapsePoints));
  const synapseMat = track(
    new THREE.LineBasicMaterial({
      color: 0xd6a84f,
      transparent: true,
      opacity: 0.48,
    })
  );
  group.add(new THREE.LineSegments(synapseGeo, synapseMat));
  scene.add(group);

  return { group, coreMesh, coreMat, synapseMat, satMeshes, satOffsets };
}

/**
 * Build a quadratic Bezier telemetry conduit with animated flowing packet spheres.
 */
export function buildConduitWithPackets(
  scene: THREE.Scene,
  track: ResourceTrackerFn,
  start: THREE.Vector3,
  control: THREE.Vector3,
  end: THREE.Vector3,
  colorHex: number,
  tubeOpacity: number,
  packetCount: number
): ConduitHandles {
  const curve = new THREE.QuadraticBezierCurve3(start.clone(), control.clone(), end.clone());
  const tGeo = track(new THREE.TubeGeometry(curve, 44, 0.032, 10, false));
  const tubeMat = track(
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: tubeOpacity,
    })
  );
  scene.add(new THREE.Mesh(tGeo, tubeMat));

  const packetGeo = track(new THREE.SphereGeometry(0.095, 14, 14));
  const packets: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
  for (let i = 0; i < packetCount; i++) {
    const mat = track(new THREE.MeshBasicMaterial({ color: colorHex }));
    const mesh = new THREE.Mesh(packetGeo, mat);
    scene.add(mesh);
    packets.push({ mesh, mat, phase: i / packetCount });
  }

  return { curve, tubeMat, packets };
}

/**
 * Build a reusable kinetic spark burst point cloud for intervention pulses.
 */
export function buildSparkBurstSystem(
  scene: THREE.Scene,
  track: ResourceTrackerFn,
  count = 24
): SparkBurstHandles {
  const positions = new Float32Array(count * 3);
  const velocities: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    velocities.push(
      new THREE.Vector3(
        (Math.random() - 0.5) * 3.2,
        (Math.random() - 0.3) * 3.2,
        (Math.random() - 0.5) * 3.2
      )
    );
  }
  const geometry = track(new THREE.BufferGeometry());
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = track(
    new THREE.PointsMaterial({
      color: 0xe5484d,
      size: 0.12,
      transparent: true,
      opacity: 0,
    })
  );
  const points = new THREE.Points(geometry, material);
  scene.add(points);
  return { points, geometry, material, positions, velocities, count };
}
