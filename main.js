import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js";
import { OBJLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/OBJLoader.js";
import { OBJExporter } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/exporters/OBJExporter.js";
import { createPublicationId, listPublicationRecords, savePublicationDraft, deletePublicationDraft } from "./modules/project-publishing.js";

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

// Gestión de proyectos .tshstudio
let projectDirty = false;
let currentProjectFileName = "";
let currentPublicationId = null;
let selectedDesignIndex = -1;
const projectNameInput = document.querySelector("#projectName");
const clientNameInput = document.querySelector("#clientName");
const projectFileInput = document.querySelector("#projectFileInput");
function setProjectDirty(value = true) {
  projectDirty = value;
  const heading = document.querySelector(".sidebar-heading h1");
  if (heading) heading.textContent = (projectNameInput.value.trim() || "Proyecto nuevo") + (projectDirty ? " •" : "");
  document.title = (projectDirty ? "● " : "") + "TshStudio — 3D T-Shirt Visualizer";
}
[projectNameInput, clientNameInput].forEach(input => input.addEventListener("input", () => setProjectDirty(true)));
window.addEventListener("beforeunload", event => {
  if (!projectDirty) return;
  event.preventDefault();
  event.returnValue = "";
});
function downloadProjectFile(data, filename) {
  const blob = new Blob([JSON.stringify(data)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function safeFileName(value) {
  return (value || "Proyecto TshStudio").replace(/[\\/:*?"<>|]+/g,"-").trim() || "Proyecto TshStudio";
}
function renderPublicationLibrary() {
  const host = document.querySelector("#publicationLibrary");
  if (!host) return;
  const records = listPublicationRecords();
  host.innerHTML = "";
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "library-empty";
    empty.textContent = "Todavía no hay proyectos registrados.";
    host.append(empty);
    return;
  }
  records.forEach(record => {
    const card = document.createElement("article");
    card.className = "publication-card";
    const details = document.createElement("div");
    details.className = "publication-card-details";
    const title = document.createElement("strong");
    title.textContent = record.projectName || "Proyecto sin nombre";
    const client = document.createElement("span");
    client.textContent = record.clientName || "Cliente sin nombre";
    const status = document.createElement("small");
    status.textContent = "PREPARADO · " + String(record.id).slice(0, 8);
    details.append(title, client, status);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "publication-remove";
    remove.textContent = "Quitar";
    remove.title = "Quitar de esta lista local";
    remove.addEventListener("click", () => {
      if (confirm("¿Quitar este proyecto de la lista local? El archivo .tshstudio no se eliminará.")) {
        deletePublicationDraft(record.id);
        renderPublicationLibrary();
      }
    });
    card.append(details, remove);
    host.append(card);
  });
}

function registerCurrentProject() {
  if (!currentModel) {
    appStatus.textContent = "Carga un modelo OBJ antes de registrar el proyecto";
    return;
  }
  currentPublicationId ||= createPublicationId();
  const record = savePublicationDraft({
    id: currentPublicationId,
    projectName: projectNameInput.value.trim(),
    clientName: clientNameInput.value.trim(),
    projectFileName: currentProjectFileName
  });
  if (!record) {
    appStatus.textContent = "No se pudo registrar el proyecto en esta instalación";
    return;
  }
  renderPublicationLibrary();
  appStatus.textContent = "Proyecto preparado · falta conectar la publicación online";
}

function saveProject() {
  if (!currentModel) { appStatus.textContent = "Carga un modelo OBJ antes de guardar"; return false; }
  try {
    currentPublicationId ||= createPublicationId();
    const data = {
      format:"TshStudioProject", version:1, publicationId:currentPublicationId,
      projectName:projectNameInput.value, clientName:clientNameInput.value,
      model:new OBJExporter().parse(currentModel),
      designs:designs.map(item=>({name:item.name,source:item.source,image:item.canvas.toDataURL("image/png")})),
      assigned:[...assigned.entries()].map(([index,item])=>({index,designIndex:designs.indexOf(item.design),scaleX:item.scaleX,scaleY:item.scaleY,offsetX:item.offsetX,offsetY:item.offsetY}))
    };
    const filename=safeFileName(projectNameInput.value || currentProjectFileName || "Proyecto TshStudio")+".tshstudio";
    downloadProjectFile(data,filename);currentProjectFileName=filename;
    savePublicationDraft({id:currentPublicationId,projectName:projectNameInput.value.trim(),clientName:clientNameInput.value.trim(),projectFileName:filename});
    renderPublicationLibrary();setProjectDirty(false);
    appStatus.textContent="Proyecto guardado";bottomStatus.textContent=filename+" · guardado";return true;
  } catch(error) { console.error("Error guardando proyecto:",error);appStatus.textContent="No se pudo guardar el proyecto";return false; }
}
async function loadProjectData(data) {
  if (!data || data.format!=="TshStudioProject" || typeof data.model!=="string") throw new Error("Archivo de proyecto no válido.");
  const model=objLoader.parse(data.model);
  clearCurrentModel();currentModel=model;applyPreviewMaterial(model);scene.add(model);fitCamera(model);setModelStatus("Proyecto cargado");
  projectNameInput.value=data.projectName||"";clientNameInput.value=data.clientName||"";
  currentPublicationId=typeof data.publicationId==="string"&&data.publicationId?data.publicationId:null;
  designs=[];assigned.clear();selectedDesignIndex=-1;
  for (const entry of (Array.isArray(data.designs)?data.designs:[])) {
    const img=new Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=entry.image;});
    const cv=document.createElement("canvas");cv.width=img.naturalWidth;cv.height=img.naturalHeight;cv.getContext("2d").drawImage(img,0,0);
    designs.push({name:entry.name||"Diseño",source:entry.source||"PROYECTO",canvas:cv});
  }
  islands=detectIslands(model);
  (data.assigned||[]).forEach(entry=>{
    const design=designs[entry.designIndex];if(!design||!islands[entry.index])return;
    assigned.set(entry.index,{design,scaleX:Number(entry.scaleX)||1,scaleY:Number(entry.scaleY)||1,offsetX:Number(entry.offsetX)||0,offsetY:Number(entry.offsetY)||0});
  });
  uvCount.textContent=islands.length+" ISLA(S) UV DETECTADA(S)";uvEmpty.classList.toggle("hidden",islands.length>0);
  selected=assigned.size?Number(assigned.keys().next().value):-1;invalidateUVCache();renderLibrary();applyAtlas();
  uvSelection.textContent=assigned.size?"Proyecto restaurado · diseños y transformaciones recuperados":"Selecciona una isla UV para asignarle un diseño";
  setProjectDirty(false);appStatus.textContent="Proyecto abierto correctamente";
}
function openProjectFile(file) {
  if(!file)return;
  const reader=new FileReader();
  reader.onload=async()=>{try{await loadProjectData(JSON.parse(reader.result));currentProjectFileName=file.name;}catch(error){console.error("Error abriendo proyecto:",error);appStatus.textContent="No se pudo abrir el proyecto";alert("No se pudo abrir el proyecto. Comprueba que el archivo .tshstudio sea válido.");}};
  reader.onerror=()=>{appStatus.textContent="Error leyendo el archivo";};reader.readAsText(file);
}
function confirmDiscardChanges(action) {
  if(!projectDirty){action();return;}
  const save=confirm("Hay cambios sin guardar. ¿Quieres guardarlos antes de continuar?\n\nAceptar: guardar ahora · Cancelar: continuar sin guardar");
  if(save){if(saveProject())action();}
  else if(confirm("¿Descartar los cambios sin guardar?"))action();
}
document.querySelector("#saveProjectButton").addEventListener("click",saveProject);
document.querySelector("#addPublicationButton").addEventListener("click",registerCurrentProject);
renderPublicationLibrary();
document.querySelector("#openProjectButton").addEventListener("click",()=>confirmDiscardChanges(()=>projectFileInput.click()));
projectFileInput.addEventListener("change",e=>{openProjectFile(e.target.files?.[0]);e.target.value="";});
document.querySelector("#newProjectButton").addEventListener("click",()=>confirmDiscardChanges(()=>{
  clearCurrentModel();islands=[];assigned.clear();designs=[];selected=-1;selectedDesignIndex=-1;
  projectNameInput.value="";clientNameInput.value="";currentProjectFileName="";currentPublicationId=null;
  renderLibrary();invalidateUVCache();uvCtx.clearRect(0,0,uvCanvas.width,uvCanvas.height);
  uvCount.textContent="ESPERANDO OBJ";uvEmpty.classList.remove("hidden");uvSelection.textContent="Selecciona una isla UV";
  appStatus.textContent="Proyecto nuevo";bottomStatus.textContent="Carga un modelo OBJ para comenzar";
  emptyState.classList.remove("hidden");setProjectDirty(false);loadDefaultModel();
}));
document.addEventListener("keydown",event=>{
  const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||"");
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="s"){event.preventDefault();saveProject();}
  if(!typing&&(event.key==="Delete"||event.key==="Backspace")&&selectedDesignIndex>=0){event.preventDefault();removeDesign(selectedDesignIndex);}
});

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
      color: 0xffffff,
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

    // Añade primero el modelo: un error al analizar las UV no debe impedir verlo.
    scene.add(object);
    fitCamera(object);
    setModelStatus(name);

    // Analiza las UV originales sin modificar la geometría.
    try {
      islands = detectIslands(object);
      invalidateUVCache();
      assigned.clear();
      selected = -1;
      uvCount.textContent = islands.length + " ISLA(S) UV DETECTADA(S)";
      uvEmpty.classList.toggle("hidden", islands.length > 0);
      uvSelection.textContent = islands.length
        ? "Selecciona una isla UV para asignarle un diseño"
        : "Este OBJ no contiene coordenadas UV";
      drawUV();
    } catch (uvError) {
      console.error("Error analizando las UV; el modelo se mantiene visible:", uvError);
      islands = [];
      uvCount.textContent = "NO SE PUDIERON ANALIZAR LAS UV";
      uvEmpty.classList.remove("hidden");
      uvSelection.textContent = "El modelo cargó, pero ocurrió un error al analizar sus UV.";
    }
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
  setProjectDirty(true);
}

function loadDefaultModel() {
  appStatus.textContent = "Cargando modelo...";
  modelFileName.textContent = "Preparando modelo base blanco...";
  bottomStatus.textContent = "Cargando geometría OBJ sin texturas externas...";
  loadOBJSource("./assets/models/libeo.obj", "libeo.obj · base blanca");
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

const sendClientButton = document.querySelector("#sendClientButton");
sendClientButton.addEventListener("click", () => {
  if (!currentModel) {
    appStatus.textContent = "Primero carga un modelo OBJ";
    return;
  }

  let previewData;
  try {
    currentPublicationId ||= createPublicationId();
    previewData = {
      publicationId: currentPublicationId,
      model: new OBJExporter().parse(currentModel),
      // El mapa solo se incluye cuando hay diseños aplicados.
      texture: assigned.size ? atlas.toDataURL("image/png") : null,
      // Datos comerciales independientes del nombre del archivo OBJ.
      projectName: document.querySelector("#projectName").value.trim(),
      clientName: document.querySelector("#clientName").value.trim(),
      modelName: modelFileName.textContent || "Modelo 3D"
    };
  } catch (error) {
    console.error("Error exportando el modelo para el visor:", error);
    appStatus.textContent = "Error al exportar el modelo 3D";
    return;
  }

  // La comunicación directa evita el límite de tamaño de localStorage.
  const opened = window.open("./client-view.html", "_blank");
  if (!opened) {
    appStatus.textContent = "Permite las ventanas emergentes para abrir la vista";
    return;
  }

  appStatus.textContent = "Preparando vista de cliente…";
  const receiveReady = (event) => {
    if (event.origin !== window.location.origin ||
        event.source !== opened ||
        event.data?.type !== "tshstudio-client-ready") return;

    window.removeEventListener("message", receiveReady);
    try {
      opened.postMessage({ type: "tshstudio-preview-data", data: previewData }, window.location.origin);
      appStatus.textContent = "Vista de cliente enviada";
    } catch (error) {
      console.error("Error enviando datos al visor:", error);
      appStatus.textContent = "No se pudieron enviar los datos al visor";
    }
  };
  window.addEventListener("message", receiveReady);
});

loadDefaultModel();

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
const uvCanvas=document.querySelector("#uvCanvas"),uvCtx=uvCanvas.getContext("2d"),uvWrap=document.querySelector("#uvCanvasWrap"),uvEmpty=document.querySelector("#uvEmpty"),uvCount=document.querySelector("#uvCount"),uvSelection=document.querySelector("#uvSelection"),library=document.querySelector("#designLibrary");
let islands=[],selected=-1,designs=[],assigned=new Map(),atlas=document.createElement("canvas");
atlas.width=atlas.height=2048;const atlasTexture=new THREE.CanvasTexture(atlas);atlasTexture.colorSpace=THREE.SRGBColorSpace;atlas.getContext("2d").fillStyle="#ffffff";atlas.getContext("2d").fillRect(0,0,atlas.width,atlas.height);
function meshes(root){const a=[];root.traverse(o=>{if(o.isMesh&&o.geometry?.attributes?.uv)a.push(o)});return a}
function detectIslands(root){const result=[];for(const mesh of meshes(root)){const uv=mesh.geometry.attributes.uv,pos=mesh.geometry.attributes.position,idx=mesh.geometry.index,n=idx?idx.count/3:pos.count/3,tris=[];for(let t=0;t<n;t++){const tri=[];for(let k=0;k<3;k++){const id=idx?idx.getX(t*3+k):t*3+k;tri.push([uv.getX(id),uv.getY(id)])}tris.push(tri)}const p=tris.map((_,i)=>i),find=x=>p[x]===x?x:(p[x]=find(p[x])),join=(a,b)=>{a=find(a);b=find(b);if(a!==b)p[b]=a},edges=new Map();tris.forEach((tri,i)=>tri.forEach((a,k)=>{const b=tri[(k+1)%3],key=[a,b].map(q=>q.map(v=>Math.round(v*1e5)).join(",")).sort().join("|");if(edges.has(key))join(i,edges.get(key));else edges.set(key,i)}));const groups=new Map();tris.forEach((t,i)=>{const r=find(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(t)});for(const ts of groups.values()){let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;for(const tri of ts)for(const q of tri){if(q[0]<minU)minU=q[0];if(q[0]>maxU)maxU=q[0];if(q[1]<minV)minV=q[1];if(q[1]>maxV)maxV=q[1]}result.push({triangles:ts,b:{minU,maxU,minV,maxV},mesh})}}return result.sort((a,b)=>(b.b.maxU-b.b.minU)*(b.b.maxV-b.b.minV)-(a.b.maxU-a.b.minU)*(a.b.maxV-a.b.minV))}
function pointTri(p,a,b,c){const s=(p1,p2,p3)=>(p1[0]-p3[0])*(p2[1]-p3[1])-(p2[0]-p3[0])*(p1[1]-p3[1]),d=[s(p,a,b),s(p,b,c),s(p,c,a)];return !(d.some(x=>x<0)&&d.some(x=>x>0))}
let uvViewZoom=1,uvPanX=0,uvPanY=0,uvPanDrag=null,uvSpaceDown=false;
function toUVBase(x,y){const r=uvCanvas.getBoundingClientRect(),cx=r.width/2,cy=r.height/2,z=uvViewZoom;return{x:((x-r.left-cx-uvPanX)/z)+cx,y:((y-r.top-cy-uvPanY)/z)+cy}}
function hit(x,y){const p=toUVBase(x,y),u=(p.x-+uvCanvas.dataset.ox)/+uvCanvas.dataset.scale,v=1-(p.y-+uvCanvas.dataset.oy)/+uvCanvas.dataset.scale;return islands.findIndex(it=>it.triangles.some(t=>pointTri([u,v],...t)))}
let uvStaticCanvas=document.createElement("canvas"),uvStaticKey="";
function invalidateUVCache(){uvStaticKey=""}
function drawUV(){
 const r=uvCanvas.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,r.width),h=Math.max(1,r.height);
 const pixelW=Math.round(w*d),pixelH=Math.round(h*d);
 if(uvCanvas.width!==pixelW)uvCanvas.width=pixelW;
 if(uvCanvas.height!==pixelH)uvCanvas.height=pixelH;
 uvCtx.setTransform(d,0,0,d,0,0);
 if(!islands.length){uvCtx.clearRect(0,0,w,h);return}
 const s=Math.max(1,Math.min(w-36,h-36)),ox=(w-s)/2,oy=(h-s)/2;
 const dragging=!!uvDrag,cacheKey=[pixelW,pixelH,islands.length,selected,assigned.size,dragging?"drag":"idle"].join(":");
 if(uvStaticKey!==cacheKey){
  uvStaticCanvas.width=pixelW;uvStaticCanvas.height=pixelH;
  const c=uvStaticCanvas.getContext("2d");c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
  c.fillStyle="#171c24";c.fillRect(ox,oy,s,s);c.strokeStyle="#303947";c.lineWidth=1;
  for(let k=0;k<=10;k++){const q=ox+s*k/10;c.beginPath();c.moveTo(q,oy);c.lineTo(q,oy+s);c.stroke();c.beginPath();c.moveTo(ox,q);c.lineTo(ox+s,q);c.stroke()}
  islands.forEach((it,i)=>{
   const b=it.b,item=assigned.get(i);
   if(item&&item.design?.canvas&&item.design.canvas.width>0&&item.design.canvas.height>0&&!(dragging&&i===selected)){
    const x=ox+b.minU*s,y=oy+(1-b.maxV)*s,iw=Math.max(1,(b.maxU-b.minU)*s),ih=Math.max(1,(b.maxV-b.minV)*s);
    const dw=iw*item.scaleX,dh=ih*item.scaleY,dx=x+(iw-dw)/2+item.offsetX*iw,dy=y+(ih-dh)/2+item.offsetY*ih;
    c.save();c.globalAlpha=1;c.imageSmoothingEnabled=true;c.imageSmoothingQuality="medium";c.drawImage(item.design.canvas,dx,dy,dw,dh);c.restore();
   }
   c.save();c.globalAlpha=.25;c.beginPath();
   it.triangles.forEach(t=>{c.moveTo(ox+t[0][0]*s,oy+(1-t[0][1])*s);c.lineTo(ox+t[1][0]*s,oy+(1-t[1][1])*s);c.lineTo(ox+t[2][0]*s,oy+(1-t[2][1])*s);c.closePath()});
   if(!item){const cx=ox+(b.minU+b.maxU)*s/2,cy=oy+(2-b.minV-b.maxV)*s/2;c.fillStyle="rgba(174,190,211,.13)";c.fill();c.fillStyle="#fff";c.font="bold 11px sans-serif";c.textAlign="center";c.fillText(String(i+1).padStart(2,"0"),cx,cy-5);c.fillStyle="rgba(56,136,252,.22)";c.strokeStyle="rgba(101,166,255,.75)";c.lineWidth=1;c.beginPath();c.roundRect(cx-39,cy+2,78,17,5);c.fill();c.stroke();c.fillStyle="#c7ddff";c.font="bold 7px sans-serif";c.fillText("ARRASTRA AQUÍ",cx,cy+13)}
   c.strokeStyle=i===selected?"#65a6ff":item?"#78aef5":"#a4b2c4";c.lineWidth=i===selected?2.5:1.2;c.stroke();c.restore();
  });
  uvStaticKey=cacheKey;
 }
 uvCtx.clearRect(0,0,w,h);
 const cx=w/2,cy=h/2;
 uvCtx.save();uvCtx.translate(cx+uvPanX,cy+uvPanY);uvCtx.scale(uvViewZoom,uvViewZoom);uvCtx.translate(-cx,-cy);
 uvCtx.drawImage(uvStaticCanvas,0,0,pixelW,pixelH,0,0,w,h);
 uvCtx.restore();
 // Durante el arrastre solo se vuelve a dibujar la imagen activa; las demás UV quedan cacheadas.
 if(dragging){
  const rect=getImageRect(selected),item=assigned.get(selected);
  if(rect&&item?.design?.canvas){uvCtx.save();uvCtx.imageSmoothingEnabled=true;uvCtx.imageSmoothingQuality="high";uvCtx.drawImage(item.design.canvas,rect.x,rect.y,rect.w,rect.h);uvCtx.strokeStyle="#65a6ff";uvCtx.lineWidth=1.5;uvCtx.setLineDash([5,3]);uvCtx.strokeRect(rect.x,rect.y,rect.w,rect.h);uvCtx.setLineDash([]);const hs=7;[[rect.x,rect.y],[rect.x+rect.w,rect.y],[rect.x,rect.y+rect.h],[rect.x+rect.w,rect.y+rect.h]].forEach(([hx,hy])=>{uvCtx.fillStyle="#fff";uvCtx.strokeStyle="#3888fc";uvCtx.lineWidth=1.5;uvCtx.fillRect(hx-hs/2,hy-hs/2,hs,hs);uvCtx.strokeRect(hx-hs/2,hy-hs/2,hs,hs)});uvCtx.restore()}
 }
 uvCanvas.dataset.ox=ox;uvCanvas.dataset.oy=oy;uvCanvas.dataset.scale=s;
}
let uvDrawQueued=false;
function scheduleUVDraw(){if(uvDrawQueued)return;uvDrawQueued=true;requestAnimationFrame(()=>{uvDrawQueued=false;drawUV()})}
function applyAtlas(){const c=atlas.getContext("2d");c.clearRect(0,0,2048,2048);c.fillStyle="#fff";c.fillRect(0,0,2048,2048);islands.forEach((it,i)=>{const item=assigned.get(i);if(!item)return;const b=it.b,x=b.minU*2048,y=(1-b.maxV)*2048,w=(b.maxU-b.minU)*2048,h=(b.maxV-b.minV)*2048;c.save();c.beginPath();it.triangles.forEach(t=>{t.forEach(([u,v],k)=>{k?c.lineTo(u*2048,(1-v)*2048):c.moveTo(u*2048,(1-v)*2048)});c.closePath()});c.clip();const dw=w*item.scaleX,dh=h*item.scaleY;c.drawImage(item.design.canvas,x+(w-dw)/2+item.offsetX*w,y+(h-dh)/2+item.offsetY*h,dw,dh);c.restore()});atlasTexture.needsUpdate=true;if(currentModel)meshes(currentModel).forEach(m=>(Array.isArray(m.material)?m.material:[m.material]).forEach(mat=>{mat.map=atlasTexture;mat.color.set(0xffffff);mat.needsUpdate=true}));drawUV()}
function assign(i,item){if(i<0||!item)return;assigned.set(i,{design:item,scaleX:1,scaleY:1,offsetX:0,offsetY:0});selected=i;invalidateUVCache();uvSelection.textContent="Isla UV "+(i+1)+" · "+item.name;applyAtlas();setProjectDirty(true)}
function renderLibrary(){library.innerHTML="";if(!designs.length){library.innerHTML='<p class="library-empty">Carga un archivo Illustrator para ver sus diseños.</p>';return}designs.forEach((it,i)=>{const card=document.createElement("div");card.className="design-card"+(i===selectedDesignIndex?" selected":"");card.draggable=true;const img=document.createElement("img");img.src=it.canvas.toDataURL();const name=document.createElement("span");name.textContent=it.name;const src=document.createElement("small");src.textContent=it.source;card.append(img,name,src);card.addEventListener("dragstart",e=>e.dataTransfer.setData("text/plain",String(i)));card.addEventListener("click",()=>{selectedDesignIndex=i;renderLibrary();if(selected>=0)assign(selected,it)});card.addEventListener("contextmenu",e=>{e.preventDefault();selectedDesignIndex=i;renderLibrary();showDesignContextMenu(e.clientX,e.clientY,i)});library.append(card)})}
let designContextMenu=null;
function showDesignContextMenu(x,y,index){
 if(!designContextMenu){designContextMenu=document.createElement("div");designContextMenu.style.cssText="position:fixed;z-index:10000;min-width:150px;padding:5px;background:#202630;border:1px solid #465365;border-radius:7px;box-shadow:0 8px 28px #0008";
  const remove=document.createElement("button");remove.type="button";remove.textContent="Eliminar diseño";remove.style.cssText="display:block;width:100%;padding:9px 12px;border:0;border-radius:4px;background:transparent;color:#f0a3a3;text-align:left;font:600 11px sans-serif;cursor:pointer";
  remove.addEventListener("click",()=>{const index=Number(designContextMenu.dataset.index);removeDesign(index);designContextMenu.remove();designContextMenu=null;});
  designContextMenu.append(remove);document.body.append(designContextMenu);
 }
 designContextMenu.dataset.index=String(index);designContextMenu.style.left=Math.min(x,window.innerWidth-165)+"px";designContextMenu.style.top=Math.min(y,window.innerHeight-48)+"px";designContextMenu.hidden=false;
}
document.addEventListener("pointerdown",e=>{if(designContextMenu&&!designContextMenu.contains(e.target)){designContextMenu.remove();designContextMenu=null}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&designContextMenu){designContextMenu.remove();designContextMenu=null}});
function removeDesign(index){if(index<0||index>=designs.length)return;const removed=designs[index];designs.splice(index,1);for(const [island,item] of [...assigned.entries()])if(item.design===removed)assigned.delete(island);selectedDesignIndex=-1;invalidateUVCache();renderLibrary();applyAtlas();setProjectDirty(true);appStatus.textContent="Diseño eliminado"}
async function importAI(file,slot){if(!file)return;const label=document.querySelector(slot===1?"#aiPrimaryName":"#aiSecondName");label.textContent="Importando…";try{const pdfjs=await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.mjs");pdfjs.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.worker.mjs";const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,source=slot===1?"DISEÑO PRINCIPAL":"SEGUNDO DISEÑO",added=[];for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),vp=page.getViewport({scale:1.5}),cv=document.createElement("canvas");cv.width=vp.width;cv.height=vp.height;await page.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;added.push({name:file.name+" · Mesa "+n,source,canvas:cv})}designs=designs.filter(x=>x.source!==source).concat(added);label.textContent=file.name+" · "+pdf.numPages+" mesa(s)";renderLibrary();setProjectDirty(true)}catch(err){console.error(err);label.textContent="Error: guarda el .AI con compatibilidad PDF"}}
document.querySelector("#aiInput").addEventListener("change",e=>importAI(e.target.files[0],1));
async function importPDF(file){
 if(!file)return;
 const label=document.querySelector("#pdfName");label.textContent="Importando PDF…";
 try{
  const pdfjs=await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.worker.mjs";
  const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,added=[];
  for(let n=1;n<=pdf.numPages;n++){
   const page=await pdf.getPage(n),vp=page.getViewport({scale:1.5}),cv=document.createElement("canvas");
   cv.width=vp.width;cv.height=vp.height;
   await page.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;
   added.push({name:file.name+" · Página "+n,source:"PDF INSERTADO",canvas:cv});
  }
  designs=designs.filter(x=>x.source!=="PDF INSERTADO").concat(added);
  label.textContent=file.name+" · "+pdf.numPages+" página(s)";renderLibrary();setProjectDirty(true);
 }catch(err){console.error(err);label.textContent="Error al importar PDF";}
}
document.querySelector("#pdfInput").addEventListener("change",e=>importPDF(e.target.files[0]));
let uvDrag=null;
function getImageRect(index){
 const item=assigned.get(index),island=islands[index];if(!item||!island)return null;
 const s=Number(uvCanvas.dataset.scale),ox=Number(uvCanvas.dataset.ox),oy=Number(uvCanvas.dataset.oy),b=island.b;
 const x=ox+b.minU*s,y=oy+(1-b.maxV)*s,w=Math.max(1,(b.maxU-b.minU)*s),h=Math.max(1,(b.maxV-b.minV)*s);
 const dw=w*item.scaleX,dh=h*item.scaleY;
 const bx=x+(w-dw)/2+item.offsetX*w,by=y+(h-dh)/2+item.offsetY*h,cx=uvCanvas.clientWidth/2,cy=uvCanvas.clientHeight/2;
 return {x:cx+uvPanX+(bx-cx)*uvViewZoom,y:cy+uvPanY+(by-cy)*uvViewZoom,w:dw*uvViewZoom,h:dh*uvViewZoom,rawW:dw,rawH:dh,baseW:w,baseH:h};
}
function resizeUVImage(item,rect,dx,dy,corner,keepRatio){
 const sx=corner.includes("r")?1:-1,sy=corner.includes("b")?1:-1;
 let nw=Math.max(12,rect.rawW+dx/uvViewZoom*sx),nh=Math.max(12,rect.rawH+dy/uvViewZoom*sy);
 if(keepRatio){const ratio=rect.rawW/Math.max(1,rect.rawH);if(Math.abs(dx)>Math.abs(dy))nh=nw/ratio;else nw=nh*ratio}
 item.scaleX=Math.max(.1,Math.min(3,nw/rect.baseW));item.scaleY=Math.max(.1,Math.min(3,nh/rect.baseH));
}
uvCanvas.addEventListener("pointerdown",e=>{
 if(e.button===1||uvSpaceDown){e.preventDefault();uvPanDrag={pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,panX:uvPanX,panY:uvPanY};uvCanvas.setPointerCapture(e.pointerId);uvCanvas.style.cursor="grabbing";return}
 const r=uvCanvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
 let index=selected,rect=getImageRect(selected),mode=null,corner=null;
 if(rect&&x>=rect.x-7&&x<=rect.x+rect.w+7&&y>=rect.y-7&&y<=rect.y+rect.h+7){
  const corners={tl:[rect.x,rect.y],tr:[rect.x+rect.w,rect.y],bl:[rect.x,rect.y+rect.h],br:[rect.x+rect.w,rect.y+rect.h]};
  for(const [name,[cx,cy]] of Object.entries(corners)){if(Math.hypot(x-cx,y-cy)<=10){mode="resize";corner=name;break}}
  if(!mode&&x>=rect.x&&x<=rect.x+rect.w&&y>=rect.y&&y<=rect.y+rect.h)mode="move";
 }
 if(!mode){index=hit(e.clientX,e.clientY);selected=index;rect=getImageRect(index);if(rect){mode="move"}}
 invalidateUVCache();uvSelection.textContent=selected>=0?"Isla UV "+(selected+1)+(assigned.has(selected)?" · Diseño seleccionado":" · Vacía"):"Selecciona una isla UV";
 if(mode&&rect&&assigned.has(selected)){uvDrag={pointerId:e.pointerId,mode,corner,startX:x,startY:y,lastX:x,lastY:y,rect,item:assigned.get(selected)};uvCanvas.setPointerCapture(e.pointerId);uvCanvas.style.cursor=mode==="move"?"move":"nwse-resize"}
 drawUV();
});
uvCanvas.addEventListener("pointermove",e=>{
 if(uvPanDrag){uvPanX=uvPanDrag.panX+(e.clientX-uvPanDrag.startX);uvPanY=uvPanDrag.panY+(e.clientY-uvPanDrag.startY);scheduleUVDraw();return}
 if(!uvDrag){const r=uvCanvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,rect=getImageRect(selected);if(rect&&x>=rect.x-8&&x<=rect.x+rect.w+8&&y>=rect.y-8&&y<=rect.y+rect.h+8)uvCanvas.style.cursor="move";else uvCanvas.style.cursor="crosshair";return}
 const r=uvCanvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,dx=x-uvDrag.lastX,dy=y-uvDrag.lastY;
 if(uvDrag.mode==="move"){uvDrag.item.offsetX+=dx/(uvViewZoom*uvDrag.rect.baseW);uvDrag.item.offsetY+=dy/(uvViewZoom*uvDrag.rect.baseH)}
 else resizeUVImage(uvDrag.item,uvDrag.rect,x-uvDrag.startX,y-uvDrag.startY,uvDrag.corner,e.shiftKey);
 uvDrag.lastX=x;uvDrag.lastY=y;scheduleUVDraw();
});
function finishUVDrag(e){
 if(uvPanDrag){if(e&&uvCanvas.hasPointerCapture(e.pointerId))uvCanvas.releasePointerCapture(e.pointerId);uvPanDrag=null;uvCanvas.style.cursor="crosshair";return}
 if(!uvDrag)return;if(e&&uvCanvas.hasPointerCapture(e.pointerId))uvCanvas.releasePointerCapture(e.pointerId);uvDrag=null;invalidateUVCache();uvCanvas.style.cursor="crosshair";applyAtlas();setProjectDirty(true);controls.update();renderer.render(scene,camera)
}
uvCanvas.addEventListener("pointerup",finishUVDrag);uvCanvas.addEventListener("pointercancel",finishUVDrag);
uvCanvas.addEventListener("wheel",e=>{
 e.preventDefault();const before=toUVBase(e.clientX,e.clientY),factor=e.deltaY<0?1.12:1/1.12;
 uvViewZoom=Math.max(.35,Math.min(5,uvViewZoom*factor));
 const r=uvCanvas.getBoundingClientRect(),cx=r.width/2,cy=r.height/2;
 uvPanX=e.clientX-r.left-cx-(before.x-cx)*uvViewZoom;uvPanY=e.clientY-r.top-cy-(before.y-cy)*uvViewZoom;scheduleUVDraw();
},{passive:false});
window.addEventListener("keydown",e=>{if(e.code==="Space"&&!e.repeat){uvSpaceDown=true;if(document.activeElement===document.body)e.preventDefault()}});
window.addEventListener("keyup",e=>{if(e.code==="Space")uvSpaceDown=false});
window.addEventListener("blur",()=>{uvSpaceDown=false;if(uvPanDrag){uvPanDrag=null;uvCanvas.style.cursor="crosshair"}});
uvCanvas.addEventListener("contextmenu",e=>e.preventDefault());
uvCanvas.addEventListener("dragover",e=>e.preventDefault());uvCanvas.addEventListener("drop",e=>{e.preventDefault();const i=hit(e.clientX,e.clientY),item=designs[Number(e.dataTransfer.getData("text/plain"))];assign(i,item)});
new ResizeObserver(drawUV).observe(uvWrap);
