/**
 * Interactive 3D beveled WINCH W emblem rendered inside a luminous violet halo ring
 * for the dark-indigo landing hero, responding smoothly to cursor movement with a
 * crisp CSS-tilting SVG fallback when WebGL is unavailable.
 */

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createFoldedWShape } from "../utils/heroSceneBuilders";
import { createResourceTracker } from "../utils/threeBuilders";
import WinchLogo from "./WinchLogo";

/**
 * Render the interactive 3D WINCH folded-W emblem ("MOVE CURSOR TO INSPECT").
 */
export default function HeroEmblem3D() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [fallbackTilt, setFallbackTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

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

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 300);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const tracker = createResourceTracker();
    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = tracker.track(pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture);
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.08, 6.2);

    scene.add(new THREE.AmbientLight(0xd8ccf8, 0.6));
    const leftKey = new THREE.DirectionalLight(0xe9d5ff, 2.2);
    leftKey.position.set(-4.5, 3.2, 4.5);
    scene.add(leftKey);
    const rightFill = new THREE.DirectionalLight(0x5b28ee, 2.8);
    rightFill.position.set(4.5, -1.8, 3.5);
    scene.add(rightFill);
    const rimLight = new THREE.PointLight(0xa78bfa, 2.4, 16);
    rimLight.position.set(0, 2.6, 2.8);
    scene.add(rimLight);

    const emblemGroup = new THREE.Group();
    scene.add(emblemGroup);

    // Sculpted extruded Folded-W geometry with gradient vertex shading (silver-lavender -> deep violet)
    const shape = createFoldedWShape(1.18);
    const wGeo = tracker.track(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.42,
        bevelEnabled: true,
        bevelSegments: 10,
        steps: 2,
        bevelSize: 0.14,
        bevelThickness: 0.14,
        curveSegments: 36,
      })
    );
    wGeo.center();

    const posAttr = wGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const colorLeft = new THREE.Color(0xcbc0f5);
    const colorMid = new THREE.Color(0x6d3ef6);
    const colorRight = new THREE.Color(0x3f12d8);
    const temp = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const t = THREE.MathUtils.clamp((posAttr.getX(i) + 1.6) / 3.2, 0, 1);
      if (t < 0.5) {
        temp.copy(colorLeft).lerp(colorMid, t * 2);
      } else {
        temp.copy(colorMid).lerp(colorRight, (t - 0.5) * 2);
      }
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }
    wGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const wMat = tracker.track(
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.16,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        emissive: 0x3b18a6,
        emissiveIntensity: 0.22,
      })
    );
    const wMesh = new THREE.Mesh(wGeo, wMat);
    wMesh.scale.set(1.0, 1.04, 1.0);
    emblemGroup.add(wMesh);

    // Thin precision outer halo ring matching hero centerpiece
    const ringGeo = tracker.track(new THREE.TorusGeometry(2.08, 0.014, 16, 128));
    const ringMat = tracker.track(
      new THREE.MeshBasicMaterial({
        color: 0xa78bfa,
        transparent: true,
        opacity: 0.42,
      })
    );
    const haloRing = new THREE.Mesh(ringGeo, ringMat);
    haloRing.position.z = -0.35;
    scene.add(haloRing);

    // Subtle floating starlight flecks inside the halo
    const particleCount = 60;
    const pPos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      const radius = 0.9 + ((i * 37) % 100) * 0.015;
      pPos[i * 3] = Math.cos(angle) * radius;
      pPos[i * 3 + 1] = Math.sin(angle * 1.3) * radius * 0.85;
      pPos[i * 3 + 2] = (((i * 19) % 10) - 5) * 0.18;
    }
    const pGeo = tracker.track(new THREE.BufferGeometry());
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = tracker.track(
      new THREE.PointsMaterial({
        color: 0xc4b5fd,
        size: 0.036,
        transparent: true,
        opacity: 0.55,
      })
    );
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    const pointer = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointer.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointer.y = THREE.MathUtils.clamp(ny, -1, 1);
    };
    const onPointerLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerleave", onPointerLeave);

    const onResize = () => {
      if (!hostRef.current) return;
      const w = Math.max(hostRef.current.clientWidth, 300);
      const h = Math.max(hostRef.current.clientHeight, 300);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let animId = 0;
    const renderLoop = () => {
      animId = window.requestAnimationFrame(renderLoop);
      const t = clock.getElapsedTime();

      const targetRotY = (prefersReducedMotion ? 0 : Math.sin(t * 0.65) * 0.16) + pointer.x * 0.42;
      const targetRotX = (prefersReducedMotion ? 0 : Math.cos(t * 0.55) * 0.07) - pointer.y * 0.28;
      emblemGroup.rotation.y += (targetRotY - emblemGroup.rotation.y) * 0.08;
      emblemGroup.rotation.x += (targetRotX - emblemGroup.rotation.x) * 0.08;
      emblemGroup.position.y = prefersReducedMotion ? 0 : Math.sin(t * 1.4) * 0.07;

      haloRing.rotation.z = prefersReducedMotion ? 0 : t * 0.12;
      particles.rotation.y = prefersReducedMotion ? 0 : t * 0.06;

      renderer.render(scene, camera);
    };
    renderLoop();

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      tracker.disposeAll();
      renderer.dispose();
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        role="img"
        aria-label="Interactive 3D WINCH W emblem"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const rx = -(((e.clientY - rect.top) / rect.height) - 0.5) * 18;
          const ry = (((e.clientX - rect.left) / rect.width) - 0.5) * 22;
          setFallbackTilt({ rx, ry });
        }}
        onMouseLeave={() => setFallbackTilt({ rx: 0, ry: 0 })}
        className="w-[340px] h-[340px] sm:w-[410px] sm:h-[410px] mx-auto rounded-full border border-[#A78BFA]/35 bg-[#1B113B]/50 flex items-center justify-center shadow-[0_0_80px_rgba(100,45,230,0.3)] transition-transform duration-200"
        style={{ transform: `perspective(800px) rotateX(${fallbackTilt.rx}deg) rotateY(${fallbackTilt.ry}deg)` }}
      >
        <WinchLogo size={160} variant="violet" />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label="Interactive 3D WINCH W emblem"
      className="w-[320px] h-[320px] sm:w-[400px] sm:h-[400px] mx-auto cursor-grab active:cursor-grabbing"
    />
  );
}
