import { hexToRgb, lerp, clamp, rnd } from '../lib/utils';
import { Mood } from '../lib/moods';
import { Settings } from '../store/room';

/** Minimal column-major 4x4 matrix math (matches the original's needs). */
export const M4 = {
  ident: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(o: Float32Array, a: Float32Array, b: Float32Array) {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k];
        o[i * 4 + j] = s;
      }
    return o;
  },
  perspective(o: Float32Array, fovy: number, asp: number, near: number, far: number) {
    const f = 1 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    o.set([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    return o;
  },
  lookAt(o: Float32Array, eye: number[], center: number[], up: number[]) {
    let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    let l = Math.hypot(zx, zy, zz) || 1;
    zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1;
    xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o.set([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
    return o;
  },
  trs(o: Float32Array, tx: number, ty: number, tz: number, s: number) {
    o.set([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, tx, ty, tz, 1]);
    return o;
  },
};

const VS_BG = `attribute vec2 aP; varying vec2 vUv;
  void main(){ vUv=aP*.5+.5; gl_Position=vec4(aP,0.,1.); }`;
const FS_BG = `precision highp float; varying vec2 vUv;
  uniform vec3 uA,uB,uC; uniform float uTime,uEnergy;
  void main(){
    vec2 p=vUv-.5; p.y+=.06;
    float d=length(p);
    vec3 col=mix(uB,uA,smoothstep(.05,.85,d));
    float glow=exp(-d*3.4)*(.55+uEnergy*.7);
    col+=uC*glow*.5;
    float band=sin(vUv.y*24.+uTime*.35)*.5+.5;
    col+=uC*band*.022;
    col*=1.-smoothstep(.35,.95,d)*.55;
    gl_FragColor=vec4(col,1.);
  }`;
const VS_CORE = `attribute vec3 aP; attribute vec3 aN;
  uniform mat4 uProj,uView,uModel; uniform float uTime,uEnergy,uGlow;
  varying vec3 vN,vWp; varying float vD;
  float noise(vec3 p){ p=fract(p*.3183099+vec3(.11,.23,.37)); p*=17.;
    return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float fbm(vec3 p){ float v=0.,a=.5;
    for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
  void main(){
    float n=fbm(aP*1.7+vec3(0.,uTime*.22,0.));
    float n2=fbm(aP*3.1-vec3(uTime*.13));
    float disp=(n*.14+n2*.05)*(.6+uEnergy*.9);
    float pulse=sin(uTime*1.6+aP.y*3.)*.012*(1.+uEnergy);
    vec3 pos=aP*(1.+disp+pulse);
    vec4 wp=uModel*vec4(pos,1.);
    vWp=wp.xyz; vN=normalize(mat3(uModel[0].xyz,uModel[1].xyz,uModel[2].xyz)*aN);
    vD=n;
    gl_Position=uProj*uView*wp;
  }`;
const FS_CORE = `precision highp float; varying vec3 vN,vWp; varying float vD;
  uniform vec3 uA,uB; uniform float uGlow,uTime,uEnergy;
  void main(){
    vec3 V=normalize(vec3(0.,0.,6.)-vWp);
    float fres=pow(1.-clamp(dot(normalize(vN),V),0.,1.),2.1);
    float caust=abs(sin(vWp.y*7.+vWp.x*5.+uTime*.6))*.5+.5;
    vec3 col=mix(uB*.5,uA,fres*1.15);
    col+=uA*pow(fres,3.)*1.6*uGlow;
    col*= .75+vD*.7;
    col+=uA*caust*.06*(1.+uEnergy);
    gl_FragColor=vec4(col,1.);
  }`;
const VS_LINE = `attribute vec3 aP; uniform mat4 uProj,uView,uModel; varying float vY;
  void main(){ vY=aP.y; gl_Position=uProj*uView*uModel*vec4(aP,1.); }`;
const FS_LINE = `precision highp float; varying float vY; uniform vec3 uA; uniform float uAlpha;
  void main(){ gl_FragColor=vec4(uA,uAlpha); }`;
const VS_PT = `attribute vec3 aP; attribute vec3 aS;
  uniform mat4 uProj,uView; uniform float uTime,uDpr,uEnergy;
  varying float vL;
  void main(){
    vec3 p=aP;
    float t=uTime*aS.z*(.25+uEnergy*.4);
    p.y=mod(p.y+t*1.4+30.,30.)-15.;
    p.x+=sin(t*1.7+aS.x*6.28)*.45;
    p.z+=cos(t*1.3+aS.y*6.28)*.45;
    vec4 mv=uView*vec4(p,1.);
    gl_Position=uProj*mv;
    gl_PointSize=(1.2+aS.x*2.6)*uDpr*(10./max(-mv.z,.6));
    vL=.35+aS.y*.65;
  }`;
const FS_PT = `precision highp float; varying float vL; uniform vec3 uA,uC; uniform float uGlow;
  void main(){
    vec2 c=gl_PointCoord-.5; float d=length(c);
    if(d>.5) discard;
    float a=pow(1.-d*2.,2.);
    gl_FragColor=vec4(mix(uC,uA,d)*a*(.5+vL*.5)*uGlow,a*.85);
  }`;

export interface CrewColor {
  id: string;
  rgb: [number, number, number];
}

export interface RendererHooks {
  onStats?: (s: { fps: number; tris: number; draws: number; api: string }) => void;
  onPick?: (id: string | null) => void;
}

function icosphere(sub: number) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v: number[][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((p) => {
    const l = Math.hypot(p[0], p[1], p[2]);
    return p.map((x) => x / l);
  });
  let f: number[][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  for (let s = 0; s < sub; s++) {
    const cache: Record<string, number> = {};
    const nf: number[][] = [];
    const mid = (a: number, b: number) => {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (cache[k] !== undefined) return cache[k];
      const m = [(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2];
      const l = Math.hypot(m[0], m[1], m[2]);
      v.push(m.map((x) => x / l));
      cache[k] = v.length - 1;
      return cache[k];
    };
    for (const [a, b, c] of f) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    f = nf;
  }
  return { v, f };
}

export class SceneRenderer {
  gl: WebGLRenderingContext | null = null;
  private canvas: HTMLCanvasElement;
  private hooks: RendererHooks;
  readonly apiLabel: string;

  private progs: Record<string, WebGLProgram> = {};
  private u: Record<string, Record<string, WebGLUniformLocation | null>> = {};
  private vboPos!: WebGLBuffer;
  private vboNrm!: WebGLBuffer;
  private ibo!: WebGLBuffer;
  private vboWire!: WebGLBuffer;
  private vboQuad!: WebGLBuffer;
  private vboGrid!: WebGLBuffer;
  private vboPts: WebGLBuffer | null = null;
  private vboSeed: WebGLBuffer | null = null;

  private idxLen = 0;
  private triCount = 0;
  private wireLen = 0;
  private gridLen = 0;
  private pCount = 0;

  private proj = M4.ident();
  private view = M4.ident();
  private model = M4.ident();
  private cam = { yaw: 0.6, pitch: 0.18, dist: 6.4, tyaw: 0.6, tpitch: 0.18, tdist: 6.4, drag: false, px: 0, py: 0, moved: 0 };
  private scene = { time: 0, accent: [0, 0, 0] as number[], bgA: [0, 0, 0] as number[], bgB: [0, 0, 0] as number[], bgC: [0, 0, 0] as number[], energy: 0.5, glow: 1 };
  private crewColors: CrewColor[] = [];
  private settings: Settings;
  private raf = 0;
  private last = 0;
  private stats = { fps: 0, ms: 0, draws: 0, tris: 0, frames: 0, acc: 0, lastPush: 0 };
  private detach: (() => void)[] = [];
  private paused = false;

  constructor(canvas: HTMLCanvasElement, settings: Settings, hooks: RendererHooks = {}) {
    this.canvas = canvas;
    this.settings = settings;
    this.hooks = hooks;

    const gl =
      (canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' }) as WebGLRenderingContext | null) ??
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

    if (!gl) {
      this.apiLabel = 'unavailable';
      return;
    }
    this.gl = gl;
    // FIX: originally `apiLabel = ...` ran BEFORE `let apiLabel` existed (TDZ
    // ReferenceError that killed the script). It is a class field now.
    this.apiLabel = gl.getParameter(gl.VERSION).indexOf('2') > -1 ? 'WebGL 2' : 'WebGL 1';

    this.progs = {
      bg: this.prog(VS_BG, FS_BG),
      core: this.prog(VS_CORE, FS_CORE),
      line: this.prog(VS_LINE, FS_LINE),
      pt: this.prog(VS_PT, FS_PT),
    };
    const U = (p: WebGLProgram, names: string[]) =>
      names.reduce<Record<string, WebGLUniformLocation | null>>((a, n) => {
        a[n] = gl.getUniformLocation(p, n);
        return a;
      }, {});
    this.u = {
      bg: U(this.progs.bg, ['uA', 'uB', 'uC', 'uTime', 'uEnergy']),
      core: U(this.progs.core, ['uProj', 'uView', 'uModel', 'uTime', 'uEnergy', 'uGlow', 'uA', 'uB']),
      line: U(this.progs.line, ['uProj', 'uView', 'uModel', 'uA', 'uAlpha']),
      pt: U(this.progs.pt, ['uProj', 'uView', 'uTime', 'uDpr', 'uEnergy', 'uA', 'uC', 'uGlow']),
    };

    // geometry
    const ico = icosphere(3);
    const posArr = new Float32Array(ico.v.length * 3);
    const nrmArr = new Float32Array(ico.v.length * 3);
    ico.v.forEach((p, i) => {
      posArr.set(p, i * 3);
      nrmArr.set(p, i * 3);
    });
    const idxArr = new Uint16Array(ico.f.length * 3);
    ico.f.forEach((fc, i) => {
      idxArr[i * 3] = fc[0];
      idxArr[i * 3 + 1] = fc[1];
      idxArr[i * 3 + 2] = fc[2];
    });
    const edgeSet = new Set<string>();
    const edges: number[] = [];
    ico.f.forEach(([a, b, c]) => {
      ([[a, b], [b, c], [c, a]] as [number, number][]).forEach(([x, y]) => {
        const k = x < y ? `${x}_${y}` : `${y}_${x}`;
        if (!edgeSet.has(k)) {
          edgeSet.add(k);
          edges.push(x, y);
        }
      });
    });
    const wireArr = new Float32Array(edges.length * 3);
    edges.forEach((vi, i) => wireArr.set(ico.v[vi], i * 3));

    this.vboPos = this.buf(posArr)!;
    this.vboNrm = this.buf(nrmArr)!;
    this.ibo = this.buf(idxArr, gl.ELEMENT_ARRAY_BUFFER)!;
    this.vboWire = this.buf(wireArr)!;
    this.vboQuad = this.buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]))!;
    this.idxLen = idxArr.length;
    this.triCount = ico.f.length;
    this.wireLen = wireArr.length;

    // floor grid (static, never rebuilt)
    const gridLines: number[] = [];
    for (let i = -12; i <= 12; i++) {
      gridLines.push(-24, 0, i * 2, 24, 0, i * 2);
      gridLines.push(i * 2, 0, -24, i * 2, 0, 24);
    }
    this.vboGrid = this.buf(new Float32Array(gridLines))!;
    this.gridLen = gridLines.length / 3;

    this.buildParticles(settings.particles | 0);
    this.bindInput();
  }

  private sh(type: number, src: string): WebGLShader {
    const gl = this.gl!;
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s), src);
    return s;
  }

  private prog(vs: string, fs: string): WebGLProgram {
    const gl = this.gl!;
    const p = gl.createProgram()!;
    gl.attachShader(p, this.sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, this.sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p));
    return p;
  }

  private buf(data: ArrayBufferView, type?: number): WebGLBuffer | null {
    const gl = this.gl;
    if (!gl) return null;
    const b = gl.createBuffer();
    gl.bindBuffer(type ?? gl.ARRAY_BUFFER, b);
    gl.bufferData(type ?? gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  }

  private buildParticles(n: number) {
    const gl = this.gl;
    if (!gl) return;
    if (this.vboPts) {
      gl.deleteBuffer(this.vboPts);
      if (this.vboSeed) gl.deleteBuffer(this.vboSeed);
      this.vboPts = this.vboSeed = null;
    }
    n = Math.max(0, n | 0);
    this.pCount = n;
    if (n === 0) return;
    const p = new Float32Array(n * 3);
    const s = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 3.2 + Math.random() * 7.5;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(rnd(-1, 1));
      p[i * 3] = r * Math.sin(ph) * Math.cos(th);
      p[i * 3 + 1] = rnd(-16, 16);
      p[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      s[i * 3] = Math.random();
      s[i * 3 + 1] = Math.random();
      s[i * 3 + 2] = 0.4 + Math.random() * 1.2;
    }
    this.vboPts = this.buf(p);
    this.vboSeed = this.buf(s);
  }

  setParticles(n: number) {
    if ((n | 0) !== this.pCount) this.buildParticles(n);
  }

  setCrewColors(list: CrewColor[]) {
    this.crewColors = list.slice();
  }

  setSettings(s: Settings) {
    this.settings = s;
  }

  /** FIX: read the mood's real palette (bg[0..2]) instead of non-existent bg1/bg2/bg3. */
  setMoodColors(m: Mood) {
    const [a, b, c] = m.bg;
    this.scene.accent = hexToRgb(m.accent);
    this.scene.bgA = hexToRgb(a);
    this.scene.bgB = hexToRgb(b);
    this.scene.bgC = hexToRgb(c);
    this.scene.energy = m.energy;
  }

  private resize(): [number, number] {
    const gl = this.gl!;
    const canvas = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, this.settings.dpr);
    const w = Math.floor(canvas.clientWidth * dpr);
    const h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    return [w, h];
  }

  private project(p: number[], w: number, h: number): [number, number] {
    const m = new Float32Array(16);
    M4.mul(m, this.proj, this.view);
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
    const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    const ww = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(x / ww * 0.5 + 0.5) * w, (1 - (y / ww * 0.5 + 0.5)) * h];
  }

  private frame = (now: number) => {
    const gl = this.gl!;
    if (this.paused) return;
    const dt = Math.min((now - this.last) / 1000, 0.05) || 0;
    this.last = now;
    this.stats.acc += dt;
    this.stats.frames++;
    if (this.stats.acc >= 0.5) {
      this.stats.fps = Math.round(this.stats.frames / this.stats.acc);
      this.stats.frames = 0;
      this.stats.acc = 0;
    }

    const S = this.settings;
    const warp = S.freeze ? 0 : S.warp;
    this.scene.time += dt * warp * (0.6 + this.scene.energy * 0.9);

    const cam = this.cam;
    cam.yaw = lerp(cam.yaw, cam.tyaw, 0.09);
    cam.pitch = lerp(cam.pitch, cam.tpitch, 0.09);
    cam.dist = lerp(cam.dist, cam.tdist, 0.08);
    if (S.orbit && !cam.drag) cam.tyaw += dt * 0.075 * warp;

    const [w, h] = this.resize();
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    this.stats.draws = 0;
    this.stats.tris = 0;

    /* background */
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.progs.bg);
    gl.uniform3fv(this.u.bg.uA!, this.scene.bgA);
    gl.uniform3fv(this.u.bg.uB!, this.scene.bgB);
    gl.uniform3fv(this.u.bg.uC!, this.scene.bgC);
    gl.uniform1f(this.u.bg.uTime!, this.scene.time);
    gl.uniform1f(this.u.bg.uEnergy!, this.scene.energy);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboQuad);
    const aBg = gl.getAttribLocation(this.progs.bg, 'aP');
    gl.enableVertexAttribArray(aBg);
    gl.vertexAttribPointer(aBg, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.stats.draws++;
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);

    /* camera */
    const asp = w / h;
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    const eye = [cam.dist * cy * Math.cos(cam.pitch), cam.dist * Math.sin(cam.pitch) + 0.35, cam.dist * sy * Math.cos(cam.pitch)];
    M4.perspective(this.proj, (58 * Math.PI) / 180, asp, 0.1, 120);
    M4.lookAt(this.view, eye, [0, 0.1, 0], [0, 1, 0]);

    /* particles */
    if (this.pCount > 0 && this.vboPts && this.vboSeed) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(this.progs.pt);
      gl.uniformMatrix4fv(this.u.pt.uProj!, false, this.proj);
      gl.uniformMatrix4fv(this.u.pt.uView!, false, this.view);
      gl.uniform1f(this.u.pt.uTime!, this.scene.time);
      gl.uniform1f(this.u.pt.uDpr!, S.dpr);
      gl.uniform1f(this.u.pt.uEnergy!, this.scene.energy);
      gl.uniform1f(this.u.pt.uGlow!, S.glow);
      gl.uniform3fv(this.u.pt.uA!, this.scene.accent);
      gl.uniform3fv(this.u.pt.uC!, this.scene.bgC);
      const aP = gl.getAttribLocation(this.progs.pt, 'aP');
      const aS = gl.getAttribLocation(this.progs.pt, 'aS');
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboPts);
      gl.enableVertexAttribArray(aP);
      gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboSeed);
      gl.enableVertexAttribArray(aS);
      gl.vertexAttribPointer(aS, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, this.pCount);
      this.stats.draws++;
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    /* floor grid */
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.progs.line);
    gl.uniformMatrix4fv(this.u.line.uProj!, false, this.proj);
    gl.uniformMatrix4fv(this.u.line.uView!, false, this.view);
    M4.trs(this.model, 0, -2.6, 0, 1);
    gl.uniformMatrix4fv(this.u.line.uModel!, false, this.model);
    gl.uniform3fv(this.u.line.uA!, this.scene.accent);
    gl.uniform1f(this.u.line.uAlpha!, 0.1 + S.glow * 0.05);
    const aL = gl.getAttribLocation(this.progs.line, 'aP');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboGrid);
    gl.enableVertexAttribArray(aL);
    gl.vertexAttribPointer(aL, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.LINES, 0, this.gridLen);
    this.stats.draws++;
    gl.disable(gl.BLEND);

    /* central core */
    const t = this.scene.time;
    gl.useProgram(this.progs.core);
    gl.uniformMatrix4fv(this.u.core.uProj!, false, this.proj);
    gl.uniformMatrix4fv(this.u.core.uView!, false, this.view);
    gl.uniform1f(this.u.core.uTime!, t);
    gl.uniform1f(this.u.core.uEnergy!, this.scene.energy);
    gl.uniform1f(this.u.core.uGlow!, S.glow);
    gl.uniform3fv(this.u.core.uA!, this.scene.accent);
    gl.uniform3fv(this.u.core.uB!, this.scene.bgC);
    const aC = gl.getAttribLocation(this.progs.core, 'aP');
    const aN = gl.getAttribLocation(this.progs.core, 'aN');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboPos);
    gl.enableVertexAttribArray(aC);
    gl.vertexAttribPointer(aC, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboNrm);
    gl.enableVertexAttribArray(aN);
    gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);

    const pulse = 1 + Math.sin(t * 1.1) * 0.03;
    M4.trs(this.model, 0, 0.1 + Math.sin(t * 0.7) * 0.06, 0, 1.35 * pulse);
    gl.uniformMatrix4fv(this.u.core.uModel!, false, this.model);
    gl.drawElements(gl.TRIANGLES, this.idxLen, gl.UNSIGNED_SHORT, 0);
    this.stats.draws++;
    this.stats.tris += this.triCount;

    /* crew orbs */
    this.crewColors.forEach((c, i) => {
      const ang = (i / this.crewColors.length) * Math.PI * 2 + t * 0.06;
      const rx = 2.75;
      const ry = -0.35 + Math.sin(t * 0.5 + i) * 0.34;
      const sc = 0.34 * (1 + Math.sin(t * 1.4 + i) * 0.05);
      M4.trs(this.model, Math.cos(ang) * rx, ry, Math.sin(ang) * rx, sc);
      gl.uniformMatrix4fv(this.u.core.uModel!, false, this.model);
      gl.uniform3fv(this.u.core.uA!, c.rgb);
      gl.uniform3fv(this.u.core.uB!, c.rgb.map((x) => x * 0.25));
      gl.drawElements(gl.TRIANGLES, this.idxLen, gl.UNSIGNED_SHORT, 0);
      this.stats.draws++;
      this.stats.tris += this.triCount;
    });

    /* wireframe shell */
    if (S.wire) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(this.progs.line);
      gl.uniformMatrix4fv(this.u.line.uProj!, false, this.proj);
      gl.uniformMatrix4fv(this.u.line.uView!, false, this.view);
      M4.trs(this.model, 0, 0.1, 0, 2.02 + pulse * 0.05 + Math.sin(t * 0.9) * 0.03);
      gl.uniformMatrix4fv(this.u.line.uModel!, false, this.model);
      gl.uniform3fv(this.u.line.uA!, this.scene.accent);
      gl.uniform1f(this.u.line.uAlpha!, 0.13);
      const aL2 = gl.getAttribLocation(this.progs.line, 'aP');
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboWire);
      gl.enableVertexAttribArray(aL2);
      gl.vertexAttribPointer(aL2, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, this.wireLen / 3);
      this.stats.draws++;
      gl.disable(gl.BLEND);
    }

    if (now - this.stats.lastPush > 200) {
      this.stats.lastPush = now;
      this.hooks.onStats?.({
        fps: this.stats.fps,
        tris: this.stats.tris,
        draws: this.stats.draws,
        api: this.apiLabel,
      });
    }

    this.raf = requestAnimationFrame(this.frame);
  };

  private bindInput() {
    const canvas = this.canvas;
    const cam = this.cam;

    const down = (e: PointerEvent) => {
      cam.drag = true;
      cam.px = e.clientX;
      cam.py = e.clientY;
      cam.moved = 0;
      (canvas as any).setPointerCapture?.(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!cam.drag) return;
      const dx = e.clientX - cam.px, dy = e.clientY - cam.py;
      cam.px = e.clientX;
      cam.py = e.clientY;
      cam.moved += Math.abs(dx) + Math.abs(dy);
      cam.tyaw += dx * 0.006;
      cam.tpitch = clamp(cam.tpitch - dy * 0.005, -0.55, 1.05);
    };
    const up = (e: PointerEvent) => {
      const wasDrag = cam.moved > 7;
      cam.drag = false;
      if (wasDrag) return;
      const r = canvas.getBoundingClientRect();
      const lx = e.clientX - r.left, ly = e.clientY - r.top, w = r.width, h = r.height;
      let best: string | null = null;
      let bd = 1e9;
      this.crewColors.forEach((c, i) => {
        const ang = (i / this.crewColors.length) * Math.PI * 2 + this.scene.time * 0.06;
        const p = [Math.cos(ang) * 2.75, -0.35, Math.sin(ang) * 2.75];
        const [sx, sy] = this.project(p, w, h);
        const d = Math.hypot(sx - lx, sy - ly);
        if (d < bd) { bd = d; best = c.id; }
      });
      if (best && bd < 68) this.hooks.onPick?.(best);
      else if (bd >= 68) this.hooks.onPick?.(null);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      cam.tdist = clamp(cam.tdist + e.deltaY * 0.0035, 3.2, 13);
    };
    const dbl = () => {
      cam.tdist = 6.4;
      cam.tpitch = 0.18;
    };

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('dblclick', dbl);
    this.detach = [
      () => canvas.removeEventListener('pointerdown', down),
      () => canvas.removeEventListener('pointermove', move),
      () => canvas.removeEventListener('pointerup', up),
      () => canvas.removeEventListener('wheel', wheel),
      () => canvas.removeEventListener('dblclick', dbl),
    ];
  }

  start() {
    if (!this.gl) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  pause() { this.paused = true; cancelAnimationFrame(this.raf); }
  resume() { if (this.paused) { this.paused = false; this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }

  dispose() {
    this.pause();
    this.detach.forEach((fn) => fn());
    const gl = this.gl;
    if (!gl) return;
    [this.vboPos, this.vboNrm, this.ibo, this.vboWire, this.vboQuad, this.vboGrid].forEach((b) => gl.deleteBuffer(b));
    if (this.vboPts) gl.deleteBuffer(this.vboPts);
    if (this.vboSeed) gl.deleteBuffer(this.vboSeed);
    Object.values(this.progs).forEach((p) => gl.deleteProgram(p));
    this.gl = null;
  }
}
