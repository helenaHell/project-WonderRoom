import FbxAnimation from "../FbxAnimation";

export default class Wifi extends FbxAnimation {
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1 }) {
    super({
      id: "red",
      color: "#e88b35",
      x: 0,
      z: 0,
      y: 0,
      file: "Wifi.glb",
      scale: 1,
      button: null,
      animation: null,
    });
    console.log("Buggs initialisé");
  }
}
