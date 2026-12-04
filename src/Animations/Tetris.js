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
      file: "Tetris.glb",
      scale: 1,
    });

    // Vitesse de l'animation. 2.5 = vitesse réelle de la vidéo Tetris.
    this.speed = 1.5;
    this.screen = null;
    this.hideables = []; // pièces + faisceaux, cachés en pause

    this.createVideos();
    this.createBeamMaterial();
    console.log("Tetris initialisé");
  }

  // ---------- VIDÉOS ----------

  createVideos() {
    // Vidéo du jeu (pendant l'animation) et vidéo d'attente (en pause).
    this.gameplayVideo = this.createVideo("video/tetrisGameplay.mp4");
    this.gameplayVideo.loop = false; // c'est l'animation qui décide quand elle repart
    this.idleVideo = this.createVideo("video/idle.mp4");

    this.gameplayTexture = this.createVideoTexture(this.gameplayVideo);
    this.idleTexture = this.createVideoTexture(this.idleVideo);

    // Matériau sans lumière : l'écran garde les vraies couleurs de la vidéo.
    this.screenMaterial = new THREE.MeshBasicMaterial({
      map: this.idleTexture,
      toneMapped: false,
      side: THREE.DoubleSide,
    });

    this.playVideo(this.idleVideo);

    // Chrome met en pause les vidéos muettes quand l'onglet est caché :
    // on relance la bonne vidéo quand la page redevient visible.
    this.onVisibility = () => {
      if (document.hidden) return;
      this.playVideo(this.playing ? this.gameplayVideo : this.idleVideo);
    };
    document.addEventListener("visibilitychange", this.onVisibility);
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

  syncVideo() {
    // 1 image Blender = 1 image vidéo : 24 images/s dans le clip, 60 dans la vidéo.
    if (!this.playing || !this.action || !this.gameplayVideo.duration) return;
    const expected = Math.min(
      this.action.time / 2.5,
      this.gameplayVideo.duration,
    );

    // Recale seulement si l'écart devient visible (évite les saccades).
    if (Math.abs(this.gameplayVideo.currentTime - expected) > 0.1) {
      this.gameplayVideo.currentTime = expected;
    }
    // Quand l'animation repart du début, relancer la vidéo terminée.
    if (
      this.gameplayVideo.ended &&
      expected < this.gameplayVideo.duration - 0.1
    ) {
      this.playVideo(this.gameplayVideo);
    }
  }

  // ---------- FAISCEAU ----------

  createBeamMaterial() {
    // Faisceau holographique : cœur lumineux, bords flous, lignes qui montent.
    this.beamMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color("#ff5ad8") },
        uTime: { value: 0 },
        uOpacity: { value: 2 },
      },
      vertexShader: `
        varying float vHeight;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vHeight = position.y; // 0 = écran, 1 = pièce 3D (axe Z de Blender -> Y en glTF)
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-mvPosition.xyz);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uOpacity;
        varying float vHeight;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float facing = abs(dot(normalize(vNormal), normalize(vViewDir)));
          float core = pow(facing, 2.0);                 // dense au centre
          float soft = smoothstep(0.0, 0.45, facing);    // bords flous
          float fade = smoothstep(0.0, 0.1, vHeight) * (1.0 - 0.7 * smoothstep(0.6, 1.0, vHeight));
          float scan = 0.6 + 0.4 * sin(vHeight * 45.0 - uTime * 7.0);   // lignes qui montent
          float flicker = 0.92 + 0.08 * sin(uTime * 40.0);
          float alpha = core * soft * fade * scan * flicker * uOpacity;
          gl_FragColor = vec4(uColor * (1.0 + 2.0 * core) * alpha, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
  }

  // ---------- MESHES ----------

  findMeshes() {
    // Le .glb se charge en différé : on cherche l'écran, les pièces et les faisceaux une seule fois.
    if (this.screen || this.group.children.length === 0) return;

    this.group.traverse((child) => {
      if (!child.isMesh) return; // les empties n'ont pas de matériau

      if (child.name.includes("TetrisGamplay")) this.screen = child;

      if (child.material?.name === "TetrisBeam") {
        child.material = this.beamMaterial;
        this.hideables.push(child);
      }
      if (child.name.startsWith("Cube")) this.hideables.push(child);
    });

    if (this.screen) this.screen.material = this.screenMaterial;
    else console.warn("Écran M_TetrisGamplay introuvable dans le .glb");

    this.showHideables(this.playing);
  }

  showHideables(visible) {
    for (const mesh of this.hideables) mesh.visible = visible;
  }

  // ---------- LECTURE ----------

  setPlaying(playing) {
    if (playing === this.playing) return;
    super.setPlaying(playing);
    this.showHideables(playing);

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
    this.syncVideo();
    this.beamMaterial.uniforms.uTime.value += delta;
  }

  dispose() {
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.gameplayVideo.pause();
    this.idleVideo.pause();
    this.gameplayTexture.dispose();
    this.idleTexture.dispose();
    this.beamMaterial.dispose();
    super.dispose();
  }
}
