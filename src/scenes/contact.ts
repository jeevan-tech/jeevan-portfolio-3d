import * as THREE from 'three';
import { Character, mixPose, type Assets } from '../character';
import { add, clamp, damp, Spring, mat, plaster, reduced, spare, STAND, sun, wavePose, type Stage } from './kit';

export interface Contact extends Stage { pointer: THREE.Vector2; throwPlane(): void }
export function contact(a: Assets, el: HTMLElement, env: THREE.Texture): Contact {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 40); scene.environment = env; scene.environmentIntensity = 0.45;
  const me = new Character(a); scene.add(me.root);
  const key = sun('#ffe6bf', 3.1, [-2, 3.2, 3], [0, 1, 0], 1.5); const rim = new THREE.DirectionalLight('#bcd3ff', 1.15); rim.position.set(2.5, 2, -2); scene.add(key, key.target, rim); spare(scene, 'sky');
  const strokes = plaster('190,110,30'); strokes.repeat.set(0.5, 0.5); const disc = add(scene, new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ color: '#f0b254', map: strokes }), 0, 1.42, -1.6, false);
  let off = 0; const g = new THREE.BufferGeometry(); // folded paper dart
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, -0.09, 0.025, -0.1, -0.012, 0.02, -0.1, 0, 0, 0.16, 0.012, 0.02, -0.1, 0.09, 0.025, -0.1, 0, 0, 0.16, -0.012, 0.02, -0.1, 0, -0.045, -0.1, 0, 0, 0.16, 0, -0.045, -0.1, 0.012, 0.02, -0.1], 3)); g.computeVertexNormals();
  const paper = mat('#f6f8fd', 0.8, { side: THREE.DoubleSide, flatShading: true });
  const planes = Array.from({ length: 5 }, () => add(scene, g, paper, 0, 0, 0)); const nextP = new THREE.Vector3();
  const orbit = (i: number, t: number, o: THREE.Vector3) => { const w = t * (0.42 + i * 0.05) + i * 1.9, r = 0.6 + (i % 3) * 0.07; return o.set(off + Math.cos(w) * r, 1.05 + i * 0.17 + Math.sin(w * 1.7 + i) * 0.14, -0.62 + Math.sin(w) * r * 0.6); };
  const shots: { m: THREE.Mesh; t: number }[] = []; const pointer = new THREE.Vector2(), look = new THREE.Vector2(); let w = 1; const arm = new Spring(1, 1.5, 0.6);
  return {
    el, scene, camera, pointer,
    throwPlane() { const m = add(scene, g, paper, off - 0.4, 1.3, 0.5); shots.push({ m, t: 0 }); },
    resize(r) { camera.aspect = r; off = r > 1 ? Math.min(0.78, r * 0.5) : 0; me.root.position.x = off; disc.position.x = off * 1.41; disc.scale.setScalar(r > 1 ? 0.75 : 0.7); key.position.x = off - 2; key.target.position.x = off; camera.position.set(0, 1.35, Math.max(3.9, 3.1 / r)); camera.lookAt(0, 1.22, 0); camera.updateProjectionMatrix(); },
    update(t, dt) {
      look.x = damp(look.x, pointer.x, 5, dt); look.y = damp(look.y, pointer.y, 5, dt); w = clamp(arm.to(reduced || t % 7 < 3.4 ? 1 : 0, dt), 0, 1.05);
      const tt = reduced ? 0 : t, base = { ...STAND, chest: [Math.sin(tt * 1.4) * 0.008, look.x * 0.06, 0], head: [-look.y * 0.14, (look.x - off * 0.9) * 0.3, -0.04 * w] } as typeof STAND;
      me.apply(mixPose(base, { ...base, ...wavePose(tt) }, w)); me.mood = w * 0.8; me.joy = 0.45 + w * 0.55; me.gazeTarget.set((look.x - off * 0.9) * 0.8, look.y * 0.7); me.live(t, dt);
      planes.forEach((m, i) => { orbit(i, tt, m.position); m.lookAt(orbit(i, tt + 0.05, nextP)); });
      for (let i = shots.length; i--;) { const s = shots[i]; s.t += dt; const k = s.t; s.m.position.set(off - 0.4 - k * 1.1, 1.3 + k * 0.7 - k * k * 0.12, 0.5 + k * 0.5); s.m.lookAt(off - 0.4 - (k + 0.1) * 1.1, 1.3 + (k + 0.1) * 0.7 - (k + 0.1) ** 2 * 0.12, 0.5 + (k + 0.1) * 0.5); if (k > 3) { scene.remove(s.m); shots.splice(i, 1); } }
    },
  };
}
