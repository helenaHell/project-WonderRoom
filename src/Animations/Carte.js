import FbxAnimation from "../FbxAnimation";
import CurveGrow, { easeInOutCubic } from "../CurveGrow";

// Timing du fil "light", en secondes sur la timeline du GLB (clip de 10,6 s).
// Les composants apparaissent entre 2 s et 3,7 s, puis disparaissent à partir de 7,5 s.
const LIGHT_TIMING = {
  growStart: 1, // le fil commence à pousser (Factor End 0 → 1)
  growEnd: 4.3, // 3 s de pousse
  retractStart: 6.0, // la queue part dans le même sens (Factor Start 0 → 1)
  retractEnd: 10.3, // fini quand les derniers composants disparaissent
  ease: (t) => t, // vitesse constante. Pour retrouver l'accélération : easeInOutCubic
};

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
      fadeMaterialName: [
        "blue_carte",
        "blue_light",
        "red_led",
        "blue_resistor",
        "Orange_condo",
        "electrique.001",
        "SVGMat.013",
        "BLEU.001",
        "x§",
      ],
    });
    console.log("Carte initialisé");
  }

  // Appelé par FbxAnimation une fois le GLB chargé.
  onLoaded(model) {
    const light = model.getObjectByName("light");
    if (!light) {
      console.warn("Carte : objet 'light' introuvable dans carte.glb");
      return;
    }

    this.lightGrow = new CurveGrow(light, {
      reverse: true, // passe à true si ça pousse depuis le mauvais bout
      head: 0.1, // 0 pour supprimer la tête lumineuse
      glowColor: "#ffe27a",
      glowStrength: 8, // doit dépasser le threshold du bloom (App.js) pour briller
    });
    this.updateLight();
  }

  update(delta) {
    super.update(delta);
    this.updateLight();
  }

  // Le fil suit le temps du mixer : il se met en pause, reprend et boucle
  // exactement comme le reste de l'animation du GLB.
  updateLight() {
    if (!this.lightGrow) return;
    const t = this.action ? this.action.time : 0;
    const { growStart, growEnd, retractStart, retractEnd, ease } = LIGHT_TIMING;
    const end = ease(progress(t, growStart, growEnd));
    const start = ease(progress(t, retractStart, retractEnd));
    this.lightGrow.setRange(start, end);
  }

  dispose() {
    this.lightGrow?.dispose();
    super.dispose();
  }
}

function progress(t, from, to) {
  return Math.min(Math.max((t - from) / (to - from), 0), 1);
}
