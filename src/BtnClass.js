import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import Button3D from "./Button3D.js";

const X_AXIS = new THREE.Vector3(1, 0, 0);

export default class BtnClass extends Button3D {
  // Charge un switch .glb et renvoie (via une Promise) un BtnClass prêt à l'emploi.
  static load({ file, position, color, camera, domElement, mode = "toggle" }) {
    return new Promise((resolve, reject) => {
      new GLTFLoader().setPath("fbx/").load(
        file,
        (gltf) => {
          // Le premier objet du .glb (le switch, avec son enfant), pas la racine du fichier.
          const model = gltf.scene.children[0];
          if (position) model.position.set(position.x, position.y, position.z);

          model.traverse((child) => {
            if (!child.isMesh) return;
            child.castShadow = true;
            child.receiveShadow = true;
            if (color) {
              child.material = child.material.clone();
              child.material.color.set(color);
            }
          });

          resolve(new BtnClass({ model, mode, camera, domElement }));
        },
        undefined,
        (error) => {
          console.error(`Erreur de chargement ${file}`, error);
          reject(error);
        },
      );
    });
  }

  constructor({ model, pressAngle = 30 * (Math.PI / 180), ...options }) {
    super({ ...options, mesh: model });

    this.model = model;
    this.pressAngle = pressAngle;
    // Pose de repos : on bascule autour de l'axe X propre au switch, à partir d'elle.
    this.restQuaternion = model.quaternion.clone();
    this.angle = 0;
    this.hovered = false;
    this.pressQuaternion = new THREE.Quaternion();

    this.modelMaterials = [];
    model.traverse((child) => {
      if (!child.isMesh) return;
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const material of materials) {
        if (!material.color) continue;
        const normalColor = material.color.clone();
        this.modelMaterials.push({
          material,
          normalColor,
          hoverColor: normalColor.clone().offsetHSL(0, 0, 0.08),
        });
      }
    });
  }

  isHit(event) {
    // Raycast sur le switch ET ses enfants (le levier compte aussi).
    if (!event) return false;
    const rect = this.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(pointer, this.camera);
    return this.raycaster.intersectObject(this.model, true).length > 0;
  }

  update() {
    const now = performance.now();
    const delta = Math.min((now - this.lastUpdate) / 1000, 0.05);
    this.lastUpdate = now;

    // Bascule : le switch entier tourne, ses enfants suivent.
    const down = this.pressed || this.active || now < this.releaseAt;
    this.angle = THREE.MathUtils.damp(
      this.angle,
      down ? -this.pressAngle : 0,
      30,
      delta,
    );
    this.pressQuaternion.setFromAxisAngle(X_AXIS, this.angle);
    this.model.quaternion
      .copy(this.restQuaternion)
      .multiply(this.pressQuaternion);

    // Survol : on ne change couleur et curseur que quand l'état change,
    // sinon les autres boutons écrasent le curseur à chaque image.
    const hovered = this.isHit(this.pointerEvent);
    if (hovered !== this.hovered) {
      this.hovered = hovered;
      for (const { material, normalColor, hoverColor } of this.modelMaterials) {
        material.color.copy(hovered ? hoverColor : normalColor);
      }
      this.domElement.style.cursor = hovered ? "pointer" : this.defaultCursor;
    }
  }

  dispose() {
    for (const [type, handler] of Object.entries(this.handlers)) {
      this.domElement.removeEventListener(type, handler);
    }
    this.model.removeFromParent();
    this.model.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry.dispose();
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const material of materials) material.dispose();
    });
  }
}
