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
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1 }) {
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    this.mixer = null;
    this.action = null;
    this.playing = false;
    this.disposed = false;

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
