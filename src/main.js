import App from "./App.js";
import "./style.css";
import * as THREE from "three";

const app = new App();

if (import.meta.hot) {
  import.meta.hot.dispose(() => app.dispose());
}

// const canvas = document.querySelector("#threeJsCanvas");
// if (!(canvas instanceof HTMLCanvasElement)) {
//   throw new Error('Canvas "#threeJsCanvas" was not found.');
// }

// const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
// renderer.setPixelRatio(window.devicePixelRatio);

// const scene = new THREE.Scene();
// scene.background = new THREE.Color(0x20232a);

// const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
// camera.position.z = 3;

// const cube = new THREE.Mesh(
//   new THREE.BoxGeometry(),
//   new THREE.MeshNormalMaterial(),
// );
// scene.add(cube);

// function resize() {
//   const { clientWidth: width, clientHeight: height } = canvas;
//   if (!width || !height) return;

//   renderer.setSize(width, height, false);
//   camera.aspect = width / height;
//   camera.updateProjectionMatrix();
// }

// window.addEventListener("resize", resize);
// resize();

// function animate() {
//   cube.rotation.x += 0.01;
//   cube.rotation.y += 0.01;
//   renderer.render(scene, camera);
//   requestAnimationFrame(animate);
// }

// animate();
