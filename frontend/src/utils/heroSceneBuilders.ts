/**
 * Sculptural 3D builders for the WINCH interactive scroll centerpiece (folded-W prism),
 * the expressive Neon Guardian Mascot ("Winchy"), and Antigravity-inspired cursor-reactive
 * neon particle fields.
 */

import * as THREE from "three";
import { ResourceTrackerFn } from "./threeBuilders";

export interface FoldedWPrismHandles {
  group: THREE.Group;
  coreMat: THREE.MeshPhysicalMaterial;
  frameMat: THREE.MeshStandardMaterial;
  haloInner: THREE.Mesh;
  haloOuter: THREE.Mesh;
  haloInnerMat: THREE.MeshStandardMaterial;
  haloOuterMat: THREE.MeshStandardMaterial;
}

export interface NeonMascotHandles {
  group: THREE.Group;
  headGroup: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  eyeMat: THREE.MeshBasicMaterial;
  visorMat: THREE.MeshPhysicalMaterial;
  wingMat: THREE.MeshStandardMaterial;
  ringOrbit: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
}

export interface NeonParticleFieldHandles {
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
  basePositions: Float32Array;
  phases: Float32Array;
  count: number;
}

/**
 * Create the smooth twin-wing WINCH folded-W 2D spline shape scaled cleanly around origin.
 */
export function createFoldedWShape(scale = 1.0): THREE.Shape {
  const s = new THREE.Shape();
  const k = scale;
  s.moveTo(-1.35 * k, 0.25 * k);
  s.bezierCurveTo(-1.5 * k, 0.72 * k, -1.08 * k, 0.96 * k, -0.72 * k, 0.75 * k);
  s.bezierCurveTo(-0.42 * k, 0.56 * k, -0.22 * k, 0.22 * k, -0.1 * k, 0.06 * k);
  s.bezierCurveTo(-0.02 * k, -0.04 * k, 0.02 * k, -0.04 * k, 0.1 * k, 0.06 * k);
  s.bezierCurveTo(0.22 * k, 0.22 * k, 0.42 * k, 0.56 * k, 0.72 * k, 0.75 * k);
  s.bezierCurveTo(1.08 * k, 0.96 * k, 1.5 * k, 0.72 * k, 1.35 * k, 0.25 * k);
  s.bezierCurveTo(1.16 * k, -0.26 * k, 0.85 * k, -0.68 * k, 0.58 * k, -0.92 * k);
  s.bezierCurveTo(0.41 * k, -1.07 * k, 0.24 * k, -0.96 * k, 0.12 * k, -0.76 * k);
  s.bezierCurveTo(0.04 * k, -0.64 * k, -0.04 * k, -0.64 * k, -0.12 * k, -0.76 * k);
  s.bezierCurveTo(-0.24 * k, -0.96 * k, -0.41 * k, -1.07 * k, -0.58 * k, -0.92 * k);
  s.bezierCurveTo(-0.85 * k, -0.68 * k, -1.16 * k, -0.26 * k, -1.35 * k, 0.25 * k);
  return s;
}

/**
 * Build the flagship 3D sculpted WINCH folded-W centerpiece encased in a glass-violet shield capsule
 * with dual counter-rotating neon telemetry halos.
 */
export function buildFoldedWShieldPrism(track: ResourceTrackerFn): FoldedWPrismHandles {
  const group = new THREE.Group();

  // Translucent crystal outer shield capsule (reminiscent of the sleek rotating hero bottle silhouette)
  const shellGeo = track(new THREE.CylinderGeometry(1.18, 1.18, 3.05, 48, 1, false));
  const coreMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0x5b28ee,
      emissiveIntensity: 0.28,
      roughness: 0.08,
      metalness: 0.05,
      transmission: 0.72,
      thickness: 0.85,
      ior: 1.48,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );
  const shellMesh = new THREE.Mesh(shellGeo, coreMat);
  shellMesh.scale.set(1.02, 1.0, 0.44);
  group.add(shellMesh);

  // Inner vivid violet capsule backing behind the sculptural W
  const innerPlateGeo = track(new THREE.BoxGeometry(1.85, 2.38, 0.26));
  const frameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5b28ee,
      emissive: 0x4b1cd6,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.35,
    })
  );
  const innerPlate = new THREE.Mesh(innerPlateGeo, frameMat);
  group.add(innerPlate);

  // Extruded pearlescent-white Folded-W emblem floating inside & proud of the core
  const wShape = createFoldedWShape(0.62);
  const wGeo = track(
    new THREE.ExtrudeGeometry(wShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.06,
      bevelSegments: 5,
    })
  );
  wGeo.center();
  const wMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0xe9d5ff,
      emissiveIntensity: 0.18,
      roughness: 0.14,
      metalness: 0.1,
      clearcoat: 0.9,
    })
  );
  const wMesh = new THREE.Mesh(wGeo, wMat);
  wMesh.position.z = 0.08;
  group.add(wMesh);

  // Top crown cap & subtle metallic base foot
  const capGeo = track(new THREE.CylinderGeometry(0.48, 0.56, 0.24, 32));
  const capMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e1624,
      roughness: 0.25,
      metalness: 0.85,
    })
  );
  const topCap = new THREE.Mesh(capGeo, capMat);
  topCap.position.y = 1.62;
  group.add(topCap);

  // Dual Antigravity-style glowing neon halo rings
  const haloInnerGeo = track(new THREE.TorusGeometry(1.85, 0.022, 16, 96));
  const haloInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  const haloInner = new THREE.Mesh(haloInnerGeo, haloInnerMat);
  haloInner.rotation.set(Math.PI * 0.36, 0.22, 0.15);
  group.add(haloInner);

  const haloOuterGeo = track(new THREE.TorusGeometry(2.26, 0.018, 16, 112));
  const haloOuterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    })
  );
  const haloOuter = new THREE.Mesh(haloOuterGeo, haloOuterMat);
  haloOuter.rotation.set(-Math.PI * 0.28, -0.35, 0.4);
  group.add(haloOuter);

  return {
    group,
    coreMat,
    frameMat,
    haloInner,
    haloOuter,
    haloInnerMat,
    haloOuterMat,
  };
}

/**
 * Build "Winchy" — a cute, playful 3D Origami/Neon Guardian Sprite carrying mini folded-W
 * wing ears, expressive cursor-tracking eyes, and a glowing chakra charm halo.
 */
export function buildNeonGuardianMascot(track: ResourceTrackerFn): NeonMascotHandles {
  const group = new THREE.Group();
  const headGroup = new THREE.Group();
  group.add(headGroup);

  // Ceramic-white softly rounded chubby shield-owl body/head
  const bodyGeo = track(new THREE.SphereGeometry(0.42, 32, 32));
  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfffafb,
      roughness: 0.18,
      metalness: 0.04,
      clearcoat: 0.85,
    })
  );
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.scale.set(1.05, 0.94, 0.92);
  headGroup.add(body);

  // Tinted sleek face visor
  const visorGeo = track(new THREE.SphereGeometry(0.35, 28, 28, 0, Math.PI * 2, 0, Math.PI * 0.65));
  const visorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x24163b,
      emissive: 0x3b1894,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      clearcoat: 1.0,
    })
  );
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.rotation.x = Math.PI * 0.46;
  visor.position.set(0, -0.02, 0.14);
  visor.scale.set(1.06, 0.72, 0.84);
  headGroup.add(visor);

  // Expressive glowing neon eyes inside visor
  const eyeGeo = track(new THREE.CapsuleGeometry(0.042, 0.055, 8, 12));
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.13, 0.02, 0.41);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.13, 0.02, 0.41);
  headGroup.add(leftEye, rightEye);

  // Mini translucent neon-sakura folded wings on sides (mirroring the W motif!)
  const wingShape = createFoldedWShape(0.24);
  const wingGeo = track(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.015,
    })
  );
  wingGeo.center();
  const wingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  const wingCrest = new THREE.Mesh(wingGeo, wingMat);
  wingCrest.position.set(0, 0.38, -0.02);
  wingCrest.scale.set(1.1, 0.8, 1.0);
  headGroup.add(wingCrest);

  // Orbiting mini neon guardian halo below
  const ringGeo = track(new THREE.TorusGeometry(0.56, 0.014, 12, 64));
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x7c3aed,
      transparent: true,
      opacity: 0.82,
    })
  );
  const ringOrbit = new THREE.Mesh(ringGeo, ringMat);
  ringOrbit.rotation.x = Math.PI * 0.44;
  ringOrbit.position.y = -0.32;
  group.add(ringOrbit);

  return {
    group,
    headGroup,
    leftEye,
    rightEye,
    eyeMat,
    visorMat,
    wingMat,
    ringOrbit,
    ringMat,
  };
}

/**
 * Create a circular glowing canvas sprite texture for soft Antigravity neon bokeh particles.
 */
function createNeonParticleTexture(track: ResourceTrackerFn): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.85)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return track(tex);
}

/**
 * Build a multi-colored neon Antigravity-style particle cloud that reacts softly to pointer motion.
 */
export function buildAntigravityNeonParticles(
  track: ResourceTrackerFn,
  count = 160
): NeonParticleFieldHandles {
  const positions = new Float32Array(count * 3);
  const basePositions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  const palette = [
    new THREE.Color(0x5b28ee), // WINCH Violet
    new THREE.Color(0x22d3ee), // Neon Cyan
    new THREE.Color(0xf472b6), // Sakura Magenta
    new THREE.Color(0x34d399), // Mint Emerald
  ];

  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.6 + Math.random() * 5.8;
    const x = Math.cos(angle) * radius * 1.15;
    const y = (Math.random() - 0.5) * 6.5;
    const z = Math.sin(angle) * radius * 0.55 - 1.2;

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    basePositions[i * 3] = x;
    basePositions[i * 3 + 1] = y;
    basePositions[i * 3 + 2] = z;

    phases[i] = Math.random() * Math.PI * 2;
    const c = palette[i % palette.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const geometry = track(new THREE.BufferGeometry());
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const material = track(
    new THREE.PointsMaterial({
      size: 0.22,
      map: createNeonParticleTexture(track),
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );

  const points = new THREE.Points(geometry, material);
  return {
    points,
    geometry,
    material,
    basePositions,
    phases,
    count,
  };
}
