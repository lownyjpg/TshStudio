import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js";
import { OBJLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/OBJLoader.js";
import { MTLLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/MTLLoader.js";

const canvas = document.querySelector("#viewer");
const canvasWrap = document.querySelector("#canvasWrap");
const emptyState = document.querySelector("#emptyState");
const objInput = document.querySelector("#objInput");
const objDrop = document.querySelector("#objDrop");
const appStatus = document.querySelector("#appStatus");
const modelFileName = document.querySelector("#modelFileName");
const bottomStatus = document.querySelector("#bottomStatus");
const viewportHint = document.querySelector("#viewportHint");

const scene = new THREE.Scene();
scene.background = new THREE.Color("#171c24");

const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 1000);
camera.position.set(0, 1.2, 4.2);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 0.8, 0);
controls.minDistance = 0.5;
controls.maxDistance = 20;

scene.add(new THREE.HemisphereLight(0xdce8ff, 0x343943, 2.1));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
keyLight.position.set(3, 5, 4);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0x8db8ff, 1.1);
fillLight.position.set(-4, 2, -3);
scene.add(fillLight);

const grid = new THREE.GridHelper(10, 20, 0x3a4657, 0x28313d);
grid.position.y = -0.015;
grid.material.transparent = true;
grid.material.opacity = 0.24;
scene.add(grid);

let currentModel = null;
let currentUrl = null;
const objLoader = new OBJLoader();

function resizeViewer() {
  const width = canvasWrap.clientWidth;
  const height = canvasWrap.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
new ResizeObserver(resizeViewer).observe(canvasWrap);
resizeViewer();

function fitCamera(object) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDimension = Math.max(size.x, size.y, size.z) || 1;
  const distance = maxDimension * 2.25;

  camera.position.set(center.x + distance * 0.9, center.y + distance * 0.42, center.z + distance * 1.15);
  camera.near = Math.max(maxDimension / 1000, 0.001);
  camera.far = maxDimension * 100;
  camera.updateProjectionMatrix();
  controls.target.copy(center);
  controls.minDistance = maxDimension * 0.25;
  controls.maxDistance = maxDimension * 12;
  controls.update();
}

function setModelStatus(name) {
  appStatus.textContent = "Modelo cargado";
  modelFileName.textContent = name;
  bottomStatus.textContent = name + " · cargado en escena";
  document.querySelector(".status-dot").style.background = "#58bd8b";
  document.querySelector(".bottom-indicator").style.background = "#58bd8b";
  emptyState.classList.add("hidden");
  viewportHint.textContent = "Arrastra para rotar · Scroll para zoom · Click derecho para desplazar";
}

function applyPreviewMaterial(object) {
  object.traverse((child) => {
    if (!child.isMesh) return;

    // Conserva la geometría y sus UV; solo sustituye los materiales
    // para no utilizar las texturas originales de CLO como definitivas.
    const makeMaterial = () => new THREE.MeshStandardMaterial({
      color: 0xd9dce2,
      roughness: 0.82,
      metalness: 0.02,
      side: THREE.DoubleSide
    });

    child.material = Array.isArray(child.material)
      ? child.material.map(() => makeMaterial())
      : makeMaterial();

    child.castShadow = true;
    child.receiveShadow = true;
  });
}

function clearCurrentModel() {
  if (!currentModel) return;

  scene.remove(currentModel);
  currentModel.traverse((child) => {
    if (!child.isMesh) return;
    child.geometry?.dispose();
    if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
    else child.material?.dispose();
  });

  currentModel = null;
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
}

function loadOBJSource(url, name, temporaryUrl = null, materials = null) {
  appStatus.textContent = "Cargando modelo...";
  bottomStatus.textContent = "Preparando geometría 3D...";

  objLoader.setMaterials(materials);
  objLoader.load(url, (object) => {
    clearCurrentModel();

    currentModel = object;
    currentUrl = temporaryUrl;
    if (!materials) applyPreviewMaterial(object);

    scene.add(object);
    fitCamera(object);
    setModelStatus(name);
  }, undefined, (error) => {
    console.error("Error cargando OBJ:", error);
    if (temporaryUrl) URL.revokeObjectURL(temporaryUrl);
    appStatus.textContent = "Error al cargar";
    modelFileName.textContent = "No se pudo leer el OBJ. Revisa el archivo e inténtalo nuevamente.";
    bottomStatus.textContent = "Error al importar el modelo";
  });
}

function loadOBJ(file) {
  if (!file || !file.name.toLowerCase().endsWith(".obj")) {
    appStatus.textContent = "Formato no compatible";
    modelFileName.textContent = "Selecciona un archivo .OBJ válido.";
    return;
  }

  const url = URL.createObjectURL(file);
  loadOBJSource(url, file.name, url);
}

function loadDefaultModel() {
  appStatus.textContent = "Cargando texturas...";
  modelFileName.textContent = "Preparando materiales de libeo...";
  bottomStatus.textContent = "Cargando Base Color y Normal Map...";

  const mtlLoader = new MTLLoader();
  mtlLoader.setPath("./assets/models/");
  mtlLoader.setResourcePath("./assets/models/");

  mtlLoader.load("libeo.mtl", (materials) => {
    materials.preload();

    // CLO exporta el mapa normal como map_bump. Lo asignamos como
    // normalMap de Three.js para interpretarlo correctamente.
    Object.values(materials.materials).forEach((material) => {
      if (material.bumpMap) {
        material.normalMap = material.bumpMap;
        material.bumpMap = null;
        material.needsUpdate = true;
      }
      material.side = THREE.DoubleSide;
      material.roughness = 0.88;
    });

    loadOBJSource("./assets/models/libeo.obj", "libeo.obj · texturas CLO", null, materials);
  }, undefined, (error) => {
    console.error("Error cargando MTL/texturas:", error);
    appStatus.textContent = "Error al cargar texturas";
    modelFileName.textContent = "No se pudieron cargar libeo.mtl o sus imágenes.";
    bottomStatus.textContent = "Revisa las rutas de Base Color y Normal Map";
    // Si falla el MTL, al menos intenta mostrar el OBJ con material neutro.
    loadOBJSource("./assets/models/libeo.obj", "libeo.obj · sin texturas");
  });
}

objInput.addEventListener("change", (event) => loadOBJ(event.target.files?.[0]));
document.querySelector("#emptyImportButton").addEventListener("click", () => objInput.click());
document.querySelector("#resetButton").addEventListener("click", () => {
  if (currentModel) fitCamera(currentModel);
  else {
    camera.position.set(0, 1.2, 4.2);
    controls.target.set(0, 0.8, 0);
    controls.update();
  }
});
document.querySelector("#orbitButton").addEventListener("click", (event) => {
  controls.enabled = !controls.enabled;
  event.currentTarget.classList.toggle("active", controls.enabled);
});

["dragenter", "dragover"].forEach((type) => {
  objDrop.addEventListener(type, (event) => {
    event.preventDefault();
    objDrop.classList.add("drag-over");
  });
});
["dragleave", "drop"].forEach((type) => {
  objDrop.addEventListener(type, (event) => {
    event.preventDefault();
    objDrop.classList.remove("drag-over");
  });
});
objDrop.addEventListener("drop", (event) => {
  const file = [...(event.dataTransfer?.files || [])].find((item) => item.name.toLowerCase().endsWith(".obj"));
  if (file) loadOBJ(file);
});

loadDefaultModel();

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();