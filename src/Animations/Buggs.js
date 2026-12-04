import FbxAnimation from "../FbxAnimation";

export default class Buggs extends FbxAnimation {
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1 }) {
    super({
      id: "green",
      color: "#7ec96a",
      x: 0,
      z: 0,
      y: 0,
      file: "Green.glb",
      scale: 1,
      button: null,
      animation: null,
      fadeMaterialName: "green",
    });
    console.log("Buggs initialisé");
  }

  scaleUp() {
    this.group.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry.scale(2, 2, 2);
    });
  }
}
