import FbxAnimation from "../FbxAnimation";

export default class Buggs extends FbxAnimation {
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1, sounds }) {
    super({
      id: "green",
      color: "#7ec96a",
      x: 0,
      z: 0,
      y: 0,
      file: "Green.glb",
      scale: 1,
      fadeMaterialName: "green",
      sounds, // NOUVEAU : on transmet le gestionnaire de sons à FbxAnimation
    });

    // NOUVEAU : sons joués à des moments précis de l'animation.
    // time = secondes dans le clip = (image Blender - image de départ) / 24
    this.cues = [
      // { time: 1.0, sound: "buggsStep", volume: 0.6 },
      // { time: 2.5, sound: "buggsStep", volume: 0.6 },
      // { time: 4.0, sound: "buggsJump" },
    ];

    console.log("Buggs initialisé");
  }

  // setPlaying(playing) {
  //   if (playing === this.playing) return; // évite de relancer le son en double
  //   super.setPlaying(playing);
  //   console.log("Buggs playing:", playing);

  //   if (playing) {
  //     this.loopSound = this.sounds?.play("bugLoop", {
  //       loop: true,
  //       volume: 1,
  //     });
  //   } else {
  //     this.loopSound?.stop();
  //   }
  // }

  scaleUp() {
    this.group.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry.scale(2, 2, 2);
    });
  }
}
