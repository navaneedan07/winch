/**
 * Full-viewport transparent Three.js WebGL interactive stage layering in front of the
 * giant landing wordmark: sweeps the sculpted Folded-W Shield Prism, animates the cute
 * Neon Guardian Mascot ("Winchy"), and swirls Antigravity-style cursor-reactive neon bokeh.
 */

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  buildAntigravityNeonParticles,
  buildFoldedWShieldPrism,
  buildNeonGuardianMascot,
} from "../utils/heroSceneBuilders";
import { createResourceTracker } from "../utils/threeBuilders";

export interface ScrollHero3DProps {
  /** Ref storing continuous page scroll progress in [0, 1]. */
  readonly scrollProgressRef: { current: number };
  /** Active chapter index (0..5) driving neon aura palette & mascot mood. */
  readonly activeChapter: number;
  /** True when WebGL falls back cleanly to crisp illustrated still. */
  readonly interactiveDrag?: boolean;
}

interface ChapterNeonMood {
  readonly frameHex: number;
  readonly haloInnerHex: number;
  readonly haloOuterHex: number;
  readonly eyeHex: number;
  readonly tiltZ: number;
  readonly offsetX: number;
}

const CHAPTER_MOODS: readonly ChapterNeonMood[] = [
  { frameHex: 0x5b28ee, haloInnerHex: 0x22d3ee, haloOuterHex: 0xf472b6, eyeHex: 0x22d3ee, tiltZ: 0.24, offsetX: 0.12 },
  { frameHex: 0xe11d48, haloInnerHex: 0xfb7185, haloOuterHex: 0xfbbf24, eyeHex: 0xfbbf24, tiltZ: -0.28, offsetX: 0.65 },
  { frameHex: 0x059669, haloInnerHex: 0x34d399, haloOuterHex: 0x22d3ee, eyeHex: 0x34d399, tiltZ: 0.16, offsetX: -0.35 },
  { frameHex: 0x7c3aed, haloInnerHex: 0xa855f7, haloOuterHex: 0x22d3ee, eyeHex: 0xa855f7, tiltZ: -0.18, offsetX: 0.45 },
  { frameHex: 0xe04f7b, haloInnerHex: 0xf472b6, haloOuterHex: 0x8b5cf6, eyeHex: 0xf9a8d4, tiltZ: 0.22, offsetX: -0.2 },
  { frameHex: 0x4f46e5, haloInnerHex: 0x38bdf8, haloOuterHex: 0xf472b6, eyeHex: 0x38bdf8, tiltZ: 0.04, offsetX: 0.0 },
];

/**
 * Render the sticky 3D transparent WebGL showcase responding smoothly to scroll, drag, and mouse hover.
 */
export default function ScrollHero3D({
  scrollProgressRef,
  activeChapter,
  interactiveDrag = true,
}: ScrollHero3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chapterRef = useRef<number>(activeChapter);
  chapterRef.current = activeChapter;
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const tracker = createResourceTracker();
    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    tracker.track(envTarget);
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 8.8);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(5, 7, 7);
    const neonVioletLight = new THREE.PointLight(0x7c3aed, 6.5, 16);
    neonVioletLight.position.set(-3.5, 2.2, 3.8);
    const neonCyanLight = new THREE.PointLight(0x22d3ee, 5.2, 16);
    neonCyanLight.position.set(3.8, -1.6, 3.2);
    const sakuraFill = new THREE.AmbientLight(0xfff1f5, 0.9);
    scene.add(keyLight, neonVioletLight, neonCyanLight, sakuraFill);

    const prism = buildFoldedWShieldPrism(tracker.track);
    scene.add(prism.group);

    const mascot = buildNeonGuardianMascot(tracker.track);
    mascot.group.position.set(2.35, 0.85, 0.9);
    scene.add(mascot.group);

    const particles = buildAntigravityNeonParticles(tracker.track, 150);
    scene.add(particles.points);

    // Interactive cursor parallax + click-and-drag spin offset
    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    let dragYaw = 0;
    let dragPitch = 0;
    let isDragging = false;
    let lastClientX = 0;
    let lastClientY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerTarget.x = nx;
      pointerTarget.y = ny;
      if (isDragging && interactiveDrag) {
        dragYaw += (e.clientX - lastClientX) * 0.008;
        dragPitch += (e.clientY - lastClientY) * 0.005;
        dragPitch = Math.max(-0.6, Math.min(0.6, dragPitch));
        lastClientX = e.clientX;
        lastClientY = e.clientY;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!interactiveDrag) return;
      isDragging = true;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
    };

    const handlePointerUp = () => {
      isDragging = false;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointerup", handlePointerUp);

    const colorScratch = new THREE.Color();
    const clock = new THREE.Clock();
    let frameId = 0;
    let smoothProgress = scrollProgressRef.current || 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const targetP = scrollProgressRef.current || 0;
      smoothProgress += (targetP - smoothProgress) * 0.085;
      pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.08;
      pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.08;

      if (!isDragging) {
        dragYaw *= 0.96;
        dragPitch *= 0.96;
      }

      const mood = CHAPTER_MOODS[chapterRef.current % CHAPTER_MOODS.length];

      // Smoothly morph prism & halo colors across chapters
      colorScratch.setHex(mood.frameHex);
      prism.frameMat.color.lerp(colorScratch, 0.07);
      prism.frameMat.emissive.lerp(colorScratch, 0.07);

      colorScratch.setHex(mood.haloInnerHex);
      prism.haloInnerMat.color.lerp(colorScratch, 0.08);
      prism.haloInnerMat.emissive.lerp(colorScratch, 0.08);

      colorScratch.setHex(mood.haloOuterHex);
      prism.haloOuterMat.color.lerp(colorScratch, 0.08);
      prism.haloOuterMat.emissive.lerp(colorScratch, 0.08);

      colorScratch.setHex(mood.eyeHex);
      mascot.eyeMat.color.lerp(colorScratch, 0.09);

      // Reference-video-inspired diagonal floating spin across scroll!
      const idleFloat = prefersReducedMotion ? 0 : Math.sin(t * 1.45) * 0.14;
      const continuousSpin = prefersReducedMotion ? 0 : t * 0.26;
      prism.group.position.x += (mood.offsetX + pointerSmooth.x * 0.25 - prism.group.position.x) * 0.06;
      prism.group.position.y = idleFloat - pointerSmooth.y * 0.16;
      prism.group.rotation.y =
        smoothProgress * Math.PI * 3.8 + continuousSpin + pointerSmooth.x * 0.35 + dragYaw;
      prism.group.rotation.z += (mood.tiltZ + pointerSmooth.x * 0.08 - prism.group.rotation.z) * 0.07;
      prism.group.rotation.x = Math.sin(smoothProgress * Math.PI * 2) * 0.16 + pointerSmooth.y * 0.22 + dragPitch;

      if (!prefersReducedMotion) {
        prism.haloInner.rotation.z += 0.008;
        prism.haloInner.rotation.x += 0.004;
        prism.haloOuter.rotation.y -= 0.007;

        // Playful orbiting mascot ("Winchy") + periodic eye blink
        const orbitAngle = smoothProgress * Math.PI * 2.2 + t * 0.55;
        const targetMascotX = Math.cos(orbitAngle) * 2.45 + pointerSmooth.x * 0.45;
        const targetMascotY = Math.sin(t * 2.1) * 0.28 + 0.65 - pointerSmooth.y * 0.35;
        const targetMascotZ = Math.sin(orbitAngle) * 0.95 + 0.75;
        mascot.group.position.lerp(
          new THREE.Vector3(targetMascotX, targetMascotY, targetMascotZ),
          0.055
        );
        mascot.headGroup.rotation.y = -pointerSmooth.x * 0.48 + Math.sin(t * 0.9) * 0.16;
        mascot.headGroup.rotation.x = pointerSmooth.y * 0.28;
        mascot.ringOrbit.rotation.z += 0.02;

        // Cute blink every ~4 seconds
        const blinkCycle = t % 4.2;
        const eyeScaleY = blinkCycle > 4.02 ? 0.12 : 1.0;
        mascot.leftEye.scale.y += (eyeScaleY - mascot.leftEye.scale.y) * 0.45;
        mascot.rightEye.scale.y = mascot.leftEye.scale.y;

        // Antigravity cursor-reactive neon particle drift
        const posAttr = particles.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < particles.count; i += 1) {
          const ph = particles.phases[i];
          const bx = particles.basePositions[i * 3];
          const by = particles.basePositions[i * 3 + 1];
          const bz = particles.basePositions[i * 3 + 2];
          posAttr.setXYZ(
            i,
            bx + Math.sin(t * 0.7 + ph) * 0.26 + pointerSmooth.x * 0.55,
            by + Math.cos(t * 0.8 + ph) * 0.24 - pointerSmooth.y * 0.45 + smoothProgress * 1.4,
            bz + Math.sin(t * 0.5 + ph * 1.3) * 0.25
          );
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };
    animate();

    const observer = new ResizeObserver(() => {
      if (!container) return;
      const nw = Math.max(container.clientWidth, 320);
      const nh = Math.max(container.clientHeight, 320);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    observer.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      tracker.disposeAll();
      renderer.dispose();
    };
  }, [interactiveDrag, scrollProgressRef]);

  if (webglFailed) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6 pointer-events-none">
        <img
          src="/assets/sakura-companion-showcase.jpg"
          alt="WINCH 3D Folded-W Shield Showcase"
          className="max-h-[420px] rounded-3xl object-contain shadow-2xl opacity-95"
        />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      title="Drag gently or scroll to inspect WINCH 3D Folded-W Shield & Guardian"
      className="w-full h-full cursor-grab active:cursor-grabbing"
    />
  );
}
