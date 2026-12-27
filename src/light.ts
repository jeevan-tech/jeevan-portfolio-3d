// A photograph lit by the page. The wall was rendered twice, once under the sun alone and once under the sky alone,
// so the page can add the two back together with any sun it likes, and pass a window and a moving palm in front of it.
import { clamp, reduced } from './util';

const vs = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const fs = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D uSun, uSky, uFig, uPalm; uniform vec4 uView, uBox; uniform vec2 uWall, uShift, uWin, uWinSize, uPalmAt; uniform vec3 cSun, cSky; uniform vec4 uLamp; uniform vec3 cLamp, uTint; const vec3 uBounce = vec3(.50, .25, .10); uniform float uGust, uBars, uPalmSize, uTime;
float box(float x, float a, float b, float s){ return smoothstep(a - s, a + s, x) * (1. - smoothstep(b - s, b + s, x)); }
float palm(vec2 q, float sway, float blur){ q = (q - uPalmAt) / uPalmSize; float r = length(q); float a = sway * r * r; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 0.; vec2 e = smoothstep(0., .14, 1. - q); return textureLod(uPalm, vec2(q.x, 1. - q.y), blur).r * e.x * e.y; }
float sun(vec2 w, float s){
  vec2 q = vec2(w.x, w.y + .52 * w.x) - uWin; float g = box(q.x, -uWinSize.x, uWinSize.x, s) * box(q.y, -uWinSize.y, uWinSize.y, s);
  float pitch = 2. * uWinSize.x / uBars, d = abs(mod(q.x + uWinSize.x, pitch) - pitch * .5) ; g *= 1. - .92 * smoothstep(pitch * .5 - .1 - s, pitch * .5 - .1 + s * .6, d); g *= 1. - .92 * box(q.y, uWinSize.y * .3 - .1, uWinSize.y * .3 + .1, s * .8);
  float t = uTime, k = s > .3 ? 2. : 0.;
  float a = palm(w, .10 * sin(t * .55) + .05 * sin(t * 1.7 + 1.) + uGust * .35, 1.6 + k), b = palm(w * vec2(1.06, .97) + vec2(.5, .35), .13 * sin(t * .47 + 2.) + .04 * sin(t * 2.1) + uGust * .25, 3.2 + k);
  return g * (1. - .86 * a) * (1. - .6 * b);
}
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 w = uView.xy + v * uView.zw, c = w + uShift * .35; // where on the wall this pixel looks
  vec2 uv = vec2(c.x / uWall.x + .5, (uWall.y - 5. - c.y) / uWall.y);
  float g = sun(c, .13);
  float lamp = exp(-.5 * dot(w - uLamp.xy, w - uLamp.xy) / (uLamp.z * uLamp.z)); // after dark a lamp above washes the wall
  vec3 S = texture(uSun, uv).rgb, A = texture(uSky, uv).rgb, col = (S * g * cSun + A * cSky + (S * .75 + A * .4) * cLamp * lamp) * uTint;
  col = 1. - exp(-1.62 * col); col = mix(col, col * col * (3. - 2. * col), .42); col = max(mix(vec3(dot(col, vec3(.3, .59, .11))), col, 1.05), 0.);
  vec2 f = (w - uBox.xy + uShift) / uBox.zw; f.y = 1. - f.y;
  if (uBox.z > 1. && f.x > 0. && f.x < 1. && f.y > 0. && f.y < 1.) {
    vec4 t = texture(uFig, f); if (t.a > .003) { vec3 p = lin(t.rgb / t.a);
    float gf = mix(.42, 1., sun(w + vec2(1.1, -.75), .34)); // the same light, softer, falls on the person
    float edge = 1. - textureLod(uFig, f, 5.5).a; p = p * 1.16 / (1. + .46 * p);
    p = p * (cSun * .55 * gf + cSky * .62 + cLamp * lamp * .62) + p * 2.2 * edge * uBounce * (cSun * g + cLamp * lamp + cSky * .5); // and light coming back off the wall p = mix(vec3(dot(p, vec3(.3, .59, .11))), p, .93);
    col = mix(col, p, t.a); }
  }
  vec2 e = v - .5; col *= 1. - .28 * dot(e, e); col = pow(max(col, 0.), vec3(1. / 2.2)); col += (hash(gl_FragCoord.xy + fract(uTime)) - .5) * .018;
  o = vec4(col, 1.);
}`;

type V3 = [number, number, number];
/** hour, sunlight, skylight. After dark only the moon comes through the window, and the lamp is on. */
const day: [number, V3, V3][] = [
  [5, [.12, .17, .36], [.09, .12, .26]], [6.4, [1.15, .62, .40], [.36, .36, .56]], [9, [1.95, 1.62, 1.20], [.44, .44, .50]], [13, [2.0, 1.84, 1.56], [.50, .52, .57]], [16, [2.0, 1.50, .96], [.44, .41, .47]], [17.8, [1.62, .86, .40], [.36, .32, .46]], [18.7, [.62, .26, .20], [.20, .19, .36]], [19.6, [.10, .16, .36], [.075, .10, .23]], [24, [.10, .17, .38], [.07, .095, .22]],
];
export function lightAt(h: number): { sun: V3; sky: V3 } {
  h = ((h % 24) + 24) % 24; if (h < 5) { const k = clamp(h - 4); return { sun: mix([.10, .17, .38], day[0][1], k), sky: mix([.07, .095, .22], day[0][2], k) }; }
  let i = 0; while (i < day.length - 2 && day[i + 1][0] <= h) i++; const a = day[i], b = day[i + 1], k = clamp((h - a[0]) / (b[0] - a[0])); return { sun: mix(a[1], b[1], k), sky: mix(a[2], b[2], k) };
}
const mix = (a: V3, b: V3, k: number) => a.map((x, i) => x + (b[i] - x) * k) as V3;

export interface Scene { sun: string; sky: string; fig?: string; /** width and height of the wall in the units it was built in; the floor of it is always at -5 */ wall: [number, number]; /** left, bottom, width, height of the photo */ box: [number, number, number, number]; view(aspect: number): [number, number, number, number]; /** where the lamp hangs, and how far it reaches */ lamp: [number, number, number]; /** paint over the plaster */ tint?: V3; window: [number, number, number, number]; bars: number; palm: [number, number, number] }
const load = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };

export async function light(canvas: HTMLCanvasElement, scene: Scene, state: () => { hour: number; mx: number; my: number; lift: number }) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) throw new Error('no WebGL 2');
  const imgs = await Promise.all<TexImageSource>([load(scene.sun), load(scene.sky), scene.fig ? load(scene.fig) : new ImageData(1, 1), load('/me/palm.webp')]);
  const pr = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) ?? 'shader'); gl.attachShader(pr, h); }
  gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(pr, n), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  imgs.forEach((im, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i === 2);
    gl.texImage2D(gl.TEXTURE_2D, 0, i < 2 ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, i < 2 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.uniform1i(u(['uSun', 'uSky', 'uFig', 'uPalm'][i]), i);
  });
  const L = Object.fromEntries(['uView', 'uBox', 'uWall', 'uShift', 'uWin', 'uWinSize', 'uPalmAt', 'cSun', 'cSky', 'uLamp', 'cLamp', 'uTint', 'uGust', 'uBars', 'uPalmSize', 'uTime'].map((n) => [n, u(n)]));
  gl.uniform4f(L.uBox, ...scene.box); gl.uniform4f(L.uLamp, ...scene.lamp, 0); gl.uniform3f(L.uTint, ...(scene.tint ?? [1, 1, 1] as V3)); gl.uniform2f(L.uWall, ...scene.wall); gl.uniform2f(L.uWinSize, scene.window[2], scene.window[3]); gl.uniform1f(L.uBars, scene.bars); gl.uniform2f(L.uPalmAt, scene.palm[0], scene.palm[1]); gl.uniform1f(L.uPalmSize, scene.palm[2]);
  let mx = 0, my = 0, gust = 0, last = 0, hour = state().hour, dirty = true, seen = true, cap = 2, slow = 0, count = 0; const size = () => { const d = Math.min(devicePixelRatio || 1, cap), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); } dirty = true; };
  new ResizeObserver(size).observe(canvas); size(); new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(canvas);
  canvas.addEventListener('webglcontextlost', () => { canvas.classList.remove('up'); seen = false; });
  const draw = (now: number) => {
    requestAnimationFrame(draw); if (!seen || !canvas.width || document.hidden) return; const s = state(), dt = Math.min(.05, (now - last) / 1000); last = now;
    if (reduced && !dirty && Math.abs(s.hour - hour) < .001) return; dirty = false;
    count++; if (count > 30) { slow += dt > .021 ? 1 : 0; if (count === 120) { if (slow > 18 && cap > 1.25) { cap = cap === 2 ? 1.5 : 1.25; size(); } count = 0; slow = 0; } } // a machine that cannot keep up gets fewer pixels, not fewer frames
    const k = 1 - Math.exp(-dt * 5), pm = mx; mx += (s.mx - mx) * k; my += (s.my - my) * k; gust += ((mx - pm) / Math.max(dt, .001) * .12 - gust) * Math.min(1, dt * 2.4); hour += (s.hour - hour) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
    const lg = lightAt(hour), view = scene.view(canvas.width / canvas.height), sx = reduced ? 0 : 1, run = hour > 19.4 || hour < 5 ? .4 : clamp((hour - 6) / 12.5) - .5; // the window's light slides along the wall as the day goes
    gl.uniform4f(L.uView, ...view); gl.uniform2f(L.uShift, mx * .16 * sx, -my * .08 * sx - s.lift); gl.uniform2f(L.uWin, scene.window[0] + run * 3.2, scene.window[1] - Math.abs(run) * 1.1 + run * .9);
    gl.uniform3f(L.cSun, ...lg.sun); gl.uniform3f(L.cSky, ...lg.sky); const on = clamp((hour > 12 ? hour - 18.4 : 6 - hour) / .8) * 1.9; gl.uniform3f(L.cLamp, on, on * .70, on * .40); gl.uniform1f(L.uGust, clamp(gust, -.6, .6) * sx); gl.uniform1f(L.uTime, reduced ? 3 : (now / 1000) % 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3); if (!canvas.classList.contains('up')) canvas.classList.add('up');
  };
  requestAnimationFrame(draw);
}
const from = (h: number, cx: number, top: number, ra: number): Scene['box'] => [cx - h * ra / 2, top - h, h * ra, h]; // the same numbers the renderer used
const wideView = (a: number): [number, number, number, number] => { if (a < 1.5) { const h = 15.6 / a; return [-7.8, -5, 15.6, h]; } const w = Math.min(20.6, 10 * a), h = w / a; return [-w / 2, 5.38 - h, w, h]; };
export const scenes = {
  wide: { sun: '/me/wall-sun.webp', sky: '/me/wall-sky.webp', fig: '/me/hero.webp', wall: [21, 16], box: from(10.7, 4.15, 4.55, .667), view: wideView, window: [.9, 1.5, 8.2, 4.7], bars: 4, palm: [-10.4, -6.2, 9.8], lamp: [-2.6, 3.4, 4.6] } as Scene,
  phone: { sun: '/me/wall-phone-sun.webp', sky: '/me/wall-phone-sky.webp', fig: '/me/hero.webp', wall: [8, 10], box: from(6.6, .55, 1.36, .667), view: (a: number) => { const w = Math.min(7.8, 10 * a), h = w / a; return [-w / 2 - .22, 5 - h, w, h]; }, window: [.3, 1.0, 3.7, 4.3], bars: 3, palm: [-3.9, -3.4, 5.6], lamp: [-.2, 2.4, 2.5] } as Scene,
  talk: { sun: '/me/wall-talk-sun.webp', sky: '/me/wall-talk-sky.webp', fig: '/me/talk.webp', wall: [21, 20], box: from(9.4, 3.9, 4.2, 1.4993), view: (a: number) => { if (a >= 1) return wideView(a); const w = 6.6, h = w / a; return [-.35, -3.1, w, h]; }, window: [1.7, 1.5, 7.6, 4.6], bars: 4, palm: [-10.2, -6, 9.2], lamp: [.6, 3, 5.4] } as Scene,
  talkUp: { sun: '/me/wall-talk-sun.webp', sky: '/me/wall-talk-sky.webp', fig: '/me/talk.webp', wall: [21, 20], box: from(9.4, 3.9, 4.2, 1.4993), view: (a: number) => [-.35, -3.1, 6.6, 6.6 / a], window: [3.4, 7.2, 5.2, 8.2], bars: 3, palm: [-4.6, -4.4, 7], lamp: [2.2, 8, 5.5] } as Scene,
  /** the same wall painted navy, with only his shadow on it */
  about: { sun: '/me/wall-about-sun.webp', sky: '/me/wall-about-sky.webp', wall: [21, 16], box: [0, 0, 1, 1], view: (a: number) => { if (a >= 1) return wideView(a); const w = 7.4, h = w / a; return [1.5, 5.3 - h, w, h]; }, window: [3.6, 1.6, 5.4, 4.6], bars: 3, palm: [-2.4, -5.4, 7.4], lamp: [3.6, 2.4, 4.4], tint: [.075, .27, 1.75] } as Scene,
};
