// ============================================================================
// pond.ts — 🪷 THE LILY POND AIRFIELD's SCENERY (v1.03, Phase 9 of the plan: "A second airport")
//
// Joshua's plan: "a whole new airfield somewhere else in the garden. Where: a new spot (by the pond, or in the veg
// patch) with its own ground, props and layout, unlocked by a Royal Charter or a crown cost. Its own challenge: wet
// ground by the pond (rain more often)…"
//
// The airfield's own layout is the same (its runways, gates and tiles are where your hands know them); what's round
// it is the pond's: damp, darker mud (flora/ground.ts' `palette`), two ponds in the lawn with lily pads and pink
// lilies on them, giant cattails and reeds round their shores, a frog on a pad, and puddles on the dirt. At an ant's
// size a lily pad is a raft 40 to 70 across and a cattail a tower. Every number here is GAME TUNING.
// ============================================================================
import * as THREE from 'three';

/** The ponds (ellipses on the ground: centre and half-widths), out in the lawn beyond the airfield's clearings. */
export const PONDS = [
  // (right beyond the hangar's clearing, and west of the main one: seen from the field's east and west edges)
  { x: 150, z: 24, rx: 62, rz: 52 },
  { x: -142, z: 14, rx: 56, rz: 50 },
];
/** The damp ground round the pond's airfield (flora/ground.ts' palette). */
export const POND_GROUND = {
  sand: 0xb7a27a, dirt: 0x8e6e4a, soil: 0x55402c,
  lawnSoil: 0x3d4a24, thatch: 0x56602e, lawnDark: 0x2c4a1e,
};

/** Is (x, z) in a pond, or on its muddy shore (`pad` more round it)? */
export function inPond(x: number, z: number, pad = 0) {
  return PONDS.some((p) => ((x - p.x) / (p.rx + pad)) ** 2 + ((z - p.z) / (p.rz + pad)) ** 2 < 1);
}

/** A little seeded random (so the pond is the same every time it's built). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export interface PondScene {
  root: THREE.Group;
  update(dt: number): void;
}

/**
 * Build the ponds. `puddleSpots` = places on the dirt free of paths, tiles and buildings, for the puddles.
 */
export function buildPond(puddleSpots: (r: () => number) => { x: number; z: number }[]): PondScene {
  const root = new THREE.Group();
  root.name = 'pond';
  const R = rng(4242);
  const water = new THREE.MeshStandardMaterial({ color: 0x2c6f7c, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.92 });
  const shoreMat = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.95 });
  const deep = new THREE.MeshStandardMaterial({ color: 0x1d4f5c, roughness: 0.1, metalness: 0.2 });
  const disc = new THREE.CircleGeometry(1, 64);
  disc.rotateX(-Math.PI / 2);

  // 🌊 each pond: a muddy shore, deep water in its middle, the water's face over it
  for (const p of PONDS) {
    const shore = new THREE.Mesh(disc, shoreMat);
    shore.scale.set(p.rx + 9, 1, p.rz + 9);
    shore.position.set(p.x, 0.12, p.z);
    shore.receiveShadow = true;
    const dark = new THREE.Mesh(disc, deep);
    dark.scale.set(p.rx * 0.6, 1, p.rz * 0.6);
    dark.position.set(p.x, 0.2, p.z);
    const face = new THREE.Mesh(disc, water);
    face.scale.set(p.rx, 1, p.rz);
    face.position.set(p.x, 0.34, p.z);
    face.receiveShadow = true;
    root.add(shore, dark, face);
  }

  // 🍃 lily pads: a disc with its notch, a paler rim, a few with a pink lily on them
  const padGeo = new THREE.CircleGeometry(1, 28, 0.25, Math.PI * 2 - 0.5);
  padGeo.rotateX(-Math.PI / 2);
  const padMats = [0x3f8a3a, 0x4f9a3e, 0x357a35].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide }));
  const petalGeo = new THREE.ConeGeometry(1, 2.6, 5);
  const petalMat = new THREE.MeshStandardMaterial({ color: 0xf3a6c8, roughness: 0.5 });
  const petalIn = new THREE.MeshStandardMaterial({ color: 0xfbe3ee, roughness: 0.5 });
  const heart = new THREE.MeshStandardMaterial({ color: 0xf6d04d, roughness: 0.6 });
  const ball = new THREE.SphereGeometry(1, 12, 8);
  const pads: THREE.Object3D[] = [];
  for (const p of PONDS) {
    for (let i = 0; i < 16; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 0.82;
      const x = p.x + Math.cos(a) * p.rx * d, z = p.z + Math.sin(a) * p.rz * d;
      const r = 8 + R() * 11;
      const pad = new THREE.Group();
      const leaf = new THREE.Mesh(padGeo, padMats[i % padMats.length]);
      leaf.scale.setScalar(r);
      leaf.receiveShadow = true;
      leaf.castShadow = true;
      pad.add(leaf);
      if (R() < 0.35) {
        // 🌸 a lily: two rings of petals round a gold heart
        const lily = new THREE.Group();
        for (let k = 0; k < 8; k++) {
          const pt = new THREE.Mesh(petalGeo, k % 2 ? petalMat : petalIn);
          const ang = (k / 8) * Math.PI * 2;
          pt.position.set(Math.cos(ang) * 2.4, 1.6, Math.sin(ang) * 2.4);
          pt.rotation.set(Math.sin(ang) * 0.7, 0, -Math.cos(ang) * 0.7);
          pt.scale.setScalar(1.6);
          lily.add(pt);
        }
        const h = new THREE.Mesh(ball, heart);
        h.scale.set(1.6, 1, 1.6);
        h.position.y = 1.6;
        lily.add(h);
        lily.position.set(r * 0.2, 0, -r * 0.15);
        lily.scale.setScalar(0.8 + r / 30);
        pad.add(lily);
      }
      pad.position.set(x, 0.42 + i * 0.01, z);
      pad.rotation.y = R() * Math.PI * 2;
      pad.userData.bob = R() * Math.PI * 2;
      root.add(pad);
      pads.push(pad);
    }
  }

  // 🌾 cattails and reeds round each shore: tall green stalks, the cattails with their brown heads (instanced)
  const stalkGeo = new THREE.CylinderGeometry(0.7, 1.2, 1, 6);
  stalkGeo.translate(0, 0.5, 0);
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x5f8f3a, roughness: 0.8 });
  const headGeo = new THREE.CapsuleGeometry(2.6, 16, 4, 8);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.9 });
  const bladeGeo = new THREE.BoxGeometry(2.4, 1, 0.3);
  bladeGeo.translate(0, 0.5, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x6f9c40, roughness: 0.8, side: THREE.DoubleSide });
  const N = PONDS.length * 46;
  const stalks = new THREE.InstancedMesh(stalkGeo, stalkMat, N);
  const heads = new THREE.InstancedMesh(headGeo, headMat, N);
  const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, N * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), at = new THREE.Vector3();
  let n = 0, nh = 0, nb = 0;
  for (const p of PONDS) {
    for (let i = 0; i < 46; i++) {
      const a = R() * Math.PI * 2, d = 0.88 + R() * 0.22;
      const x = p.x + Math.cos(a) * p.rx * d, z = p.z + Math.sin(a) * p.rz * d;
      // (none on the side that faces the airfield, so they don't stand in front of the camera)
      const toField = Math.hypot(x, z) < Math.hypot(p.x, p.z) + Math.min(p.rx, p.rz) * 0.2;
      if (toField) continue;
      const h = 110 + R() * 170;
      e.set((R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.12);
      q.setFromEuler(e);
      m.compose(at.set(x, 0, z), q, sc.set(1, h, 1));
      stalks.setMatrixAt(n++, m);
      if (R() < 0.55) {
        m.compose(at.set(x + Math.sin(e.z) * -h, h * 0.88, z + Math.sin(e.x) * h), q, sc.set(1, 1, 1));
        heads.setMatrixAt(nh++, m);
      }
      for (let k = 0; k < 2; k++) {
        e.set((R() - 0.5) * 0.6, R() * Math.PI, (R() - 0.5) * 0.6);
        q.setFromEuler(e);
        m.compose(at.set(x + (R() - 0.5) * 8, 0, z + (R() - 0.5) * 8), q, sc.set(1 + R(), h * (0.4 + R() * 0.4), 1));
        blades.setMatrixAt(nb++, m);
      }
    }
  }
  stalks.count = n;
  heads.count = nh;
  blades.count = nb;
  for (const im of [stalks, heads, blades]) {
    im.castShadow = true;
    im.instanceMatrix.needsUpdate = true;
    root.add(im);
  }

  // 🐸 a frog sitting on the biggest pad of the east pond, looking at the airfield
  const frog = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: 0x5aa83a, roughness: 0.5 });
  const belly = new THREE.MeshStandardMaterial({ color: 0xd8e6a0, roughness: 0.6 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4ec, roughness: 0.3 });
  const black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 });
  const part = (mat: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(ball, mat);
    o.scale.set(sx, sy, sz);
    o.position.set(x, y, z);
    o.castShadow = true;
    frog.add(o);
    return o;
  };
  part(green, 13, 8, 15, 0, 8, 0);
  part(belly, 10, 5, 11, 0, 6, 3);
  part(green, 9, 6, 8, 0, 13, 9);
  const lids: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    part(green, 3.6, 3.6, 3.6, s * 5, 18, 9);
    part(white, 2.8, 2.8, 2.8, s * 5.3, 18.6, 10.6);
    part(black, 1.5, 1.8, 1.2, s * 5.6, 18.8, 12.8);
    lids.push(part(green, 3.7, 0.4, 3.7, s * 5, 21.6, 9.4));
    part(green, 4, 3, 9, s * 11, 4, -4); // (its back legs, folded)
    part(green, 2, 5, 2, s * 7, 4, 10); // (its front legs)
  }
  part(black, 6, 0.6, 1, 0, 11.5, 15.6); // (its smile)
  const p0 = PONDS[0];
  const frogPad = new THREE.Mesh(padGeo, padMats[0]);
  frogPad.scale.setScalar(20);
  frogPad.position.set(p0.x - p0.rx * 0.55, 0.45, p0.z - p0.rz * 0.3);
  frogPad.rotation.y = 2;
  root.add(frogPad);
  frog.position.set(frogPad.position.x, 0.6, frogPad.position.z);
  frog.lookAt(0, 0.6, 0);
  root.add(frog);

  // 💧 puddles on the dirt: the rain's leftovers (no lawn there, so no hiding needed)
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x6a8a90, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.7 });
  for (const s of puddleSpots(R)) {
    const pd = new THREE.Mesh(disc, puddleMat);
    pd.scale.set(2 + R() * 2.5, 1, 1.5 + R() * 2);
    pd.rotation.y = R() * Math.PI;
    pd.position.set(s.x, 0.05, s.z);
    pd.receiveShadow = true;
    root.add(pd);
  }

  let t = 0, blink = 3;
  return {
    root,
    update(dt) {
      t += dt;
      // the pads ride the water a little; the frog blinks now and then
      for (const pd of pads) pd.position.y = 0.42 + Math.sin(t * 0.8 + pd.userData.bob) * 0.12;
      blink -= dt;
      const shut = blink < 0.14;
      for (const l of lids) l.scale.y = shut ? 3.4 : 0.4;
      if (blink < 0) blink = 2 + Math.random() * 4;
    },
  };
}
