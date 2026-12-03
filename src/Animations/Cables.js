import FbxAnimation from "../FbxAnimation";

export default class Cables extends FbxAnimation {
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1 }) {
    super({
      id: "black",
      color: "#000000",
      x: 0,
      z: 0,
      y: 0,
      file: "Cables.glb",
      scale: 1,
      button: null,
      animation: null,
      fadeMaterialName: "Cables",
    });
    console.log("Cables initialisé");
  }
}
