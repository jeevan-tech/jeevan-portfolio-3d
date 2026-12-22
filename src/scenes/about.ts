import * as THREE from 'three';
import { Character, type Assets } from '../character';
import { add, contactShadow, cyl, damp, mat, reduced, smooth, spare, STAND, sun, type Stage } from './kit';

export interface About extends Stage { built: number }
export function about(a: Assets, el: HTMLElement, env: THREE.Texture): About {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 40); scene.environment = env; scene.environmentIntensity = 0.35;
  const keep = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), uY = { value: 0 }, uT = { value: 0 };
  const clones = new Map<THREE.Material, THREE.Material>();
  const solid = new Character(a, (_n, m) => { let c = clones.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.clippingPlanes = [keep]; c.clipShadows = true; clones.set(m, c); } return c; });
  const holo = new THREE.ShaderMaterial({
    uniforms: { uY, uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN, vV, vW;
      void main() { vec3 objectNormal = normal; vec3 transformed = position;
        #ifdef USE_SKINNING
          mat4 bX = getBoneMatrix(skinIndex.x), bY = getBoneMatrix(skinIndex.y), bZ = getBoneMatrix(skinIndex.z), bW = getBoneMatrix(skinIndex.w);
          mat4 sm = bindMatrixInverse * (skinWeight.x * bX + skinWeight.y * bY + skinWeight.z * bZ + skinWeight.w * bW) * bindMatrix;
          transformed = (sm * vec4(transformed, 1.0)).xyz; objectNormal = (sm * vec4(objectNormal, 0.0)).xyz;
        #endif
        vec4 w = modelMatrix * vec4(transformed, 1.0); vec4 mv = viewMatrix * w; vW = w.xyz; vV = -mv.xyz; vN = normalMatrix * objectNormal; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uY, uT; varying vec3 vN, vV, vW;
      void main() { if (vW.y < uY) discard; float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.7);
        float row = smoothstep(0.55, 0.95, sin(vW.y * 190.0)), roll = smoothstep(0.9, 1.0, sin(vW.y * 2.2 - uT * 1.4));
        float edge = exp(-(vW.y - uY) * 26.0); vec3 c = vec3(0.36, 0.56, 1.0) * (f * 0.75 + row * 0.13 + roll * 0.1) + vec3(0.8, 0.9, 1.0) * edge * 0.5; gl_FragColor = vec4(c, 1.0); }`,
  });
  const ghost = new Character(a, () => holo); ghost.meshes.forEach((m) => { m.castShadow = m.receiveShadow = false; }); ghost.meshes.at(-1)!.visible = false; // the separate locks overlap so much that their glow adds up to solid white
  const turn = new THREE.Group(); turn.add(solid.root, ghost.root); scene.add(turn);
  add(scene, cyl(0.62, 0.66, 0.1, 80), mat('#26335c', 0.45), 0, -0.05, 0); add(scene, cyl(0.8, 0.84, 0.1, 80), mat('#1f2a4d', 0.55), 0, -0.15, 0);
  const rim = add(scene, new THREE.TorusGeometry(0.625, 0.006, 8, 100), new THREE.MeshBasicMaterial({ color: '#7ea6f0' }), 0, 0, 0, false); rim.rotation.x = Math.PI / 2;
  const ring = add(scene, new THREE.TorusGeometry(0.56, 0.005, 8, 100), new THREE.MeshBasicMaterial({ color: '#cfe0ff' }), 0, 0, 0, false); ring.rotation.x = Math.PI / 2;
  const key = sun('#fff0da', 2.9, [-1.8, 3.2, 3], [0, 0.9, 0], 1.3); const back = new THREE.DirectionalLight('#7ea6f0', 2.2); back.position.set(2, 2, -3); scene.add(key, key.target, back); spare(scene, 'sky');
  contactShadow(scene, 0.8, 0.62, 0, 0.004, 0, 0.75);
  const beam = add(scene, new THREE.CylinderGeometry(0.6, 0.6, 2.3, 64, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uT; varying vec2 vU; void main() { float s = 0.6 + 0.4 * sin(vU.x * 150.0 + sin(uT * 0.4 + vU.x * 20.0) * 2.0); gl_FragColor = vec4(0.42, 0.62, 1.0, pow(1.0 - vU.y, 2.6) * 0.24 * s); }' }), 0, 1.15, 0, false);
  let y = 0;
  const self: About = {
    el, scene, camera, built: 0,
    resize(r) { camera.aspect = r; const d = Math.max(5.3, 3.5 / r); camera.position.set(0, 1.15, d); camera.lookAt(0, 0.86, 0); camera.updateProjectionMatrix(); },
    update(t, dt, p) {
      const target = smooth((p - 0.12) / 0.62); self.built = target; y = damp(y, -0.02 + target * 1.96, 9, dt); uY.value = y; ghost.root.visible = y < 1.91; solid.root.visible = y > 0; uT.value = reduced ? 0 : t; keep.constant = y;
      const b = reduced ? 0 : Math.sin(t * 1.4); const pose = { ...STAND, chest: [b * 0.008, 0, 0], head: [0, Math.sin(t * 0.5) * 0.06, 0] } as typeof STAND;
      solid.apply(pose); ghost.apply(pose); solid.gazeTarget.set(0, 0); solid.mood = 0; solid.joy = 0.4; solid.live(t, dt);
      turn.rotation.y = (1 - target) * -1.5 - 0.22; ring.position.y = y; beam.visible = target < 0.995; (ring.material as THREE.MeshBasicMaterial).visible = y > 0.02 && y < 1.88;
    },
  };
  return self;
}
