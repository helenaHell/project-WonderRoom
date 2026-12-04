import * as THREE from "three";
import FbxAnimation from "../FbxAnimation";

// Vidéo affichée sur la bouche du smiley.
const MOUTH_VIDEO = {
  src: "video/smiley_1.mp4",
  meshName: "bouche",
  fit: "cover", // "cover" = garde les proportions (rogne un peu en haut/bas), "stretch" = étire pour remplir
  flipX: false, // passe à true si la vidéo apparaît en miroir
  flipY: false, // passe à true si la vidéo apparaît à l'envers
  speed: 1.3, // vitesse de lecture (1 = normale, 1.2 = +20 %)
};

export default class Smiley extends FbxAnimation {
  constructor({ file, color, path = "fbx/", x = 0, z = 0, scale = 1 }) {
    super({
      id: "orange",
      color: "#e88b35",
      x: 0,
      z: 0,
      y: 0,
      file: "smiley.glb",
      scale: 1,
      button: null,
      animation: null,
      fadeMaterialName: [
        "Material.020",
        "Material.025",
        "metal_fake",
        "metal_fake.003",
        "Material.022",
        "Material.019",
        "Material.024",
      ],
    });

    this.mouth = null;
    this.mouthOffMaterial = null;
    this.createVideo();
    console.log("smiley initialisé");
  }

  createVideo() {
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
      console.error(
        "Vidéo introuvable ou illisible :",
        MOUTH_VIDEO.src,
        video.error,
      ),
    );
    // Les proportions dépendent de la taille de la vidéo, connue seulement ici.
    video.addEventListener("loadedmetadata", () => this.fitVideo());
    video.src = MOUTH_VIDEO.src;
    video.load();
    // Après load() : load() remet la vitesse à defaultPlaybackRate.
    video.defaultPlaybackRate = MOUTH_VIDEO.speed;
    video.playbackRate = MOUTH_VIDEO.speed;
    this.video = video;

    this.videoTexture = new THREE.VideoTexture(video);
    this.videoTexture.colorSpace = THREE.SRGBColorSpace;
    this.videoTexture.flipY = false; // convention glTF, sinon l'image est à l'envers

    // Matériau sans lumière : l'écran garde les vraies couleurs de la vidéo.
    this.videoMaterial = new THREE.MeshBasicMaterial({
      map: this.videoTexture,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
  }

  // Appelé par FbxAnimation une fois le GLB chargé.
  onLoaded(model) {
    this.mouth = model.getObjectByName(MOUTH_VIDEO.meshName);
    if (!this.mouth) {
      console.warn(
        `Smiley : mesh '${MOUTH_VIDEO.meshName}' introuvable dans smiley.glb`,
      );
      return;
    }
    this.mouthOffMaterial = this.mouth.material; // écran éteint (noir) au repos
    this.splitScreenFace();
    this.fitVideo();
    this.applyMouthState();
  }

  // La bouche est un pavé : seule la face du dessus reçoit la vidéo. Les côtés
  // gardent le noir d'origine (sinon ils afficheraient des traînées de pixels).
  splitScreenFace() {
    const geo = this.mouth.geometry;
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox;
    const eps = 1e-4 * (max.y - min.y || 1);
    const pos = geo.attributes.position;
    const index = geo.index;
    const screen = [];
    const rest = [];

    for (let t = 0; t < index.count; t += 3) {
      const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      const onTop = tri.every((i) => Math.abs(pos.getY(i) - max.y) < eps);
      (onTop ? screen : rest).push(...tri);
    }

    geo.setIndex([...screen, ...rest]);
    geo.clearGroups();
    geo.addGroup(0, screen.length, 0); // material[0] : vidéo
    geo.addGroup(screen.length, rest.length, 1); // material[1] : noir d'origine
  }

  // Cadre la vidéo sur la face sans la déformer (mode "cover").
  fitVideo() {
    if (!this.mouth || !this.video.videoWidth) return;

    const size = this.mouth.geometry.boundingBox.getSize(new THREE.Vector3());
    const faceAspect =
      (size.x * Math.abs(this.mouth.scale.x)) /
      (size.z * Math.abs(this.mouth.scale.z));
    const videoAspect = this.video.videoWidth / this.video.videoHeight;

    let rx = 1;
    let ry = 1;
    if (MOUTH_VIDEO.fit === "cover") {
      if (videoAspect < faceAspect) ry = videoAspect / faceAspect;
      else rx = faceAspect / videoAspect;
    }

    const { flipX, flipY } = MOUTH_VIDEO;
    this.videoTexture.repeat.set(flipX ? -rx : rx, flipY ? -ry : ry);
    this.videoTexture.offset.set(
      flipX ? (1 + rx) / 2 : (1 - rx) / 2,
      flipY ? (1 + ry) / 2 : (1 - ry) / 2,
    );
  }

  setPlaying(playing) {
    if (playing === this.playing) return;
    super.setPlaying(playing);

    if (playing) {
      // Pas de reset : la vidéo reprend là où elle s'était arrêtée.
      this.video.playbackRate = MOUTH_VIDEO.speed;
      this.video
        .play()
        .catch((error) =>
          console.warn("play() refusé :", MOUTH_VIDEO.src, error),
        );
    } else {
      this.video.pause();
    }
    this.applyMouthState();
  }

  applyMouthState() {
    if (!this.mouth) return;
    this.mouth.material = this.playing
      ? [this.videoMaterial, this.mouthOffMaterial]
      : this.mouthOffMaterial;
  }

  dispose() {
    this.video.pause();
    this.video.removeAttribute("src");
    this.video.load();
    // FbxAnimation.dispose() attend un matériau unique, pas un tableau.
    if (this.mouth) this.mouth.material = this.mouthOffMaterial;
    this.videoTexture.dispose();
    this.videoMaterial.dispose();
    super.dispose();
  }
}
