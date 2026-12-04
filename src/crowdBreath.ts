// ============================================================================
// crowdBreath.ts — 😮‍💨 THE TRAVELLERS BREATHE (v1.4.0)
//
// Joshua, 2026-12-03: "I didn't see their chests moving as they breathe… even the male models should show the
// breathing… It does in GDM"; then: "enable live for any pregnant females, but if they are farther than 10m from the
// player's ant, it won't be live but frozen 🥶".
//
// The crowd only had the builder's BONE breath (humanPose.ts: the chest tipped back under a degree, 15 times a minute),
// which nobody can see on a 9 mm traveller. This is the builder's SKIN breath (vendor/ccbs/sarahlab/breathSkin.ts, the
// same code GDM uses): her chest's front forward and its sides out, her belly forward, worked out in her body's vertex
// shader. Her painted clothes are drawn on her skin, so they breathe with her.
//
//  - Her trunk's width table is laid from her shaped body (her belly and bust baked in) the first time she comes near,
//    and kept for everyone of that shape (`tableFor`: a few dozen numbers a shape).
//  - Each breath's size is the builder's own: the air breathed in, shared between her chest and her belly as research
//    measures it standing (59.5% chest), each move sweeping exactly its share (`breathVolumes`).
//  - Within LIVE_M metres of the player's ant she breathes; further off she is FROZEN as she was (nothing is worked out
//    for her). A metre is a person's own, as everywhere in the crowd.
//
// The numbers are the builder's (actor/vitals.ts) where it says so; the rest is GAME TUNING.
// ============================================================================
import * as THREE from 'three';
import { BREATH_GLSL, breathVolumes, createBreathUniforms, layBreathTable, type BreathMarks, type BreathUniforms } from './vendor/ccbs/sarahlab/breathSkin';

/** Within this many of her own metres of the player's ant she breathes; further off she is frozen. (Joshua's 10 m) */
export const LIVE_M = 10;

/** Where her breath's moves are anchored, in her rest metres. MEASURED in the builder: hers off her own skeleton
 * (src/data/pelvis/v2.json, src/data/thorax/v2.json), his off the skeleton laid in him (SarahLabScene.ts MALE_BREATH_MARKS). */
export const HER_MARKS: BreathMarks = Object.freeze({ pubisTop: 0.86997, xiphoid: 1.20363, sternumTop: 1.36821, midX: 0.00332, ribsLowest: 1.08736 });
export const HIS_MARKS: BreathMarks = Object.freeze({ pubisTop: 0.85004, xiphoid: 1.19362, sternumTop: 1.38610, midX: 0.00332, ribsLowest: 1.07166 });

/**
 * A breath. The builder's own numbers (actor/vitals.ts): a quiet breath 0.5 L, 14 a minute, breathing in over 40% of it
 * (`BREATHING.inRest`); his the same at rest; pregnant at term a breath 40% bigger and 2 more a minute, her lower ribs
 * swinging out 1.86 times as far (`PREGNANT_FLARE`); standing, her chest takes 59.5% of each breath (Bai et al. 2024).
 * Walking (GAME TUNING, about the builder's WALK): 0.9 L, 18 a minute. A breath eases to its new size over `ease` s.
 */
export const CROWD_BREATH = Object.freeze({
  tidalL: 0.5, perMinute: 14, walkTidalL: 0.9, walkPerMinute: 18,
  pregnantTidal: 0.4, pregnantPerMinute: 2, pregnantFlare: 1.86,
  inhale: 0.4, chestShare: 0.595, ease: 3,
  /** each person's own pace, ± this share (so a crowd never breathes in step) */
  jitter: 0.12,
});

/** One shape's laid breath: its trunk's width table and the air each move sweeps at 1 m. */
export interface BreathTable { slices: THREE.Vector4[]; marks: THREE.Vector4; ribsLowest: number; chest: number; belly: number }

/** Everything the crowd needs of one body file to lay a table: its points, its shapes, which points are its arms', its triangles. */
export interface BreathSource {
  position: THREE.BufferAttribute;
  morphs: THREE.BufferAttribute[];
  relative: boolean;
  dict: Record<string, number>;
  /** each point's share on her arms' bones */
  arm: Float32Array;
  index: ArrayLike<number>;
  /** her geometry to her rest frame (metres) */
  toRest: THREE.Matrix4;
  marks: BreathMarks;
  tables: Map<string, BreathTable>;
}

/** Her shapes that change her trunk (her face's don't): the key a table is kept under, two decimals each. */
export function shapeKey(shape: Record<string, number>): string {
  return Object.entries(shape)
    .filter(([name, w]) => !name.startsWith('face') && Math.abs(w) > 0.005)
    .map(([name, w]) => `${name}:${w.toFixed(2)}`)
    .sort()
    .join('|');
}

/** Lay (or find) the table for a body of this shape: her points with her shapes on, into her rest metres. */
export function tableFor(src: BreathSource, shape: Record<string, number>): BreathTable {
  const key = shapeKey(shape);
  const kept = src.tables.get(key);
  if (kept) return kept;
  const n = src.position.count, rest = new Float32Array(n * 3), v = new THREE.Vector3();
  const on: [THREE.BufferAttribute, number][] = [];
  for (const [name, w] of Object.entries(shape)) {
    const k = src.dict[name];
    if (k !== undefined && src.morphs[k] && !name.startsWith('face') && Math.abs(w) > 1e-4) on.push([src.morphs[k], w]);
  }
  for (let i = 0; i < n; i++) {
    let x = src.position.getX(i), y = src.position.getY(i), z = src.position.getZ(i);
    for (const [m, w] of on) {
      if (src.relative) { x += m.getX(i) * w; y += m.getY(i) * w; z += m.getZ(i) * w; }
      else { x += (m.getX(i) - src.position.getX(i)) * w; y += (m.getY(i) - src.position.getY(i)) * w; z += (m.getZ(i) - src.position.getZ(i)) * w; }
    }
    v.set(x, y, z).applyMatrix4(src.toRest).toArray(rest, i * 3);
  }
  const u = createBreathUniforms();
  layBreathTable(u, rest, src.arm, src.marks);
  const swept = breathVolumes(u, rest, src.index);
  const table: BreathTable = {
    slices: u.breathSlices.value,
    marks: u.breathMarks.value,
    ribsLowest: u.breath.value.w,
    chest: Math.max(1e-6, swept.chest),
    belly: Math.max(1e-6, swept.belly),
  };
  src.tables.set(key, table);
  return table;
}

/** A person's breath: her own uniforms (read by every one of her body's materials) and where she is in a breath. */
export interface PersonBreath {
  u: BreathUniforms & { breathRest: { value: THREE.Matrix4 }; breathUnits: { value: THREE.Matrix3 } };
  shape: Record<string, number>;
  table: BreathTable | null;
  /** 0..1 how far through a breath */
  cycle: number;
  /** her own pace (× the breath's rate) */
  pace: number;
  /** her breath's size now (litres), easing to what she is doing */
  tidalL: number;
  /** how far into a pregnancy, 0..1 (her belly 0 to 100%) */
  carrying: number;
}

export function newPersonBreath(toRest: THREE.Matrix4, shape: Record<string, number>, bumpPercent: number, rand: () => number): PersonBreath {
  const u = Object.assign(createBreathUniforms(), {
    breathRest: { value: toRest },
    breathUnits: { value: new THREE.Matrix3().setFromMatrix4(toRest).invert() },
  });
  const carrying = Math.min(1, Math.max(0, bumpPercent / 100));
  u.breath.value.z = 1 + (CROWD_BREATH.pregnantFlare - 1) * carrying;
  return { u, shape, table: null, cycle: rand(), pace: 1 + (rand() * 2 - 1) * CROWD_BREATH.jitter, tidalL: CROWD_BREATH.tidalL, carrying };
}

/** Put a laid table on her uniforms. */
export function wearTable(b: PersonBreath, t: BreathTable) {
  b.table = t;
  b.u.breathSlices.value = t.slices;
  b.u.breathMarks.value.copy(t.marks);
  b.u.breath.value.w = t.ribsLowest;
}

/** How full of air she is through a breath (0..1): in over `inhale` of it, out over the rest, each a smooth half-wave. */
export function breathShape(cycle: number, inhale = CROWD_BREATH.inhale): number {
  const c = cycle - Math.floor(cycle);
  return c < inhale ? (1 - Math.cos((Math.PI * c) / inhale)) / 2 : (1 + Math.cos((Math.PI * (c - inhale)) / (1 - inhale))) / 2;
}

/** One step of her breath (dt seconds; walking or standing): her chest's and belly's moves now, in her uniforms. */
export function stepBreath(b: PersonBreath, dt: number, walking: boolean) {
  const B = CROWD_BREATH, q = b.carrying;
  const want = (walking ? B.walkTidalL : B.tidalL) * (1 + B.pregnantTidal * q);
  b.tidalL += (want - b.tidalL) * Math.min(1, dt / B.ease);
  const perMinute = (walking ? B.walkPerMinute : B.perMinute) + B.pregnantPerMinute * q;
  b.cycle = (b.cycle + (dt * perMinute * b.pace) / 60) % 1;
  const t = b.table, A = b.u.breath.value;
  if (!t) { A.x = 0; A.y = 0; return; }
  const air = (b.tidalL * breathShape(b.cycle)) / 1000; // (m³)
  A.x = (B.chestShare * air) / t.chest;
  A.y = ((1 - B.chestShare) * air) / t.belly;
}

/** The vertex shader's part: her breath's move, laid on her shaped point before her bones carry it. */
export function breathShader(shader: { uniforms: Record<string, unknown>; vertexShader: string }, b: PersonBreath) {
  const u = b.u;
  Object.assign(shader.uniforms, {
    uBreath: u.breath, uBreathFull: u.breathFull, uBreathMarks: u.breathMarks, uBreathSlices: u.breathSlices,
    uBreathRest: u.breathRest, uBreathUnits: u.breathUnits,
  });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${BREATH_GLSL}\nuniform mat4 uBreathRest;\nuniform mat3 uBreathUnits;`)
    .replace('#include <skinning_vertex>', 'transformed += uBreathUnits * breathMove((uBreathRest * vec4(transformed, 1.0)).xyz);\n#include <skinning_vertex>');
}

/** Her geometry to her rest frame (metres), as the builder reads it: her mesh at its bind, in its file's own frame. */
export function restOfMesh(mesh: THREE.SkinnedMesh, root: THREE.Object3D): THREE.Matrix4 {
  root.updateMatrixWorld(true);
  const sk = mesh.skeleton, bone = sk.bones[0];
  const skin = new THREE.Matrix4().copy(mesh.bindMatrixInverse).multiply(bone.matrixWorld).multiply(sk.boneInverses[0]).multiply(mesh.bindMatrix);
  return new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld).multiply(skin);
}
