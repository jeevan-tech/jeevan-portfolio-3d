import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Character, loadCharacter, type Pose } from './character';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05;
document.body.append(r.domElement);
const s = new THREE.Scene(); s.background = new THREE.Color('#cfd0d2'); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.45;
const k = new THREE.DirectionalLight('#fff3e2', 2.6); k.position.set(-1.5, 3, 2.6); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.camera.left = -1; k.shadow.camera.right = 1; k.shadow.camera.top = 1.6; k.shadow.camera.bottom = -1.2; k.shadow.normalBias = 0.004; k.shadow.radius = 5; k.target.position.y = .8; s.add(k, k.target);
const cam = new THREE.PerspectiveCamera(10, 1, .1, 50);
const a = await loadCharacter('/models/jeevan.mz'); const c = new Character(a); s.add(c.root);
const A: Pose = { armL: [.158, -.227, -.004], armR: [-.158, -.227, -.004], foreL: [.113, -.186, .02], foreR: [-.113, -.186, .02] };
const g = window as any;
g.shot = (az: number, el: number, dist: number, ty: number, pose: Pose | null, w = 700, h = 900, open = false) => {
  r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
  cam.position.set(Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist); cam.lookAt(0, ty, 0);
  c.apply(pose ?? A); c.live(0, .016); r.render(s, cam);
};
g.shot(0, 0, 5, .9, null); 
g.compare = async () => {
  document.getElementById('sheet')?.remove(); const d = document.createElement('canvas'); d.id = 'sheet'; d.width = 1400; d.height = 900; d.style.cssText = 'position:fixed;inset:0'; const x = d.getContext('2d')!;
  const im = (u: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
  const pose = await im('/.ref/pose.png');
  x.drawImage(pose, 600, 150, 300, 420, 0, 0, 640, 896); g.shot(0, 0, .42 / (2 * Math.tan(Math.PI / 36)) + .1, 1.545, null, 640, 896); x.drawImage(r.domElement, 640, 0);
  document.body.append(d);
};
import * as kit from './scenes/kit'; g.kit = kit; g.ready = true; g.c = c;
