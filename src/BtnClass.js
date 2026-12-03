import * as THREE from "three";
import Button3D from "./Button3D.js";

export default class BtnClass extends Button3D {
  // options : { model, camera, domElement, color, mode, pressAngle }
  constructor({ model, pressAngle = 30 * (Math.PI / 180), ...options }) {
    // On transmet TOUTES les options à Button3D, et le modèle comme mesh.
    // Ainsi this.camera, this.domElement, this.colors, this.mode, this.raycaster,
    // this.pressed, this.active, this.pointerEvent… existent tous ici.
    super({ ...options, mesh: model });

    this.model = model;
    this.pressAngle = pressAngle; // angle (radians) quand le bouton est enfoncé
    this.restRotX = model.rotation.x;
  }

  update() {
    // // now et delta sont calculés ici (dans Button3D ce sont des variables locales).
    // const now = performance.now();
    // const delta = Math.min((now - this.lastUpdate) / 1000, 0.05);
    // this.lastUpdate = now;

    // const down = this.pressed || this.active || now < this.releaseAt;
    // this.mesh.rotation.x = THREE.MathUtils.damp(
    //   this.mesh.rotation.x,
    //   down ? this.pressAngle : 0,
    //   300,
    //   delta,
    // );

    // // const hovered = this.isHit(this.pointerEvent);
    // // const color = hovered ? this.colors.hover : this.colors.normal;
    // // Le modèle GLB est un Group : il n'a pas de .material,
    // // la couleur se change sur chaque mesh enfant.
    // // this.mesh.traverse((child) => {
    // //   if (child.isMesh) child.material.color.set(color);
    // // });
    // // this.domElement.style.cursor = hovered ? "pointer" : this.defaultCursor;
    // console.log(down);
    const now = performance.now();
    const delta = Math.min((now - this.lastUpdate) / 1000, 0.05);
    this.lastUpdate = now;

    const down = this.pressed || this.active || now < this.releaseAt;
    // this.mesh.position.y = THREE.MathUtils.damp(
    //   this.mesh.position.y,
    //   this.restY - (down ? this.pressDepth : 0),
    //   30,
    //   delta,
    // );
    this.mesh.rotation.x = THREE.MathUtils.damp(
      this.mesh.rotation.x,
      this.restRotX - (down ? this.pressAngle : 0),
      30,
      delta,
    );

    // const hovered = this.isHit(this.pointerEvent);
    // this.mesh.material.color.set(
    //   hovered ? this.colors.hover : this.colors.normal,
    // );
    // this.domElement.style.cursor = hovered ? "pointer" : this.defaultCursor;
  }

  dispose() {
    // Le modèle est un Group (pas de geometry/material direct) : on nettoie chaque mesh.
    for (const [type, handler] of Object.entries(this.handlers)) {
      this.domElement.removeEventListener(type, handler);
    }
    this.model.removeFromParent();
    this.model.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry.dispose();
      child.material.dispose();
    });
  }
}
