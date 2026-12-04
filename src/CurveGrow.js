import * as THREE from "three";

/**
 * CurveGrow — fait "pousser" un tube issu d'une courbe Blender (équivalent du
 * Bevel Factor Start / End), directement dans le shader.
 *
 * Prérequis côté Blender : la courbe a été exportée avec ses UV (U = le long
 * de la courbe). C'est le cas de "light" dans carte.glb.
 *
 * Usage :
 *   const grow = new CurveGrow(mesh);
 *   grow.setRange(start, end); // comme Factor Start / End (0–1)
 *   grow.setProgress(p);       // raccourci : start = 0, end = p
 *
 *   // ou animation autonome :
 *   grow.play({ duration: 2.5 });
 *   grow.update(delta);        // à chaque frame (delta en secondes)
 */
export default class CurveGrow {
  constructor(
    mesh,
    {
      duration = 2.5, // secondes (mode play/update)
      delay = 0, // secondes avant le départ après play()
      reverse = false, // true = pousse depuis l'autre extrémité
      ease = easeInOutCubic,
      head = 0.03, // longueur de la tête lumineuse (0–1 de la courbe), 0 = pas de tête
      glowColor = "#ffe27a",
      glowStrength = 3,
    } = {}
  ) {
    if (!mesh?.isMesh) throw new Error("CurveGrow : il faut un THREE.Mesh");
    this.mesh = mesh;
    this.duration = duration;
    this.delay = delay;
    this.ease = ease;

    this.time = 0;
    this.playing = false;
    this.onComplete = null;

    this.uniforms = {
      uStart: { value: 0 },
      uEnd: { value: 0 },
      uHead: { value: head },
      uGlowColor: { value: new THREE.Color(glowColor) },
      uGlowStrength: { value: glowStrength },
    };

    this._buildGrowAttribute(reverse);
    this._patchMaterial();
    this._patchShadows();
  }

  /* ---------- API ---------- */

  /** 0 = rien, 1 = courbe entière (équivalent Factor End). */
  setProgress(p) {
    this.setRange(0, p);
  }

  /** Contrôle complet, comme Factor Start / End dans Blender. */
  setRange(start, end) {
    this.uniforms.uStart.value = THREE.MathUtils.clamp(start, 0, 1);
    this.uniforms.uEnd.value = THREE.MathUtils.clamp(end, 0, 1);
  }

  play({ duration = this.duration, delay = this.delay } = {}) {
    this.duration = duration;
    this.delay = delay;
    this.time = 0;
    this.playing = true;
    this.setProgress(0);
  }

  stop() {
    this.playing = false;
  }

  update(delta) {
    if (!this.playing) return;
    this.time += delta;
    const t = THREE.MathUtils.clamp((this.time - this.delay) / this.duration, 0, 1);
    this.setProgress(this.ease(t));
    if (t >= 1) {
      this.playing = false;
      this.onComplete?.();
    }
  }

  dispose() {
    this.mesh.customDepthMaterial?.dispose();
    this.mesh.customDistanceMaterial?.dispose();
  }

  /* ---------- interne ---------- */

  // Calcule pour chaque vertex sa position le long de la courbe (0→1),
  // à partir de la LONGUEUR réelle, pas des UV bruts : sinon la vitesse
  // varie selon la densité de points (≈ mapping "Resolution" de Blender).
  // Ici on obtient l'équivalent du mapping "Spline".
  _buildGrowAttribute(reverse) {
    const geo = this.mesh.geometry;
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    if (!uv) throw new Error("CurveGrow : le mesh n'a pas d'UV (cocher Generate UVs / exporter les UV)");

    const PREC = 1e5;
    const rings = new Map(); // clé U -> { x, y, z, n }
    const keys = new Int32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const k = Math.round(uv.getX(i) * PREC);
      keys[i] = k;
      let r = rings.get(k);
      if (!r) rings.set(k, (r = { x: 0, y: 0, z: 0, n: 0 }));
      r.x += pos.getX(i);
      r.y += pos.getY(i);
      r.z += pos.getZ(i);
      r.n++;
    }

    // centres des anneaux, triés le long de U, puis longueur cumulée
    const sorted = [...rings.keys()].sort((a, b) => a - b);
    const lengths = [];
    let total = 0;
    let prev = null;
    for (const k of sorted) {
      const r = rings.get(k);
      const c = new THREE.Vector3(r.x / r.n, r.y / r.n, r.z / r.n);
      if (prev) total += c.distanceTo(prev);
      lengths.push(total);
      prev = c;
    }
    const sByKey = new Map();
    sorted.forEach((k, i) => sByKey.set(k, total > 0 ? lengths[i] / total : 0));

    const grow = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const s = sByKey.get(keys[i]);
      grow[i] = reverse ? 1 - s : s;
    }
    geo.setAttribute("aGrow", new THREE.BufferAttribute(grow, 1));
  }

  _patchMaterial() {
    const mat = this.mesh.material;
    const previous = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      previous?.call(mat, shader, renderer);
      injectGrow(shader, this.uniforms, true);
    };
    mat.customProgramCacheKey = () => "curveGrow";
    mat.needsUpdate = true;
  }

  // Sans ça, la partie cachée du fil projetterait quand même son ombre.
  _patchShadows() {
    const depth = new THREE.MeshDepthMaterial();
    depth.onBeforeCompile = (shader) => injectGrow(shader, this.uniforms, false);
    depth.customProgramCacheKey = () => "curveGrowDepth";

    const distance = new THREE.MeshDistanceMaterial();
    distance.onBeforeCompile = (shader) => injectGrow(shader, this.uniforms, false);
    distance.customProgramCacheKey = () => "curveGrowDistance";

    this.mesh.customDepthMaterial = depth;
    this.mesh.customDistanceMaterial = distance;
  }
}

function injectGrow(shader, uniforms, withGlow) {
  Object.assign(shader.uniforms, uniforms);

  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float aGrow;\nvarying float vGrow;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGrow = aGrow;");

  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
uniform float uStart;
uniform float uEnd;
uniform float uHead;
uniform vec3 uGlowColor;
uniform float uGlowStrength;
varying float vGrow;`
    )
    .replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
if (vGrow < uStart || vGrow > uEnd) discard;`
    );

  if (withGlow) {
    // tête lumineuse (Standard / Physical / Lambert / Phong), qui s'éteint en arrivant au bout
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
if (uHead > 0.0) {
  float headMask = smoothstep(uEnd - uHead, uEnd, vGrow);
  float fadeAtEnd = clamp((1.0 - uEnd) / uHead, 0.0, 1.0);
  totalEmissiveRadiance += uGlowColor * uGlowStrength * headMask * fadeAtEnd;
}`
    );
  }
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
