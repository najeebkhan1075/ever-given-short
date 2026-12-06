// The whole place as one three.js scene: sky, the Suez Canal, sandy banks, a canal-side town, the 400 m
// container ship wedged diagonally across the canal, tugs, the little dredger, queued ships behind her,
// the park pool lawn, sandstorm haze, smoke, clouds and the cast. update(id, f, camera) poses everything
// for shot `id` at frame f (pure function of id + f).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, Strand, boxGeo, V, lam, buildTown, flagTex, Kit, Ray, kitClone } from "./build";
import { beam, bed, rep, ctex, planksHD, beamHD, stoneHD, cobbleHD, grassHD, chainHD, waterNear, waterFar, cloudHD } from "./paint";
import { Pen, fxSignEverGiven } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, LFB, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, quakeDustFx, snapFx, SIGN_AT, SU_SWING } from "./cast";
import { FPS, D0, SHOTS, PARK, POOL_AT, camAt, bridgeState, BridgeState, V3, smooth, sandAt, queueAt, bowAt, FOREGROUND, ShotDef, shipAt, WEDGE0 } from "./story";

// ---------------- assets ----------------
const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree_cone", "tree-high-round", "tree", "plant_bushLarge", "plant_bushDetailed",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass", "lily_large", "lantern", "cart", "stall-red",
  "stall-green", "stall-bench", "banner-red", "banner-green", "windmill", "canoe"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

// ---------------- bridge geometry constants ----------------
const NZ = 121; // deck samples every 0.5 m from z = -30 to 30
const ZS = Array.from({ length: NZ }, (_, j) => -30 + j * 0.5);
const POSTS = Array.from({ length: 41 }, (_, k) => -30 + k * 1.5);
const HANG = Array.from({ length: 35 }, (_, k) => -25.5 + k * 1.5);
const CZ = Array.from({ length: 73 }, (_, k) => -27 + k * 0.75);
const FLAGS = Array.from({ length: 47 }, (_, k) => -25.3 + k * 1.1);
const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, th: number) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
};
/** sun disc (solid, soft rim) and the flat golden halo (lighting.md 6 / depth.md 6.4: r50 13-26 % of the frame width) */
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
/** per-shot sun override (lighting.md 9.1 notes: front-light the town wide); story.ts ShotDef sunAz/sunEl win if present */
// shot 12: the park is ringed by trees and houses, so a low sun ahead-right puts the whole lawn in their shadow
const SUN_SHOT: Record<number, { az?: number; el?: number }> = { 1: { az: 165 }, 2: { az: 120 }, 3: { az: 170 }, 4: { az: 160 }, 5: { az: 165 }, 6: { az: 150 }, 7: { az: 170 }, 8: { az: -30, el: 18 }, 10: { az: -70, el: 8 } };
const smokeTex = () => ctex("smoke", 256, 256, (g) => {
  const p = new Pen(g);
  for (const [x, y, r, c] of [[90, 150, 60, "#8f8d96"], [150, 120, 70, "#a3a1aa"], [170, 165, 55, "#8f8d96"], [120, 100, 50, "#b4b2ba"]] as const) p.ell(x, y, r, r * 0.85, c, 0);
});

/** every lens position of the film looking at its subject: centre, sides and top of frame (houses there are left out) */
const sightLines = (): Ray[] => {
  const out: Ray[] = [];
  for (const s of SHOTS) for (let f = s.a - 8; f < s.b + 8; f += 2) {
    const c = camAt(s.id, Math.max(0, f)), o = V(...c.pos), look = V(...c.look);
    const fw = look.clone().sub(o), len = fw.length();
    fw.normalize();
    const rt = fw.clone().cross(V(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
    const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
    for (const [sx, sy] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.6], [0, -0.4]])
      out.push({ o, d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty), len, core: sx === 0 && sy === 0 });
  }
  return out;
};

type Mats = Record<string, THREE.Material>;

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private swing: Actor;
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private boats: THREE.Group[] = []; // [0] hero ship, [1..8] queued ships
  private tugs: THREE.Group[] = [];
  private digger: THREE.Group | null = null;
  private smoke: { m: THREE.Mesh; mat: THREE.MeshLambertMaterial; top: V3; k: number }[] = [];
  private clouds: THREE.Mesh[] = [];
  private sign = new THREE.Group();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root, M: Mats = {};
    // ---- sky + light ----
    // sky: 5 colour stops by elevation (textures.md 5.2 #5 + depth.md 2/6.5), written as tone-map-inverted linear values
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- ground, river, quays (static batch) ----
    const b = new Batch();
    // HD painted textures (textures.md 5.1/5.2); every material is two-tone via lam() (shade.ts)
    M.grass = lam("grassHD", () => ({ map: grassHD() }));
    M.cobble = lam("cobbleHD", () => ({ map: cobbleHD() }));
    M.wall = lam("wallHD", () => ({ map: stoneHD("wallHD", ["#c9bcaa", "#bfb19f", "#d1c5b4", "#b8aa97"], "#958776") }));
    M.cope = lam("copeHD", () => ({ map: stoneHD("copeHD", ["#e6dccd", "#ddd3c3", "#ece4d6", "#d6cbba"], "#aea293") }));
    M.tower = lam("towerHD", () => ({ map: stoneHD("towerHD") }));
    // iron: a coloured dark (navy, L* 16-22 in shade, never black) with one soft metal highlight (lighting.md 9.3)
    M.iron = twoTone(new THREE.MeshPhongMaterial({ color: "#3d414c", specular: "#8a8a8a", shininess: 60 }), 0.15);
    M.steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7d8088", specular: "#b0b0b0", shininess: 45 }), 0.15); // bolts + eyes
    M.wood = lam("wood", () => ({ map: beam() }));
    M.bed = lam("bed", () => ({ map: bed() }));
    M.sand = lam("sand", () => ({ color: "#e2c992" }));
    for (const s of [-1, 1]) {
      const zn = s * 15, zf = s * 900;
      b.add(s < 0 ? quadUp(-900, 900, zf, zn, 450, 221.25) : quadUp(-900, 900, zn, zf, 450, 221.25), M.grass);
      // sandy canal banks (15..30 m out from the water), with a cobble quay walkway on top
      b.add(s < 0 ? quadUp(-900, 900, -30, -15, 450, 3.75, 0.012) : quadUp(-900, 900, 15, 30, 450, 3.75, 0.012), M.sand);
      b.add(s < 0 ? quadUp(-160, 160, -21.5, -15, 80, 1.625, 0.024) : quadUp(-160, 160, 15, 21.5, 80, 1.625, 0.024), M.cobble);
      b.add(s < 0 ? quadUp(-6, 6, -170, -21.5, 3, 37.125, 0.012) : quadUp(-6, 6, 21.5, 170, 3, 37.125, 0.012), M.cobble);
      // embankment wall facing the canal at z +/-15
      b.add(s < 0 ? wallQuad(-900, 900, -15, 1) : wallQuad(900, -900, 15, -1), M.wall);
      b.add(boxGeo(V(-600, D0, s < 0 ? -15.5 : 15), V(600, D0 + 0.75, s < 0 ? -15 : 15.5), 2), M.cope);
      b.add(boxGeo(V(-600, D0 - 0.05, s < 0 ? -15.6 : 14.4), V(600, D0 + 0.02, s < 0 ? -14.4 : 15.6), 2), M.cope);
    }
    b.add(quadUp(-900, 900, -15, 15, 225, 7.5, -0.6 - D0), M.bed);
    // No bridge towers here: the Suez runs an open canal channel.
    // park swing set (frame only; the swing itself is a sprite hanging from the bar at PARK, travelling in x):
    // top bar along z, one A-frame at each end (legs spread in x, wide enough that the arc stays inside both A's
    // on screen), the seat midway between them
    // (A's at z +-2.2 with legs +-3.0: the near A is close enough to the lens that the parent and the arc stay inside it)
    for (const zz of [-2.2, 2.2]) for (const s of [-1, 1])
      b.add(beamBetween(V(PARK[0], D0 + 3.0, PARK[2] + zz), V(PARK[0] + s * 3.0, D0, PARK[2] + zz), 0.15), M.wood);
    b.add(beamBetween(V(PARK[0], D0 + 3.0, PARK[2] - 2.35), V(PARK[0], D0 + 3.0, PARK[2] + 2.35), 0.17), M.wood);
    const sandG = new THREE.CircleGeometry(3.4, 32); sandG.rotateX(-Math.PI / 2);
    b.add(sandG, M.sand, new THREE.Matrix4().makeTranslation(PARK[0], D0 + 0.012, PARK[2]));
    // the swimming pool for the analogy (shot 8): a blue rectangle with a pale rim,
    // just past the kid at BOWL_AT, so the kid leans toward it from the lawn
    const poolM = lam("poolWater", () => ({ color: "#2a7fc9" }));
    b.add(quadUp(POOL_AT[0] - 4, POOL_AT[0] + 4, POOL_AT[2] - 4, POOL_AT[2] + 4, 2, 2, 0.02), poolM);
    b.add(quadUp(POOL_AT[0] - 4.6, POOL_AT[0] + 4.6, POOL_AT[2] - 4.6, POOL_AT[2] + 4.6, 2, 2, 0.01), M.cope);
    b.build(R);
    buildTown(R, kit, sightLines());

    // water: its own mesh so the ripples can drift
    // river: depression-angle gradient + sparse marks (textures.md 5.2 #4), sun visibility captured for the bridge shadow
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar }, wTime: { value: 0 }, wDrift: { value: 0 },
    };
    const waterM = new THREE.MeshLambertMaterial({ color: 0xffffff });
    waterM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", WATER_DECL)
        .replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    waterM.customProgramCacheKey = () => "river1";
    const wm = new THREE.Mesh(quadUp(-900, 900, -15, 15, 1, 1, -D0), waterM);
    wm.receiveShadow = true;
    R.add(wm);

    // ---- the Ever Given + queued ships + tugs + the little dredger (dynamic) ----
    // Ship-local origin at the waterline, long axis +x, 60 long (the real ship is
    // 400 m; the canal is 30 wide in world units, so a 30 deg yaw wedges her).
    // this.boats[0] is the hero ship; the rest are queued hulls behind her.
    {
      const hullM = lam("shipHull", () => ({ color: "#7a2e22" })); // dark red-brown hull
      const deckM = lam("shipDeck", () => ({ color: "#5a5148" }));
      const towerM = lam("shipTower", () => ({ color: "#e8e4da" })); // white superstructure
      const funnelM = lam("shipFunnel", () => ({ color: "#1e6b3a" })); // green funnel, no letters
      const contCols = ["#d42f2f", "#2a5aa8", "#e8a020", "#2e7d32", "#c96a1e", "#7b5ac9"];
      const contM = contCols.map((c, i) => lam(`cont${i}`, () => ({ color: c })));
      const buildShip = (len: number, withTower: boolean) => {
        const ship = new THREE.Group();
        const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
          const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
          m.castShadow = true; m.receiveShadow = true; ship.add(m); return m;
        };
        add(new THREE.BoxGeometry(len, 3, 8), hullM, 0, 1.5, 0); // hull
        const bow = new THREE.CylinderGeometry(0.01, 2.6, 4.5, 4, 1); bow.rotateZ(-Math.PI / 2); bow.rotateY(Math.PI / 4);
        add(bow, hullM, len / 2 + 1.6, 1.5, 0); // bow wedge
        add(new THREE.BoxGeometry(len - 2, 0.4, 7.6), deckM, 0, 3.2, 0); // deck
        // stacked colourful containers: 6 rows along the hull, 3 across, 2 high
        for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) for (let h = 0; h < 2; h++) {
          if (withTower && r === 0) continue; // the bridge tower sits over the stern rows
          add(new THREE.BoxGeometry(7.5, 2.4, 2.4), contM[(r * 3 + c + h) % 6],
            -len / 2 + 6 + r * 8.6, 4.6 + h * 2.4, -2.6 + c * 2.6);
        }
        if (withTower) {
          add(new THREE.BoxGeometry(6, 8, 7), towerM, -len / 2 + 3, 7.4, 0); // bridge tower
          add(new THREE.BoxGeometry(3, 4, 3), funnelM, -len / 2 + 3, 13.4, 0); // funnel
          add(new THREE.BoxGeometry(5.5, 0.8, 6.5), towerM, -len / 2 + 3, 11.6, 0); // tower top
        }
        ship.traverse((o) => { o.frustumCulled = false; });
        return ship;
      };
      const hero = buildShip(60, true);
      hero.rotation.order = "YXZ"; // yaw first, then roll/pitch in the ship's own frame
      R.add(hero);
      this.boats.push(hero);
      for (let k = 0; k < 8; k++) { // queued ships behind her, smaller, waiting in the canal
        const q = buildShip(16, k % 3 === 0);
        q.scale.setScalar(0.9);
        R.add(q);
        this.boats.push(q);
      }
      // four tugs (small dark boats with a white cabin) that push her free in shot 10
      const tugHullM = lam("tugHull", () => ({ color: "#1e2a38" }));
      const tugCabM = lam("tugCab", () => ({ color: "#e8e4da" }));
      for (let k = 0; k < 4; k++) {
        const tug = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(6, 1.4, 3), tugHullM);
        hull.position.y = 0.7; hull.castShadow = true; hull.receiveShadow = true; tug.add(hull);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 2.2), tugCabM);
        cab.position.set(-0.6, 2.2, 0); cab.castShadow = true; tug.add(cab);
        tug.traverse((o) => { o.frustumCulled = false; });
        tug.visible = false;
        R.add(tug);
        this.tugs.push(tug);
      }
      // the little dredger beside the bow: a small yellow excavator on the east bank
      {
        const dig = new THREE.Group();
        const yellowM = lam("diggerYellow", () => ({ color: "#e8a020" }));
        const darkM = lam("diggerDark", () => ({ color: "#3d2f26" }));
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 1.6), yellowM);
        body.position.y = 0.9; body.castShadow = true; dig.add(body);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), darkM);
        cab.position.set(-0.3, 1.9, 0); dig.add(cab);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 0.35), yellowM);
        arm.position.set(1.8, 1.8, 0); arm.rotation.z = -0.5; arm.castShadow = true; dig.add(arm);
        const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.8), darkM);
        bucket.position.set(3.0, 0.9, 0); dig.add(bucket);
        dig.traverse((o) => { o.frustumCulled = false; });
        dig.visible = false;
        R.add(dig);
        this.digger = dig;
      }
    }
    // chimney smoke
    const smokeT = smokeTex();
    for (const [top, n] of [[[-22, D0 + 30.6, -77], 7], [[-80, D0 + 24.6, 93], 6]] as const)
      for (let k = 0; k < n; k++) {
        const mat = new THREE.MeshLambertMaterial({ map: smokeT, transparent: true, depthWrite: false });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.layers.set(NOINK);
        this.smoke.push({ m, mat, top: top as unknown as V3, k: k / n }); R.add(m);
      }
    // the widened-canal sign (shot 9): one narrow stretch can stop the whole world
    // unlit painted face: lit by the side sun it went grey-blue and the pictogram could not be read
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.04), new THREE.MeshBasicMaterial({ map: ctex("signEverGiven", 700, 520, (g) => fxSignEverGiven(new Pen(g))), alphaTest: 0.5, color: 0xe6e6e6 }));
    board.layers.set(NOINK);
    board.position.set(SIGN_AT[0], D0 + 1.62, SIGN_AT[2] - 0.04); board.rotation.y = Math.PI;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.46, 1.1, 0.06), M.wood); back.position.set(SIGN_AT[0], D0 + 1.62, SIGN_AT[2] + 0.0);
    this.sign.add(board, back);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.15, 0.12), M.wood); p.position.set(SIGN_AT[0] + s * 0.52, D0 + 1.07, SIGN_AT[2] + 0.07); this.sign.add(p); }
    this.sign.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    R.add(this.sign);
    this.swing = new Actor(R, swingGeo);
    // the CAM agent's near framing objects: built once, never passed through the sight-line filter, toggled per frame
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  /** camera-relative sun, frozen per shot: the shot's mean view direction turned by az toward screen right, lifted by el */
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const ss = s as ShotDef & { sunAz?: number; sunEl?: number };
    const az = THREE.MathUtils.degToRad(ss.sunAz ?? SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(ss.sunEl ?? SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az); // screen right = (-fz, fx)
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), b = bridgeState(id, t), L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK); // sky, clouds, smoke and sun sprites live on the no-ink layer but are still rendered
    // ---- light rig (lighting.md 9.4): camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30); // el 7: 2 m cards throw ~16 m shadows, houses much longer
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0; // not used by the two-tone shading
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog (colour = horizon colour, linear fogNear -> fogFar), sun disc + halo, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    // ---- canal colours (on-screen targets, tone-map-inverted) ----
    // the canal water turns sandy-brown in the sandstorm and clears after it
    const W = this.WU, wc = K.water;
    const brownK = sandAt(tau) * 0.5; // sandy in the storm, clear after
    // sandstorm haze: pull the fog in and warm it toward sand while the storm blows
    const sandK = sandAt(tau);
    this.fog.near = L.fogNear * (1 - 0.55 * sandK); this.fog.far = L.fogFar * (1 - 0.6 * sandK);
    this.fog.color.lerp(new THREE.Color(0.6, 0.5, 0.35), sandK * 0.4);
    const BROWN = { near: "#6b4a2a", mid: "#7a5230", far: "#5a3d24", crest: "#c9a06a", trough: "#3d2a18", glint: "#ffe2b0" };
    const mixH = (a: string, b: string, k: number) => "#" + [0, 2, 4].map((i) => {
      const av = parseInt(a.slice(1 + i, 3 + i), 16), bv = parseInt(b.slice(1 + i, 3 + i), 16);
      return Math.round(av + (bv - av) * k).toString(16).padStart(2, "0");
    }).join("");
    untone(mixH(wc.near, BROWN.near, brownK), W.wNearC.value); untone(mixH(wc.mid, BROWN.mid, brownK), W.wMidC.value);
    untone(mixH(wc.far, BROWN.far, brownK), W.wFarC.value);
    untone(mixH(wc.crest, BROWN.crest, brownK), W.wCrest.value); untone(mixH(wc.trough, BROWN.trough, brownK), W.wTrough.value);
    untone(mixH(wc.glint, BROWN.glint, brownK), W.wGlint.value);
    W.wShade.value.set(...wc.shade); W.wTime.value = t;
    const drift = 0.2 * tau; // slow canal current
    W.wDrift.value = drift;
    // ---- foreground framing objects: inside their frames AND their own shot (so a crossfade layer never shows them) ----
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;
    // ---- the Ever Given ----
    this.poseShip(b, t, tau, id);
    this.poseCanal(tau, t, id);
    this.sign.visible = id === 9;
    for (const sm of this.smoke) {
      const u = (t * 0.11 + sm.k) % 1, sz = 3 + u * 9;
      sm.m.position.set(sm.top[0] - u * 18, sm.top[1] + u * 13 + u * u * 4, sm.top[2] + u * 3);
      sm.m.scale.set(sz, sz, 1); sm.m.quaternion.copy(cam.quaternion);
      sm.mat.opacity = 0.85 * (1 - u) ** 1.2;
    }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, b, { pos: cam.position, right });
    if (id === 4) splashFx(tau, st);
    if (id === 3 || id === 4 || id === 5) quakeDustFx(tau, st);
    if (id === 5) snapFx(tau, bowAt(tau), st);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (p.geo !== "swing" && !this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = p.geo === "swing" ? this.swing : this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint); // legacy emissive card until the CHAR agent's cardShade lands
      a.mesh.castShadow = p.geo === "swing" ? true : L.actorShadow; // day: soft contact blobs instead (CHAR agent)
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    if (!used.includes(this.swing)) this.swing.mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.use(!!p.soft);
      e.mesh.visible = true;
      e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    return focus;
  }

  private poseShip(b: BridgeState, t: number, tau: number, id: number) {
    // Hide the ship where she is not on screen (park pool shot, consequence);
    // otherwise pose her from the story physics: sail +x, yaw across the canal,
    // heel in the storm, bow up as she digs in.
    const vis = id !== 8 && id !== 9;
    const hero = this.boats[0];
    hero.visible = vis;
    if (vis) {
      hero.position.set(b.x, -b.sink, b.z);
      // three.js rotation.y takes local +x toward -z, but the story convention
      // (bowAt/sternAt, tugs, crew, cameras) takes +x toward +z, so the yaw is
      // negated here: without it the bow dug the west bank and the tower sat
      // east, mirrored against every camera that aims at the story bow/stern.
      hero.rotation.set(-b.heel, -b.yaw, b.pitch); // order YXZ (set at build): yaw, then roll/pitch
    }
    // queued ships behind her, only once the queue forms (hook flash-forward + shot 5)
    const qk = queueAt(tau);
    const nQ = Math.round(qk * 8);
    for (let k = 0; k < 8; k++) {
      const q = this.boats[k + 1];
      q.visible = vis && (id === 1 || id === 5) && k < nQ;
      if (!q.visible) continue;
      q.position.set(b.x - 55 - k * 14, 0, (k % 2 ? 3 : -3));
      q.rotation.set(0, 0, 0);
    }
    // tugs push her free in the callback (shot 10): two at the bow, two at the stern
    const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw);
    this.tugs.forEach((tug, k) => {
      tug.visible = id === 10;
      if (!tug.visible) return;
      const lx = k < 2 ? 30 : -30, lz = k % 2 ? 7 : -7;
      tug.position.set(b.x + lx * cy - lz * sy, 0, b.z + lx * sy + lz * cy);
      tug.rotation.set(0, -b.yaw, 0); // same sign flip as the hero
    });
    // the little dredger beside the bow, once she is wedged
    if (this.digger) {
      const bow = bowAt(tau);
      this.digger.visible = vis && tau >= WEDGE0;
      this.digger.position.set(bow[0] + 3, 0, bow[2] + 4);
      this.digger.rotation.set(0, -0.6, 0);
    }
    void t;
  }

  private poseCanal(tau: number, t: number, id: number) {
    // Sandstorm haze is fog (update) + dust fx (cast); the canal needs no other
    // per-frame posing. Kept as a method so the update() contract matches the
    // Mississippi template.
    void tau; void t; void id;
  }
}

const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime;
uniform float wDrift;`;
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));       // depression angle of the view ray
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);         // 1 at the horizon .. 0 at 24 deg down
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(wDrift, 0.0);                   // canal drift (slow current)
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.7);
  wc = mix(wc, wGlint, mk.b * (0.3 + 0.5 * wf));
  diffuseColor.rgb = wc;`;

const swingGeo = (() => { const g = new THREE.PlaneGeometry(700 * SU_SWING, 2300 * SU_SWING); g.translate(0, -(1150 - 20) * SU_SWING, 0); return g; })();
/** horizontal quad facing up at height D0 + dy covering x0..x1, z0..z1 (z0 < z1) */
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
/** embankment wall from the river bed to the bank top at z, facing +z (dir 1) or -z (dir -1) */
function wallQuad(x0: number, x1: number, z: number, dir: number) {
  const g = new THREE.BufferGeometry(), y0 = -0.6, y1 = D0;
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 0, dir]).flat(), 3));
  const u = Math.abs(x1 - x0) / 4, v = (y1 - y0) / 4;
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
