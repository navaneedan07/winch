import * as THREE from 'three';

/**
 * Builds the sculptural 3D WINCH "W" ribbon geometry directly from the measured
 * proportions of the official WINCH logo (aspect ratio 1.859:1).
 *
 * Uses planar-safe smooth bevels and continuous vertex-color shading across the
 * diagonal crease so the front and back faces render silky-smooth with zero
 * triangulation artifacts under studio lighting.
 */
export function createWinchWGeometry(scale = 1.48): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();

  // Outer-left rounded lobe
  s.moveTo(-0.96, 0.27);
  // Top-left sweeping rounded wing crest
  s.bezierCurveTo(-1.05, 0.44, -0.82, 0.56, -0.63, 0.53);
  // Downward inner-left slope into the central valley
  s.bezierCurveTo(-0.43, 0.49, -0.22, 0.21, -0.09, 0.09);
  // Smooth central valley
  s.bezierCurveTo(-0.03, 0.04, 0.03, 0.04, 0.09, 0.09);
  // Upward inner-right slope to the top-right wing crest
  s.bezierCurveTo(0.22, 0.21, 0.43, 0.49, 0.63, 0.53);
  // Outer-right rounded wing crest
  s.bezierCurveTo(0.82, 0.56, 1.05, 0.44, 0.96, 0.27);
  // Outer-right edge down to bottom-right rounded point
  s.bezierCurveTo(0.87, 0.11, 0.55, -0.35, 0.43, -0.49);
  // Bottom-right rounded vertex
  s.bezierCurveTo(0.38, -0.55, 0.29, -0.55, 0.24, -0.49);
  // Up into the lower center arch
  s.bezierCurveTo(0.16, -0.39, 0.08, -0.28, 0.0, -0.28);
  // Down from the lower center arch to bottom-left vertex
  s.bezierCurveTo(-0.08, -0.28, -0.16, -0.39, -0.24, -0.49);
  // Bottom-left rounded vertex
  s.bezierCurveTo(-0.29, -0.55, -0.38, -0.55, -0.43, -0.49);
  // Outer-left edge back up to outer-left lobe
  s.bezierCurveTo(-0.55, -0.35, -0.87, 0.11, -0.96, 0.27);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.15,
    bevelSize: 0.085,
    bevelSegments: 28,
    curveSegments: 64,
    steps: 4,
  });

  geo.center();

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cLavender = new THREE.Color('#C49FFF');
  const cMidLavender = new THREE.Color('#9A67F7');
  const cPurple = new THREE.Color('#642DE6');
  const cDeepViolet = new THREE.Color('#4920B8');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Keep faces planar-smooth (zero triangulation facet distortion) while scaling cleanly
    pos.setXYZ(i, x * scale, y * scale, z * scale);

    // Official diagonal fold shading: light lavender on left wing, deep violet crease into rich purple on right wing
    const crease = x * 1.18 - y * 0.72 + 0.08;
    const blend = THREE.MathUtils.smoothstep(crease, -0.18, 0.14);

    const leftCol = new THREE.Color().copy(cLavender).lerp(cMidLavender, THREE.MathUtils.clamp((x + 1.0) / 1.1, 0, 1) * 0.8);
    const rightCol = new THREE.Color()
      .copy(cDeepViolet)
      .lerp(cPurple, 0.2 + THREE.MathUtils.clamp(crease / 0.65, 0, 1) * 0.8);

    tmp.copy(leftCol).lerp(rightCol, blend);

    // Subtle specular crest lift along the upper rounded shoulders
    const crestLift = THREE.MathUtils.clamp((y + 0.45) / 1.15, 0, 1) * 0.05;
    tmp.offsetHSL(0, 0, crestLift);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
