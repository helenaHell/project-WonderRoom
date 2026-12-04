import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import Button3D from "./Button3D.js";
import FbxAnimation from "./FbxAnimation.js";
import RemoteControl from "./RemoteControl.js";
import BtnClass from "./BtnClass.js";
import SoundManager from "./SoundManager.js";
//ANIMATIONS
import Cables from "./Animations/Cables.js";
import Carte from "./Animations/Carte.js";
import Smiley from "./Animations/Smiley.js";
import Tetris from "./Animations/Tetris.js";
import Wifi from "./Animations/Wifi.js";
import Buggs from "./Animations/Buggs.js";

import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const ColorPaletteShader = {
  uniforms: {
    tDiffuse: { value: null },
    palette: {
      value: [
        "#493248",
        "#54364C",
        "#5F3A4F",
        "#754256",
        "#824758",
        "#8F4D59",
        "#a9575b",
        "#B85052",
        "#C84749",
        "#D83F40",
        "#E73636",
        "#E74F39",
        "#E7673B",
        "#E79740",
        "#EAA552",
        "#EDB264",
        "#F0C076",
        "#f2cd88",
        "#E9D08D",
        "#E0D392",
        "#ced99b",
        "#B2CB84",
        "#96BC6C",
        "#7AAD54",
        "#5D9F3C",
        "#5DA153",
        "#5DA46A",
        "#5ca897",
        "#569E94",
        "#509491",
        "#43808c",
        "#426FA3",
        "#415EB9",
        "#404DD0",
        //color
        "#20264F",
        "#252B5F",
        "#2f366f",
        "#39417F",
        "#4C579B",
        //color
        "#3F3CE7",
        "#694CE3",
        "#935CDF",
        "#BD6CDB",
        "#E77CD7",
        "#101010",
        "#202020",
        "#303030",
        "#404040",
        "#505050",
        "#606060",
        "#707070",
        "#808080",
        "#909090",
        "#A0A0A0",
        "#B0B0B0",
        "#C0C0C0",
        "#D0D0D0",
        "#E0E0E0",
        "#F0F0F0",
        "#FFFFFF",
      ].map((color) => new THREE.Color(color)),
    },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 palette[55];
    varying vec2 vUv;

    void main() {
      vec4 sourceColor = texture2D(tDiffuse, vUv);
      vec3 closestColor = palette[0];
      float closestDistance = dot(sourceColor.rgb - closestColor, sourceColor.rgb - closestColor);

      for (int i = 1; i < 55; i++) {
        vec3 candidate = palette[i];
        vec3 difference = sourceColor.rgb - candidate;
        float candidateDistance = dot(difference, difference);
        if (candidateDistance < closestDistance) {
          closestColor = candidate;
          closestDistance = candidateDistance;
        }
      }

      gl_FragColor = vec4(closestColor, sourceColor.a);
    }
  `,
};

// Ajoute le halo (calculé par le composer bloom) sur l'image en palette.
const BloomMixShader = {
  uniforms: {
    tDiffuse: { value: null },
    tBloom: { value: null },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tBloom;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(base.rgb + texture2D(tBloom, vUv).rgb, base.a);
    }
  `,
};

export default class App {
  constructor() {
    this.readUrlParams();
    this.createScene();
    this.createCamera();
    this.createSounds();
    this.createRenderer();
    this.createStations();
    this.createFloor();
    this.createButtons();
    // this.btnLoader();
    this.createSwitches(); //remplace btnLoader
    this.createAnimations();
    this.createRemoteControl();
    this.lastFrame = performance.now();
    this.createLights();
    this.createControls();
    this.setupEvents();
    this.resize();
    this.startAnimation();
  }

  readUrlParams() {
    // Lecture du paramètre ?color=... comme identifiant unique de la scène.
    const themes = {
      orange: { background: "#ead1bc", floor: "#c46d3b" },
      pink: { background: "#e8cad7", floor: "#b85c84" },
      green: { background: "#c5dbc4", floor: "#568f5b" },

      blue: { background: "#adc5d7", floor: "#567b8f" },
      black: { background: "#292929", floor: "#000000" },
      red: { background: "#ea8484", floor: "#9e0e0e" },
    };
    const params = new URLSearchParams(window.location.search);
    let color = params.get("color")?.toLowerCase();

    // Si aucune couleur valide n'est présente dans l'URL, on en ajoute une automatiquement.
    if (!Object.hasOwn(themes, color)) {
      const colors = Object.keys(themes);
      color = colors[Math.floor(Math.random() * colors.length)];
      params.set("color", color);
      window.history.replaceState(null, "", `?${params.toString()}`);
    }

    this.sceneId = color;
    this.userName = params.get("name") || "ecal-mid2";
    this.theme = themes[color];
  }

  createScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.theme.background);
    document.documentElement.style.backgroundColor = this.theme.background;
    document.body.style.backgroundColor = this.theme.background;
  }

  createCamera() {
    this.camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
    this.camera.position.set(8, 9, 8);
    this.camera.lookAt(0, 0, 0);
  }
  //sons
  createSounds() {
    this.sounds = new SoundManager(this.camera);
    this.sounds.load("bugLoop", "buggs-loop.mp3");
    // this.sounds.load("switch", "switch.mp3");
    // this.sounds.load("tetrisRotate", "tetris-rotate.mp3");
    // this.sounds.load("tetrisLoop", "tetris-loop.mp3");
  }

  createRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    document.body.appendChild(this.renderer.domElement);

    // --- Composer BLOOM : calcule uniquement le halo, en demi-résolution. ---
    // Il travaille sur l'image HDR, où la tête du fil dépasse 1.
    // strength = intensité, radius = étalement, threshold = ce qui brille.
    this.bloomComposer = new EffectComposer(this.renderer);
    this.bloomComposer.renderToScreen = false;
    this.bloomComposer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.02, // strength
      0.8, // radius
      2, // threshold
    );
    this.bloomComposer.addPass(this.bloomPass);

    // --- Composer TOON : rendu → palette → + halo lisse → tone mapping/sortie. ---
    this.toonComposer = new EffectComposer(this.renderer);
    this.toonComposer.addPass(new RenderPass(this.scene, this.camera));
    this.toonComposer.addPass(new ShaderPass(ColorPaletteShader));
    this.bloomMixPass = new ShaderPass(BloomMixShader);
    // Texture "halo seul" produite par UnrealBloomPass (même objet après un resize).
    this.bloomMixPass.uniforms.tBloom.value =
      this.bloomPass.renderTargetsHorizontal[0].texture;
    this.toonComposer.addPass(this.bloomMixPass);
    this.toonComposer.addPass(new OutputPass());
  }

  createStations() {
    // Chaque station associe un identifiant de couleur, un bouton et son animation FBX.
    const configs = [
      {
        id: "orange",
        color: "#e88b35",
        x: -0.6,
        z: 0.8,
        y: 0,
        // file: "smiley.glb",
        scale: 1,
        switchFile: "BTN/switchOrange.glb",
      },

      {
        id: "pink",
        color: "#f078a8",
        x: 0,
        z: 0,
        y: 0,
        file: "Tetris.glb",
        scale: 1,
        switchFile: "BTN/switchPink.glb",
      },

      {
        id: "green",
        color: "#7ec96a",
        x: 0,
        z: 0,
        y: 0,
        file: "Buggs.glb",
        scale: 1,
        switchFile: "BTN/switchGreen.glb",
        // switchPosition: { x: 0, y: 19, z: 4 },
        // switchColor: "#7ec96a",
      },

      {
        id: "black",
        color: "#000000",
        x: 2,
        z: 5,
        y: 0,
        // file: "Buggs.glb",
        scale: 1,
        switchFile: "BTN/switchBlack.glb",
      },

      {
        id: "blue",
        color: "#004cff",
        x: 1,
        z: 5,
        y: 0,
        // file: "Wifi.glb",
        scale: 1,
        switchFile: "BTN/switchBlue.glb",
      },

      {
        id: "red",
        color: "#ff0000",
        x: 0,
        z: 0,
        y: 0,
        file: "Wifi.glb",
        scale: 1,
        switchFile: "BTN/switchRed.glb",
      },
    ];
    this.stations = configs.map((config) => ({
      ...config,
      button: null,
      animation: null,
    }));
  }

  createFloor() {
    const size = 7;
    const thickness = 0.24;
    this.floorSize = size;
    this.floorThickness = thickness;

    this.floor = new THREE.Group();
    // Rotation de 180° autour de l'axe vertical (Y). Math.PI radians = 180°.
    // this.floor.rotation.y = Math.PI;
    this.scene.add(this.floor);

    new GLTFLoader().setPath("fbx/").load("goodFloor.glb", (gltf) => {
      gltf.scene.traverse((child) => {
        if (!child.isMesh) return;
        child.receiveShadow = true;

        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];

        for (const material of materials) {
          if (!material.isMeshStandardMaterial) continue;
          material.metalness = 0.3;
        }
        // Optionnel : teinter avec la couleur du thème (?color=...).
        // Supprime cette ligne pour garder les matériaux de Blender.
        // child.material.color.set(this.theme.floor);
      });
      this.floor.add(gltf.scene);
    });
  }

  // const geometry = new THREE.BoxGeometry(size, thickness, size);
  // this.floorTexture = new FloorTexture(
  //   this.renderer.capabilities.getMaxAnisotropy(),
  // );
  // const material = new THREE.MeshStandardMaterial({
  //   color: this.theme.floor,
  //   map: this.floorTexture,
  //   bumpMap: this.floorTexture,
  //   bumpScale: 0.025,
  //   roughness: 0.95,
  //   metalness: 0,
  // });

  // this.floor = new THREE.Mesh(geometry, material);
  // // La face supérieure reste à y = 0, quelle que soit l'épaisseur.
  // this.floor.position.y = -thickness / 2;
  // this.floor.receiveShadow = true;
  // this.scene.add(this.floor);
  // }

  createButtons() {
    const width = this.floorSize;
    const height = this.floorThickness;
    // const z = -width / 2 + 0.4 + width / 6 / 2;
    for (const station of this.stations) {
      station.button = new Button3D({
        size: width / 10,
        height,
        mode: "toggle",
        color: station.color,
        camera: this.camera,
        domElement: this.renderer.domElement,
      });
      station.button.mesh.castShadow = true;
      station.button.mesh.receiveShadow = true;
      station.button.mesh.position.x = station.x;
      station.button.mesh.position.z = station.z;
      station.button.mesh.position.y = station.y;
      this.scene.add(station.button.mesh);
    }
  }

  createAnimations() {
    for (let i = 0; i < 6; i++) {
      // ORANGE
      if (i == 0) {
        this.stations[i].animation = new Smiley({
          file: this.stations[i].file,
          color: this.stations[i].color,
          x: this.stations[i].x,
          z: this.stations[i].z,
          scale: this.stations[i].scale,
          sounds: this.sounds,
        });
      }
      //PINK btn
      if (i == 1) {
        this.stations[i].animation = new Tetris({
          file: this.stations[i].file,
          color: this.stations[i].color,
          x: this.stations[i].x,
          z: this.stations[i].z,
          scale: this.stations[i].scale,
          sounds: this.sounds,
        });
      }
      //GREEN btn
      if (i == 2) {
        this.stations[i].animation = new Buggs({
          file: this.stations[i].file,
          color: this.stations[i].color,
          x: this.stations[i].x,
          z: this.stations[i].z,
          scale: this.stations[i].scale,
          sounds: this.sounds,
        });
      }
      //BLACK btn
      if (i == 3) {
        this.stations[i].animation = new Cables({
          file: this.stations[i].file,
          color: this.stations[i].color,
          x: this.stations[i].x,
          z: this.stations[i].z,
          scale: this.stations[i].scale,
          sounds: this.sounds,
        });
      }
      //Blue BTN
      if (i == 4) {
        this.stations[i].animation = new Carte({
          file: this.stations[i].file,
          color: this.stations[i].color,
          x: this.stations[i].x,
          z: this.stations[i].z,
          scale: this.stations[i].scale,
          sounds: this.sounds,
        });
      }
      // red BTN
      if (i == 5) {
        this.stations[i].animation = new Wifi({
          file: this.stations[i].file,
          color: this.stations[i].color,
          x: this.stations[i].x,
          z: this.stations[i].z,
          scale: this.stations[i].scale,
          sounds: this.sounds,
        });
      }

      if (this.stations[i] && this.stations[i].animation) {
        if (this.stations[i].rotationY !== undefined) {
          this.stations[i].animation.group.rotation.y =
            this.stations[i].rotationY;
        }
        this.scene.add(this.stations[i].animation.group);
      }
    }
  }

  createRemoteControl() {
    this.remoteControl = new RemoteControl(this.sceneId, this.userName);
    this.remoteControl.listen((connections) => {
      this.handleRemoteUpdate(connections);
    });
  }

  createLights() {
    const fillLight = new THREE.HemisphereLight("#b1b1b1", "#616161", 1.5);
    this.scene.add(fillLight);

    const spotLight = new THREE.SpotLight(0xffffff);
    spotLight.position.set(0, 5, 0);
    spotLight.intensity = 50;
    spotLight.angle = Math.PI / 4.3;
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.set(1024, 1024);
    spotLight.shadow.camera.near = 0.1;
    spotLight.shadow.camera.far = 20;
    spotLight.shadow.bias = -0.0001;
    spotLight.shadow.radius = 2;
    spotLight.shadow.normalBias = 0.02;
    spotLight.target.position.set(0, 0, 0);
    this.scene.add(spotLight);
    this.scene.add(spotLight.target);

    const pointLight = new THREE.PointLight(0xffffff);
    pointLight.position.set(0, 3.5, 0);
    pointLight.intensity = 20;
    pointLight.angle = Math.PI / 4;
    pointLight.castShadow = true;
    pointLight.shadow.mapSize.set(1024, 1024);
    pointLight.shadow.camera.near = 0.1;
    pointLight.shadow.camera.far = 20;
    pointLight.shadow.bias = -0.0001;
    pointLight.shadow.radius = 3;
    pointLight.shadow.normalBias = 0.02;
    //spotLight.target.position.set(0, 0, 0);
    this.scene.add(pointLight);
    //this.scene.add(spotLight.target);
  }

  createControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableRotate = false;
    this.controls.enablePan = false;
    this.controls.enableZoom = true;
    this.controls.minZoom = 0.6;
    this.controls.maxZoom = 3;
    this.controls.zoomSpeed = 0.8;
    this.controls.update();
  }

  setupEvents() {
    // par sécurité, enlever les anciens écouteurs d'événements avant d'en ajouter de nouveaux.
    // for (const station of this.stations) {
    //   station.button.removeEventListener("button-click", this.onButtonClick);
    // }

    this.onResize = this.resize.bind(this);
    window.addEventListener("resize", this.onResize);
    this.onButtonClick = this.handleButtonClick.bind(this);
    console.log(this.stations);
    for (const station of this.stations) {
      station.button.addEventListener("button-click", this.onButtonClick);
    }
    //  ajout pour le bouton switch
    // this.onSwitchBtnClick = this.handleButtonClick.bind(this);
    // this.switchBtn?.addEventListener("button-click", this.onButtonClick);
  }

  handleButtonClick(event) {
    console.log("Button clicked", event.detail);
    const station = this.stations.find((s) => s.button === event.detail.button);
    if (!station) return;

    // Comportement par défaut commenté : l'animation locale n'est plus lancée directement.
    station.animation.setPlaying(event.detail.active);

    this.remoteControl.send(station.id, event.detail.active);
    this.updateAllPlayingSound();
    //sons
    // this.sounds?.play(event.detail.active ? "switch" : "click");
  }

  handleRemoteUpdate(connections) {
    const ownConnections = this.sceneId ? connections[this.sceneId] : null;

    for (const station of this.stations) {
      // En mode toggle, garder chaque bouton synchronisé avec son entrée Firebase.
      if (this.sceneId && station.button.mode === "toggle") {
        station.button.active =
          ownConnections?.[station.id]?.position === "down";
      }

      // Si la scène `station.id` maintient son bouton `this.sceneId` enfoncé,
      // l'animation de la couleur `station.id` s'active sur notre plateforme.
      const senderCommand = this.sceneId
        ? connections[station.id]?.[this.sceneId]
        : null;
      const shouldPlay = senderCommand?.position === "down";

      if (station.animation) station.animation.setPlaying(shouldPlay);
    }

    this.updateAllPlayingSound();
  }

  updateAnimations() {
    const now = performance.now();
    const delta = Math.min((now - this.lastFrame) / 1000, 0.05);
    this.lastFrame = now;

    for (const station of this.stations) {
      if (station.animation) station.animation.update(delta);
    }
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const aspect = width / height;
    // Garder le carré entier visible, même dans une fenêtre verticale.
    const halfHeight = 5 / Math.min(aspect, 1);
    this.camera.left = -halfHeight * aspect;
    this.camera.right = halfHeight * aspect;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.toonComposer.setSize(width, height);
    // Halo en demi-résolution : c'est flou de toute façon, et deux fois moins cher.
    this.bloomComposer.setPixelRatio(this.renderer.getPixelRatio() * 0.5);
    this.bloomComposer.setSize(width, height);
  }

  startAnimation() {
    this.renderer.setAnimationLoop(this.render.bind(this));
  }

  render() {
    this.controls.update();
    for (const station of this.stations) station.button.update();
    // this.switchBtn?.update(); // undefined tant que le GLB n'est pas chargé
    this.updateAnimations();
    //this.renderer.render(this.scene, this.camera);

    // 1. Composer bloom. Les ombres sont reprises de l'image précédente :
    //    inutile de les recalculer deux fois par frame.
    const shadowAutoUpdate = this.renderer.shadowMap.autoUpdate;
    this.renderer.shadowMap.autoUpdate = false;
    this.bloomComposer.render();
    this.renderer.shadowMap.autoUpdate = shadowAutoUpdate;

    // 2. Composer toon (palette + halo), affiché à l'écran.
    this.toonComposer.render();
  }

  dispose() {
    window.removeEventListener("resize", this.onResize);
    this.renderer.setAnimationLoop(null);
    this.remoteControl.dispose();
    this.controls.dispose();
    for (const station of this.stations) {
      station.button.removeEventListener("button-click", this.onButtonClick);
      station.button.dispose();
      station.animation.dispose();
    }
    // this.floor.geometry.dispose();
    // this.floor.material.dispose();
    // this.floorTexture.dispose();

    this.floor.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry.dispose();
      child.material.dispose();
    });
    this.bloomPass.dispose();
    this.bloomComposer.dispose();
    this.toonComposer.dispose();
    this.renderer.dispose();

    this.renderer.domElement.remove();
  }

  // BTN LOADER : Station 2 GREEN
  // btnLoader() {
  //   new GLTFLoader().load(
  //     "fbx/BTN/switchGreen.glb",
  //     (gltf) => {
  //       const model = gltf.scene;

  //       model.scale.setScalar(1);

  //       // Le matériau s'applique sur chaque mesh, pas sur la scène.
  //       model.traverse((child) => {
  //         if (!child.isMesh) return;
  //         child.castShadow = true;
  //         child.receiveShadow = true;
  //       });
  //       this.scene.add(model);
  //       this.switchBtn = new BtnClass({
  //         model,
  //         mode: "toggle", // reste enfoncé après un clic, remonte au clic suivant
  //         // color: "#00ff00",
  //         camera: this.camera,
  //         domElement: this.renderer.domElement,
  //       });

  //       // on remplace le bouton green de la station 2 par le switch
  //       this.stations[2].button.dispose();
  //       this.stations[2].button = this.switchBtn;
  //       this.setupEvents(); // réinitialiser les écouteurs d'événements pour le nouveau bouton
  //     },
  //     undefined,
  //     (error) => console.error(`Erreur de chargement switchBTN.glb`, error),
  //   );
  // }
  createSwitches() {
    // Chaque station qui a un switchFile remplace son bouton carré par un switch.
    for (const station of this.stations) {
      if (!station.switchFile) continue;

      BtnClass.load({
        file: station.switchFile,
        position: station.switchPosition,
        color: station.switchColor,
        camera: this.camera,
        domElement: this.renderer.domElement,
      }).then((switchBtn) => this.replaceButton(station, switchBtn));
    }
  }

  replaceButton(station, switchBtn) {
    // On retire l'ancien bouton carré…
    station.button.removeEventListener("button-click", this.onButtonClick);
    station.button.dispose();

    // … et on branche le switch à sa place, avec le même écouteur.
    this.scene.add(switchBtn.model);
    station.button = switchBtn;
    station.button.addEventListener("button-click", this.onButtonClick);
  }

  updateAllPlayingSound() {
    const count = this.stations.filter((s) => s.animation?.playing).length;
    console.log(`Animations en cours : ${count}/6`);
    // La boucle joue seulement quand les 6 animations tournent en même temps.
    // const allPlaying = this.stations.every(
    //   (station) => station.animation?.playing,
    // );

    // A EFFACERRR
    const allPlaying =
      this.stations.filter((s) => s.animation?.playing).length >= 1;
    ///////////////////

    if (allPlaying && !this.allPlayingSound) {
      this.allPlayingSound = this.sounds.play("buggsLoop", {
        loop: true,
        volume: 0.5,
      });
    } else if (!allPlaying && this.allPlayingSound) {
      this.allPlayingSound.stop();
      this.allPlayingSound = null;
    }
  }
  /*gltfModelLoader(path, scale) {
    // load() est asynchrone : le modèle n'existe que dans le callback.
    new GLTFLoader().load(
      path,
      (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(scale);
        // Le matériau s'applique sur chaque mesh, pas sur la scène.
        model.traverse((child) => {
          if (!child.isMesh) return;
          child.material = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
          child.castShadow = true;
          child.receiveShadow = true;
        });
        this.scene.add(model);
        return model;
      },
      undefined,
      (error) => console.error(`Erreur de chargement ${path}`, error),
    );
  }*/
}
