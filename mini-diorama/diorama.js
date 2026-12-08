// Diorama — Interactive 3D Floating Miniature Farm Island (Three.js)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const mount = document.getElementById('canvas-mount');
const subtitleEl = document.getElementById('diorama-subtitle');

// --- Renderer ---
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
mount.appendChild(renderer.domElement);

// --- Scene & Camera ---
const scene = new THREE.Scene();
scene.background = new THREE.Color('#8bc6ea');
scene.fog = new THREE.FogExp2('#8bc6ea', 0.014);

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 160);
camera.position.set(14.5, 11.2, 15.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 8.5;
controls.maxDistance = 30;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minPolarAngle = 0.22;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.65;
controls.target.set(0, 0.6, 0);

// --- Lights ---
const hemiLight = new THREE.HemisphereLight('#dff3ff', '#6a8e58', 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#fff5dd', 2.2);
sunLight.position.set(12, 18, 10);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 48;
const d = 10.5;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// --- Shared Materials (dynamically updated on Season / Time switch!) ---
const matGrass = new THREE.MeshStandardMaterial({ color: '#78be5a', roughness: 0.88, flatShading: true });
const matDirt  = new THREE.MeshStandardMaterial({ color: '#8a5d3b', roughness: 0.94, flatShading: true });
const matRock  = new THREE.MeshStandardMaterial({ color: '#616670', roughness: 0.92, flatShading: true });
const matSoil  = new THREE.MeshStandardMaterial({ color: '#5c3d28', roughness: 0.96, flatShading: true });
const matWood  = new THREE.MeshStandardMaterial({ color: '#7b5234', roughness: 0.86, flatShading: true });
const matFence = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.78 });
const matWall  = new THREE.MeshStandardMaterial({ color: '#faf2e1', roughness: 0.85 });
const matRoof  = new THREE.MeshStandardMaterial({ color: '#c8523e', roughness: 0.76, flatShading: true });
const matWater = new THREE.MeshStandardMaterial({
  color: '#46c4df', roughness: 0.14, metalness: 0.12, transparent: true, opacity: 0.84
});
const matWindow = new THREE.MeshStandardMaterial({
  color: '#34536b', emissive: '#ffaa2b', emissiveIntensity: 0.0, roughness: 0.22
});
const matLampBulb = new THREE.MeshStandardMaterial({
  color: '#fff2c4', emissive: '#ffcc66', emissiveIntensity: 0.15
});

const treeLeafMats = [
  new THREE.MeshStandardMaterial({ color: '#4ea24d', roughness: 0.85, flatShading: true }),
  new THREE.MeshStandardMaterial({ color: '#3b8244', roughness: 0.85, flatShading: true }),
  new THREE.MeshStandardMaterial({ color: '#7ac256', roughness: 0.85, flatShading: true })
];

// --- Floating Diorama Root Group ---
const island = new THREE.Group();
scene.add(island);

function addShadow(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// 1. Cutaway Floating Island Base (grass cap + clay mid + tapered stone underside)
const grassTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 10.6), matGrass));
grassTop.position.set(0, -0.05, 0);
island.add(grassTop);

const dirtMid = addShadow(new THREE.Mesh(new THREE.BoxGeometry(10.1, 1.05, 10.1), matDirt));
dirtMid.position.set(0, -0.82, 0);
island.add(dirtMid);

const rockUnder = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(6.65, 1.85, 2.5, 4), matRock));
rockUnder.rotation.y = Math.PI / 4;
rockUnder.position.set(0, -2.55, 0);
island.add(rockUnder);

// Decorative cutaway floating rocks underneath
[[-3.2, -2.5, 2.4, 0.52], [3.1, -2.8, -2.1, 0.44], [-1.5, -3.7, -2.2, 0.36], [1.4, -3.9, 1.9, 0.30]].forEach(([x, y, z, r]) => {
  const pebble = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), matRock));
  pebble.position.set(x, y, z);
  island.add(pebble);
});

// 2. Shimmering Pond + Arched Wooden Bridge + Cascading Waterfall off Island Edge!
const pondMesh = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.14, 3.92), matWater);
pondMesh.position.set(3.45, 0.20, 3.36);
pondMesh.receiveShadow = true;
island.add(pondMesh);

// Waterfall lip connecting pond smoothly over the +Z cliff edge
const waterfallLip = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.28), matWater);
waterfallLip.position.set(3.55, 0.18, 5.26);
island.add(waterfallLip);

// Waterfall sheet pouring off the +Z edge of the island
const waterfallMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.6, 0.16), matWater);
waterfallMesh.position.set(3.55, -1.62, 5.34);
island.add(waterfallMesh);

// Animated waterfall droplets & mist bubbles
const waterfallDrops = [];
const dropGeo = new THREE.SphereGeometry(0.11, 7, 7);
const matFoam = new THREE.MeshStandardMaterial({ color: '#e6fbff', roughness: 0.4, transparent: true, opacity: 0.82 });
for (let i = 0; i < 18; i++) {
  const drop = new THREE.Mesh(dropGeo, matFoam);
  drop.position.set(3.55 + (Math.random() - 0.5) * 1.3, 0.1 - Math.random() * 3.5, 5.42 + Math.random() * 0.22);
  island.add(drop);
  waterfallDrops.push({ mesh: drop, speed: 1.7 + Math.random() * 1.4 });
}

// Cute wooden footbridge over the pond
const bridgeGroup = new THREE.Group();
bridgeGroup.position.set(3.3, 0.34, 2.4);
for (let i = -3; i <= 3; i++) {
  const plank = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.3), matWood));
  plank.position.set(i * 0.38, Math.cos((i / 3) * 0.9) * 0.22, 0);
  plank.rotation.z = -i * 0.06;
  bridgeGroup.add(plank);
}
island.add(bridgeGroup);

// 3. Cozy 3D Red-Roof Timber Cottage + Porch + Chimney + Warm PointLight
const cottage = new THREE.Group();
cottage.position.set(-1.9, 0.22, -2.0);
cottage.rotation.y = 0.24;

const houseBody = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 2.5), matWall));
houseBody.position.y = 1.0;
cottage.add(houseBody);

// Timber corner posts
[[-1.6, -1.25], [1.6, -1.25], [-1.6, 1.25], [1.6, 1.25]].forEach(([bx, bz]) => {
  const beam = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.04, 0.16), matWood));
  beam.position.set(bx, 1.0, bz);
  cottage.add(beam);
});

// Pitched Terracotta A-Frame Roof (exact ExtrudeGeometry gable + matched angled slabs + ridge cap)
const gableShape = new THREE.Shape();
gableShape.moveTo(-1.25, 0);
gableShape.lineTo(1.25, 0);
gableShape.lineTo(0, 1.05);
gableShape.closePath();

const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 3.18, bevelEnabled: false });
gableGeo.translate(0, 0, -1.59);
gableGeo.rotateY(Math.PI / 2);
const gable = addShadow(new THREE.Mesh(gableGeo, matWall));
gable.position.set(0, 2.0, 0);
cottage.add(gable);

const roofAngle = Math.atan2(1.05, 1.25); // ~0.6987 rad
const roofL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.58, 0.16, 1.98), matRoof));
roofL.position.set(0, 2.50, -0.78);
roofL.rotation.x = -roofAngle;
cottage.add(roofL);

const roofR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.58, 0.16, 1.98), matRoof));
roofR.position.set(0, 2.50, 0.78);
roofR.rotation.x = roofAngle;
cottage.add(roofR);

const roofRidge = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.16, 0.20), matRoof));
roofRidge.position.set(0, 3.12, 0);
cottage.add(roofRidge);

// Brick Chimney
const chimney = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, 0.45), matRoof));
chimney.position.set(0.95, 3.02, -0.55);
cottage.add(chimney);

// Oak Door & Porch Step
const door = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.1, 0.12), matWood));
door.position.set(0, 0.55, 1.26);
cottage.add(door);

const porchStep = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 0.65), matRock));
porchStep.position.set(0, 0.08, 1.55);
cottage.add(porchStep);

// Glowing Windows with Timber Frames (front & sides)
[[-0.95, 1.05, 1.26, 0], [0.95, 1.05, 1.26, 0], [1.61, 1.05, 0, Math.PI / 2], [-1.61, 1.05, 0, Math.PI / 2]].forEach(([wx, wy, wz, ry]) => {
  const wg = new THREE.Group();
  wg.position.set(wx, wy, wz);
  wg.rotation.y = ry;
  const frame = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 0.06), matWood));
  wg.add(frame);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.50, 0.10), matWindow);
  wg.add(win);
  cottage.add(wg);
});

// Warm cottage porch light (lights up at dusk/night)
const cottageLight = new THREE.PointLight('#ffbb55', 0.0, 9.5, 1.5);
cottageLight.position.set(0, 1.3, 2.2);
cottage.add(cottageLight);

island.add(cottage);

// Rising 3D Chimney Smoke Puffs
const smokePuffs = [];
const smokeGeo = new THREE.DodecahedronGeometry(0.22, 1);
const smokeMat = new THREE.MeshStandardMaterial({ color: '#f0f4fa', roughness: 1, transparent: true, opacity: 0.65 });
for (let i = 0; i < 9; i++) {
  const puff = new THREE.Mesh(smokeGeo, smokeMat.clone());
  puff.position.set(-1.1, 3.6 + i * 0.42, -2.55);
  island.add(puff);
  smokePuffs.push({ mesh: puff, life: i / 9 });
}

// 4. Spinning 3D Wooden Windmill!
const windmill = new THREE.Group();
windmill.position.set(2.8, 0.22, -2.3);
windmill.rotation.y = -0.35;

const wmBase = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.05, 1.1, 8), matRock));
wmBase.position.y = 0.55;
windmill.add(wmBase);

const wmTower = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.82, 2.5, 8), matWall));
wmTower.position.y = 2.35;
windmill.add(wmTower);

const wmCap = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.05, 8), matRoof));
wmCap.position.y = 4.1;
windmill.add(wmCap);

const wmWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.1), matWindow);
wmWin.position.set(0, 2.1, 0.7);
windmill.add(wmWin);

// Rotating 4-sail rotor hub
const rotor = new THREE.Group();
rotor.position.set(0, 3.35, 0.66);
const hub = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.25, 10), matWood));
hub.rotation.x = Math.PI / 2;
rotor.add(hub);

const sailMat = new THREE.MeshStandardMaterial({ color: '#fff8ea', roughness: 0.82 });
for (let i = 0; i < 4; i++) {
  const arm = new THREE.Group();
  arm.rotation.z = (i * Math.PI) / 2;
  const spar = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 0.08), matWood));
  spar.position.y = 1.05;
  arm.add(spar);
  const cloth = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.55, 0.03), sailMat));
  cloth.position.set(0.24, 1.25, 0.02);
  arm.add(cloth);
  rotor.add(arm);
}
windmill.add(rotor);
island.add(windmill);

// 5. Plowed 3D Garden Patch (Wheat, Orange Pumpkins & Sunflowers)
const matWheat = new THREE.MeshStandardMaterial({ color: '#ebbf49', roughness: 0.85, flatShading: true });
const matPumpkin = new THREE.MeshStandardMaterial({ color: '#ee7b24', roughness: 0.72, flatShading: true });
for (let r = 0; r < 3; r++) {
  const bed = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.62), matSoil));
  bed.position.set(-2.6, 0.28, 1.7 + r * 0.95);
  island.add(bed);

  for (let c = 0; c < 6; c++) {
    const cx = -3.95 + c * 0.54;
    const cz = 1.7 + r * 0.95;
    if (r === 2 && c % 2 === 0) {
      const pump = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), matPumpkin));
      pump.scale.set(1.15, 0.78, 1.15);
      pump.position.set(cx, 0.50, cz);
      island.add(pump);
    } else {
      const stalk = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 5), matWheat));
      stalk.position.set(cx, 0.64, cz);
      island.add(stalk);
    }
  }
}

// 6. White Wooden Fence & Glowing Miniature Streetlamp
function addFenceRow(x1, z1, x2, z2, count) {
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const post = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.52, 0.10), matFence));
    post.position.set(x1 + (x2 - x1) * t, 0.46, z1 + (z2 - z1) * t);
    island.add(post);
  }
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(x2 - x1, z2 - z1);
  [0.56, 0.38].forEach((ry) => {
    const rail = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, len), matFence));
    rail.position.set((x1 + x2) * 0.5, ry, (z1 + z2) * 0.5);
    rail.rotation.y = ang;
    island.add(rail);
  });
}
addFenceRow(-4.7, 0.7, -0.7, 0.7, 7);
addFenceRow(-4.7, 0.7, -4.7, 4.4, 6);
addFenceRow(-4.7, 4.4, -0.7, 4.4, 7);

// Cozy Miniature Streetlamp near Cottage Path
const lampGroup = new THREE.Group();
lampGroup.position.set(0.45, 0.22, 0.45);
const lampPole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.65, 6), matWood));
lampPole.position.y = 0.82;
lampGroup.add(lampPole);
const lampTop = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), matLampBulb);
lampTop.position.set(0, 1.72, 0);
lampGroup.add(lampTop);
const streetLight = new THREE.PointLight('#ffcc66', 0.0, 8.5, 1.6);
streetLight.position.set(0, 1.72, 0);
lampGroup.add(streetLight);
island.add(lampGroup);

// 7. Stylized Low-Poly Oak & Pine Trees
function addTree(x, z, scale, type = 'oak', matIdx = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0.22, z);
  const trunk = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.20 * scale, 1.15 * scale, 6), matWood));
  trunk.position.y = 0.55 * scale;
  g.add(trunk);

  const lMat = treeLeafMats[matIdx % treeLeafMats.length];
  if (type === 'pine') {
    for (let i = 0; i < 3; i++) {
      const cone = addShadow(new THREE.Mesh(new THREE.ConeGeometry((0.92 - i * 0.22) * scale, 1.05 * scale, 7), lMat));
      cone.position.y = (1.25 + i * 0.56) * scale;
      g.add(cone);
    }
  } else {
    [[0, 1.65, 0, 0.85], [-0.48, 1.4, 0.22, 0.58], [0.46, 1.42, -0.2, 0.56], [0.1, 1.48, 0.45, 0.52]].forEach(([ox, oy, oz, r]) => {
      const puff = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), lMat));
      puff.position.set(ox * scale, oy * scale, oz * scale);
      g.add(puff);
    });
  }
  island.add(g);
}

addTree(-4.1, -3.5, 1.15, 'oak', 0);
addTree(-3.8, -1.2, 0.82, 'pine', 1);
addTree(0.6, -3.7, 1.05, 'pine', 1);
addTree(4.2, -3.8, 0.92, 'oak', 2);
addTree(4.3, -0.5, 0.78, 'oak', 0);

// 8. Adorable Animated 3D Sheep (Clickable!) & Pond Ducks
const matWool = new THREE.MeshStandardMaterial({ color: '#fffdf7', roughness: 0.92 });
const matDark = new THREE.MeshStandardMaterial({ color: '#383430', roughness: 0.8 });
const sheepList = [];
const clickableMeshes = [];

function createSheep(x, z, rotY) {
  const g = new THREE.Group();
  g.position.set(x, 0.22, z);
  g.rotation.y = rotY;

  const body = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), matWool));
  body.scale.set(1.15, 0.95, 1.35);
  body.position.y = 0.42;
  g.add(body);

  const head = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.26), matDark));
  head.position.set(0, 0.48, 0.42);
  g.add(head);

  [[-0.14, 0.2], [0.14, 0.2], [-0.14, -0.2], [0.14, -0.2]].forEach(([lx, lz]) => {
    const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.28, 5), matDark));
    leg.position.set(lx, 0.14, lz);
    g.add(leg);
  });

  const data = { group: g, dir: rotY, timer: 1.5 + Math.random() * 3, walk: true, hop: 0, hopV: 0 };
  body.userData.sheep = data;
  head.userData.sheep = data;
  clickableMeshes.push(body, head);

  island.add(g);
  sheepList.push(data);
}

createSheep(0.2, 2.2, 0.6);
createSheep(1.1, 3.3, -1.2);
createSheep(-0.2, 3.6, 2.1);
createSheep(1.4, 1.2, 0.2);

// Pond Ducks
const matDuck = new THREE.MeshStandardMaterial({ color: '#ffdf6b', roughness: 0.6 });
const matBeak = new THREE.MeshStandardMaterial({ color: '#ff8a2b', roughness: 0.6 });
const ducks = [];
for (let i = 0; i < 2; i++) {
  const dg = new THREE.Group();
  const db = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 7), matDuck));
  db.scale.set(0.95, 0.8, 1.25);
  dg.add(db);
  const dh = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 7), matDuck));
  dh.position.set(0, 0.11, 0.12);
  dg.add(dh);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 5), matBeak);
  bk.rotation.x = Math.PI / 2;
  bk.position.set(0, 0.10, 0.23);
  dg.add(bk);
  island.add(dg);
  ducks.push({ group: dg, angle: i * Math.PI, radius: 0.72 + i * 0.22, speed: 0.55 + i * 0.18 });
}

// 9. Floating 3D Cotton Clouds orbiting lazily above the diorama
const matCloud = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true });
const clouds = [];
for (let i = 0; i < 4; i++) {
  const cg = new THREE.Group();
  [[0, 0, 0, 0.72], [-0.58, -0.08, 0.1, 0.52], [0.58, -0.06, -0.08, 0.56], [0.15, 0.16, 0.25, 0.48]].forEach(([cx, cy, cz, r]) => {
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), matCloud);
    p.position.set(cx, cy, cz);
    cg.add(p);
  });
  const ang = (i / 4) * Math.PI * 2;
  const dist = 7.8 + (i % 2) * 1.6;
  cg.position.set(Math.cos(ang) * dist, 5.9 + (i % 2) * 0.85, Math.sin(ang) * dist);
  cg.scale.set(1.05, 0.72, 1.05);
  scene.add(cg);
  clouds.push({ group: cg, angle: ang, dist, y: cg.position.y, speed: 0.06 + i * 0.015 });
}

// 10. Night Fireflies & Winter 3D Snowflakes
const fireflyGeo = new THREE.BufferGeometry();
const ffCount = 34;
const ffPos = new Float32Array(ffCount * 3);
const ffSeeds = [];
for (let i = 0; i < ffCount; i++) {
  ffPos[i * 3] = (Math.random() - 0.5) * 9.5;
  ffPos[i * 3 + 1] = 0.6 + Math.random() * 2.8;
  ffPos[i * 3 + 2] = (Math.random() - 0.5) * 9.5;
  ffSeeds.push(Math.random() * Math.PI * 2);
}
fireflyGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
const fireflyMat = new THREE.PointsMaterial({ color: '#f2ff82', size: 0.22, transparent: true, opacity: 0.0 });
const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
island.add(fireflies);

const snowGeo = new THREE.BufferGeometry();
const snowCount = 160;
const snowPos = new Float32Array(snowCount * 3);
for (let i = 0; i < snowCount; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 18;
  snowPos[i * 3 + 1] = -2 + Math.random() * 12;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 18;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({ color: '#ffffff', size: 0.14, transparent: true, opacity: 0.0 });
const snowPoints = new THREE.Points(snowGeo, snowMat);
scene.add(snowPoints);

// --- Season & Time-of-Day Presets ---
let currentSeason = 'summer';
let currentTime = 'day';

const SEASONS = {
  summer: { label: '盛夏', grass: '#78be5a', leaves: ['#4ea24d', '#3b8244', '#7ac256'], snow: 0.0 },
  autumn: { label: '秋楓', grass: '#c6984a', leaves: ['#e06d38', '#c4422f', '#eab242'], snow: 0.0 },
  winter: { label: '冬雪', grass: '#edf5fb', leaves: ['#c8dce8', '#52787e', '#e2eff8'], snow: 0.85 }
};

const TIMES = {
  dawn:  { label: '清晨', bg: '#e8a898', sunCol: '#ffd0a2', sunInt: 1.8, sunPos: [-14, 7, 10],  hemiSky: '#ffd9cc', hemiGnd: '#6b6268', hemiInt: 0.85, lamp: 0.4, ff: 0.25 },
  day:   { label: '晴日', bg: '#8bc6ea', sunCol: '#fff5dd', sunInt: 2.3, sunPos: [12, 18, 10],  hemiSky: '#dff3ff', hemiGnd: '#6a8e58', hemiInt: 0.95, lamp: 0.0, ff: 0.0 },
  dusk:  { label: '黃昏', bg: '#684e7c', sunCol: '#ff9052', sunInt: 1.9, sunPos: [16, 5.5, -6], hemiSky: '#ffaa82', hemiGnd: '#483b56', hemiInt: 0.72, lamp: 1.4, ff: 0.65 },
  night: { label: '靜夜', bg: '#101b36', sunCol: '#7ca2e8', sunInt: 0.65, sunPos: [-10, 14, -8], hemiSky: '#3b5692', hemiGnd: '#182438', hemiInt: 0.45, lamp: 2.4, ff: 0.95 }
};

function applyAtmosphere() {
  const s = SEASONS[currentSeason];
  const t = TIMES[currentTime];

  matGrass.color.set(s.grass);
  s.leaves.forEach((col, i) => treeLeafMats[i].color.set(col));
  snowMat.opacity = s.snow;

  scene.background.set(t.bg);
  scene.fog.color.set(t.bg);
  sunLight.color.set(t.sunCol);
  sunLight.intensity = t.sunInt;
  sunLight.position.set(...t.sunPos);
  hemiLight.color.set(t.hemiSky);
  hemiLight.groundColor.set(t.hemiGnd);
  hemiLight.intensity = t.hemiInt;

  matWindow.emissiveIntensity = t.lamp > 0.2 ? 2.6 : 0.0;
  matLampBulb.emissiveIntensity = t.lamp > 0.2 ? 2.4 : 0.15;
  cottageLight.intensity = t.lamp * 1.8;
  streetLight.intensity = t.lamp * 2.2;
  fireflyMat.opacity = t.ff;

  subtitleEl.textContent = `${t.label}${s.label} · 浮空 3D 微縮小農場`;
}
applyAtmosphere();

// --- Raycaster for clicking 3D Sheep! ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = null;

renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downPos || Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickableMeshes);
  if (hits.length > 0 && hits[0].object.userData.sheep) {
    hits[0].object.userData.sheep.hopV = 4.6;
  }
});

// --- UI Bindings ---
const seasonBtns = document.querySelectorAll('.pill-btn[data-season]');
const timeBtns = document.querySelectorAll('.pill-btn[data-time]');
const btnSpin = document.getElementById('btn-spin');
const btnZen = document.getElementById('btn-zen');
const btnZenRestore = document.getElementById('btn-zen-restore');

seasonBtns.forEach((b) => b.addEventListener('click', () => {
  currentSeason = b.dataset.season;
  seasonBtns.forEach((x) => x.classList.toggle('active', x === b));
  applyAtmosphere();
}));

timeBtns.forEach((b) => b.addEventListener('click', () => {
  currentTime = b.dataset.time;
  timeBtns.forEach((x) => x.classList.toggle('active', x === b));
  applyAtmosphere();
}));

function toggleSpin() {
  controls.autoRotate = !controls.autoRotate;
  btnSpin.classList.toggle('active', controls.autoRotate);
  btnSpin.setAttribute('aria-pressed', String(controls.autoRotate));
}

let zenMode = false;
function toggleZen() {
  zenMode = !zenMode;
  document.body.classList.toggle('zen-mode', zenMode);
  btnZenRestore.classList.toggle('hidden', !zenMode);
}

btnSpin.addEventListener('click', toggleSpin);
btnZen.addEventListener('click', toggleZen);
btnZenRestore.addEventListener('click', toggleZen);

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'r') toggleSpin();
  else if (k === 'h') toggleZen();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Animation Loop ---
const clock = new THREE.Clock();

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // Gentle floating diorama bobbing
  island.position.y = Math.sin(t * 0.85) * 0.16;

  // Spin 3D windmill rotor
  rotor.rotation.z -= 0.95 * dt;

  // Waterfall falling mist drops
  for (let i = 0; i < waterfallDrops.length; i++) {
    const wd = waterfallDrops[i];
    wd.mesh.position.y -= wd.speed * dt;
    if (wd.mesh.position.y < -3.6) wd.mesh.position.y = -0.1;
  }

  // Chimney smoke rising
  for (let i = 0; i < smokePuffs.length; i++) {
    const sp = smokePuffs[i];
    sp.life = (sp.life + dt * 0.24) % 1;
    sp.mesh.position.set(
      -1.1 + sp.life * 0.9 + Math.sin(t * 2 + i) * 0.12,
      3.85 + sp.life * 2.4,
      -2.75 - sp.life * 0.4
    );
    const sc = 0.55 + sp.life * 1.4;
    sp.mesh.scale.setScalar(sc);
    sp.mesh.material.opacity = Math.sin(sp.life * Math.PI) * 0.55;
  }

  // Autonomous wandering 3D sheep
  const isNight = currentTime === 'night';
  for (let i = 0; i < sheepList.length; i++) {
    const s = sheepList[i];
    if (s.hop > 0 || s.hopV > 0) {
      s.hop += s.hopV * dt;
      s.hopV -= 14 * dt;
      if (s.hop < 0) { s.hop = 0; s.hopV = 0; }
    }
    s.timer -= dt;
    if (s.timer <= 0) {
      s.walk = !isNight && Math.random() < 0.6;
      s.timer = 1.8 + Math.random() * 3.5;
      s.dir += (Math.random() - 0.5) * 2.2;
    }
    if (s.walk && !isNight) {
      const nx = s.group.position.x + Math.sin(s.dir) * 0.45 * dt;
      const nz = s.group.position.z + Math.cos(s.dir) * 0.45 * dt;
      if (nx > -0.3 && nx < 1.5 && nz > 0.8 && nz < 4.2) {
        s.group.position.x = nx;
        s.group.position.z = nz;
      } else {
        s.dir += Math.PI * 0.85;
      }
      s.group.rotation.y = s.dir;
    }
    s.group.position.y = 0.22 + s.hop + (s.walk && !isNight ? Math.abs(Math.sin(t * 7 + i)) * 0.04 : 0);
  }

  // Pond ducks paddling in circles
  for (let i = 0; i < ducks.length; i++) {
    const dk = ducks[i];
    dk.angle += dk.speed * dt;
    dk.group.position.set(
      3.45 + Math.cos(dk.angle) * dk.radius,
      0.30,
      3.4 + Math.sin(dk.angle) * dk.radius
    );
    dk.group.rotation.y = -dk.angle;
  }

  // Orbiting 3D cotton clouds
  for (let i = 0; i < clouds.length; i++) {
    const cl = clouds[i];
    cl.angle += cl.speed * dt;
    cl.group.position.x = Math.cos(cl.angle) * cl.dist;
    cl.group.position.z = Math.sin(cl.angle) * cl.dist;
    cl.group.position.y = cl.y + Math.sin(t * 0.7 + i) * 0.18;
  }

  // Fireflies gentle drift
  if (fireflyMat.opacity > 0.02) {
    const pos = fireflyGeo.attributes.position;
    for (let i = 0; i < ffCount; i++) {
      const y = pos.getY(i) + Math.sin(t * 1.8 + ffSeeds[i]) * 0.004;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  // Winter falling snowflakes
  if (snowMat.opacity > 0.02) {
    const pos = snowGeo.attributes.position;
    for (let i = 0; i < snowCount; i++) {
      let y = pos.getY(i) - 1.35 * dt;
      let x = pos.getX(i) + Math.sin(t + i) * 0.25 * dt;
      if (y < -3) y = 9.5;
      pos.setXYZ(i, x, y, pos.getZ(i));
    }
    pos.needsUpdate = true;
  }

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();
