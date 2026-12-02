import * as THREE from "three";
import FbxAnimation from "../FbxAnimation";

export default class Tetris extends FbxAnimation {
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1 }) {
    super({
      id: "pink",
      color: "#f078a8",
      x: 0,
      z: 0,
      y: 0,
      file: "TetrisAnim.glb",
      scale: 1,
    });

    // Vitesse de l'animation. 2.5 = vitesse réelle de la vidéo Tetris.
    this.speed = 1.5;
    this.screen = null;
    this.cubes = [];

    this.createVideos();
    console.log("Tetris initialisé");
  }

  createVideos() {
    // Vidéo du jeu (pendant l'animation) et vidéo d'attente (en pause).
    this.gameplayVideo = this.createVideo("video/tetrisGameplay.mp4");
    this.idleVideo = this.createVideo("video/idle.mp4");

    this.gameplayTexture = this.createVideoTexture(this.gameplayVideo);
    this.idleTexture = this.createVideoTexture(this.idleVideo);

    // Matériau sans lumière : l'écran garde les vraies couleurs de la vidéo.
    this.screenMaterial = new THREE.MeshBasicMaterial({
      map: this.idleTexture,
      toneMapped: false,
      side: THREE.DoubleSide, // comme le matériau d'origine dans Blender
    });

    this.playVideo(this.idleVideo);
  }

  createVideo(src) {
    const video = document.createElement("video");
    // muted/playsinline AVANT src : obligatoire pour que le navigateur autorise play()
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute("muted", "");
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.loop = true;
    video.preload = "auto";
    video.addEventListener("error", () =>
      console.error("Vidéo introuvable ou illisible :", src, video.error),
    );
    video.src = src;
    video.load();
    return video;
  }

  playVideo(video) {
    video
      .play()
      .catch((error) => console.warn("play() refusé :", video.src, error));
  }

  createVideoTexture(video) {
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false; // convention glTF, sinon l'image est à l'envers
    texture.magFilter = THREE.NearestFilter; // pixels nets
    return texture;
  }

  findMeshes() {
    // Le .glb se charge en différé : on cherche l'écran et les cubes une seule fois.
    if (this.screen || this.group.children.length === 0) return;

    this.group.traverse((child) => {
      if (!child.isMesh) return;
      if (child.name.includes("TetrisGamplay")) this.screen = child;
      if (child.name.startsWith("Cube0")) this.cubes.push(child);
    });
    if (!this.screen)
      console.warn("Écran M_TetrisGamplay introuvable dans le .glb");
    if (this.screen) this.screen.material = this.screenMaterial;
    this.showCubes(this.playing);
  }

  showCubes(visible) {
    for (const cube of this.cubes) cube.visible = visible;
  }

  setPlaying(playing) {
    if (playing === this.playing) return;
    super.setPlaying(playing);
    this.showCubes(playing);

    if (playing) {
      // L'animation et la vidéo repartent du début, ensemble.
      if (this.action) this.action.time = 0;
      this.gameplayVideo.currentTime = 0;
      this.gameplayVideo.playbackRate = this.speed / 2.5;
      this.playVideo(this.gameplayVideo);
      this.idleVideo.pause();
      this.screenMaterial.map = this.gameplayTexture;
    } else {
      this.gameplayVideo.pause();
      this.playVideo(this.idleVideo);
      this.screenMaterial.map = this.idleTexture;
    }
  }

  update(delta) {
    this.findMeshes();
    super.update(delta * this.speed);
  }

  dispose() {
    this.gameplayVideo.pause();
    this.idleVideo.pause();
    this.gameplayTexture.dispose();
    this.idleTexture.dispose();
    super.dispose();
  }
}
