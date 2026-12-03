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

export default class FbxAnimation {
  constructor({
    file,
    color,
    path = "fbx/",
    x = 0,
    z = 0,
    scale = 1,
    fadeMaterialName = null,
  }) {
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    this.mixer = null;
    this.action = null;
    this.playing = false;
    this.disposed = false;
    this.fadeMaterialName = fadeMaterialName;
    this.fadeMaterial = null;
    this.originalMaterialColor = null;
    this.mutedMaterialColor = null;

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
            material.name !== this.fadeMaterialName ||
            !material.color ||
            this.fadeMaterial
          ) {
            continue;
          }
          material.metalness = 0.3;
          this.fadeMaterial = material;
          this.originalMaterialColor = material.color.clone();

          const hsl = {};
          this.originalMaterialColor.getHSL(hsl);
          this.mutedMaterialColor = new THREE.Color().setHSL(
            hsl.h,
            hsl.s * 0.25,
            hsl.l,
          );
          material.color.copy(
            this.playing ? this.originalMaterialColor : this.mutedMaterialColor,
          );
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
    });
  }

  setPlaying(playing) {
    this.playing = playing;
    if (this.action) this.action.paused = !playing;
  }

  update(delta) {
    if (this.mixer && this.playing) {
      this.mixer.update(delta);
    }

    if (
      this.fadeMaterial &&
      this.originalMaterialColor &&
      this.mutedMaterialColor
    ) {
      const target = this.playing
        ? this.originalMaterialColor
        : this.mutedMaterialColor;
      const currentColor = this.fadeMaterial.color;
      currentColor.lerp(target, 1 - Math.exp(-8 * delta));

      if (
        Math.abs(currentColor.r - target.r) +
          Math.abs(currentColor.g - target.g) +
          Math.abs(currentColor.b - target.b) <
        0.001
      ) {
        currentColor.copy(target);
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
