import FbxAnimation from "../FbxAnimation";

export default class Carte extends FbxAnimation {
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1 }) {
    super({
      id: "orange",
      color: "#3559e8",
      x: 0,
      z: 0,
      y: 0,
      file: "carte.glb",
      scale: 1,
      button: null,
      animation: null,
      fadeMaterialName: ["Material.026", "blue_light"],
    });
    console.log("Carte initialisé");
  }
}
