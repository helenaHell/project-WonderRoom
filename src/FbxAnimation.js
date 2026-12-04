import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/*
const toonGradient = new THREE.DataTexture(
  new Uint8Array([
    0, 0, 0,          // shadow
    90, 90, 90,       // midtone
    255, 255, 255,    // lit
  ]),
  3,
  1,
  THREE.RGBFormat,
);
toonGradient.magFilter = THREE.NearestFilter;
toonGradient.minFilter = THREE.NearestFilter;
toonGradient.generateMipmaps = false;
toonGradient.needsUpdate = true;
*/

function makeToonMaterial(material) {
  return new THREE.MeshToonMaterial({
    color: material.color ?? 0xffffff,
    map: material.map ?? null,
    gradientMap: toonGradient,
  });
}

// Désature la texture (map) dans le shader : uSaturation 0 = gris, 1 = couleur d'origine.
// Même calcul de gris que mutedColor (luminosité HSL), pour que tout fade pareil.
function addSaturationControl(material) {
  const uniform = { value: 0 };
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    shader.uniforms.uSaturation = uniform;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uSaturation;",
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
float fadeMax = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
float fadeMin = min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
vec3 fadeGray = vec3((fadeMax + fadeMin) * 0.5);
diffuseColor.rgb = mix(fadeGray, diffuseColor.rgb, uSaturation);`,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => previousKey() + "|fadeSat";
  material.needsUpdate = true;
  return uniform;
}

export default class FbxAnimation {
  constructor({
    file,
    color,
    path = "fbx/",
    x = 0,
    z = 0,
    scale = 1,
    fadeMaterialName = null,
    sounds = null,
  }) {
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    this.mixer = null;
    this.action = null;
    this.playing = false;
    this.disposed = false;
    this.fadeMaterialNames = new Set(
      fadeMaterialName == null
        ? []
        : Array.isArray(fadeMaterialName)
          ? fadeMaterialName
          : [fadeMaterialName],
    );
    this.fadeMaterials = [];

    this.sounds = sounds;
    this.cues = []; // [{ time: secondes, sound: "nom", volume }]
    this.lastTime = 0;

    // Choix du loader selon l'extension : .glb/.gltf ou .fbx.
    const isGltf = /\.(glb|gltf)$/i.test(file);
    const loader = isGltf ? new GLTFLoader() : new FBXLoader();

    loader.setPath(path).load(file, (result) => {
      // GLTFLoader renvoie { scene, animations }, FBXLoader renvoie directement l'objet.
      // result.scene = scène par défaut du .glb (les autres scènes Blender sont ignorées).
      const object = isGltf ? result.scene : result;
      const animations = result.animations;
      // Mixamo exporte en centimètres : 0.01 ramène ~180 cm à 1,8 unité sur la dalle.
      object.scale.setScalar(scale);
      object.traverse((child) => {
        if (!child.isMesh) return;

        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];
        for (const material of materials) {
          if (
            !this.fadeMaterialNames.has(material.name) ||
            !material.color ||
            this.fadeMaterials.some((entry) => entry.material === material)
          ) {
            continue;
          }
          material.metalness = 0.3;
          const originalColor = material.color.clone();

          const hsl = {};
          originalColor.getHSL(hsl);
          const mutedColor = new THREE.Color().setHSL(hsl.h, 0, hsl.l);
          // Matériau texturé : la couleur est blanche, il faut désaturer l'image elle-même.
          const saturation = material.map
            ? addSaturationControl(material)
            : null;
          if (saturation) saturation.value = this.playing ? 1 : 0;

          this.fadeMaterials.push({
            material,
            originalColor,
            mutedColor,
            saturation,
          });
          material.color.copy(this.playing ? originalColor : mutedColor);
        }

        /*
        child.material = Array.isArray(child.material)
          ? child.material.map(makeToonMaterial)
          : makeToonMaterial(child.material);
*/
        child.castShadow = true;
        child.receiveShadow = true;
      });
      this.group.add(object);

      if (this.disposed) {
        this.dispose();
        return;
      }

      const clip = animations.find((item) => item.tracks.length > 0);
      if (clip) {
        this.mixer = new THREE.AnimationMixer(object);
        this.action = this.mixer.clipAction(clip);
        this.action.play();
        this.action.paused = !this.playing;
        // Appliquer la première image évite d'afficher la pose en T avant le clic.
        this.mixer.update(0);
      }

      // Point d'accroche pour les sous-classes (ex. Carte → animation du fil "light").
      this.onLoaded?.(object);
    });
  }
  //SONS
  checkCues() {
    // Joue chaque son quand l'animation passe son moment (gère aussi la boucle).
    if (!this.action || !this.sounds) return;
    const time = this.action.time;
    for (const cue of this.cues) {
      const crossed =
        this.lastTime <= time
          ? cue.time > this.lastTime && cue.time <= time
          : cue.time > this.lastTime || cue.time <= time;
      if (crossed) this.sounds.play(cue.sound, cue);
    }
    this.lastTime = time;
  }

  setPlaying(playing) {
    this.playing = playing;
    if (this.action) this.action.paused = !playing;
  }

  update(delta) {
    if (this.mixer && this.playing) {
      this.mixer.update(delta);
      //son
      this.checkCues();
    }

    const k = 1 - Math.exp(-8 * delta);

    for (const { material, originalColor, mutedColor, saturation } of this
      .fadeMaterials) {
      const target = this.playing ? originalColor : mutedColor;
      const currentColor = material.color;
      currentColor.lerp(target, k);

      if (
        Math.abs(currentColor.r - target.r) +
          Math.abs(currentColor.g - target.g) +
          Math.abs(currentColor.b - target.b) <
        0.001
      ) {
        currentColor.copy(target);
      }

      // Textures : même vitesse de transition que les couleurs
      if (saturation) {
        const targetSat = this.playing ? 1 : 0;
        saturation.value += (targetSat - saturation.value) * k;
        if (Math.abs(targetSat - saturation.value) < 0.001)
          saturation.value = targetSat;
      }
    }
  }

  dispose() {
    this.disposed = true;
    if (this.mixer) this.mixer.stopAllAction();
    this.group.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry.dispose();
      child.material.dispose();
    });
    this.group.removeFromParent();
  }
}
