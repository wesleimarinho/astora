import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const DIR8_KEYS = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw'];
const DIR8_MOVE = DIR8_KEYS.map((d) => `move_${d}`);
const DIR8_FLY = DIR8_KEYS.map((d) => `fly_${d}`);

const DIR8_ROT_Y = {
  s: 0,
  se: Math.PI / 4,
  e: Math.PI / 2,
  ne: (3 * Math.PI) / 4,
  n: Math.PI,
  nw: -(3 * Math.PI) / 4,
  w: -Math.PI / 2,
  sw: -Math.PI / 4
};

/**
 * Specifications for all 3D entities and their sprite sheet animations.
 */
export const ENTITY_SPECS = {
  player: {
    id: 'player',
    label: 'Prison Boy',
    frameSize: 96,
    fps: 8,
    orthoHalfSize: 1.55,
    animations: ['idle', 'walk_down', 'walk_up', 'walk_side', 'punch', 'slingshot']
  },
  rat: {
    id: 'rat',
    label: 'Sewer Rat',
    frameSize: 80,
    fps: 8,
    orthoHalfSize: 1.35,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  slime: {
    id: 'slime',
    label: 'Prison Mold Slime',
    frameSize: 80,
    fps: 7,
    orthoHalfSize: 1.3,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  skeleton: {
    id: 'skeleton',
    label: 'Bony Inmate',
    frameSize: 80,
    fps: 8,
    orthoHalfSize: 1.5,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  bat: {
    id: 'bat',
    label: 'Dungeon Bat',
    frameSize: 80,
    fps: 10,
    orthoHalfSize: 1.45,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  boss_fly: {
    id: 'boss_fly',
    label: 'Grotesque Fly Boss',
    frameSize: 144,
    fps: 10,
    orthoHalfSize: 2.25,
    animations: ['idle', 'fly', ...DIR8_FLY, 'spit', 'dash']
  },
  spider: {
    id: 'spider',
    label: 'Dungeon Spider',
    frameSize: 80,
    fps: 10,
    orthoHalfSize: 1.4,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  cultist: {
    id: 'cultist',
    label: 'Dark Cultist',
    frameSize: 80,
    fps: 8,
    orthoHalfSize: 1.45,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  warden: {
    id: 'warden',
    label: 'Iron Warden',
    frameSize: 80,
    fps: 8,
    orthoHalfSize: 1.5,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  gargoyle: {
    id: 'gargoyle',
    label: 'Stone Gargoyle',
    frameSize: 80,
    fps: 9,
    orthoHalfSize: 1.5,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  boss_caterpillar: {
    id: 'boss_caterpillar',
    label: 'Giant Caterpillar Boss',
    frameSize: 144,
    fps: 9,
    orthoHalfSize: 2.35,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack', 'dash']
  },
  boss_poop: {
    id: 'boss_poop',
    label: 'Giant Coiled Poop Boss',
    frameSize: 144,
    fps: 9,
    orthoHalfSize: 2.35,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack', 'dash']
  },
  baby_fly: {
    id: 'baby_fly',
    label: 'Baby Fly Summon',
    frameSize: 80,
    fps: 12,
    orthoHalfSize: 1.2,
    animations: ['idle', 'fly', ...DIR8_FLY, 'attack']
  },
  crazy_monkey: {
    id: 'crazy_monkey',
    label: 'Crazy Monkey',
    frameSize: 80,
    fps: 10,
    orthoHalfSize: 1.45,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  albino_caterpillar: {
    id: 'albino_caterpillar',
    label: 'Albino Caterpillar Summon',
    frameSize: 80,
    fps: 10,
    orthoHalfSize: 1.25,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  },
  golden_tamarin: {
    id: 'golden_tamarin',
    label: 'Golden Tamarin Summon',
    frameSize: 80,
    fps: 10,
    orthoHalfSize: 1.3,
    animations: ['idle', 'move', ...DIR8_MOVE, 'attack']
  }
};

// Shared 3-band toon gradient map for crisp hand-drawn cel shading.
let _toonGradient = null;
function getToonGradient() {
  if (_toonGradient) return _toonGradient;
  const data = new Uint8Array([
    105, 105, 105, 255,
    185, 185, 185, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  _toonGradient = tex;
  return _toonGradient;
}

const _outlineMaterial = new THREE.MeshBasicMaterial({
  color: 0x0b0a0d,
  side: THREE.BackSide
});

/**
 * Deterministic hash in [-1, 1] from quantized coordinates + seed.
 */
function seededJitter(x, y, z, salt, seed) {
  const qx = Math.round(x * 1000);
  const qy = Math.round(y * 1000);
  const qz = Math.round(z * 1000);
  let h = (qx * 73856093) ^ (qy * 19349663) ^ (qz * 83492791) ^ (salt * 2654435761) ^ (seed * 374761393);
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return ((h & 0xffff) / 32767.5) - 1.0;
}

/**
 * Applies deterministic vertex wobble so geometry looks hand-drawn ("traços mal desenhados")
 * while keeping shared/seam vertices welded together.
 */
function wobbleGeometry(geometry, wobble, seed = 17) {
  if (!wobble || wobble <= 0) return;
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dx = seededJitter(x, y, z, 1, seed) * wobble;
    const dy = seededJitter(x, y, z, 2, seed) * wobble;
    const dz = seededJitter(x, y, z, 3, seed) * wobble;
    pos.setXYZ(i, x + dx, y + dy, z + dz);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

/**
 * Creates an inverted-hull outline geometry by extruding along averaged vertex normals
 * so thin limbs, wings, and large heads all receive a consistent ink line thickness.
 */
function buildOutlineGeometry(sourceGeo, thickness) {
  const geo = sourceGeo.clone();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  if (!norm) geo.computeVertexNormals();

  // Average normals for vertices sharing the same position so seams don't split.
  const accum = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
    let entry = accum.get(key);
    if (!entry) {
      entry = [0, 0, 0];
      accum.set(key, entry);
    }
    entry[0] += norm.getX(i);
    entry[1] += norm.getY(i);
    entry[2] += norm.getZ(i);
  }

  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
    const avg = accum.get(key);
    let nx = avg[0];
    let ny = avg[1];
    let nz = avg[2];
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    pos.setXYZ(
      i,
      pos.getX(i) + nx * thickness,
      pos.getY(i) + ny * thickness,
      pos.getZ(i) + nz * thickness
    );
  }
  pos.needsUpdate = true;
  return geo;
}

/**
 * Adds a sketchy, cel-shaded mesh with a thick black inverted-hull outline to `parent`.
 */
export function addSketchyMesh(
  parent,
  geometry,
  color,
  outlineThickness = 0.06,
  wobble = 0.03,
  opts = {}
) {
  const {
    seed = 17,
    opacity = 1.0,
    transparent = opacity < 1.0,
    doubleSided = false,
    position = null,
    rotation = null,
    scale = null,
    emissive = 0x000000,
    emissiveIntensity = 0
  } = opts;

  wobbleGeometry(geometry, wobble, seed);

  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradient(),
    transparent,
    opacity,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    emissive,
    emissiveIntensity
  });

  const mesh = new THREE.Mesh(geometry, mat);
  if (position) mesh.position.set(position[0], position[1], position[2]);
  if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);

  if (outlineThickness > 0) {
    const outlineGeo = buildOutlineGeometry(geometry, outlineThickness);
    const outlineMesh = new THREE.Mesh(outlineGeo, _outlineMaterial);
    mesh.add(outlineMesh);
  }

  parent.add(mesh);
  return mesh;
}

function makePivot(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/**
 * Records initial transform of every joint in rig.joints so applyPose can reset cleanly.
 */
function snapshotJointDefaults(rig) {
  rig.defaults = {};
  for (const [name, obj] of Object.entries(rig.joints)) {
    rig.defaults[name] = {
      pos: obj.position.clone(),
      rot: obj.rotation.clone(),
      scale: obj.scale.clone(),
      visible: obj.visible
    };
  }
}

function resetRigToDefaults(rig) {
  for (const [name, obj] of Object.entries(rig.joints)) {
    const d = rig.defaults[name];
    obj.position.copy(d.pos);
    obj.rotation.copy(d.rot);
    obj.scale.copy(d.scale);
    obj.visible = d.visible;
  }
}

// ---------------------------------------------------------------------------
// 1. PLAYER (Prison Boy)
// ---------------------------------------------------------------------------
function buildPlayerRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0, 0);

  // Torso (striped orange & dark-gray prison jumpsuit)
  const torsoPivot = makePivot(bodyRoot, 0, 0.56, 0);
  addSketchyMesh(torsoPivot, new THREE.CylinderGeometry(0.28, 0.34, 0.52, 10), 0xe86b24, 0.055, 0.022, { seed: 101 });
  // Dark-gray prison stripes
  addSketchyMesh(torsoPivot, new THREE.CylinderGeometry(0.305, 0.32, 0.11, 10), 0x35373d, 0.03, 0.015, {
    seed: 102,
    position: [0, 0.11, 0]
  });
  addSketchyMesh(torsoPivot, new THREE.CylinderGeometry(0.325, 0.345, 0.11, 10), 0x35373d, 0.03, 0.015, {
    seed: 103,
    position: [0, -0.1, 0]
  });

  // Head (big round Isaac-like head)
  const headPivot = makePivot(torsoPivot, 0, 0.34, 0);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.56, 14, 12), 0xf4ccb4, 0.065, 0.028, {
    seed: 104,
    position: [0, 0.48, 0],
    scale: [1.06, 0.96, 1.0]
  });

  // Messy hair tuft on top
  addSketchyMesh(headPivot, new THREE.ConeGeometry(0.14, 0.24, 6), 0x2c2422, 0.04, 0.02, {
    seed: 105,
    position: [-0.08, 1.02, 0.04],
    rotation: [0.1, 0, 0.45]
  });
  addSketchyMesh(headPivot, new THREE.ConeGeometry(0.11, 0.2, 6), 0x2c2422, 0.04, 0.02, {
    seed: 106,
    position: [0.1, 1.0, -0.02],
    rotation: [-0.1, 0, -0.35]
  });

  // Stubby ears
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.11, 8, 8), 0xebc0a6, 0.045, 0.015, {
    seed: 107,
    position: [-0.57, 0.46, 0]
  });
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.11, 8, 8), 0xebc0a6, 0.045, 0.015, {
    seed: 108,
    position: [0.57, 0.46, 0]
  });

  // Wide black Isaac-like eyes with white glints
  for (const side of [-1, 1]) {
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.145, 10, 10), 0x111014, 0.02, 0.01, {
      seed: 110 + side,
      position: [side * 0.22, 0.5, 0.48],
      scale: [0.95, 1.15, 0.55]
    });
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.045, 6, 6), 0xffffff, 0, 0.004, {
      seed: 115 + side,
      position: [side * 0.22 - 0.04, 0.55, 0.55]
    });
  }

  // Sketchy frown
  addSketchyMesh(headPivot, new THREE.TorusGeometry(0.09, 0.022, 6, 10, Math.PI * 0.75), 0x2b1d1b, 0.01, 0.008, {
    seed: 120,
    position: [0, 0.27, 0.52],
    rotation: [0.15, 0, Math.PI * 0.12]
  });

  // Stubby Arms
  const leftArm = makePivot(torsoPivot, -0.35, 0.14, 0);
  addSketchyMesh(leftArm, new THREE.CapsuleGeometry(0.095, 0.22, 4, 8), 0xe86b24, 0.05, 0.016, {
    seed: 121,
    position: [0, -0.14, 0]
  });
  addSketchyMesh(leftArm, new THREE.SphereGeometry(0.1, 8, 8), 0xf4ccb4, 0.045, 0.012, {
    seed: 122,
    position: [0, -0.3, 0.02]
  });

  const rightArm = makePivot(torsoPivot, 0.35, 0.14, 0);
  addSketchyMesh(rightArm, new THREE.CapsuleGeometry(0.095, 0.22, 4, 8), 0xe86b24, 0.05, 0.016, {
    seed: 123,
    position: [0, -0.14, 0]
  });
  addSketchyMesh(rightArm, new THREE.SphereGeometry(0.1, 8, 8), 0xf4ccb4, 0.045, 0.012, {
    seed: 124,
    position: [0, -0.3, 0.02]
  });

  // Enlarged Punch Fist (visible only during `punch`)
  const punchFist = makePivot(rightArm, 0, -0.32, 0.06);
  addSketchyMesh(punchFist, new THREE.DodecahedronGeometry(0.24, 1), 0xf4ccb4, 0.06, 0.024, {
    seed: 125,
    scale: [1.1, 0.95, 1.15]
  });
  punchFist.visible = false;

  // Wooden Y-Slingshot (visible only during `slingshot`)
  const slingshotProp = makePivot(leftArm, 0, -0.3, 0.1);
  // Handle
  addSketchyMesh(slingshotProp, new THREE.CylinderGeometry(0.038, 0.045, 0.24, 6), 0x7c4b27, 0.035, 0.01, {
    seed: 126,
    position: [0, 0.04, 0]
  });
  // Left & Right Y forks
  addSketchyMesh(slingshotProp, new THREE.CylinderGeometry(0.032, 0.036, 0.22, 6), 0x7c4b27, 0.035, 0.01, {
    seed: 127,
    position: [-0.075, 0.22, 0],
    rotation: [0, 0, 0.42]
  });
  addSketchyMesh(slingshotProp, new THREE.CylinderGeometry(0.032, 0.036, 0.22, 6), 0x7c4b27, 0.035, 0.01, {
    seed: 128,
    position: [0.075, 0.22, 0],
    rotation: [0, 0, -0.42]
  });
  // Rubber band
  addSketchyMesh(slingshotProp, new THREE.CylinderGeometry(0.016, 0.016, 0.26, 6), 0xd44638, 0.02, 0.005, {
    seed: 129,
    position: [0, 0.3, -0.05],
    rotation: [0, 0, Math.PI / 2]
  });
  slingshotProp.visible = false;

  // Stubby Legs
  const leftLeg = makePivot(bodyRoot, -0.15, 0.32, 0);
  addSketchyMesh(leftLeg, new THREE.CapsuleGeometry(0.1, 0.16, 4, 8), 0x35373d, 0.05, 0.015, {
    seed: 130,
    position: [0, -0.13, 0]
  });
  addSketchyMesh(leftLeg, new THREE.BoxGeometry(0.18, 0.11, 0.24), 0x222024, 0.045, 0.012, {
    seed: 131,
    position: [0, -0.27, 0.04]
  });

  const rightLeg = makePivot(bodyRoot, 0.15, 0.32, 0);
  addSketchyMesh(rightLeg, new THREE.CapsuleGeometry(0.1, 0.16, 4, 8), 0x35373d, 0.05, 0.015, {
    seed: 132,
    position: [0, -0.13, 0]
  });
  addSketchyMesh(rightLeg, new THREE.BoxGeometry(0.18, 0.11, 0.24), 0x222024, 0.045, 0.012, {
    seed: 133,
    position: [0, -0.27, 0.04]
  });

  const rig = {
    id: 'player',
    root,
    joints: {
      bodyRoot,
      torsoPivot,
      headPivot,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      punchFist,
      slingshotProp
    }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 2. RAT (Sewer Rat - faces +X)
// ---------------------------------------------------------------------------
function buildRatRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.32, 0);

  // Hunched body
  const torso = makePivot(bodyRoot, -0.05, 0, 0);
  addSketchyMesh(torso, new THREE.SphereGeometry(0.36, 10, 10), 0x5c5358, 0.055, 0.025, {
    seed: 201,
    scale: [1.35, 0.9, 0.95]
  });
  // Scruffy lighter belly/back patch
  addSketchyMesh(torso, new THREE.SphereGeometry(0.24, 8, 8), 0x766c72, 0.04, 0.02, {
    seed: 202,
    position: [0.06, 0.14, 0],
    scale: [1.1, 0.7, 0.8]
  });

  // Head + twitching snout (+X)
  const headPivot = makePivot(torso, 0.42, 0.06, 0);
  addSketchyMesh(headPivot, new THREE.ConeGeometry(0.25, 0.5, 8), 0x62585e, 0.055, 0.02, {
    seed: 203,
    position: [0.16, 0, 0],
    rotation: [0, 0, -Math.PI / 2]
  });
  // Pink twitching nose tip
  const snout = makePivot(headPivot, 0.4, -0.02, 0);
  addSketchyMesh(snout, new THREE.SphereGeometry(0.08, 7, 7), 0xd97d8a, 0.035, 0.01, { seed: 204 });

  // Round ears
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.14, 8, 8), 0xd48e96, 0.045, 0.015, {
    seed: 205,
    position: [-0.04, 0.22, 0.16],
    scale: [0.45, 1.0, 0.95]
  });
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.14, 8, 8), 0xd48e96, 0.045, 0.015, {
    seed: 206,
    position: [-0.04, 0.22, -0.16],
    scale: [0.45, 1.0, 0.95]
  });

  // Beady red-black eyes
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.065, 6, 6), 0x16090b, 0.015, 0.005, {
    seed: 207,
    position: [0.14, 0.09, 0.14]
  });
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.065, 6, 6), 0x16090b, 0.015, 0.005, {
    seed: 208,
    position: [0.14, 0.09, -0.14]
  });
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.025, 5, 5), 0xff3b3b, 0, 0, {
    seed: 209,
    position: [0.18, 0.11, 0.16]
  });
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.025, 5, 5), 0xff3b3b, 0, 0, {
    seed: 210,
    position: [0.18, 0.11, -0.16]
  });

  // Crooked segmented tail (-X)
  const tail1 = makePivot(torso, -0.44, -0.04, 0);
  addSketchyMesh(tail1, new THREE.CylinderGeometry(0.045, 0.065, 0.34, 6), 0xc77d88, 0.035, 0.012, {
    seed: 211,
    position: [-0.14, 0.04, 0],
    rotation: [0, 0, 1.25]
  });
  const tail2 = makePivot(tail1, -0.28, 0.1, 0);
  addSketchyMesh(tail2, new THREE.CylinderGeometry(0.03, 0.045, 0.34, 6), 0xc77d88, 0.035, 0.012, {
    seed: 212,
    position: [-0.14, 0.08, 0.03],
    rotation: [0.2, 0, 1.05]
  });
  const tail3 = makePivot(tail2, -0.26, 0.16, 0.04);
  addSketchyMesh(tail3, new THREE.ConeGeometry(0.03, 0.28, 6), 0xc77d88, 0.03, 0.01, {
    seed: 213,
    position: [-0.12, 0.04, -0.02],
    rotation: [0, 0, 1.4]
  });

  // 4 Legs
  const legFL = makePivot(torso, 0.24, -0.14, 0.22);
  addSketchyMesh(legFL, new THREE.CapsuleGeometry(0.06, 0.14, 4, 6), 0x4c4449, 0.04, 0.01, {
    seed: 214,
    position: [0, -0.08, 0]
  });
  const legFR = makePivot(torso, 0.24, -0.14, -0.22);
  addSketchyMesh(legFR, new THREE.CapsuleGeometry(0.06, 0.14, 4, 6), 0x4c4449, 0.04, 0.01, {
    seed: 215,
    position: [0, -0.08, 0]
  });
  const legBL = makePivot(torso, -0.26, -0.12, 0.24);
  addSketchyMesh(legBL, new THREE.CapsuleGeometry(0.075, 0.16, 4, 6), 0x4c4449, 0.04, 0.01, {
    seed: 216,
    position: [0, -0.09, 0]
  });
  const legBR = makePivot(torso, -0.26, -0.12, -0.24);
  addSketchyMesh(legBR, new THREE.CapsuleGeometry(0.075, 0.16, 4, 6), 0x4c4449, 0.04, 0.01, {
    seed: 217,
    position: [0, -0.09, 0]
  });

  const rig = {
    id: 'rat',
    root,
    joints: {
      bodyRoot,
      torso,
      headPivot,
      snout,
      tail1,
      tail2,
      tail3,
      legFL,
      legFR,
      legBL,
      legBR
    }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 3. SLIME (Prison Mold Slime - faces +Z)
// ---------------------------------------------------------------------------
function buildSlimeRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0, 0);

  // Main lumpy blob
  const blob = makePivot(bodyRoot, 0, 0.42, 0);
  addSketchyMesh(blob, new THREE.DodecahedronGeometry(0.55, 1), 0x6ba844, 0.06, 0.055, {
    seed: 301,
    scale: [1.1, 0.82, 1.05]
  });
  // Top mold lump
  const topLump = makePivot(blob, -0.12, 0.36, -0.05);
  addSketchyMesh(topLump, new THREE.SphereGeometry(0.22, 8, 8), 0x82bf56, 0.045, 0.03, { seed: 302 });

  // Dripping blobs at base
  const drip1 = makePivot(bodyRoot, -0.45, 0.14, 0.25);
  addSketchyMesh(drip1, new THREE.SphereGeometry(0.16, 7, 7), 0x5c9638, 0.045, 0.02, {
    seed: 303,
    scale: [1.1, 0.65, 1.1]
  });
  const drip2 = makePivot(bodyRoot, 0.46, 0.12, 0.15);
  addSketchyMesh(drip2, new THREE.SphereGeometry(0.14, 7, 7), 0x5c9638, 0.045, 0.02, {
    seed: 304,
    scale: [1.15, 0.6, 1.0]
  });
  const drip3 = makePivot(bodyRoot, 0.1, 0.13, -0.46);
  addSketchyMesh(drip3, new THREE.SphereGeometry(0.15, 7, 7), 0x5c9638, 0.045, 0.02, {
    seed: 305,
    scale: [1.0, 0.62, 1.2]
  });

  // Asymmetrical sketchy eyes
  const eyeL = makePivot(blob, -0.2, 0.12, 0.49);
  addSketchyMesh(eyeL, new THREE.SphereGeometry(0.13, 8, 8), 0x161c12, 0.025, 0.012, { seed: 306 });
  addSketchyMesh(eyeL, new THREE.SphereGeometry(0.04, 6, 6), 0xdff59a, 0, 0, {
    seed: 307,
    position: [-0.03, 0.04, 0.1]
  });

  const eyeR = makePivot(blob, 0.21, 0.03, 0.49);
  addSketchyMesh(eyeR, new THREE.SphereGeometry(0.09, 8, 8), 0x161c12, 0.025, 0.012, { seed: 308 });
  addSketchyMesh(eyeR, new THREE.SphereGeometry(0.03, 6, 6), 0xdff59a, 0, 0, {
    seed: 309,
    position: [-0.02, 0.03, 0.07]
  });

  // Crooked mouth
  addSketchyMesh(blob, new THREE.TorusGeometry(0.14, 0.028, 6, 10, Math.PI * 0.8), 0x1c2b14, 0.015, 0.01, {
    seed: 310,
    position: [0.02, -0.14, 0.5],
    rotation: [0.2, 0, Math.PI * 1.08]
  });

  const rig = {
    id: 'slime',
    root,
    joints: {
      bodyRoot,
      blob,
      topLump,
      drip1,
      drip2,
      drip3,
      eyeL,
      eyeR
    }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 4. SKELETON (Bony Inmate - faces +Z)
// ---------------------------------------------------------------------------
function buildSkeletonRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0, 0);

  // Pelvis / tattered prison shorts
  const pelvis = makePivot(bodyRoot, 0, 0.5, 0);
  addSketchyMesh(pelvis, new THREE.CylinderGeometry(0.22, 0.25, 0.22, 8), 0xd66424, 0.05, 0.02, { seed: 401 });

  // Spine & Ribcage
  const torso = makePivot(pelvis, 0, 0.14, 0);
  addSketchyMesh(torso, new THREE.CylinderGeometry(0.055, 0.06, 0.42, 6), 0xd9d1be, 0.04, 0.012, {
    seed: 402,
    position: [0, 0.2, -0.04]
  });
  for (let i = 0; i < 3; i++) {
    addSketchyMesh(torso, new THREE.TorusGeometry(0.17 - i * 0.015, 0.032, 6, 10), 0xe6decb, 0.035, 0.014, {
      seed: 403 + i,
      position: [0, 0.14 + i * 0.11, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [1.15, 0.8, 1.0]
    });
  }

  // Cracked Skull
  const headPivot = makePivot(torso, 0, 0.45, 0);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.36, 12, 10), 0xe8e0cd, 0.06, 0.025, {
    seed: 410,
    position: [0, 0.32, 0],
    scale: [1.0, 1.05, 0.98]
  });
  // Jaw
  addSketchyMesh(headPivot, new THREE.BoxGeometry(0.28, 0.14, 0.26), 0xdcd3bf, 0.045, 0.015, {
    seed: 411,
    position: [0, 0.04, 0.1]
  });
  // Hollow eyes
  for (const side of [-1, 1]) {
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.095, 8, 8), 0x120f14, 0.02, 0.01, {
      seed: 412 + side,
      position: [side * 0.13, 0.31, 0.31],
      scale: [1, 1.15, 0.5]
    });
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.025, 5, 5), 0xffcc44, 0, 0, {
      seed: 416 + side,
      position: [side * 0.13, 0.31, 0.35]
    });
  }
  // Nose cavity + skull crack
  addSketchyMesh(headPivot, new THREE.ConeGeometry(0.045, 0.09, 4), 0x120f14, 0.01, 0.005, {
    seed: 420,
    position: [0, 0.19, 0.34]
  });
  addSketchyMesh(headPivot, new THREE.BoxGeometry(0.03, 0.22, 0.04), 0x18141a, 0, 0.008, {
    seed: 421,
    position: [0.14, 0.56, 0.22],
    rotation: [0.2, 0, -0.45]
  });

  // Bony Arms
  const leftArm = makePivot(torso, -0.25, 0.34, 0);
  addSketchyMesh(leftArm, new THREE.CylinderGeometry(0.04, 0.035, 0.42, 6), 0xe2dac7, 0.04, 0.012, {
    seed: 422,
    position: [0, -0.2, 0]
  });

  const rightArm = makePivot(torso, 0.25, 0.34, 0);
  addSketchyMesh(rightArm, new THREE.CylinderGeometry(0.04, 0.035, 0.42, 6), 0xe2dac7, 0.04, 0.012, {
    seed: 423,
    position: [0, -0.2, 0]
  });
  // Bone / Shiv weapon in right hand
  const weapon = makePivot(rightArm, 0, -0.4, 0.05);
  addSketchyMesh(weapon, new THREE.CylinderGeometry(0.035, 0.045, 0.32, 6), 0x8b6a4b, 0.035, 0.01, {
    seed: 424,
    position: [0, 0, 0.15],
    rotation: [Math.PI / 2, 0, 0]
  });
  addSketchyMesh(weapon, new THREE.ConeGeometry(0.055, 0.26, 5), 0xb8c0c8, 0.035, 0.012, {
    seed: 425,
    position: [0, 0, 0.4],
    rotation: [Math.PI / 2, 0, 0]
  });

  // Bony Legs
  const leftLeg = makePivot(pelvis, -0.13, -0.06, 0);
  addSketchyMesh(leftLeg, new THREE.CylinderGeometry(0.045, 0.04, 0.4, 6), 0xe2dac7, 0.04, 0.012, {
    seed: 426,
    position: [0, -0.2, 0]
  });
  const rightLeg = makePivot(pelvis, 0.13, -0.06, 0);
  addSketchyMesh(rightLeg, new THREE.CylinderGeometry(0.045, 0.04, 0.4, 6), 0xe2dac7, 0.04, 0.012, {
    seed: 427,
    position: [0, -0.2, 0]
  });

  const rig = {
    id: 'skeleton',
    root,
    joints: {
      bodyRoot,
      pelvis,
      torso,
      headPivot,
      leftArm,
      rightArm,
      weapon,
      leftLeg,
      rightLeg
    }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 5. BAT (Dungeon Bat - faces +Z)
// ---------------------------------------------------------------------------
function buildBatRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.72, 0);

  // Fuzzy body
  const torso = makePivot(bodyRoot, 0, 0, 0);
  addSketchyMesh(torso, new THREE.SphereGeometry(0.28, 10, 10), 0x3b2c44, 0.055, 0.022, {
    seed: 501,
    scale: [0.95, 1.15, 0.9]
  });

  // Pointed ears
  addSketchyMesh(torso, new THREE.ConeGeometry(0.11, 0.28, 5), 0x4b3856, 0.045, 0.015, {
    seed: 502,
    position: [-0.16, 0.34, 0.02],
    rotation: [0, 0, 0.28]
  });
  addSketchyMesh(torso, new THREE.ConeGeometry(0.11, 0.28, 5), 0x4b3856, 0.045, 0.015, {
    seed: 503,
    position: [0.16, 0.34, 0.02],
    rotation: [0, 0, -0.28]
  });

  // Glowing red/yellow sketchy eyes
  for (const side of [-1, 1]) {
    addSketchyMesh(torso, new THREE.SphereGeometry(0.075, 7, 7), 0xff3b2f, 0.02, 0.008, {
      seed: 504 + side,
      position: [side * 0.11, 0.08, 0.24],
      emissive: 0xff2200,
      emissiveIntensity: 0.4
    });
    addSketchyMesh(torso, new THREE.SphereGeometry(0.03, 5, 5), 0xffe44d, 0, 0, {
      seed: 508 + side,
      position: [side * 0.11, 0.08, 0.3]
    });
  }

  // Little white fangs
  addSketchyMesh(torso, new THREE.ConeGeometry(0.03, 0.09, 4), 0xf4f0e8, 0.015, 0.005, {
    seed: 510,
    position: [-0.06, -0.09, 0.26],
    rotation: [Math.PI, 0, 0]
  });
  addSketchyMesh(torso, new THREE.ConeGeometry(0.03, 0.09, 4), 0xf4f0e8, 0.015, 0.005, {
    seed: 511,
    position: [0.06, -0.09, 0.26],
    rotation: [Math.PI, 0, 0]
  });

  // Wide jagged wings
  const buildWing = (side) => {
    const wing = makePivot(torso, side * 0.22, 0.08, -0.02);
    // Main wing membrane
    addSketchyMesh(wing, new THREE.BoxGeometry(0.68, 0.36, 0.04), 0x2a1f32, 0.04, 0.022, {
      seed: 520 + side,
      position: [side * 0.34, 0.02, 0],
      rotation: [0, 0, side * 0.18]
    });
    // Jagged wing tips
    addSketchyMesh(wing, new THREE.ConeGeometry(0.14, 0.34, 4), 0x2a1f32, 0.035, 0.015, {
      seed: 524 + side,
      position: [side * 0.68, 0.14, 0],
      rotation: [0, 0, -side * 1.2]
    });
    addSketchyMesh(wing, new THREE.ConeGeometry(0.12, 0.28, 4), 0x2a1f32, 0.035, 0.015, {
      seed: 528 + side,
      position: [side * 0.44, -0.2, 0],
      rotation: [0, 0, Math.PI]
    });
    return wing;
  };

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  const rig = {
    id: 'bat',
    root,
    joints: {
      bodyRoot,
      torso,
      leftWing,
      rightWing
    }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 6. BOSS FLY (Giant Grotesque Prison Fly Boss - faces +Z)
// ---------------------------------------------------------------------------
function buildBossFlyRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.95, 0);

  // Thorax
  const thorax = makePivot(bodyRoot, 0, 0, 0.08);
  addSketchyMesh(thorax, new THREE.SphereGeometry(0.55, 12, 10), 0x3b3830, 0.07, 0.035, {
    seed: 601,
    scale: [1.05, 0.95, 1.1]
  });

  // Striped swollen abdomen (behind & below thorax)
  const abdomen = makePivot(thorax, 0, -0.05, -0.68);
  addSketchyMesh(abdomen, new THREE.SphereGeometry(0.74, 14, 12), 0x4c4a38, 0.075, 0.045, {
    seed: 602,
    scale: [1.1, 0.98, 1.25]
  });
  // Sickly yellow-gray stripes
  addSketchyMesh(abdomen, new THREE.TorusGeometry(0.7, 0.09, 6, 12), 0x9b955a, 0.04, 0.025, {
    seed: 603,
    position: [0, 0, 0.16],
    scale: [1.06, 0.94, 0.8]
  });
  addSketchyMesh(abdomen, new THREE.TorusGeometry(0.64, 0.085, 6, 12), 0x9b955a, 0.04, 0.025, {
    seed: 604,
    position: [0, 0, -0.22],
    scale: [1.02, 0.92, 0.8]
  });

  // Head + Big Compound Red Eyes + Proboscis
  const headPivot = makePivot(thorax, 0, 0.06, 0.56);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.42, 10, 10), 0x2c2924, 0.06, 0.025, { seed: 605 });

  for (const side of [-1, 1]) {
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.27, 10, 10), 0xc92626, 0.05, 0.02, {
      seed: 606 + side,
      position: [side * 0.28, 0.08, 0.18],
      scale: [0.95, 1.15, 1.0],
      emissive: 0x550808,
      emissiveIntensity: 0.35
    });
    // Eye glint
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.07, 6, 6), 0xffa088, 0, 0, {
      seed: 610 + side,
      position: [side * 0.32, 0.18, 0.38]
    });
  }

  // Proboscis / spit mouthpart
  const proboscis = makePivot(headPivot, 0, -0.18, 0.34);
  addSketchyMesh(proboscis, new THREE.ConeGeometry(0.11, 0.36, 7), 0x5d4448, 0.04, 0.015, {
    seed: 612,
    position: [0, -0.1, 0.08],
    rotation: [Math.PI * 0.72, 0, 0]
  });

  // 6 Crooked Legs
  const legs = {};
  const legZOffsets = [0.22, 0.0, -0.22];
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      const key = `leg_${side < 0 ? 'L' : 'R'}${i}`;
      const leg = makePivot(thorax, side * 0.44, -0.25, legZOffsets[i]);
      addSketchyMesh(leg, new THREE.CylinderGeometry(0.045, 0.035, 0.42, 6), 0x24201c, 0.04, 0.015, {
        seed: 620 + i * 4 + side,
        position: [side * 0.14, -0.12, 0],
        rotation: [0, 0, -side * 0.55]
      });
      addSketchyMesh(leg, new THREE.CylinderGeometry(0.032, 0.02, 0.42, 6), 0x24201c, 0.035, 0.012, {
        seed: 622 + i * 4 + side,
        position: [side * 0.24, -0.4, 0],
        rotation: [0, 0, side * 0.25]
      });
      legs[key] = leg;
    }
  }

  // 2 Translucent Veined Wings
  const buildFlyWing = (side) => {
    const wing = makePivot(thorax, side * 0.3, 0.42, -0.08);
    addSketchyMesh(wing, new THREE.BoxGeometry(1.15, 0.04, 0.58), 0xd8e2dc, 0.035, 0.02, {
      seed: 640 + side,
      position: [side * 0.58, 0.05, -0.1],
      rotation: [0.1, -side * 0.25, side * 0.15],
      opacity: 0.55,
      transparent: true,
      doubleSided: true
    });
    // Wing vein line
    addSketchyMesh(wing, new THREE.CylinderGeometry(0.025, 0.015, 1.05, 5), 0x5c635e, 0.02, 0.008, {
      seed: 644 + side,
      position: [side * 0.52, 0.07, -0.02],
      rotation: [0, -side * 0.25, Math.PI / 2 + side * 0.15]
    });
    return wing;
  };

  const leftWing = buildFlyWing(-1);
  const rightWing = buildFlyWing(1);

  const rig = {
    id: 'boss_fly',
    root,
    joints: {
      bodyRoot,
      thorax,
      abdomen,
      headPivot,
      proboscis,
      leftWing,
      rightWing,
      ...legs
    }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 7. SPIDER (Dungeon Spider)
// ---------------------------------------------------------------------------

function buildSpiderRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.55, 0);

  // Rear abdomen (large bulbous)
  const abdomen = makePivot(bodyRoot, 0, 0.08, -0.35);
  addSketchyMesh(abdomen, new THREE.SphereGeometry(0.46, 10, 8), 0x2d2233, 0.06, 0.028, {
    seed: 701,
    scale: [1.05, 0.88, 1.15]
  });
  // Abdomen marking
  addSketchyMesh(abdomen, new THREE.SphereGeometry(0.16, 7, 6), 0x9b2226, 0.03, 0.012, {
    seed: 702,
    position: [0, 0.28, -0.05],
    scale: [1.1, 0.45, 1.4]
  });

  // Cephalothorax (head/chest)
  const headPivot = makePivot(bodyRoot, 0, 0.02, 0.24);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.32, 9, 8), 0x3b2d44, 0.055, 0.022, {
    seed: 705,
    scale: [1.0, 0.82, 1.0]
  });

  // 3 Red Eyes
  for (const [idx, ex] of [-0.14, 0, 0.14].entries()) {
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.065, 7, 6), 0xff3b3b, 0.025, 0.005, {
      seed: 710 + idx,
      position: [ex, 0.06, 0.28],
      emissive: 0xaa1111,
      emissiveIntensity: 0.4
    });
  }

  // Fangs
  const fangL = makePivot(headPivot, -0.1, -0.12, 0.26);
  addSketchyMesh(fangL, new THREE.ConeGeometry(0.055, 0.22, 6), 0x1a141d, 0.03, 0.008, {
    seed: 715,
    position: [0, -0.08, 0.04],
    rotation: [Math.PI * 0.82, 0, 0.12]
  });
  const fangR = makePivot(headPivot, 0.1, -0.12, 0.26);
  addSketchyMesh(fangR, new THREE.ConeGeometry(0.055, 0.22, 6), 0x1a141d, 0.03, 0.008, {
    seed: 716,
    position: [0, -0.08, 0.04],
    rotation: [Math.PI * 0.82, 0, -0.12]
  });

  // 8 Articulated Legs (4 per side)
  const legs = {};
  const legZ = [0.24, 0.08, -0.08, -0.24];
  const legYaw = [0.48, 0.16, -0.16, -0.48];
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) {
      const key = `leg_${side < 0 ? 'L' : 'R'}${i}`;
      const leg = makePivot(bodyRoot, side * 0.26, -0.04, legZ[i]);
      leg.rotation.y = -side * legYaw[i];
      // Upper femur
      addSketchyMesh(leg, new THREE.CylinderGeometry(0.045, 0.035, 0.48, 6), 0x241b29, 0.038, 0.014, {
        seed: 720 + i * 6 + side,
        position: [side * 0.2, 0.1, 0],
        rotation: [0, 0, -side * 1.1]
      });
      // Lower tibia
      addSketchyMesh(leg, new THREE.CylinderGeometry(0.032, 0.018, 0.56, 6), 0x1c1520, 0.032, 0.012, {
        seed: 722 + i * 6 + side,
        position: [side * 0.44, -0.16, 0],
        rotation: [0, 0, side * 0.28]
      });
      legs[key] = leg;
    }
  }

  const rig = {
    id: 'spider',
    root,
    joints: { bodyRoot, abdomen, headPivot, fangL, fangR, ...legs }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 8. CULTIST (Dark Cultist)
// ---------------------------------------------------------------------------

function buildCultistRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0, 0);

  // Robe skirt/body
  const robe = makePivot(bodyRoot, 0, 0.52, 0);
  addSketchyMesh(robe, new THREE.ConeGeometry(0.5, 1.05, 9), 0x4a235a, 0.06, 0.025, {
    seed: 801
  });
  // Robe gold/violet trim
  addSketchyMesh(robe, new THREE.CylinderGeometry(0.47, 0.51, 0.1, 9), 0x6c3483, 0.04, 0.015, {
    seed: 802,
    position: [0, -0.45, 0]
  });

  // Hooded Head
  const headPivot = makePivot(robe, 0, 0.58, 0);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.36, 9, 8), 0x2e1438, 0.055, 0.022, {
    seed: 805,
    scale: [1.0, 1.08, 1.05]
  });
  // Pointed hood tip
  addSketchyMesh(headPivot, new THREE.ConeGeometry(0.24, 0.38, 7), 0x2e1438, 0.045, 0.018, {
    seed: 806,
    position: [0, 0.25, -0.18],
    rotation: [-0.65, 0, 0]
  });
  // Dark face recess
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.22, 8, 7), 0x100814, 0.02, 0.008, {
    seed: 807,
    position: [0, -0.02, 0.2],
    scale: [0.95, 0.9, 0.5]
  });
  // Glowing magenta eyes
  const eyeL = addSketchyMesh(headPivot, new THREE.SphereGeometry(0.055, 6, 6), 0xe066ff, 0.02, 0.004, {
    seed: 808,
    position: [-0.1, 0.01, 0.3],
    emissive: 0xc84bff,
    emissiveIntensity: 0.7
  });
  const eyeR = addSketchyMesh(headPivot, new THREE.SphereGeometry(0.055, 6, 6), 0xe066ff, 0.02, 0.004, {
    seed: 809,
    position: [0.1, 0.01, 0.3],
    emissive: 0xc84bff,
    emissiveIntensity: 0.7
  });

  // Sleeved Arms
  const leftArm = makePivot(robe, -0.34, 0.32, 0.05);
  addSketchyMesh(leftArm, new THREE.ConeGeometry(0.14, 0.48, 7), 0x4a235a, 0.045, 0.016, {
    seed: 812,
    position: [0, -0.18, 0.08],
    rotation: [0.35, 0, 0.25]
  });

  const rightArm = makePivot(robe, 0.34, 0.32, 0.05);
  addSketchyMesh(rightArm, new THREE.ConeGeometry(0.14, 0.48, 7), 0x4a235a, 0.045, 0.016, {
    seed: 814,
    position: [0, -0.18, 0.08],
    rotation: [0.35, 0, -0.25]
  });

  // Floating curse orb in front of hands
  const curseOrb = makePivot(robe, 0, 0.22, 0.52);
  addSketchyMesh(curseOrb, new THREE.SphereGeometry(0.17, 8, 7), 0xd946ef, 0.04, 0.018, {
    seed: 816,
    emissive: 0xa21caf,
    emissiveIntensity: 0.65
  });

  const rig = {
    id: 'cultist',
    root,
    joints: { bodyRoot, robe, headPivot, eyeL, eyeR, leftArm, rightArm, curseOrb }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 9. WARDEN (Iron Warden)
// ---------------------------------------------------------------------------

function buildWardenRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0, 0);

  // Heavy Boots / Legs
  const leftLeg = makePivot(bodyRoot, -0.2, 0.34, 0);
  addSketchyMesh(leftLeg, new THREE.BoxGeometry(0.24, 0.36, 0.26), 0x3b4048, 0.045, 0.015, {
    seed: 901,
    position: [0, -0.16, 0]
  });
  const rightLeg = makePivot(bodyRoot, 0.2, 0.34, 0);
  addSketchyMesh(rightLeg, new THREE.BoxGeometry(0.24, 0.36, 0.26), 0x3b4048, 0.045, 0.015, {
    seed: 902,
    position: [0, -0.16, 0]
  });

  // Armored Torso
  const torso = makePivot(bodyRoot, 0, 0.68, 0);
  addSketchyMesh(torso, new THREE.BoxGeometry(0.74, 0.68, 0.52), 0x59626e, 0.06, 0.022, {
    seed: 905
  });
  // Chest plate buckle / belt
  addSketchyMesh(torso, new THREE.BoxGeometry(0.78, 0.12, 0.55), 0x2c3036, 0.04, 0.012, {
    seed: 906,
    position: [0, -0.24, 0]
  });

  // Shoulder Pauldrons & Arms
  const leftArm = makePivot(torso, -0.5, 0.2, 0);
  addSketchyMesh(leftArm, new THREE.SphereGeometry(0.2, 7, 6), 0x6b7685, 0.05, 0.018, {
    seed: 910
  });
  addSketchyMesh(leftArm, new THREE.BoxGeometry(0.2, 0.42, 0.22), 0x49505a, 0.045, 0.015, {
    seed: 911,
    position: [0, -0.24, 0.04]
  });

  const rightArm = makePivot(torso, 0.5, 0.2, 0);
  addSketchyMesh(rightArm, new THREE.SphereGeometry(0.2, 7, 6), 0x6b7685, 0.05, 0.018, {
    seed: 912
  });
  addSketchyMesh(rightArm, new THREE.BoxGeometry(0.2, 0.42, 0.22), 0x49505a, 0.045, 0.015, {
    seed: 913,
    position: [0, -0.24, 0.04]
  });
  // Heavy Iron Baton / Mace in right hand
  addSketchyMesh(rightArm, new THREE.CylinderGeometry(0.05, 0.04, 0.52, 7), 0x2a2420, 0.03, 0.01, {
    seed: 914,
    position: [0, -0.44, 0.22],
    rotation: [Math.PI * 0.4, 0, 0]
  });
  addSketchyMesh(rightArm, new THREE.SphereGeometry(0.14, 7, 6), 0x7d8896, 0.04, 0.016, {
    seed: 915,
    position: [0, -0.52, 0.44]
  });

  // Bucket Helmet & Red Visor Eyes
  const headPivot = makePivot(torso, 0, 0.48, 0);
  addSketchyMesh(headPivot, new THREE.BoxGeometry(0.52, 0.48, 0.48), 0x7d8896, 0.055, 0.02, {
    seed: 920
  });
  // Visor slit
  addSketchyMesh(headPivot, new THREE.BoxGeometry(0.38, 0.11, 0.08), 0x181416, 0.02, 0.005, {
    seed: 921,
    position: [0, 0.02, 0.23]
  });
  // Glowing red eyes
  addSketchyMesh(headPivot, new THREE.BoxGeometry(0.08, 0.06, 0.04), 0xff4d4d, 0.015, 0.003, {
    seed: 922,
    position: [-0.09, 0.02, 0.26],
    emissive: 0xcc1111,
    emissiveIntensity: 0.6
  });
  addSketchyMesh(headPivot, new THREE.BoxGeometry(0.08, 0.06, 0.04), 0xff4d4d, 0.015, 0.003, {
    seed: 923,
    position: [0.09, 0.02, 0.26],
    emissive: 0xcc1111,
    emissiveIntensity: 0.6
  });

  const rig = {
    id: 'warden',
    root,
    joints: { bodyRoot, torso, headPivot, leftArm, rightArm, leftLeg, rightLeg }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 10. GARGOYLE (Stone Gargoyle)
// ---------------------------------------------------------------------------

function buildGargoyleRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.85, 0);

  // Stone Torso
  const torso = makePivot(bodyRoot, 0, 0, 0);
  addSketchyMesh(torso, new THREE.SphereGeometry(0.36, 9, 8), 0x737982, 0.055, 0.025, {
    seed: 1001,
    scale: [1.0, 1.15, 0.9]
  });

  // Head + Horns + Orange Eyes
  const headPivot = makePivot(torso, 0, 0.44, 0.12);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.28, 8, 7), 0x737982, 0.05, 0.02, {
    seed: 1005
  });
  for (const side of [-1, 1]) {
    addSketchyMesh(headPivot, new THREE.ConeGeometry(0.09, 0.34, 6), 0x3f4348, 0.035, 0.014, {
      seed: 1006 + side,
      position: [side * 0.2, 0.24, -0.02],
      rotation: [-0.25, 0, -side * 0.45]
    });
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.055, 6, 6), 0xff922b, 0.02, 0.004, {
      seed: 1008 + side,
      position: [side * 0.11, 0.02, 0.24],
      emissive: 0xd9480f,
      emissiveIntensity: 0.55
    });
  }

  // Clawed Legs
  const leftLeg = makePivot(torso, -0.18, -0.32, 0);
  addSketchyMesh(leftLeg, new THREE.CylinderGeometry(0.08, 0.06, 0.34, 6), 0x5a5f66, 0.04, 0.015, {
    seed: 1012,
    position: [0, -0.14, 0]
  });
  const rightLeg = makePivot(torso, 0.18, -0.32, 0);
  addSketchyMesh(rightLeg, new THREE.CylinderGeometry(0.08, 0.06, 0.34, 6), 0x5a5f66, 0.04, 0.015, {
    seed: 1013,
    position: [0, -0.14, 0]
  });

  // Stone Wings
  const buildStoneWing = (side) => {
    const wing = makePivot(torso, side * 0.24, 0.16, -0.16);
    addSketchyMesh(wing, new THREE.BoxGeometry(0.75, 0.42, 0.07), 0x5a5f66, 0.045, 0.022, {
      seed: 1020 + side,
      position: [side * 0.38, 0.14, 0],
      rotation: [0.15, -side * 0.2, side * 0.28]
    });
    addSketchyMesh(wing, new THREE.ConeGeometry(0.14, 0.36, 5), 0x3f4348, 0.035, 0.015, {
      seed: 1022 + side,
      position: [side * 0.7, 0.36, 0],
      rotation: [0, 0, -side * 0.65]
    });
    return wing;
  };

  const leftWing = buildStoneWing(-1);
  const rightWing = buildStoneWing(1);

  const rig = {
    id: 'gargoyle',
    root,
    joints: { bodyRoot, torso, headPivot, leftLeg, rightLeg, leftWing, rightWing }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// ---------------------------------------------------------------------------
// 11. BOSS CATERPILLAR (Giant Caterpillar Boss)
// ---------------------------------------------------------------------------

function buildBossCaterpillarRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.72, 0.55);

  // Armored Dark Green Head
  const headPivot = makePivot(bodyRoot, 0, 0.06, 0.22);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.66, 10, 9), 0x33691e, 0.075, 0.03, {
    seed: 1101,
    scale: [1.05, 0.95, 1.05]
  });
  // Fierce Yellow-Red Eyes
  for (const side of [-1, 1]) {
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.13, 7, 6), 0xffc300, 0.035, 0.008, {
      seed: 1102 + side,
      position: [side * 0.3, 0.14, 0.55]
    });
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.055, 6, 5), 0xb71c1c, 0.015, 0.003, {
      seed: 1104 + side,
      position: [side * 0.3, 0.14, 0.66]
    });
    // Antennae
    addSketchyMesh(headPivot, new THREE.CylinderGeometry(0.035, 0.025, 0.45, 6), 0x558b2f, 0.03, 0.012, {
      seed: 1106 + side,
      position: [side * 0.24, 0.62, 0.2],
      rotation: [0.35, 0, -side * 0.35]
    });
  }
  // Mandibles
  const mandibleL = makePivot(headPivot, -0.22, -0.22, 0.56);
  addSketchyMesh(mandibleL, new THREE.ConeGeometry(0.09, 0.32, 6), 0x1b3a0f, 0.035, 0.012, {
    seed: 1110,
    position: [0.04, -0.06, 0.1],
    rotation: [Math.PI * 0.65, 0, -0.35]
  });
  const mandibleR = makePivot(headPivot, 0.22, -0.22, 0.56);
  addSketchyMesh(mandibleR, new THREE.ConeGeometry(0.09, 0.32, 6), 0x1b3a0f, 0.035, 0.012, {
    seed: 1111,
    position: [-0.04, -0.06, 0.1],
    rotation: [Math.PI * 0.65, 0, 0.35]
  });

  // 4 Trailing Body Segments
  const segments = {};
  const segColors = [0x7cb342, 0x558b2f, 0x7cb342, 0x558b2f];
  const segRadii = [0.58, 0.52, 0.45, 0.36];
  const segZ = [-0.55, -1.25, -1.88, -2.42];
  for (let i = 0; i < 4; i++) {
    const seg = makePivot(bodyRoot, 0, -0.02 * i, segZ[i]);
    const r = segRadii[i];
    addSketchyMesh(seg, new THREE.SphereGeometry(r, 9, 8), segColors[i], 0.065, 0.025, {
      seed: 1120 + i * 5
    });
    // Dorsal lime spot
    addSketchyMesh(seg, new THREE.SphereGeometry(r * 0.38, 7, 6), 0xd4e157, 0.03, 0.01, {
      seed: 1121 + i * 5,
      position: [0, r * 0.82, 0],
      scale: [1.0, 0.45, 1.0]
    });
    // Stubby legs
    for (const side of [-1, 1]) {
      addSketchyMesh(seg, new THREE.CylinderGeometry(0.055, 0.035, 0.32, 6), 0x1b3a0f, 0.035, 0.01, {
        seed: 1123 + i * 5 + side,
        position: [side * (r * 0.62), -r * 0.72, 0],
        rotation: [0, 0, side * 0.35]
      });
    }
    segments[`seg${i}`] = seg;
  }

  const rig = {
    id: 'boss_caterpillar',
    root,
    joints: { bodyRoot, headPivot, mandibleL, mandibleR, ...segments }
  };
  snapshotJointDefaults(rig);
  return rig;
}

function buildBossPoopRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, -0.45, 0);

  // Stacked coiled tiers (bottom to top)
  const coilSpecs = [
    { y: 0.0, r: 0.92, tube: 0.36, color: 0x5c3a1e, seed: 1201 },
    { y: 0.42, r: 0.7, tube: 0.32, color: 0x6b4423, seed: 1202 },
    { y: 0.8, r: 0.48, tube: 0.27, color: 0x754b27, seed: 1203 },
    { y: 1.12, r: 0.28, tube: 0.21, color: 0x7d522d, seed: 1204 }
  ];
  const coils = {};
  coilSpecs.forEach((c, idx) => {
    const pivot = makePivot(bodyRoot, 0, c.y, 0);
    addSketchyMesh(pivot, new THREE.TorusGeometry(c.r, c.tube, 8, 16), c.color, 0.06, 0.02, {
      seed: c.seed,
      rotation: [Math.PI / 2, 0, 0]
    });
    // Core fill so there is no hollow gap inside the torus
    addSketchyMesh(pivot, new THREE.SphereGeometry(c.r * 0.78, 8, 7), c.color, 0.04, 0.015, {
      seed: c.seed + 10,
      scale: [1, 0.55, 1]
    });
    coils[`coil${idx}`] = pivot;
  });

  // Curled swirl peak at the top
  const peakPivot = makePivot(bodyRoot, 0, 1.38, 0);
  addSketchyMesh(peakPivot, new THREE.ConeGeometry(0.24, 0.48, 8), 0x7d522d, 0.045, 0.015, {
    seed: 1220,
    position: [0.06, 0.16, 0],
    rotation: [0.15, 0, -0.35]
  });

  // Corn specks embedded in the coils
  for (const [idx, pos] of [
    [0, [-0.62, 0.08, 0.78]],
    [1, [0.58, 0.45, 0.62]],
    [2, [-0.42, 0.82, 0.44]]
  ]) {
    addSketchyMesh(bodyRoot, new THREE.SphereGeometry(0.09, 6, 5), 0xe9c46a, 0.025, 0.006, {
      seed: 1230 + idx,
      position: pos,
      scale: [1.2, 0.85, 0.9]
    });
  }

  // Angry boss face on the middle-front coil
  const facePivot = makePivot(bodyRoot, 0, 0.55, 0.85);
  for (const side of [-1, 1]) {
    addSketchyMesh(facePivot, new THREE.SphereGeometry(0.17, 7, 6), 0xffffff, 0.03, 0.008, {
      seed: 1240 + side,
      position: [side * 0.28, 0.08, 0]
    });
    addSketchyMesh(facePivot, new THREE.SphereGeometry(0.075, 6, 5), 0x0b0908, 0.015, 0.003, {
      seed: 1245 + side,
      position: [side * 0.28, 0.08, 0.13]
    });
    // Furrowed brow
    addSketchyMesh(facePivot, new THREE.BoxGeometry(0.3, 0.07, 0.08), 0x2b1810, 0.02, 0.005, {
      seed: 1250 + side,
      position: [side * 0.27, 0.25, 0.08],
      rotation: [0, 0, -side * 0.28]
    });
  }
  // Grimacing mouth + single tooth
  addSketchyMesh(facePivot, new THREE.BoxGeometry(0.46, 0.14, 0.12), 0x2b1810, 0.025, 0.008, {
    seed: 1255,
    position: [0, -0.18, 0.04]
  });
  addSketchyMesh(facePivot, new THREE.BoxGeometry(0.11, 0.1, 0.1), 0xf8f9fa, 0.015, 0.004, {
    seed: 1256,
    position: [-0.08, -0.15, 0.08]
  });

  // 3 tiny orbiting flies
  const flies = {};
  for (let i = 0; i < 3; i++) {
    const flyPivot = makePivot(root, 0, 0.4 + i * 0.25, 0);
    addSketchyMesh(flyPivot, new THREE.SphereGeometry(0.08, 6, 5), 0x181414, 0.02, 0.005, {
      seed: 1260 + i,
      position: [1.35 + i * 0.12, 0, 0]
    });
    flies[`fly${i}`] = flyPivot;
  }

  const rig = {
    id: 'boss_poop',
    root,
    joints: { bodyRoot, peakPivot, facePivot, ...coils, ...flies }
  };
  snapshotJointDefaults(rig);
  return rig;
}

function buildBabyFlyRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.12, 0);

  // Plump little body
  addSketchyMesh(bodyRoot, new THREE.SphereGeometry(0.32, 8, 7), 0x3c4928, 0.045, 0.015, {
    seed: 1301,
    scale: [0.95, 0.85, 1.15]
  });

  // Big compound eyes
  for (const side of [-1, 1]) {
    addSketchyMesh(bodyRoot, new THREE.SphereGeometry(0.13, 7, 6), 0xff6b35, 0.03, 0.008, {
      seed: 1305 + side,
      position: [side * 0.16, 0.08, 0.28]
    });
    addSketchyMesh(bodyRoot, new THREE.SphereGeometry(0.045, 5, 5), 0xffd166, 0.01, 0.003, {
      seed: 1308 + side,
      position: [side * 0.19, 0.12, 0.38]
    });
  }

  // Translucent fluttering wings
  const leftWing = makePivot(bodyRoot, -0.18, 0.2, -0.02);
  addSketchyMesh(leftWing, new THREE.SphereGeometry(0.24, 7, 5), 0xd8ecff, 0.025, 0.008, {
    seed: 1315,
    position: [-0.22, 0.05, -0.05],
    scale: [1.2, 0.18, 0.75]
  });
  const rightWing = makePivot(bodyRoot, 0.18, 0.2, -0.02);
  addSketchyMesh(rightWing, new THREE.SphereGeometry(0.24, 7, 5), 0xd8ecff, 0.025, 0.008, {
    seed: 1316,
    position: [0.22, 0.05, -0.05],
    scale: [1.2, 0.18, 0.75]
  });

  const rig = {
    id: 'baby_fly',
    root,
    joints: { bodyRoot, leftWing, rightWing }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// 14. CRAZY MONKEY
function buildCrazyMonkeyRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.55, 0);

  // Brown furry torso
  addSketchyMesh(bodyRoot, new THREE.SphereGeometry(0.42, 9, 8), 0x7c4d2b, 0.05, 0.02, {
    seed: 1401,
    scale: [0.95, 1.15, 0.85]
  });
  // Tan belly
  addSketchyMesh(bodyRoot, new THREE.SphereGeometry(0.28, 8, 7), 0xd9a773, 0.02, 0.01, {
    seed: 1402,
    position: [0, -0.04, 0.2],
    scale: [0.9, 1.05, 0.6]
  });

  // Head
  const headPivot = makePivot(bodyRoot, 0, 0.52, 0.04);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.38, 9, 8), 0x7c4d2b, 0.05, 0.02, {
    seed: 1403
  });
  // Tan face mask
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.29, 8, 7), 0xe0ac69, 0.02, 0.01, {
    seed: 1404,
    position: [0, -0.04, 0.16],
    scale: [1.0, 0.85, 0.7]
  });
  // Ears
  for (const side of [-1, 1]) {
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.14, 7, 6), 0xe0ac69, 0.03, 0.01, {
      seed: 1405 + side,
      position: [side * 0.4, 0.04, 0],
      scale: [0.85, 1.0, 0.5]
    });
  }
  // Wild mismatched eyes
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.11, 7, 6), 0xffffff, 0.02, 0.005, {
    seed: 1407,
    position: [-0.12, 0.06, 0.34]
  });
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.085, 7, 6), 0xffffff, 0.02, 0.005, {
    seed: 1408,
    position: [0.12, 0.06, 0.34]
  });
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.045, 5, 5), 0x14100e, 0.01, 0.003, {
    seed: 1409,
    position: [-0.11, 0.07, 0.43]
  });
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.035, 5, 5), 0x14100e, 0.01, 0.003, {
    seed: 1410,
    position: [0.13, 0.05, 0.41]
  });
  // Screeching mouth
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.11, 7, 6), 0x4a0e17, 0.02, 0.006, {
    seed: 1411,
    position: [0, -0.14, 0.33],
    scale: [1.1, 0.75, 0.55]
  });

  // Flailing arms
  const armL = makePivot(bodyRoot, -0.38, 0.22, 0);
  addSketchyMesh(armL, new THREE.CylinderGeometry(0.08, 0.065, 0.55, 6), 0x7c4d2b, 0.035, 0.01, {
    seed: 1412,
    position: [-0.12, -0.18, 0.06],
    rotation: [0, 0, -0.4]
  });
  const armR = makePivot(bodyRoot, 0.38, 0.22, 0);
  addSketchyMesh(armR, new THREE.CylinderGeometry(0.08, 0.065, 0.55, 6), 0x7c4d2b, 0.035, 0.01, {
    seed: 1413,
    position: [0.12, -0.18, 0.06],
    rotation: [0, 0, 0.4]
  });

  // Legs
  const legL = makePivot(bodyRoot, -0.18, -0.36, 0);
  addSketchyMesh(legL, new THREE.CylinderGeometry(0.085, 0.07, 0.35, 6), 0x7c4d2b, 0.03, 0.01, {
    seed: 1414,
    position: [0, -0.14, 0]
  });
  const legR = makePivot(bodyRoot, 0.18, -0.36, 0);
  addSketchyMesh(legR, new THREE.CylinderGeometry(0.085, 0.07, 0.35, 6), 0x7c4d2b, 0.03, 0.01, {
    seed: 1415,
    position: [0, -0.14, 0]
  });

  // Curled tail
  const tailPivot = makePivot(bodyRoot, 0, -0.22, -0.32);
  addSketchyMesh(tailPivot, new THREE.TorusGeometry(0.24, 0.05, 6, 10, Math.PI * 1.35), 0x7c4d2b, 0.03, 0.01, {
    seed: 1416,
    position: [0, 0.14, -0.18],
    rotation: [0, Math.PI / 2, 0.3]
  });

  const rig = {
    id: 'crazy_monkey',
    root,
    joints: { bodyRoot, headPivot, armL, armR, legL, legR, tailPivot }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// 15. ALBINO CATERPILLAR SUMMON
function buildAlbinoCaterpillarRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.34, 0.35);

  const headPivot = makePivot(bodyRoot, 0, 0.04, 0.18);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.28, 9, 8), 0xffffff, 0.04, 0.015, {
    seed: 1501
  });
  // Pink/red albino eyes
  for (const side of [-1, 1]) {
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.065, 6, 5), 0xff6b8b, 0.018, 0.004, {
      seed: 1502 + side,
      position: [side * 0.13, 0.06, 0.24]
    });
    // Pale pink antennae
    addSketchyMesh(headPivot, new THREE.CylinderGeometry(0.018, 0.012, 0.24, 5), 0xffa8a8, 0.015, 0.005, {
      seed: 1504 + side,
      position: [side * 0.09, 0.28, 0.08],
      rotation: [0.3, 0, -side * 0.3]
    });
  }

  // 4 white/pale-pink trailing body segments + tail poison droplet
  const segments = {};
  const segRadii = [0.25, 0.23, 0.21, 0.18];
  const segZ = [-0.26, -0.58, -0.88, -1.14];
  for (let i = 0; i < 4; i++) {
    const seg = makePivot(bodyRoot, 0, -0.01 * i, segZ[i]);
    const r = segRadii[i];
    addSketchyMesh(seg, new THREE.SphereGeometry(r, 8, 7), i % 2 === 0 ? 0xf8f9fa : 0xfff5f5, 0.035, 0.012, {
      seed: 1510 + i * 3
    });
    for (const side of [-1, 1]) {
      addSketchyMesh(seg, new THREE.CylinderGeometry(0.025, 0.015, 0.14, 5), 0xffd8d8, 0.015, 0.004, {
        seed: 1511 + i * 3 + side,
        position: [side * (r * 0.65), -r * 0.72, 0],
        rotation: [0, 0, side * 0.3]
      });
    }
    segments[`seg${i}`] = seg;
  }

  // Tail poison droplet
  const tailDroplet = makePivot(bodyRoot, 0, 0.02, -1.36);
  addSketchyMesh(tailDroplet, new THREE.SphereGeometry(0.12, 7, 6), 0x69db7c, 0.025, 0.008, {
    seed: 1530
  });

  const rig = {
    id: 'albino_caterpillar',
    root,
    joints: { bodyRoot, headPivot, tailDroplet, ...segments }
  };
  snapshotJointDefaults(rig);
  return rig;
}

// 16. GOLDEN TAMARIN SUMMON
function buildGoldenTamarinRig() {
  const root = new THREE.Group();
  const bodyRoot = makePivot(root, 0, 0.48, 0);

  // Golden body
  addSketchyMesh(bodyRoot, new THREE.SphereGeometry(0.28, 9, 8), 0xfab005, 0.04, 0.015, {
    seed: 1601,
    scale: [0.9, 1.15, 0.85]
  });

  // Head + spiky golden-orange lion mane
  const headPivot = makePivot(bodyRoot, 0, 0.4, 0.04);
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.36, 9, 8), 0xf76707, 0.045, 0.018, {
    seed: 1602,
    scale: [1.15, 1.15, 0.85]
  });
  // Dark brown tamarin face
  addSketchyMesh(headPivot, new THREE.SphereGeometry(0.22, 8, 7), 0x5c3a21, 0.025, 0.008, {
    seed: 1603,
    position: [0, -0.02, 0.19],
    scale: [0.95, 0.9, 0.7]
  });
  // Eyes
  for (const side of [-1, 1]) {
    addSketchyMesh(headPivot, new THREE.SphereGeometry(0.05, 6, 5), 0xffd43b, 0.012, 0.003, {
      seed: 1604 + side,
      position: [side * 0.08, 0.04, 0.34]
    });
  }

  // Arms (right arm throws coconuts)
  const armL = makePivot(bodyRoot, -0.25, 0.16, 0);
  addSketchyMesh(armL, new THREE.CylinderGeometry(0.055, 0.045, 0.36, 6), 0xfab005, 0.025, 0.008, {
    seed: 1606,
    position: [-0.06, -0.12, 0.05],
    rotation: [0, 0, -0.35]
  });
  const armR = makePivot(bodyRoot, 0.25, 0.16, 0);
  addSketchyMesh(armR, new THREE.CylinderGeometry(0.055, 0.045, 0.36, 6), 0xfab005, 0.025, 0.008, {
    seed: 1607,
    position: [0.06, -0.12, 0.05],
    rotation: [0, 0, 0.35]
  });

  // Golden curled tail
  const tailPivot = makePivot(bodyRoot, 0, -0.16, -0.22);
  addSketchyMesh(tailPivot, new THREE.TorusGeometry(0.18, 0.04, 6, 10, Math.PI * 1.3), 0xf59f00, 0.025, 0.008, {
    seed: 1608,
    position: [0, 0.1, -0.14],
    rotation: [0, Math.PI / 2, 0.25]
  });

  const rig = {
    id: 'golden_tamarin',
    root,
    joints: { bodyRoot, headPivot, armL, armR, tailPivot }
  };
  snapshotJointDefaults(rig);
  return rig;
}

/**
 * Factory creating an articulated 3D rig for the given entity ID.
 */
export function createEntityRig(id) {
  switch (id) {
    case 'player': return buildPlayerRig();
    case 'rat': return buildRatRig();
    case 'slime': return buildSlimeRig();
    case 'skeleton': return buildSkeletonRig();
    case 'bat': return buildBatRig();
    case 'boss_fly': return buildBossFlyRig();
    case 'spider': return buildSpiderRig();
    case 'cultist': return buildCultistRig();
    case 'warden': return buildWardenRig();
    case 'gargoyle': return buildGargoyleRig();
    case 'boss_caterpillar': return buildBossCaterpillarRig();
    case 'boss_poop': return buildBossPoopRig();
    case 'baby_fly': return buildBabyFlyRig();
    case 'crazy_monkey': return buildCrazyMonkeyRig();
    case 'albino_caterpillar': return buildAlbinoCaterpillarRig();
    case 'golden_tamarin': return buildGoldenTamarinRig();
    default:
      throw new Error(`Unknown entity rig id: ${id}`);
  }
}

// ---------------------------------------------------------------------------
// POSE / ANIMATION SYSTEM
// ---------------------------------------------------------------------------

/**
 * Sets joint rotations, positions, and scales for `animName` at normalized time `progress01` in [0, 1).
 * Supports 8-direction suffixes (`move_n`, `move_ne`, ..., `fly_sw`).
 */
export function applyPose(rig, rawAnimName, progress01) {
  const dirMatch = /^(move|fly)_(s|se|e|ne|n|nw|w|sw)$/.exec(rawAnimName);
  const animName = dirMatch ? dirMatch[1] : rawAnimName;
  const dirKey = dirMatch ? dirMatch[2] : null;

  applyBasePose(rig, animName, progress01);

  if (dirKey && rig.joints.bodyRoot) {
    const baseRot = DIR8_ROT_Y[dirKey] || 0;
    rig.joints.bodyRoot.rotation.y = rig.id === 'rat' ? baseRot - Math.PI / 2 : baseRot;
  }
}

function applyBasePose(rig, animName, progress01) {
  resetRigToDefaults(rig);
  const t = ((progress01 % 1) + 1) % 1;
  const tau = Math.PI * 2;
  // Phase-shifted waves ensure 4-frame exports (0, 0.25, 0.5, 0.75) have 4 distinct silhouettes.
  const wave = Math.sin(t * tau + 0.35);
  const waveCos = Math.cos(t * tau + 0.35);
  const bounce = Math.abs(Math.sin(t * tau + 0.2));

  const j = rig.joints;

  if (rig.id === 'player') {
    if (animName === 'idle') {
      j.torsoPivot.position.y += wave * 0.03;
      j.headPivot.rotation.z = waveCos * 0.05;
      j.leftArm.rotation.x = wave * 0.08;
      j.rightArm.rotation.x = -wave * 0.08;
    } else if (animName === 'walk_down' || animName === 'walk_up' || animName === 'walk_side') {
      if (animName === 'walk_up') j.bodyRoot.rotation.y = Math.PI;
      if (animName === 'walk_side') j.bodyRoot.rotation.y = Math.PI / 2;

      const stride = Math.sin(t * tau + 0.4) * 0.75;
      j.leftLeg.rotation.x = stride;
      j.rightLeg.rotation.x = -stride;
      j.leftArm.rotation.x = -stride * 0.7;
      j.rightArm.rotation.x = stride * 0.7;
      j.bodyRoot.position.y += bounce * 0.07;
      j.headPivot.rotation.z = Math.cos(t * tau) * 0.06;
    } else if (animName === 'punch') {
      j.bodyRoot.rotation.y = Math.PI / 2;
      j.punchFist.visible = true;
      // 4-frame punch: windup -> thrust -> impact -> recover
      const thrust = Math.sin(t * tau - 0.3);
      j.torsoPivot.rotation.y = -0.35 + thrust * 0.55;
      j.rightArm.rotation.x = -Math.PI * 0.52 + thrust * 0.25;
      j.rightArm.position.z += Math.max(0, thrust) * 0.28;
      j.leftArm.rotation.x = 0.45;
      j.punchFist.scale.setScalar(1.0 + Math.max(0, thrust) * 0.35);
      j.leftLeg.rotation.x = 0.3;
      j.rightLeg.rotation.x = -0.3;
    } else if (animName === 'slingshot') {
      j.bodyRoot.rotation.y = Math.PI / 2;
      j.slingshotProp.visible = true;
      const pull = Math.max(0, Math.sin(t * tau + 0.2));
      j.leftArm.rotation.x = -Math.PI * 0.48;
      j.rightArm.rotation.x = -Math.PI * 0.42;
      j.rightArm.position.z -= pull * 0.22;
      j.headPivot.rotation.x = -0.08;
      j.torsoPivot.rotation.y = 0.2 - pull * 0.25;
    }
    return;
  }

  if (rig.id === 'rat') {
    const tailWag = Math.sin(t * tau + 0.4) * 0.35;
    j.tail1.rotation.y = tailWag;
    j.tail2.rotation.y = tailWag * 1.2;
    j.tail3.rotation.y = -tailWag * 0.9;
    j.snout.position.y += Math.sin(t * tau * 2) * 0.025;

    if (animName === 'idle') {
      j.bodyRoot.position.y += wave * 0.025;
      j.headPivot.rotation.z = waveCos * 0.08;
    } else if (animName === 'move') {
      const s = Math.sin(t * tau + 0.3) * 0.65;
      j.legFL.rotation.z = s;
      j.legBR.rotation.z = s;
      j.legFR.rotation.z = -s;
      j.legBL.rotation.z = -s;
      j.bodyRoot.position.y += bounce * 0.08;
      j.torso.rotation.z = Math.cos(t * tau) * 0.08;
    } else if (animName === 'attack') {
      const lunge = Math.sin(t * tau);
      j.bodyRoot.position.x += Math.max(0, lunge) * 0.25;
      j.bodyRoot.position.y += Math.max(0, lunge) * 0.14;
      j.torso.rotation.z = -0.25 + lunge * 0.35;
      j.headPivot.rotation.z = lunge * 0.25;
    }
    return;
  }

  if (rig.id === 'slime') {
    if (animName === 'idle') {
      const squish = 1 + wave * 0.12;
      j.blob.scale.set(squish, 1 / squish, squish);
      j.topLump.position.y += waveCos * 0.05;
    } else if (animName === 'move') {
      const hop = Math.max(0, Math.sin(t * tau + 0.25));
      j.bodyRoot.position.y += hop * 0.32;
      const stretch = 1 + (hop - 0.35) * 0.28;
      j.blob.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
      j.drip1.scale.setScalar(1 + hop * 0.2);
      j.drip2.scale.setScalar(1 - hop * 0.15);
    } else if (animName === 'attack') {
      const lunge = Math.sin(t * tau);
      j.bodyRoot.position.z += Math.max(0, lunge) * 0.28;
      j.blob.scale.set(1 - lunge * 0.18, 1 + lunge * 0.22, 1 + lunge * 0.28);
      j.eyeL.scale.setScalar(1.2);
      j.eyeR.scale.setScalar(1.2);
    }
    return;
  }

  if (rig.id === 'skeleton') {
    if (animName === 'idle') {
      j.torso.position.y += wave * 0.025;
      j.headPivot.rotation.z = waveCos * 0.08;
      j.rightArm.rotation.x = -0.2 + wave * 0.1;
    } else if (animName === 'move') {
      const s = Math.sin(t * tau + 0.35) * 0.7;
      j.leftLeg.rotation.x = s;
      j.rightLeg.rotation.x = -s;
      j.leftArm.rotation.x = -s * 0.6;
      j.rightArm.rotation.x = -0.35 + s * 0.4;
      j.bodyRoot.position.y += bounce * 0.07;
      j.headPivot.rotation.y = Math.cos(t * tau) * 0.12;
    } else if (animName === 'attack') {
      const swing = Math.sin(t * tau - 0.2);
      j.torso.rotation.y = -0.3 + swing * 0.45;
      j.rightArm.rotation.x = -1.2 + swing * 1.1;
      j.leftArm.rotation.x = 0.4;
      j.bodyRoot.position.z += Math.max(0, swing) * 0.15;
    }
    return;
  }

  if (rig.id === 'bat') {
    const flap = Math.sin(t * tau + 0.3) * 0.85;
    j.leftWing.rotation.z = -flap;
    j.rightWing.rotation.z = flap;
    j.bodyRoot.position.y += Math.cos(t * tau + 0.3) * 0.12;

    if (animName === 'move') {
      j.torso.rotation.x = 0.28;
      j.bodyRoot.position.z += wave * 0.1;
    } else if (animName === 'attack') {
      const dive = Math.sin(t * tau);
      j.torso.rotation.x = 0.45 + dive * 0.25;
      j.bodyRoot.position.z += Math.max(0, dive) * 0.25;
      j.bodyRoot.position.y -= Math.max(0, dive) * 0.16;
    }
    return;
  }

  if (rig.id === 'boss_fly') {
    const wingBeat = Math.sin(t * tau * 2 + 0.25) * 0.55;
    j.leftWing.rotation.z = -wingBeat;
    j.rightWing.rotation.z = wingBeat;
    j.bodyRoot.position.y += wave * 0.12;

    // Subtle leg twitching
    for (let i = 0; i < 3; i++) {
      const lKey = `leg_L${i}`;
      const rKey = `leg_R${i}`;
      const w = Math.sin(t * tau + i * 1.1) * 0.18;
      j[lKey].rotation.z = w;
      j[rKey].rotation.z = -w;
    }

    if (animName === 'fly') {
      j.thorax.rotation.x = 0.18;
      j.abdomen.rotation.x = -0.1 + wave * 0.08;
    } else if (animName === 'spit') {
      const heave = Math.sin(t * tau);
      j.headPivot.rotation.x = -0.25 + heave * 0.35;
      j.abdomen.scale.setScalar(1 + Math.max(0, -heave) * 0.15);
      j.proboscis.scale.set(1.2, 1 + Math.max(0, heave) * 0.4, 1.2);
    } else if (animName === 'dash') {
      const surge = Math.sin(t * tau);
      j.thorax.rotation.x = 0.42;
      j.bodyRoot.position.z += surge * 0.26;
      j.abdomen.rotation.x = -0.25;
    }
    return;
  }

  if (rig.id === 'spider') {
    if (animName === 'idle') {
      j.bodyRoot.position.y += wave * 0.035;
      j.abdomen.rotation.x = waveCos * 0.06;
      for (let i = 0; i < 4; i++) {
        const w = Math.sin(t * tau + i * 0.8) * 0.1;
        j[`leg_L${i}`].rotation.z = w;
        j[`leg_R${i}`].rotation.z = -w;
      }
    } else if (animName === 'move') {
      j.bodyRoot.position.y += bounce * 0.08;
      j.abdomen.rotation.z = waveCos * 0.08;
      for (let i = 0; i < 4; i++) {
        const phase = (i % 2 === 0 ? 1 : -1) * Math.sin(t * tau + 0.3);
        j[`leg_L${i}`].rotation.y += phase * 0.28;
        j[`leg_L${i}`].rotation.z = Math.max(0, phase) * 0.25;
        j[`leg_R${i}`].rotation.y += phase * 0.28;
        j[`leg_R${i}`].rotation.z = -Math.max(0, -phase) * 0.25;
      }
    } else if (animName === 'attack') {
      const lunge = Math.sin(t * tau);
      j.bodyRoot.position.z += Math.max(0, lunge) * 0.26;
      j.bodyRoot.position.y += Math.max(0, lunge) * 0.12;
      j.headPivot.rotation.x = -0.22 * Math.max(0, lunge);
      j.fangL.rotation.y = -0.25 * Math.max(0, lunge);
      j.fangR.rotation.y = 0.25 * Math.max(0, lunge);
      j.leg_L0.rotation.z = 0.45 * Math.max(0, lunge);
      j.leg_R0.rotation.z = -0.45 * Math.max(0, lunge);
    }
    return;
  }

  if (rig.id === 'cultist') {
    j.curseOrb.rotation.y = t * tau;
    if (animName === 'idle') {
      j.bodyRoot.position.y += wave * 0.04;
      j.headPivot.rotation.z = waveCos * 0.06;
      j.leftArm.rotation.x = wave * 0.1;
      j.rightArm.rotation.x = -wave * 0.1;
      j.curseOrb.scale.setScalar(0.85 + bounce * 0.2);
    } else if (animName === 'move') {
      j.robe.rotation.x = 0.18;
      j.bodyRoot.position.y += bounce * 0.08;
      j.leftArm.rotation.x = 0.25 + wave * 0.25;
      j.rightArm.rotation.x = 0.25 - wave * 0.25;
      j.curseOrb.position.y += wave * 0.06;
    } else if (animName === 'attack') {
      const cast = Math.sin(t * tau - 0.2);
      j.leftArm.rotation.x = -0.9 - Math.max(0, cast) * 0.4;
      j.rightArm.rotation.x = -0.9 - Math.max(0, cast) * 0.4;
      j.headPivot.rotation.x = -0.15;
      j.curseOrb.scale.setScalar(1.0 + Math.max(0, cast) * 0.65);
      j.curseOrb.position.z += Math.max(0, cast) * 0.25;
    }
    return;
  }

  if (rig.id === 'warden') {
    if (animName === 'idle') {
      j.torso.position.y += wave * 0.025;
      j.headPivot.rotation.y = waveCos * 0.12;
      j.rightArm.rotation.x = -0.15 + wave * 0.08;
    } else if (animName === 'move') {
      const s = Math.sin(t * tau + 0.35) * 0.55;
      j.leftLeg.rotation.x = s;
      j.rightLeg.rotation.x = -s;
      j.leftArm.rotation.x = -s * 0.5;
      j.rightArm.rotation.x = -0.2 + s * 0.4;
      j.bodyRoot.position.y += bounce * 0.06;
      j.torso.rotation.z = waveCos * 0.06;
    } else if (animName === 'attack') {
      const bash = Math.sin(t * tau - 0.2);
      j.torso.rotation.y = -0.25 + bash * 0.4;
      j.rightArm.rotation.x = -1.1 + bash * 1.15;
      j.leftArm.rotation.x = -0.4;
      j.bodyRoot.position.z += Math.max(0, bash) * 0.22;
    }
    return;
  }

  if (rig.id === 'gargoyle') {
    const flap = Math.sin(t * tau + 0.3) * 0.72;
    j.leftWing.rotation.z = -flap;
    j.rightWing.rotation.z = flap;
    j.bodyRoot.position.y += wave * 0.1;

    if (animName === 'idle') {
      j.headPivot.rotation.z = waveCos * 0.08;
    } else if (animName === 'move') {
      j.torso.rotation.x = 0.26;
      j.leftLeg.rotation.x = 0.35;
      j.rightLeg.rotation.x = 0.35;
      j.bodyRoot.position.z += wave * 0.08;
    } else if (animName === 'attack') {
      const lunge = Math.sin(t * tau);
      j.torso.rotation.x = 0.35 + lunge * 0.2;
      j.headPivot.rotation.x = -0.2 + lunge * 0.3;
      j.leftWing.rotation.z = -0.65;
      j.rightWing.rotation.z = 0.65;
      j.bodyRoot.position.z += Math.max(0, lunge) * 0.22;
    }
    return;
  }

  if (rig.id === 'boss_caterpillar') {
    const slitherAmp = animName === 'move' ? 0.35 : 0.14;
    for (let i = 0; i < 4; i++) {
      const seg = j[`seg${i}`];
      const phase = t * tau - i * 0.85;
      seg.position.x += Math.sin(phase) * slitherAmp;
      seg.position.y += Math.abs(Math.cos(phase)) * 0.08;
    }

    if (animName === 'idle') {
      j.headPivot.position.y += wave * 0.06;
      j.mandibleL.rotation.y = wave * 0.15;
      j.mandibleR.rotation.y = -wave * 0.15;
    } else if (animName === 'move') {
      j.bodyRoot.position.y += bounce * 0.09;
      j.headPivot.rotation.z = waveCos * 0.1;
    } else if (animName === 'attack') {
      const rear = Math.max(0, Math.sin(t * tau));
      j.headPivot.position.y += rear * 0.32;
      j.headPivot.rotation.x = -rear * 0.38;
      j.mandibleL.rotation.y = -rear * 0.4;
      j.mandibleR.rotation.y = rear * 0.4;
    } else if (animName === 'dash') {
      const surge = Math.sin(t * tau);
      j.bodyRoot.position.z += surge * 0.3;
      j.headPivot.rotation.x = 0.15;
    }
    return;
  }

  if (rig.id === 'boss_poop') {
    const jiggle = Math.sin(t * tau);
    for (let i = 0; i < 3; i++) {
      j[`fly${i}`].rotation.y = t * tau * (i % 2 === 0 ? 1 : -1) + i * 2.1;
    }
    if (animName === 'idle' || animName === 'move') {
      const amp = animName === 'move' ? 0.08 : 0.04;
      j.bodyRoot.scale.set(1 + jiggle * amp, 1 - jiggle * amp, 1 + jiggle * amp);
      j.peakPivot.rotation.z = jiggle * 0.14;
    } else if (animName === 'attack') {
      const puff = Math.max(0, Math.sin(t * tau));
      j.bodyRoot.scale.set(1 + puff * 0.14, 1 - puff * 0.12, 1 + puff * 0.14);
      j.facePivot.position.z += puff * 0.08;
    } else if (animName === 'dash') {
      j.bodyRoot.rotation.x = 0.2;
      j.bodyRoot.position.z += Math.sin(t * tau) * 0.25;
    }
    return;
  }

  if (rig.id === 'baby_fly') {
    const flap = Math.sin(t * tau * 3) * 0.6;
    j.leftWing.rotation.z = flap;
    j.rightWing.rotation.z = -flap;
    j.bodyRoot.position.y += wave * 0.1;
    if (animName === 'attack') {
      const lunge = Math.sin(t * tau);
      j.bodyRoot.position.z += Math.max(0, lunge) * 0.25;
      j.bodyRoot.rotation.x = 0.22;
    }
    return;
  }

  if (rig.id === 'crazy_monkey') {
    const hop = Math.abs(Math.sin(t * tau * 2)) * 0.18;
    const armFlail = Math.sin(t * tau * 2) * 0.65;
    j.bodyRoot.position.y += hop;
    j.armL.rotation.z = -0.35 + armFlail;
    j.armR.rotation.z = 0.35 - armFlail;
    j.headPivot.rotation.z = wave * 0.18;
    j.tailPivot.rotation.x = waveCos * 0.2;
    if (animName === 'move') {
      j.legL.rotation.x = wave * 0.5;
      j.legR.rotation.x = -wave * 0.5;
    } else if (animName === 'attack') {
      const lunge = Math.max(0, Math.sin(t * tau));
      j.bodyRoot.position.z += lunge * 0.22;
      j.armL.rotation.x = -0.9;
      j.armR.rotation.x = -0.9;
    }
    return;
  }

  if (rig.id === 'albino_caterpillar') {
    const slitherAmp = animName === 'move' ? 0.16 : 0.08;
    for (let i = 0; i < 4; i++) {
      const seg = j[`seg${i}`];
      const phase = t * tau - i * 0.85;
      seg.position.x += Math.sin(phase) * slitherAmp;
      seg.position.y += Math.abs(Math.cos(phase)) * 0.04;
    }
    j.tailDroplet.position.y += Math.sin(t * tau) * 0.05;
    if (animName === 'attack') {
      j.headPivot.position.y += Math.max(0, Math.sin(t * tau)) * 0.12;
    }
    return;
  }

  if (rig.id === 'golden_tamarin') {
    const hop = Math.abs(Math.sin(t * tau)) * 0.12;
    j.bodyRoot.position.y += hop;
    j.tailPivot.rotation.x = wave * 0.18;
    j.armL.rotation.x = wave * 0.3;
    if (animName === 'attack') {
      const throwSwing = Math.sin(t * tau);
      j.armR.rotation.x = -1.2 + throwSwing * 0.8;
      j.bodyRoot.rotation.x = 0.15;
    } else {
      j.armR.rotation.x = -wave * 0.3;
    }
  }
}
