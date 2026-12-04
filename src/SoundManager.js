import * as THREE from "three";

export default class SoundManager {
  constructor(camera) {
    // L'"oreille" de la scène, attachée à la caméra.
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);

    this.loader = new THREE.AudioLoader().setPath("sounds/");
    this.buffers = {};
    this.unlock();
  }

  unlock() {
    // Les navigateurs bloquent le son tant que l'utilisateur n'a pas cliqué une fois.
    const resume = () => {
      this.listener.context.resume();
      window.removeEventListener("pointerdown", resume);
    };
    window.addEventListener("pointerdown", resume);
  }

  load(name, file) {
    this.loader.load(
      file,
      (buffer) => {
        this.buffers[name] = buffer;
      },
      undefined,
      () => console.error(`Son illisible ou introuvable : sounds/${file}`),
    );
  }

  play(name, { volume = 1, loop = false } = {}) {
    const buffer = this.buffers[name];
    if (!buffer) return null; // pas encore chargé
    const sound = new THREE.Audio(this.listener);
    sound.setBuffer(buffer);
    sound.setVolume(volume);
    sound.setLoop(loop);
    sound.play();
    return sound; // pour pouvoir l'arrêter plus tard (sound.stop())
  }
}
