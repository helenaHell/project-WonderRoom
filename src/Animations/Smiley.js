import FbxAnimation from "../FbxAnimation";

export default class Smiley extends FbxAnimation {
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1 }) {
    super({
      id: "orange",
      color: "#e88b35",
      x: 0,
      z: 0,
      y: 0,
      file: "anim_carte.glb",
      scale: 1,
      button: null,
      animation: null,
      fadeMaterialName: "",
    });
    console.log("smiley initialisé");
  }
}
