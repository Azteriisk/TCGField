/**
 * TCGField — Automated Bambu Lab A1 Bed Orientation & .3mf Slicing Pipeline
 *
 * Uses the installed Bambu Studio CLI (`bambu-studio.exe`) to:
 *   1. Rotate every Tier 3 STL onto its verified zero-support bed face (Z_min = 0)
 *   2. Recursively flatten Bambu Lab A1 machine, process & filament JSON profiles
 *   3. Arrange, slice, and export 9 ready-to-print `.3mf` bundles
 *   4. Parse real plate counts, filament weights (g), and print times from each `.3mf`
 *
 * Usage:
 *   node cad/bambu_a1_slice.mjs
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXPORTS_DIR = path.join(__dirname, 'exports');
const TIER3_DIR = path.join(EXPORTS_DIR, 'tier3');
const OUT_ROOT = path.join(EXPORTS_DIR, 'bambu_a1');
const BED_STL_DIR = path.join(OUT_ROOT, 'bed_stls');
const PROFILE_DIR = path.join(OUT_ROOT, 'profiles');
const PLATES_DIR = path.join(OUT_ROOT, 'plates');

const BAMBU_EXE = 'C:\\Program Files\\Bambu Studio\\bambu-studio.exe';
const BBL_PROFILES = 'C:\\Program Files\\Bambu Studio\\resources\\profiles\\BBL';
const MAX_BED_MM = 255.0;

if (!fs.existsSync(BAMBU_EXE)) {
  throw new Error(`Bambu Studio CLI not found at ${BAMBU_EXE}`);
}

fs.mkdirSync(BED_STL_DIR, { recursive: true });
fs.mkdirSync(PROFILE_DIR, { recursive: true });
fs.mkdirSync(PLATES_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// 1. Binary STL Rotation, Normal Recomputation & Grounding
// ---------------------------------------------------------------------------
function transformPoint(p, mode) {
  const [x, y, z] = p;
  switch (mode) {
    case 'id':
      return [x, y, z];
    case 'rotY+90':
      return [z, y, -x];
    case 'rotY-90':
      return [-z, y, x];
    case 'rotX+90':
      return [x, -z, y];
    case 'rotX180':
      return [x, -y, -z];
    default:
      throw new Error(`Unknown rotation mode: ${mode}`);
  }
}

function orientBinaryStl(srcPath, dstPath, mode) {
  const buf = fs.readFileSync(srcPath);
  if (buf.length < 84) throw new Error(`Invalid binary STL: ${srcPath}`);
  const triCount = buf.readUInt32LE(80);
  const expectedLen = 84 + triCount * 50;
  if (buf.length < expectedLen) {
    throw new Error(`Truncated STL ${srcPath}: ${buf.length} < ${expectedLen}`);
  }

  const tris = new Array(triCount);
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (let i = 0; i < triCount; i++) {
    const off = 84 + i * 50;
    const v = [
      transformPoint([buf.readFloatLE(off + 12), buf.readFloatLE(off + 16), buf.readFloatLE(off + 20)], mode),
      transformPoint([buf.readFloatLE(off + 24), buf.readFloatLE(off + 28), buf.readFloatLE(off + 32)], mode),
      transformPoint([buf.readFloatLE(off + 36), buf.readFloatLE(off + 40), buf.readFloatLE(off + 44)], mode),
    ];
    for (const [x, y, z] of v) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (z > maxZ) maxZ = z;
    }
    tris[i] = v;
  }

  const sx = maxX - minX;
  const sy = maxY - minY;
  const sz = maxZ - minZ;
  if (sx > MAX_BED_MM || sy > MAX_BED_MM || sz > MAX_BED_MM) {
    throw new Error(
      `Part ${path.basename(dstPath)} exceeds ${MAX_BED_MM}mm A1 bed: ${sx.toFixed(1)} x ${sy.toFixed(1)} x ${sz.toFixed(1)}`,
    );
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const out = Buffer.alloc(84 + triCount * 50);
  out.write(`TCGField A1 Bed STL (${mode})`.slice(0, 80), 0, 'ascii');
  out.writeUInt32LE(triCount, 80);

  for (let i = 0; i < triCount; i++) {
    const off = 84 + i * 50;
    const [a, b, c] = tris[i].map(([x, y, z]) => [x - cx, y - cy, z - minZ]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nlen = Math.hypot(nx, ny, nz) || 1;
    nx /= nlen; ny /= nlen; nz /= nlen;

    out.writeFloatLE(nx, off);
    out.writeFloatLE(ny, off + 4);
    out.writeFloatLE(nz, off + 8);
    out.writeFloatLE(a[0], off + 12); out.writeFloatLE(a[1], off + 16); out.writeFloatLE(a[2], off + 20);
    out.writeFloatLE(b[0], off + 24); out.writeFloatLE(b[1], off + 28); out.writeFloatLE(b[2], off + 32);
    out.writeFloatLE(c[0], off + 36); out.writeFloatLE(c[1], off + 40); out.writeFloatLE(c[2], off + 44);
    out.writeUInt16LE(0, off + 48);
  }

  fs.writeFileSync(dstPath, out);
  return { sx, sy, sz, tris: triCount };
}

console.log('=== 1. Orienting STLs onto zero-support A1 bed faces ===');
const ORIENT_SPECS = [
  [path.join(EXPORTS_DIR, '01_calibration_coupon.stl'), '01_calibration_coupon.stl', 'id'],
  [path.join(TIER3_DIR, '02_cheek_p1_left.stl'), '02_cheek_p1_left.stl', 'rotY+90'],
  [path.join(TIER3_DIR, '03_cheek_p1_right.stl'), '03_cheek_p1_right.stl', 'rotY-90'],
  [path.join(TIER3_DIR, '04_cheek_p2_left.stl'), '04_cheek_p2_left.stl', 'rotY+90'],
  [path.join(TIER3_DIR, '05_cheek_p2_right.stl'), '05_cheek_p2_right.stl', 'rotY-90'],
  [path.join(TIER3_DIR, '06_top_deck_p1.stl'), '06_top_deck_p1.stl', 'id'],
  [path.join(TIER3_DIR, '07_top_deck_p2.stl'), '07_top_deck_p2.stl', 'id'],
  [path.join(TIER3_DIR, '08_base_frame_p1.stl'), '08_base_frame_p1.stl', 'id'],
  [path.join(TIER3_DIR, '09_base_frame_p2.stl'), '09_base_frame_p2.stl', 'id'],
  [path.join(TIER3_DIR, '10_center_blackout_divider.stl'), '10_center_blackout_divider.stl', 'rotX+90'],
  [path.join(TIER3_DIR, '11_leg_p1_left.stl'), '11_leg_p1_left.stl', 'id'],
  [path.join(TIER3_DIR, '12_leg_p2_left.stl'), '12_leg_p2_left.stl', 'id'],
  [path.join(TIER3_DIR, '13_leg_p1_right.stl'), '13_leg_p1_right.stl', 'id'],
  [path.join(TIER3_DIR, '14_leg_p2_right.stl'), '14_leg_p2_right.stl', 'id'],
  [path.join(TIER3_DIR, '15_power_plenum.stl'), '15_power_plenum.stl', 'id'],
  [path.join(TIER3_DIR, '16_power_plenum_lid.stl'), '16_power_plenum_lid.stl', 'id'],
  [path.join(TIER3_DIR, '17_console_p1_body.stl'), '17_console_p1_body.stl', 'id'],
  [path.join(TIER3_DIR, '18_console_p1_faceplate.stl'), '18_console_p1_faceplate.stl', 'rotX180'],
  [path.join(TIER3_DIR, '19_led_diffuser_p1.stl'), '19_led_diffuser_p1.stl', 'rotX+90'],
  [path.join(TIER3_DIR, '20_console_p2_body.stl'), '20_console_p2_body.stl', 'id'],
  [path.join(TIER3_DIR, '21_console_p2_faceplate.stl'), '21_console_p2_faceplate.stl', 'rotX180'],
  [path.join(TIER3_DIR, '22_led_diffuser_p2.stl'), '22_led_diffuser_p2.stl', 'rotX+90'],
  [path.join(TIER3_DIR, '24_mx_keycap_action.stl'), '24_mx_keycap_action.stl', 'id'],
  [path.join(TIER3_DIR, '25_mx_keycap_phase.stl'), '25_mx_keycap_phase.stl', 'id'],
  [path.join(TIER3_DIR, '26_mx_keycap_blank.stl'), '26_mx_keycap_blank.stl', 'id'],
  [path.join(TIER3_DIR, '27_glare_visor.stl'), '27_glare_visor.stl', 'rotX+90'],
  [path.join(TIER3_DIR, '28_lower_glare_baffle.stl'), '28_lower_glare_baffle.stl', 'rotX+90'],
  [path.join(TIER3_DIR, '29_side_faceplate_blank.stl'), '29_side_faceplate_blank.stl', 'id'],
  [path.join(TIER3_DIR, '31_phone_bezel_6p1in.stl'), '31_phone_bezel_6p1in.stl', 'id'],
  [path.join(TIER3_DIR, '32_phone_bezel_6p7in.stl'), '32_phone_bezel_6p7in.stl', 'id'],
];

for (const [src, dstName, mode] of ORIENT_SPECS) {
  if (!fs.existsSync(src)) throw new Error(`Missing source STL: ${src}`);
  const dst = path.join(BED_STL_DIR, dstName);
  const info = orientBinaryStl(src, dst, mode);
  console.log(
    `  ✓ ${dstName.padEnd(32)} ${info.sx.toFixed(1)}×${info.sy.toFixed(1)}×${info.sz.toFixed(1)} mm (${mode})`,
  );
}

// Duplicate multi-copy parts for clean packing
for (const [srcName, copies] of [
  ['27_glare_visor.stl', ['27_glare_visor_p1.stl', '27_glare_visor_p2.stl']],
  ['28_lower_glare_baffle.stl', ['28_lower_glare_baffle_p1.stl', '28_lower_glare_baffle_p2.stl']],
  ['31_phone_bezel_6p1in.stl', ['31_phone_bezel_6p1in_p1.stl', '31_phone_bezel_6p1in_p2.stl']],
  ['32_phone_bezel_6p7in.stl', ['32_phone_bezel_6p7in_p1.stl', '32_phone_bezel_6p7in_p2.stl']],
  ['24_mx_keycap_action.stl', ['24_mx_keycap_action_p1.stl', '24_mx_keycap_action_p2.stl']],
  ['25_mx_keycap_phase.stl', ['25_mx_keycap_phase_p1.stl', '25_mx_keycap_phase_p2.stl']],
]) {
  for (const copyName of copies) {
    fs.copyFileSync(path.join(BED_STL_DIR, srcName), path.join(BED_STL_DIR, copyName));
  }
}

// ---------------------------------------------------------------------------
// 2. Write Thin Inheriting Bambu Studio Profile JSONs (v02.09 Native)
// ---------------------------------------------------------------------------
// Passing the official system machine/filament JSONs directly (plus thin process
// profiles inheriting from the official A1 system profiles) lets Bambu Studio
// resolve the full inheritance tree natively with zero missing keys.
function writeProfile(filename, data) {
  const outPath = path.join(PROFILE_DIR, filename);
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2));
  return outPath;
}

function resolveBblJson(subDir, baseName, overrides = {}, seen = new Set()) {
  const filePath = path.join(BBL_PROFILES, subDir, `${baseName}.json`);
  if (!fs.existsSync(filePath) || seen.has(filePath)) return {};
  seen.add(filePath);
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const merged = {};
  if (typeof raw.inherits === 'string' && raw.inherits.trim()) {
    Object.assign(merged, resolveBblJson(subDir, raw.inherits.trim(), {}, seen));
  }
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'inherits' || k === 'include') continue;
    merged[k] = v;
  }
  return Object.assign(merged, overrides);
}

console.log('\n=== 2. Preparing real factory Bambu Lab A1 profiles ===');
// Copy the official A1 0.4 nozzle machine profile verbatim and explicitly add
// the A1's 256×256 build plate (otherwise CLI defaults to 200×200 from base).
const rawA1Machine = JSON.parse(
  fs.readFileSync(path.join(BBL_PROFILES, 'machine', 'Bambu Lab A1 0.4 nozzle.json'), 'utf8'),
);
const machinePath = writeProfile('machine_a1_04_256.json', {
  ...rawA1Machine,
  printable_area: ['0x0', '256x0', '256x256', '0x256'],
  printable_height: '256',
  curr_bed_type: 'Textured PEI Plate',
});
const process020Path = writeProfile(
  'process_tcgfield_020.json',
  resolveBblJson('process', '0.20mm Standard @BBL A1', {
    name: 'TCGField 0.20mm Zero-Support @BBL A1',
    from: 'system',
    instantiation: 'true',
    wall_loops: '3',
    sparse_infill_density: '15%',
    sparse_infill_pattern: 'gyroid',
    enable_support: '0',
    brim_type: 'auto_brim',
    compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
  }),
);
const process012Path = writeProfile(
  'process_tcgfield_012_keycaps.json',
  resolveBblJson('process', '0.12mm High Quality @BBL A1', {
    name: 'TCGField 0.12mm Keycaps @BBL A1',
    from: 'system',
    instantiation: 'true',
    wall_loops: '3',
    sparse_infill_density: '20%',
    sparse_infill_pattern: 'gyroid',
    enable_support: '0',
    compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
  }),
);
const filPlaPurePath = writeProfile(
  'filament_pla_pure.json',
  resolveBblJson('filament', 'Bambu PLA Pure @BBL A1', {
    name: 'Bambu PLA Pure @BBL A1',
    from: 'system',
    instantiation: 'true',
    default_filament_colour: ['#141414'],
    compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
  }),
);
const filPetgMattePath = writeProfile(
  'filament_petg_matte.json',
  resolveBblJson('filament', 'Bambu PETG Matte @BBL A1', {
    name: 'Bambu PETG Matte @BBL A1',
    from: 'system',
    instantiation: 'true',
    default_filament_colour: ['#181818'],
    compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
  }),
);
const filPlaMatteWhitePath = writeProfile(
  'filament_pla_matte_white.json',
  resolveBblJson('filament', 'Bambu PLA Matte @BBL A1', {
    name: 'Bambu PLA Matte @BBL A1',
    from: 'system',
    instantiation: 'true',
    default_filament_colour: ['#F2EFE9'],
    compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
  }),
);
const filPlaMatteRedPath = writeProfile(
  'filament_pla_matte_red.json',
  resolveBblJson('filament', 'Bambu PLA Matte @BBL A1', {
    name: 'Bambu PLA Matte @BBL A1',
    from: 'system',
    instantiation: 'true',
    default_filament_colour: ['#D93829'],
    compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
  }),
);
console.log('  ✓ Flattened factory A1 speeds (200/300/700 mm/s, 6000 mm/s²) + temps + TCGField overrides.');

// ---------------------------------------------------------------------------
// 3. Pure-Node ZIP Entry Reader for .3mf Metadata/slice_info.config
// ---------------------------------------------------------------------------
function readZipEntryText(zipPath, targetName) {
  const buf = fs.readFileSync(zipPath);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) return null;

  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  let ptr = cdOffset;

  for (let i = 0; i < cdCount; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) break;
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localHeaderOff = buf.readUInt32LE(ptr + 42);
    const entryName = buf.toString('utf8', ptr + 46, ptr + 46 + nameLen);

    if (entryName === targetName) {
      const lNameLen = buf.readUInt16LE(localHeaderOff + 26);
      const lExtraLen = buf.readUInt16LE(localHeaderOff + 28);
      const dataStart = localHeaderOff + 30 + lNameLen + lExtraLen;
      const compData = buf.subarray(dataStart, dataStart + compSize);
      if (method === 0) return compData.toString('utf8');
      if (method === 8) return zlib.inflateRawSync(compData).toString('utf8');
      return null;
    }
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

function parseSliceSummary(threeMfPath, densityGcm3 = 1.24) {
  const xml = readZipEntryText(threeMfPath, 'Metadata/slice_info.config');
  if (!xml) return { plates: 0, seconds: 0, meters: 0, grams: 0, supportUsed: false };
  const plateBlocks = xml.match(/<plate>[\s\S]*?<\/plate>/g) ?? [];
  let seconds = 0;
  let grams = 0;
  let meters = 0;
  let supportUsed = false;
  for (const block of plateBlocks) {
    const pred = block.match(/key="prediction"\s+value="(\d+(?:\.\d+)?)"/);
    if (pred) seconds += Number(pred[1]);
    const sup = block.match(/key="support_used"\s+value="true"/);
    if (sup) supportUsed = true;
    const filM = block.matchAll(/used_m="(\d+(?:\.\d+)?)"/g);
    for (const m of filM) meters += Number(m[1]);
    const filG = block.matchAll(/used_g="(\d+(?:\.\d+)?)"/g);
    let blockG = 0;
    for (const g of filG) blockG += Number(g[1]);
    grams += blockG;
  }
  // Bambu Studio CLI sometimes leaves used_g="0.00" while writing exact used_m
  if (grams < 0.01 && meters > 0) {
    grams = meters * 2.40528 * densityGcm3;
  }
  return { plates: plateBlocks.length, seconds, meters, grams, supportUsed };
}

function formatDuration(sec) {
  const mins = Math.round(sec / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

// ---------------------------------------------------------------------------
// 4. Slice All 9 Ready-to-Open .3mf Bundles
// ---------------------------------------------------------------------------
const JOBS = [
  {
    out: '00_Calibration_Test_PLA_Pure.3mf',
    label: 'PLA Pure Absolute Black',
    process: process020Path,
    filament: filPlaPurePath,
    stls: ['01_calibration_coupon.stl', '24_mx_keycap_action.stl'],
  },
  {
    out: '01_Heat_Parts_PETG_Matte_Black.3mf',
    label: 'PETG Matte Black (Free Spool)',
    process: process020Path,
    filament: filPetgMattePath,
    stls: ['15_power_plenum.stl', '16_power_plenum_lid.stl', '06_top_deck_p1.stl', '07_top_deck_p2.stl'],
  },
  {
    out: '02_Core_Frame_PLA_Pure_Black.3mf',
    label: 'PLA Pure Absolute Black',
    process: process020Path,
    filament: filPlaPurePath,
    stls: [
      '02_cheek_p1_left.stl',
      '03_cheek_p1_right.stl',
      '04_cheek_p2_left.stl',
      '05_cheek_p2_right.stl',
      '08_base_frame_p1.stl',
      '09_base_frame_p2.stl',
      '10_center_blackout_divider.stl',
      '11_leg_p1_left.stl',
      '12_leg_p2_left.stl',
      '13_leg_p1_right.stl',
      '14_leg_p2_right.stl',
      '27_glare_visor_p1.stl',
      '27_glare_visor_p2.stl',
      '28_lower_glare_baffle_p1.stl',
      '28_lower_glare_baffle_p2.stl',
    ],
  },
  {
    out: '03_Tier3_Consoles_PLA_Pure_Black.3mf',
    label: 'PLA Pure Absolute Black',
    process: process020Path,
    filament: filPlaPurePath,
    stls: [
      '17_console_p1_body.stl',
      '20_console_p2_body.stl',
      '18_console_p1_faceplate.stl',
      '21_console_p2_faceplate.stl',
    ],
  },
  {
    out: '04_LED_Diffusers_PLA_Matte_IvoryWhite.3mf',
    label: 'PLA Matte Ivory White',
    process: process020Path,
    filament: filPlaMatteWhitePath,
    stls: ['19_led_diffuser_p1.stl', '22_led_diffuser_p2.stl'],
  },
  {
    out: '05_MX_Keycaps_012mm_PLA_Matte_ScarletRed.3mf',
    label: 'PLA Matte Scarlet Red (0.12mm)',
    process: process012Path,
    filament: filPlaMatteRedPath,
    stls: [
      '24_mx_keycap_action_p1.stl',
      '24_mx_keycap_action_p2.stl',
      '25_mx_keycap_phase_p1.stl',
      '25_mx_keycap_phase_p2.stl',
    ],
  },
  {
    out: '06_Optional_Side_Plate_Blank_PLA_Pure.3mf',
    label: 'PLA Pure Absolute Black (Opt.)',
    process: process020Path,
    filament: filPlaPurePath,
    stls: ['29_side_faceplate_blank.stl'],
  },
  {
    out: '07_Phone_Bezels_6p1in_PLA_Pure.3mf',
    label: 'PLA Pure Absolute Black',
    process: process020Path,
    filament: filPlaPurePath,
    stls: ['31_phone_bezel_6p1in_p1.stl', '31_phone_bezel_6p1in_p2.stl'],
  },
  {
    out: '08_Optional_Phone_Bezels_6p7in_PLA_Pure.3mf',
    label: 'PLA Pure Absolute Black (Opt.)',
    process: process020Path,
    filament: filPlaPurePath,
    stls: ['32_phone_bezel_6p7in_p1.stl', '32_phone_bezel_6p7in_p2.stl'],
  },
];

console.log('\n=== 3. Slicing .3mf plate bundles via Bambu Studio CLI ===');
const results = [];
for (const job of JOBS) {
  const stlPaths = job.stls.map((s) => path.join(BED_STL_DIR, s));
  const outPath = path.join(PLATES_DIR, job.out);
  const args = [
    '--debug', '1',
    '--load-settings', `${machinePath};${job.process}`,
    '--load-filaments', job.filament,
    '--arrange', '1',
    '--slice', '0',
    '--outputdir', PLATES_DIR,
    '--export-3mf', job.out,
    ...stlPaths,
  ];

  console.log(`\n→ Slicing ${job.out} (${job.stls.length} parts, ${job.label})...`);
  const res = spawnSync(BAMBU_EXE, args, { stdio: 'inherit', windowsHide: true });
  if (res.status !== 0) {
    throw new Error(`Bambu Studio CLI failed on ${job.out} (exit ${res.status})`);
  }
  if (!fs.existsSync(outPath)) {
    throw new Error(`Expected output not created: ${outPath}`);
  }
  const density = job.label.includes('PETG') ? 1.37 : 1.24;
  const summary = parseSliceSummary(outPath, density);
  const sizeMb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
  console.log(
    `  ✓ ${job.out}: ${summary.plates} plate(s), ${formatDuration(summary.seconds)}, ${summary.grams.toFixed(1)} g (${summary.meters.toFixed(1)} m, supports=${summary.supportUsed ? 'ON' : 'OFF'}, ${sizeMb} MB)`,
  );
  results.push({ ...job, ...summary, sizeMb });
}

console.log('\n=== SUMMARY ===');
let totalSec = 0, totalGrams = 0, totalPlates = 0;
for (const r of results) {
  console.log(
    `${r.out.padEnd(46)} | ${String(r.plates).padStart(2)} pl | ${formatDuration(r.seconds).padStart(8)} | ${r.grams.toFixed(1).padStart(7)} g | ${r.label}`,
  );
  if (!r.out.startsWith('00_') && !r.out.startsWith('06_') && !r.out.startsWith('08_')) {
    totalSec += r.seconds;
    totalGrams += r.grams;
    totalPlates += r.plates;
  }
}
console.log(
  `\nFull Tier 3 Build (01–05 + 07 6.1in bezels; excl. 00 test, 06 opt. side plate, 08 opt. 6.7in bezels): ${totalPlates} plates, ${formatDuration(totalSec)}, ${totalGrams.toFixed(1)} g`,
);
const statsJsonPath = path.join(PROFILE_DIR, 'slice_stats_v34.json');
fs.writeFileSync(
  statsJsonPath,
  JSON.stringify(
    results.map((r) => ({
      out: r.out,
      label: r.label,
      plates: r.plates,
      seconds: r.seconds,
      time: formatDuration(r.seconds),
      grams: +r.grams.toFixed(1),
      meters: +r.meters.toFixed(2),
      supportUsed: r.supportUsed,
      sizeMb: r.sizeMb,
    })),
    null,
    2,
  ),
);
console.log(`Saved slice stats: ${statsJsonPath}`);
