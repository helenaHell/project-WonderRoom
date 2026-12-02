import FbxAnimation from "../FbxAnimation";

export default class Cables extends FbxAnimation {
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1 }) {
    super({
      id: "pink",
      color: "#f078a8",
      x: 0,
      z: 0,
      y: 0,
      file: "anime01.glb",
      scale: 1,
      button: null,
      animation: null,
      fadeMaterialName: "",
    });
    console.log("Cables initialisé");
  }
}
