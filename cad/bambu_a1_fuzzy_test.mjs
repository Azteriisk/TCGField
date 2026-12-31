/**
 * TCGField — 0.16 mm Cosmetic & Subtle Fuzzy-Skin Setup for Bambu Lab A1 Combo
 *
 * 1. Installs two editable Bambu Studio user presets into BOTH:
 *      - %APPDATA%\BambuStudio\user\default\process\
 *      - %APPDATA%\BambuStudio\user\4072224027\process\
 *    so they appear immediately in Bambu Studio's Process dropdown:
 *      - TCGField 0.16mm Cosmetic @BBL A1      (0.16mm, 120 mm/s outer wall, aligned seams, NO fuzzy skin)
 *      - TCGField 0.16mm Subtle Fuzzy @BBL A1  (0.16mm, 120 mm/s outer wall, Contour fuzzy 0.10/0.30, random seams)
 *
 * 2. Generates 4 small chamfered finish-test swatch STLs (36 x 18 x 22 mm)
 *    with raised top index pips (1, 2, 3, 4 pips so you can tell them apart off the bed!)
 *    and builds TWO editable, zero-support .3mf bundles in cad/exports/bambu_a1/plates/:
 *      - 00_Fuzzy_Skin_Swatches_016mm_PLA_Pure.3mf (4 side-by-side variants on 1 quick plate)
 *      - 00_Calibration_Test_016mm_Fuzzy_PLA_Pure.3mf (real 01_calibration_coupon.stl fit + finish check)
 *
 * Usage:
 *   node cad/bambu_a1_fuzzy_test.mjs
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_ROOT = path.join(__dirname, 'exports', 'bambu_a1');
const BED_STL_DIR = path.join(OUT_ROOT, 'bed_stls');
const PROFILE_DIR = path.join(OUT_ROOT, 'profiles');
const PLATES_DIR = path.join(OUT_ROOT, 'plates');

const BAMBU_EXE = 'C:\\Program Files\\Bambu Studio\\bambu-studio.exe';
const BBL_PROFILES = 'C:\\Program Files\\Bambu Studio\\resources\\profiles\\BBL';
const USER_PROCESS_DIRS = [
  'C:\\Users\\thera\\AppData\\Roaming\\BambuStudio\\user\\default\\process',
  'C:\\Users\\thera\\AppData\\Roaming\\BambuStudio\\user\\4072224027\\process',
];

fs.mkdirSync(BED_STL_DIR, { recursive: true });
fs.mkdirSync(PROFILE_DIR, { recursive: true });
fs.mkdirSync(PLATES_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// 1. Helpers: JSON flattening & minimal ZIP read/write
// ---------------------------------------------------------------------------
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

function writeJson(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2));
  return filePath;
}

// CRC32 table for rewriting .3mf ZIP entries cleanly in pure Node
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function readZipEntries(zipPath) {
  const buf = fs.readFileSync(zipPath);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error(`Invalid ZIP: ${zipPath}`);
  const cdOff = buf.readUInt32LE(eocd + 16);
  const count = buf.readUInt16LE(eocd + 10);
  const entries = [];
  let ptr = cdOff;
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOff = buf.readUInt32LE(ptr + 42);
    const name = buf.toString('utf8', ptr + 46, ptr + 46 + nameLen);
    const dataStart = localOff + 30 + buf.readUInt16LE(localOff + 26) + buf.readUInt16LE(localOff + 28);
    const rawComp = buf.subarray(dataStart, dataStart + compSize);
    const data = method === 0 ? Buffer.from(rawComp) : zlib.inflateRawSync(rawComp);
    entries.push({ name, data });
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function writeZipEntries(zipPath, entries) {
  const locals = [];
  const cds = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const comp = zlib.deflateRawSync(data);
    const lh = Buffer.alloc(30 + nameBuf.length);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4); // version needed
    lh.writeUInt16LE(0, 6);  // flags
    lh.writeUInt16LE(8, 8);  // deflate
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    nameBuf.copy(lh, 30);

    const cd = Buffer.alloc(46 + nameBuf.length);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0, 8);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt16LE(0, 12);
    cd.writeUInt16LE(0, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE(0, 38);
    cd.writeUInt32LE(offset, 42);
    nameBuf.copy(cd, 46);

    locals.push(lh, comp);
    cds.push(cd);
    offset += lh.length + comp.length;
  }
  const cdBuf = Buffer.concat(cds);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  fs.writeFileSync(zipPath, Buffer.concat([...locals, cdBuf, eocd]));
}

function parseSliceSummary(threeMfPath, densityGcm3 = 1.24) {
  const entries = readZipEntries(threeMfPath);
  const si = entries.find((e) => e.name === 'Metadata/slice_info.config');
  if (!si) return { plates: 0, seconds: 0, meters: 0, grams: 0, supportUsed: false };
  const xml = si.data.toString('utf8');
  const plateBlocks = xml.match(/<plate>[\s\S]*?<\/plate>/g) ?? [];
  let seconds = 0, grams = 0, meters = 0, supportUsed = false;
  for (const block of plateBlocks) {
    const pred = block.match(/key="prediction"\s+value="(\d+(?:\.\d+)?)"/);
    if (pred) seconds += Number(pred[1]);
    if (/key="support_used"\s+value="true"/.test(block)) supportUsed = true;
    for (const m of block.matchAll(/used_m="(\d+(?:\.\d+)?)"/g)) meters += Number(m[1]);
    for (const g of block.matchAll(/used_g="(\d+(?:\.\d+)?)"/g)) grams += Number(g[1]);
  }
  if (grams < 0.01 && meters > 0) grams = meters * 2.40528 * densityGcm3;
  return { plates: plateBlocks.length, seconds, meters, grams, supportUsed };
}

function formatDuration(sec) {
  const mins = Math.round(sec / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

// ---------------------------------------------------------------------------
// 2. Install User Process Presets (both default & signed-in account folders)
// ---------------------------------------------------------------------------
console.log('=== 1. Installing 0.16 mm cosmetic & fuzzy-skin user presets ===');
const userPresetCosmetic = {
  type: 'process',
  name: 'TCGField 0.16mm Cosmetic @BBL A1',
  inherits: '0.16mm Optimal @BBL A1',
  from: 'User',
  version: '02.00.00.00',
  is_custom_defined: '0',
  wall_loops: '3',
  sparse_infill_density: '15%',
  sparse_infill_pattern: 'gyroid',
  enable_support: '0',
  brim_type: 'auto_brim',
  outer_wall_speed: ['120'],
  seam_position: 'aligned',
  fuzzy_skin: 'none',
  compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
};

const userPresetFuzzy = {
  type: 'process',
  name: 'TCGField 0.16mm Subtle Fuzzy @BBL A1',
  inherits: '0.16mm Optimal @BBL A1',
  from: 'User',
  version: '02.00.00.00',
  is_custom_defined: '0',
  wall_loops: '3',
  sparse_infill_density: '15%',
  sparse_infill_pattern: 'gyroid',
  enable_support: '0',
  brim_type: 'auto_brim',
  outer_wall_speed: ['120'],
  seam_position: 'random',
  fuzzy_skin: 'external',
  fuzzy_skin_mode: 'displacement',
  fuzzy_skin_noise_type: 'classic',
  fuzzy_skin_first_layer: '0',
  fuzzy_skin_point_distance: '0.3',
  fuzzy_skin_thickness: '0.1',
  compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
};

for (const dir of USER_PROCESS_DIRS) {
  writeJson(path.join(dir, 'TCGField 0.16mm Cosmetic @BBL A1.json'), userPresetCosmetic);
  writeJson(path.join(dir, 'TCGField 0.16mm Subtle Fuzzy @BBL A1.json'), userPresetFuzzy);
  console.log(`  ✓ Installed both presets in ${dir}`);
}

// Flattened profiles for Bambu Studio CLI (external JSONs can't resolve inherits)
const machinePath = path.join(PROFILE_DIR, 'machine_a1_04_256.json');
const filPlaPurePath = path.join(PROFILE_DIR, 'filament_pla_pure.json');
if (!fs.existsSync(machinePath) || !fs.existsSync(filPlaPurePath)) {
  throw new Error('Run cad/bambu_a1_slice.mjs first (missing machine_a1_04_256.json / filament_pla_pure.json).');
}

const procCosmeticFlatPath = writeJson(
  path.join(PROFILE_DIR, 'process_tcgfield_016_cosmetic.json'),
  resolveBblJson('process', '0.16mm Optimal @BBL A1', {
    name: 'TCGField 0.16mm Cosmetic @BBL A1',
    from: 'system',
    instantiation: 'true',
    wall_loops: '3',
    sparse_infill_density: '15%',
    sparse_infill_pattern: 'gyroid',
    enable_support: '0',
    brim_type: 'auto_brim',
    outer_wall_speed: ['120'],
    seam_position: 'aligned',
    fuzzy_skin: 'none',
    compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
  }),
);

const procFuzzyFlatPath = writeJson(
  path.join(PROFILE_DIR, 'process_tcgfield_016_fuzzy.json'),
  resolveBblJson('process', '0.16mm Optimal @BBL A1', {
    name: 'TCGField 0.16mm Subtle Fuzzy @BBL A1',
    from: 'system',
    instantiation: 'true',
    wall_loops: '3',
    sparse_infill_density: '15%',
    sparse_infill_pattern: 'gyroid',
    enable_support: '0',
    brim_type: 'auto_brim',
    outer_wall_speed: ['120'],
    seam_position: 'random',
    fuzzy_skin: 'external',
    fuzzy_skin_mode: 'displacement',
    fuzzy_skin_noise_type: 'classic',
    fuzzy_skin_first_layer: '0',
    fuzzy_skin_point_distance: '0.3',
    fuzzy_skin_thickness: '0.1',
    compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
  }),
);

// ---------------------------------------------------------------------------
// 3. Build 4 Watertight Swatch STLs with 1–4 Raised Top Index Pips
// ---------------------------------------------------------------------------
console.log('\n=== 2. Generating 4 watertight finish-swatch STLs (36 x 18 x 22 mm) ===');
function addBox(tris, x0, x1, y0, y1, z0, z1) {
  const p = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const quads = [
    [0, 3, 2, 1], // -Z
    [4, 5, 6, 7], // +Z
    [0, 1, 5, 4], // -Y
    [1, 2, 6, 5], // +X
    [2, 3, 7, 6], // +Y
    [3, 0, 4, 7], // -X
  ];
  for (const [a, b, c, d] of quads) {
    tris.push([p[a], p[b], p[c]]);
    tris.push([p[a], p[c], p[d]]);
  }
}

function writeBinaryStl(filePath, headerText, tris) {
  const buf = Buffer.alloc(84 + tris.length * 50);
  buf.write(headerText.slice(0, 80), 0, 'ascii');
  buf.writeUInt32LE(tris.length, 80);
  for (let i = 0; i < tris.length; i++) {
    const off = 84 + i * 50;
    const [a, b, c] = tris[i];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    buf.writeFloatLE(nx / l, off);
    buf.writeFloatLE(ny / l, off + 4);
    buf.writeFloatLE(nz / l, off + 8);
    buf.writeFloatLE(a[0], off + 12); buf.writeFloatLE(a[1], off + 16); buf.writeFloatLE(a[2], off + 20);
    buf.writeFloatLE(b[0], off + 24); buf.writeFloatLE(b[1], off + 28); buf.writeFloatLE(b[2], off + 32);
    buf.writeFloatLE(c[0], off + 36); buf.writeFloatLE(c[1], off + 40); buf.writeFloatLE(c[2], off + 44);
    buf.writeUInt16LE(0, off + 48);
  }
  fs.writeFileSync(filePath, buf);
}

const SWATCHES = [
  {
    file: 'swatch_1_smooth_016mm.stl',
    pips: 1,
    label: 'Smooth 0.16mm (Aligned seam, 120mm/s outer)',
    meta: { fuzzy_skin: 'none', seam_position: 'aligned' },
  },
  {
    file: 'swatch_2_fuzzy_008_025.stl',
    pips: 2,
    label: 'Ultra-Fine Fuzzy (t=0.08mm, d=0.25mm, Random)',
    meta: {
      fuzzy_skin: 'external',
      fuzzy_skin_mode: 'displacement',
      fuzzy_skin_noise_type: 'classic',
      fuzzy_skin_first_layer: '0',
      fuzzy_skin_thickness: '0.08',
      fuzzy_skin_point_distance: '0.25',
      seam_position: 'random',
    },
  },
  {
    file: 'swatch_3_fuzzy_010_030.stl',
    pips: 3,
    label: 'Sweet-Spot Fuzzy (t=0.10mm, d=0.30mm, Random)',
    meta: {
      fuzzy_skin: 'external',
      fuzzy_skin_mode: 'displacement',
      fuzzy_skin_noise_type: 'classic',
      fuzzy_skin_first_layer: '0',
      fuzzy_skin_thickness: '0.1',
      fuzzy_skin_point_distance: '0.3',
      seam_position: 'random',
    },
  },
  {
    file: 'swatch_4_fuzzy_012_035.stl',
    pips: 4,
    label: 'Medium-Fine Fuzzy (t=0.12mm, d=0.35mm, Random)',
    meta: {
      fuzzy_skin: 'external',
      fuzzy_skin_mode: 'displacement',
      fuzzy_skin_noise_type: 'classic',
      fuzzy_skin_first_layer: '0',
      fuzzy_skin_thickness: '0.12',
      fuzzy_skin_point_distance: '0.35',
      seam_position: 'random',
    },
  },
];

for (const sw of SWATCHES) {
  const tris = [];
  // Main vertical-wall block: 36 x 18 x 22 mm centered in X/Y, grounded at Z=0
  addBox(tris, -18, 18, -9, 9, 0, 22);
  // 1..4 raised top index pips (overlap 0.4 mm downward so union stays solid in slicer)
  const spacing = 7.0;
  const xStart = -((sw.pips - 1) * spacing) / 2;
  for (let i = 0; i < sw.pips; i++) {
    const cx = xStart + i * spacing;
    addBox(tris, cx - 2.0, cx + 2.0, -2.0, 2.0, 21.6, 23.6);
  }
  const outStl = path.join(BED_STL_DIR, sw.file);
  writeBinaryStl(outStl, `TCGField Finish Swatch (${sw.pips} pip)`, tris);
  console.log(`  ✓ ${sw.file.padEnd(30)} (${sw.pips} top pip${sw.pips > 1 ? 's' : ''}) -> ${sw.label}`);
}

// ---------------------------------------------------------------------------
// 4. Slice Editable .3mf Bundles & Inject Per-Object Swatch Overrides
// ---------------------------------------------------------------------------
console.log('\n=== 3. Building 00_Fuzzy_Skin_Swatches_016mm_PLA_Pure.3mf ===');
const swatchOutName = '00_Fuzzy_Skin_Swatches_016mm_PLA_Pure.3mf';
const swatchOutPath = path.join(PLATES_DIR, swatchOutName);
const swatchStls = SWATCHES.map((s) => path.join(BED_STL_DIR, s.file));

// Step 4a: Arrange & export editable multi-object .3mf (without slicing yet)
let res = spawnSync(
  BAMBU_EXE,
  [
    '--debug', '1',
    '--load-settings', `${machinePath};${procCosmeticFlatPath}`,
    '--load-filaments', filPlaPurePath,
    '--arrange', '1',
    '--outputdir', PLATES_DIR,
    '--export-3mf', swatchOutName,
    ...swatchStls,
  ],
  { stdio: 'inherit', windowsHide: true },
);
if (res.status !== 0 || !fs.existsSync(swatchOutPath)) {
  throw new Error(`Bambu Studio failed creating ${swatchOutName} (exit ${res.status})`);
}

// Step 4b: Inject per-object fuzzy_skin + seam_position metadata into model_settings.config
const entries = readZipEntries(swatchOutPath);
const msEntry = entries.find((e) => e.name === 'Metadata/model_settings.config');
if (!msEntry) throw new Error('Missing Metadata/model_settings.config in swatch .3mf');
let msXml = msEntry.data.toString('utf8');

for (const sw of SWATCHES) {
  const objBlockRe = new RegExp(
    `(<object id="\\d+">\\s*<metadata key="name" value="${sw.file.replace(/\./g, '\\.')}"\\s*\\/>[\\s\\S]*?<metadata key="extruder" value="\\d+"\\s*\\/>)`,
  );
  if (!objBlockRe.test(msXml)) {
    throw new Error(`Could not locate <object> block for ${sw.file} in model_settings.config`);
  }
  const injected = Object.entries(sw.meta)
    .map(([k, v]) => `\n    <metadata key="${k}" value="${v}"/>`)
    .join('');
  msXml = msXml.replace(objBlockRe, `$1${injected}`);
}
msEntry.data = Buffer.from(msXml, 'utf8');
writeZipEntries(swatchOutPath, entries);

// Step 4c: Re-load the edited .3mf and slice it cleanly via Bambu Studio CLI
const swatchTmpSliced = '00_Fuzzy_Skin_Swatches_sliced_tmp.3mf';
const swatchTmpPath = path.join(PLATES_DIR, swatchTmpSliced);
res = spawnSync(
  BAMBU_EXE,
  [
    '--debug', '1',
    '--slice', '0',
    '--outputdir', PLATES_DIR,
    '--export-3mf', swatchTmpSliced,
    swatchOutPath,
  ],
  { stdio: 'inherit', windowsHide: true },
);
if (res.status !== 0 || !fs.existsSync(swatchTmpPath)) {
  throw new Error(`Bambu Studio failed slicing per-object swatch .3mf (exit ${res.status})`);
}
fs.renameSync(swatchTmpPath, swatchOutPath);

// Verify per-object metadata AND real G-code path stats survived slicing!
const swSummary = parseSliceSummary(swatchOutPath, 1.24);
const swEntries = readZipEntries(swatchOutPath);
const swMs = swEntries.find((e) => e.name === 'Metadata/model_settings.config')?.data.toString('utf8') ?? '';
const swPs = JSON.parse(swEntries.find((e) => e.name === 'Metadata/project_settings.config')?.data.toString('utf8') ?? '{}');
const swMetaOk = SWATCHES.every((s) => swMs.includes(`value="${s.file}"`) && swMs.includes(`key="fuzzy_skin" value="${s.meta.fuzzy_skin}"`));
const gcodeEntry = swEntries.find((e) => /Metadata\/plate_1\.gcode/i.test(e.name));
const hasGcode = Boolean(gcodeEntry);
console.log(
  `  ✓ ${swatchOutName}: ${swSummary.plates} plate(s), ${formatDuration(swSummary.seconds)}, ${swSummary.grams.toFixed(1)} g (${swSummary.meters.toFixed(1)} m, supports=${swSummary.supportUsed ? 'ON' : 'OFF'}, layer=${swPs.layer_height}mm, outer=${swPs.outer_wall_speed}, meta_preserved=${swMetaOk}, gcode=${hasGcode})`,
);

console.log('\n=== 4. Building 00_Calibration_Test_016mm_Fuzzy_PLA_Pure.3mf ===');
const calOutName = '00_Calibration_Test_016mm_Fuzzy_PLA_Pure.3mf';
const calOutPath = path.join(PLATES_DIR, calOutName);
res = spawnSync(
  BAMBU_EXE,
  [
    '--debug', '1',
    '--load-settings', `${machinePath};${procFuzzyFlatPath}`,
    '--load-filaments', filPlaPurePath,
    '--arrange', '1',
    '--slice', '0',
    '--outputdir', PLATES_DIR,
    '--export-3mf', calOutName,
    path.join(BED_STL_DIR, '01_calibration_coupon.stl'),
  ],
  { stdio: 'inherit', windowsHide: true },
);
if (res.status !== 0 || !fs.existsSync(calOutPath)) {
  throw new Error(`Bambu Studio failed slicing ${calOutName} (exit ${res.status})`);
}
const calSummary = parseSliceSummary(calOutPath, 1.24);
const calEntries = readZipEntries(calOutPath);
const calPs = JSON.parse(calEntries.find((e) => e.name === 'Metadata/project_settings.config')?.data.toString('utf8') ?? '{}');
console.log(
  `  ✓ ${calOutName}: ${calSummary.plates} plate(s), ${formatDuration(calSummary.seconds)}, ${calSummary.grams.toFixed(1)} g (${calSummary.meters.toFixed(1)} m, supports=${calSummary.supportUsed ? 'ON' : 'OFF'}, layer=${calPs.layer_height}mm, fuzzy=${calPs.fuzzy_skin} ${calPs.fuzzy_skin_thickness}/${calPs.fuzzy_skin_point_distance}, seam=${calPs.seam_position}, outer=${calPs.outer_wall_speed})`,
);
