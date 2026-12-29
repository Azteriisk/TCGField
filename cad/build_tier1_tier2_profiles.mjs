/**
 * TCGField v3.4 — Dedicated Tier 1 & Tier 2 Bambu Lab A1 .3mf Profile Builder
 *
 * Generates two standalone MakerWorld-ready `.3mf` print profiles containing
 * required parts + v3.4 optical light-seals (excludes optional `29_side_faceplate_blank`):
 *   - TCGField_v3.4_Tier1_Core_Bridge_A1.3mf  (23 parts, 100% PLA Pure Black)
 *   - TCGField_v3.4_Tier2_Power_Hub_A1.3mf    (21 PLA + 4 PETG heat parts = 25 parts, 4-slot config)
 *
 * Leaves `00_Calibration_Test_PLA_Pure.3mf` and `TCGField_v3.3_Full_A1_Master.3mf`
 * completely untouched.
 *
 * Usage:
 *   node cad/build_tier1_tier2_profiles.mjs           # orient, slice, build & inject metadata
 *   node cad/build_tier1_tier2_profiles.mjs --inject  # re-inject metadata & profile covers only
 */

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const EXPORTS_DIR = path.join(__dirname, 'exports');
const OUT_ROOT = path.join(EXPORTS_DIR, 'bambu_a1');
const PROFILE_DIR = path.join(OUT_ROOT, 'profiles');
const PLATES_DIR = path.join(OUT_ROOT, 'plates');
const PICS_DIR = path.join(REPO_ROOT, 'docs', 'release', 'pictures', 'profiles');
const BAMBU_EXE = 'C:\\Program Files\\Bambu Studio\\bambu-studio.exe';

const SOURCE_3MF = path.join(PROFILE_DIR, 'project_tab_source.3mf');
const FALLBACK_SOURCE_3MF = path.join(PLATES_DIR, '00_Calibration_Test_PLA_Pure.3mf');
const MASTER_CFG_PATH = path.join(PROFILE_DIR, 'master_4slot_project_settings.config');
const PETG_3MF = path.join(PLATES_DIR, '01_Heat_Parts_PETG_Matte_Black.3mf');
const T1_OUT_NAME = 'TCGField_v3.4_Tier1_Core_Bridge_A1.3mf';
const T1_OUT_3MF = path.join(PLATES_DIR, T1_OUT_NAME);
const STALE_T1_3MF = path.join(PLATES_DIR, 'TCGField_v3.3_Tier1_Core_Bridge_A1.3mf');
const T2_PLA_TMP_NAME = 'tier2_pla_tmp.3mf';
const T2_PLA_TMP_3MF = path.join(PROFILE_DIR, T2_PLA_TMP_NAME);
const T2_OUT_3MF = path.join(PLATES_DIR, 'TCGField_v3.4_Tier2_Power_Hub_A1.3mf');
const STALE_T2_3MF = path.join(PLATES_DIR, 'TCGField_v3.3_Tier2_Power_Hub_A1.3mf');
const STATS_JSON = path.join(PROFILE_DIR, 'tier1_tier2_stats_v34.json');

const T1_COVER = path.join(PICS_DIR, 'profile_tier1_core_bridge.png');
const T2_COVER = path.join(PICS_DIR, 'profile_tier2_power_hub.png');

const MAX_BED_MM = 255.0;
const PLATE_PITCH_MM = 307.2; // 256 * 1.2
const INJECT_ONLY = process.argv.includes('--inject');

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
      if (x < minX) minX = x; if (y < minY) minY = y; if (z < minZ) minZ = z;
      if (x > maxX) maxX = x; if (y > maxY) maxY = y; if (z > maxZ) maxZ = z;
    }
    tris[i] = v;
  }

  const sx = maxX - minX, sy = maxY - minY, sz = maxZ - minZ;
  if (sx > MAX_BED_MM || sy > MAX_BED_MM || sz > MAX_BED_MM) {
    throw new Error(`${path.basename(dstPath)} exceeds ${MAX_BED_MM}mm bed: ${sx.toFixed(1)}×${sy.toFixed(1)}×${sz.toFixed(1)}`);
  }

  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const out = Buffer.alloc(84 + triCount * 50);
  out.write(`TCGField A1 Bed STL (${mode})`.slice(0, 80), 0, 'ascii');
  out.writeUInt32LE(triCount, 80);

  for (let i = 0; i < triCount; i++) {
    const off = 84 + i * 50;
    const [a, b, c] = tris[i].map(([x, y, z]) => [x - cx, y - cy, z - minZ]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    out.writeFloatLE(nx, off); out.writeFloatLE(ny, off + 4); out.writeFloatLE(nz, off + 8);
    out.writeFloatLE(a[0], off + 12); out.writeFloatLE(a[1], off + 16); out.writeFloatLE(a[2], off + 20);
    out.writeFloatLE(b[0], off + 24); out.writeFloatLE(b[1], off + 28); out.writeFloatLE(b[2], off + 32);
    out.writeFloatLE(c[0], off + 36); out.writeFloatLE(c[1], off + 40); out.writeFloatLE(c[2], off + 44);
    out.writeUInt16LE(0, off + 48);
  }
  fs.writeFileSync(dstPath, out);
  return { sx, sy, sz };
}

// ---------------------------------------------------------------------------
// 2. Pure-Node ZIP Reader & Writer + Bambu XML Helpers
// ---------------------------------------------------------------------------
function readZipEntries(zipPath) {
  const buf = fs.readFileSync(zipPath);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocdOffset = i; break; }
  }
  if (eocdOffset < 0) throw new Error(`Invalid ZIP (no EOCD): ${zipPath}`);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  const entries = new Map();
  let ptr = cdOffset;
  for (let i = 0; i < cdCount; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) break;
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localHeaderOff = buf.readUInt32LE(ptr + 42);
    const name = buf.toString('utf8', ptr + 46, ptr + 46 + nameLen);
    const lNameLen = buf.readUInt16LE(localHeaderOff + 26);
    const lExtraLen = buf.readUInt16LE(localHeaderOff + 28);
    const dataStart = localHeaderOff + 30 + lNameLen + lExtraLen;
    const compData = buf.subarray(dataStart, dataStart + compSize);
    const raw = method === 0 ? Buffer.from(compData) : zlib.inflateRawSync(compData);
    entries.set(name, raw);
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function writeZipEntries(outPath, entries) {
  const localParts = [], centralParts = [];
  let offset = 0, count = 0;
  for (const [name, dataBuf] of entries.entries()) {
    const raw = Buffer.isBuffer(dataBuf) ? dataBuf : Buffer.from(dataBuf, 'utf8');
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = zlib.crc32(raw) >>> 0;
    const method = /\.(png|jpg|jpeg|pdf|webp)$/i.test(name) ? 0 : 8;
    const comp = method === 8 ? zlib.deflateRawSync(raw, { level: 6 }) : raw;
    const lfh = Buffer.alloc(30 + nameBuf.length);
    lfh.writeUInt32LE(0x04034b50, 0); lfh.writeUInt16LE(20, 4); lfh.writeUInt16LE(0x0800, 6);
    lfh.writeUInt16LE(method, 8); lfh.writeUInt16LE(0, 10); lfh.writeUInt16LE(0x5d9b, 12);
    lfh.writeUInt32LE(crc, 14); lfh.writeUInt32LE(comp.length, 18); lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26); lfh.writeUInt16LE(0, 28); nameBuf.copy(lfh, 30);
    localParts.push(lfh, comp);
    const cdh = Buffer.alloc(46 + nameBuf.length);
    cdh.writeUInt32LE(0x02014b50, 0); cdh.writeUInt16LE(20, 4); cdh.writeUInt16LE(20, 6); cdh.writeUInt16LE(0x0800, 8);
    cdh.writeUInt16LE(method, 10); cdh.writeUInt16LE(0, 12); cdh.writeUInt16LE(0x5d9b, 14);
    cdh.writeUInt32LE(crc, 16); cdh.writeUInt32LE(comp.length, 20); cdh.writeUInt32LE(raw.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28); cdh.writeUInt16LE(0, 30); cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34); cdh.writeUInt16LE(0, 36); cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42); nameBuf.copy(cdh, 46);
    centralParts.push(cdh);
    offset += lfh.length + comp.length;
    count++;
  }
  const cdBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(0, 4); eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(count, 8); eocd.writeUInt16LE(count, 10);
  eocd.writeUInt32LE(cdBuf.length, 12); eocd.writeUInt32LE(offset, 16); eocd.writeUInt16LE(0, 20);
  fs.writeFileSync(outPath, Buffer.concat([...localParts, cdBuf, eocd]));
}

function xmlEscape(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function encodeBambuProfileHtml(paragraphs) {
  const html = paragraphs.map((lines) => `<p>${lines.map((l) => xmlEscape(l)).join('<br>')}</p>`).join('');
  return xmlEscape(html);
}

function getMetadataTagValue(xml, name) {
  const m = xml.match(new RegExp(`<metadata\\s+name="${name}">([\\s\\S]*?)<\\/metadata>`));
  return m ? m[1] : null;
}

function setMetadataTag(xml, name, rawEscapedValue) {
  const re = new RegExp(`<metadata\\s+name="${name}">[\\s\\S]*?<\\/metadata>`);
  const tag = `<metadata name="${name}">${rawEscapedValue}</metadata>`;
  return re.test(xml) ? xml.replace(re, tag) : xml.replace(/(\s*<resources>)/, `\n ${tag}$1`);
}

function parseSliceSummary(entries, densityGcm3 = 1.24) {
  const xml = entries.get('Metadata/slice_info.config')?.toString('utf8') || '';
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
  return { plates: plateBlocks.length, seconds, meters: +meters.toFixed(2), grams: +grams.toFixed(1), supportUsed };
}

function formatDuration(sec) {
  const mins = Math.round(sec / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

function makeUuid(seed) {
  const h = crypto.createHash('sha1').update(`tcgfield-t1t2-${seed}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function copyAuxAndApplyMeta(entries, sharedMeta, srcEntries, title, paragraphs, coverPath) {
  let modelXml = entries.get('3D/3dmodel.model').toString('utf8');
  for (const [k, v] of Object.entries(sharedMeta)) {
    if (v !== null) modelXml = setMetadataTag(modelXml, k, v);
  }
  modelXml = setMetadataTag(modelXml, 'ProfileTitle', xmlEscape(xmlEscape(title)));
  modelXml = setMetadataTag(modelXml, 'ProfileDescription', encodeBambuProfileHtml(paragraphs));
  modelXml = setMetadataTag(modelXml, 'ProfileCover', xmlEscape(path.basename(coverPath)));
  modelXml = setMetadataTag(modelXml, 'Thumbnail_Middle', '/Metadata/plate_1.png');
  modelXml = setMetadataTag(modelXml, 'Thumbnail_Small', '/Metadata/plate_1_small.png');
  entries.set('3D/3dmodel.model', Buffer.from(modelXml, 'utf8'));

  for (const k of [...entries.keys()]) {
    if (k.startsWith('Auxiliaries/')) entries.delete(k);
  }
  for (const [k, v] of srcEntries.entries()) {
    if (
      k.startsWith('Auxiliaries/.thumbnails/') ||
      k.startsWith('Auxiliaries/Assembly Guide/') ||
      k.startsWith('Auxiliaries/Bill of Materials/') ||
      k.startsWith('Auxiliaries/Model Pictures/')
    ) {
      entries.set(k, v);
    }
  }
  entries.set(`Auxiliaries/Profile Pictures/${path.basename(coverPath)}`, fs.readFileSync(coverPath));

  const srcRels = srcEntries.get('_rels/.rels').toString('utf8');
  const matchLine = srcRels.match(/<Relationship[^>]*\/Auxiliaries\/\.thumbnails\/thumbnail_3mf\.png[^>]*\/>/);
  let dstRels = entries.get('_rels/.rels').toString('utf8');
  if (matchLine && !dstRels.includes('/Auxiliaries/.thumbnails/thumbnail_3mf.png')) {
    dstRels = dstRels.replace('</Relationships>', ` ${matchLine[0]}\n</Relationships>`);
    entries.set('_rels/.rels', Buffer.from(dstRels, 'utf8'));
  }
}

// ---------------------------------------------------------------------------
// 3. Read Shared Project Tab from project_tab_source.3mf (updated to v3.4)
// ---------------------------------------------------------------------------
const srcPath = fs.existsSync(SOURCE_3MF) ? SOURCE_3MF : FALLBACK_SOURCE_3MF;
const srcEntries = readZipEntries(srcPath);
const srcModelXml = srcEntries.get('3D/3dmodel.model').toString('utf8');
const rawTitle = getMetadataTagValue(srcModelXml, 'Title');
const rawDesc = getMetadataTagValue(srcModelXml, 'Description');
const sharedMeta = {
  Title: rawTitle ? rawTitle.replace(/v3\.3/g, 'v3.4') : null,
  Description: rawDesc
    ? rawDesc
        .replace(/v3\.3/g, 'v3.4')
        .replace(/underside reflective mirror film/gi, 'top-side (first-surface) reflective mirror film')
    : null,
  DesignerCover: getMetadataTagValue(srcModelXml, 'DesignerCover'),
  DesignerUserId: getMetadataTagValue(srcModelXml, 'DesignerUserId'),
};

let stats;

if (!INJECT_ONLY) {
  // Orient Tier 1 STLs (23 parts incl. v3.4 optical light-seals — excludes optional 29_side_faceplate_blank)
  console.log('=== 1. Orienting Tier 1 STLs (23 parts incl. v3.4 light-seals) ===');
  const t1Dir = path.join(EXPORTS_DIR, 'tier1');
  const t1BedDir = path.join(OUT_ROOT, 'bed_stls_tier1');
  fs.mkdirSync(t1BedDir, { recursive: true });
  const t1Specs = [
    ['02_cheek_p1_left.stl', '02_cheek_p1_left.stl', 'rotY+90'],
    ['03_cheek_p1_right.stl', '03_cheek_p1_right.stl', 'rotY-90'],
    ['04_cheek_p2_left.stl', '04_cheek_p2_left.stl', 'rotY+90'],
    ['05_cheek_p2_right.stl', '05_cheek_p2_right.stl', 'rotY-90'],
    ['06_top_deck_p1.stl', '06_top_deck_p1.stl', 'id'],
    ['07_top_deck_p2.stl', '07_top_deck_p2.stl', 'id'],
    ['08_base_frame_p1.stl', '08_base_frame_p1.stl', 'id'],
    ['09_base_frame_p2.stl', '09_base_frame_p2.stl', 'id'],
    ['10_center_blackout_divider.stl', '10_center_blackout_divider.stl', 'rotX+90'],
    ['11_leg_p1_left.stl', '11_leg_p1_left.stl', 'id'],
    ['12_leg_p2_left.stl', '12_leg_p2_left.stl', 'id'],
    ['13_leg_p1_right.stl', '13_leg_p1_right.stl', 'id'],
    ['14_leg_p2_right.stl', '14_leg_p2_right.stl', 'id'],
    ['23_tier1_card_ledge.stl', '23_tier1_card_ledge_p1.stl', 'id'],
    ['23_tier1_card_ledge.stl', '23_tier1_card_ledge_p2.stl', 'id'],
    ['27_glare_visor.stl', '27_glare_visor_p1.stl', 'rotX+90'],
    ['27_glare_visor.stl', '27_glare_visor_p2.stl', 'rotX+90'],
    ['28_lower_glare_baffle.stl', '28_lower_glare_baffle_p1.stl', 'rotX+90'],
    ['28_lower_glare_baffle.stl', '28_lower_glare_baffle_p2.stl', 'rotX+90'],
    ['31_phone_bezel_6p1in.stl', '31_phone_bezel_6p1in_p1.stl', 'id'],
    ['31_phone_bezel_6p1in.stl', '31_phone_bezel_6p1in_p2.stl', 'id'],
    ['32_phone_bezel_6p7in.stl', '32_phone_bezel_6p7in_p1.stl', 'id'],
    ['32_phone_bezel_6p7in.stl', '32_phone_bezel_6p7in_p2.stl', 'id'],
  ];
  const t1Files = t1Specs.map(([src, dst, mode]) => {
    const out = path.join(t1BedDir, dst);
    const info = orientBinaryStl(path.join(t1Dir, src), out, mode);
    console.log(`  ✓ ${dst.padEnd(32)} ${info.sx.toFixed(1)}×${info.sy.toFixed(1)}×${info.sz.toFixed(1)} mm (${mode})`);
    return out;
  });

  // Orient Tier 2 PLA STLs (21 PLA parts incl. v3.4 light-seals — top decks & plenum come from PETG 01 bundle)
  console.log('\n=== 2. Orienting Tier 2 PLA STLs (21 PLA parts incl. v3.4 light-seals) ===');
  const t2Dir = path.join(EXPORTS_DIR, 'tier2');
  const t2BedDir = path.join(OUT_ROOT, 'bed_stls_tier2');
  fs.mkdirSync(t2BedDir, { recursive: true });
  const t2PlaSpecs = [
    ['02_cheek_p1_left.stl', '02_cheek_p1_left.stl', 'rotY+90'],
    ['03_cheek_p1_right.stl', '03_cheek_p1_right.stl', 'rotY-90'],
    ['04_cheek_p2_left.stl', '04_cheek_p2_left.stl', 'rotY+90'],
    ['05_cheek_p2_right.stl', '05_cheek_p2_right.stl', 'rotY-90'],
    ['08_base_frame_p1.stl', '08_base_frame_p1.stl', 'id'],
    ['09_base_frame_p2.stl', '09_base_frame_p2.stl', 'id'],
    ['10_center_blackout_divider.stl', '10_center_blackout_divider.stl', 'rotX+90'],
    ['11_leg_p1_left.stl', '11_leg_p1_left.stl', 'id'],
    ['12_leg_p2_left.stl', '12_leg_p2_left.stl', 'id'],
    ['13_leg_p1_right.stl', '13_leg_p1_right.stl', 'id'],
    ['14_leg_p2_right.stl', '14_leg_p2_right.stl', 'id'],
    ['23_tier1_card_ledge.stl', '23_tier1_card_ledge_p1.stl', 'id'],
    ['23_tier1_card_ledge.stl', '23_tier1_card_ledge_p2.stl', 'id'],
    ['27_glare_visor.stl', '27_glare_visor_p1.stl', 'rotX+90'],
    ['27_glare_visor.stl', '27_glare_visor_p2.stl', 'rotX+90'],
    ['28_lower_glare_baffle.stl', '28_lower_glare_baffle_p1.stl', 'rotX+90'],
    ['28_lower_glare_baffle.stl', '28_lower_glare_baffle_p2.stl', 'rotX+90'],
    ['31_phone_bezel_6p1in.stl', '31_phone_bezel_6p1in_p1.stl', 'id'],
    ['31_phone_bezel_6p1in.stl', '31_phone_bezel_6p1in_p2.stl', 'id'],
    ['32_phone_bezel_6p7in.stl', '32_phone_bezel_6p7in_p1.stl', 'id'],
    ['32_phone_bezel_6p7in.stl', '32_phone_bezel_6p7in_p2.stl', 'id'],
  ];
  const t2PlaFiles = t2PlaSpecs.map(([src, dst, mode]) => {
    const out = path.join(t2BedDir, dst);
    const info = orientBinaryStl(path.join(t2Dir, src), out, mode);
    console.log(`  ✓ ${dst.padEnd(32)} ${info.sx.toFixed(1)}×${info.sy.toFixed(1)}×${info.sz.toFixed(1)} mm (${mode})`);
    return out;
  });

  // Slice Tier 1 natively via Bambu Studio CLI
  const machinePath = path.join(PROFILE_DIR, 'machine_a1_04_256.json');
  const process020Path = path.join(PROFILE_DIR, 'process_tcgfield_020.json');
  const filPlaPath = path.join(PROFILE_DIR, 'filament_pla_pure.json');

  console.log(`\n=== 3. Slicing ${T1_OUT_NAME} via Bambu Studio CLI ===`);
  const t1Res = spawnSync(
    BAMBU_EXE,
    ['--debug', '1', '--load-settings', `${machinePath};${process020Path}`, '--load-filaments', filPlaPath, '--arrange', '1', '--slice', '0', '--outputdir', PLATES_DIR, '--export-3mf', T1_OUT_NAME, ...t1Files],
    { stdio: 'inherit', timeout: 300000 },
  );
  if (t1Res.status !== 0) throw new Error(`Tier 1 slice failed: exit ${t1Res.status}`);

  // Slice Tier 2 PLA temp bundle via Bambu Studio CLI
  console.log(`\n=== 4. Slicing Tier 2 PLA plates (${T2_PLA_TMP_NAME}) via Bambu Studio CLI ===`);
  const t2Res = spawnSync(
    BAMBU_EXE,
    ['--debug', '1', '--load-settings', `${machinePath};${process020Path}`, '--load-filaments', filPlaPath, '--arrange', '1', '--slice', '0', '--outputdir', PROFILE_DIR, '--export-3mf', T2_PLA_TMP_NAME, ...t2PlaFiles],
    { stdio: 'inherit', timeout: 300000 },
  );
  if (t2Res.status !== 0) throw new Error(`Tier 2 PLA slice failed: exit ${t2Res.status}`);

  const t1Entries = readZipEntries(T1_OUT_3MF);
  const t1Sum = parseSliceSummary(t1Entries, 1.24);
  if (t1Sum.supportUsed) throw new Error('Tier 1 unexpectedly triggered supports!');

  // Name Tier 1 plates cleanly
  let t1Ms = t1Entries.get('Metadata/model_settings.config').toString('utf8');
  t1Ms = t1Ms.replace(/<metadata key="plater_id" value="(\d+)"\/>\s*\n\s*<metadata key="plater_name" value="[^"]*"\/>/g, (_, id) =>
    `<metadata key="plater_id" value="${id}"/>\n    <metadata key="plater_name" value="T1 Core Bridge Plate ${id} (PLA)"/>`,
  );
  t1Entries.set('Metadata/model_settings.config', Buffer.from(t1Ms, 'utf8'));
  writeZipEntries(T1_OUT_3MF, t1Entries);

  // Measure Tier 2 PLA + PETG
  const t2PlaEntries = readZipEntries(T2_PLA_TMP_3MF);
  const t2PlaSum = parseSliceSummary(t2PlaEntries, 1.24);
  if (t2PlaSum.supportUsed) throw new Error('Tier 2 PLA unexpectedly triggered supports!');
  const petgEntries = readZipEntries(PETG_3MF);
  const petgSum = parseSliceSummary(petgEntries, 1.37);

  stats = {
    t1: {
      plates: t1Sum.plates,
      seconds: t1Sum.seconds,
      time: formatDuration(t1Sum.seconds),
      grams: t1Sum.grams,
      supportUsed: t1Sum.supportUsed,
    },
    t2: {
      plaPlates: t2PlaSum.plates,
      plaSeconds: t2PlaSum.seconds,
      plaGrams: t2PlaSum.grams,
      petgPlates: petgSum.plates,
      petgSeconds: petgSum.seconds,
      petgGrams: petgSum.grams,
      plates: t2PlaSum.plates + petgSum.plates,
      seconds: t2PlaSum.seconds + petgSum.seconds,
      time: formatDuration(t2PlaSum.seconds + petgSum.seconds),
      grams: +(t2PlaSum.grams + petgSum.grams).toFixed(1),
      supportUsed: t2PlaSum.supportUsed || petgSum.supportUsed,
    },
  };
  fs.writeFileSync(STATS_JSON, JSON.stringify(stats, null, 2));
  console.log('\n=== Measured Exact Stats ===');
  console.log(`  Tier 1 (PLA only): ${stats.t1.plates} plates · ${stats.t1.time} · ${stats.t1.grams} g (supports=${stats.t1.supportUsed})`);
  console.log(`  Tier 2 (PLA+PETG): ${stats.t2.plates} plates (${stats.t2.plaPlates} PLA + ${stats.t2.petgPlates} PETG) · ${stats.t2.time} · ${stats.t2.grams} g (${stats.t2.plaGrams} g PLA + ${stats.t2.petgGrams} g PETG)`);

  // Build Prepare-ready Tier 2 merged .3mf (3 PETG heat plates first + N PLA plates)
  console.log('\n=== 5. Merging Tier 2 Prepare-ready .3mf (PETG heat + PLA frame/ledges) ===');
  const mergeSources = [
    {
      entries: petgEntries,
      extruder: 2,
      plateNames: ['T2 Power Plenum & Lid (PETG)', 'T2 Top Phone Deck P1 (PETG)', 'T2 Top Phone Deck P2 (PETG)'],
    },
    {
      entries: t2PlaEntries,
      extruder: 1,
      plateNames: Array.from({ length: t2PlaSum.plates }, (_, i) => `T2 Frame, Ledges & Baffles Plate ${i + 1} (PLA)`),
    },
  ];
  const totalPlates = stats.t2.plates;
  const cols = Math.ceil(Math.sqrt(totalPlates));
  const t2Out = new Map();
  t2Out.set(
    '[Content_Types].xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n <Default Extension="png" ContentType="image/png"/>\n <Default Extension="gcode" ContentType="text/x.gcode"/>\n</Types>`,
      'utf8',
    ),
  );
  t2Out.set(
    '_rels/.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n <Relationship Target="/Metadata/plate_1.png" Id="rel-4" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-middle"/>\n <Relationship Target="/Metadata/plate_1_small.png" Id="rel-5" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-small"/>\n</Relationships>`,
      'utf8',
    ),
  );
  if (!fs.existsSync(MASTER_CFG_PATH)) {
    throw new Error(`Missing genuine 4-filament config backup: ${MASTER_CFG_PATH}`);
  }
  t2Out.set('Metadata/project_settings.config', fs.readFileSync(MASTER_CFG_PATH));

  let nextPartId = 1, nextObjFileIdx = 1, nextPlateIdx = 0, nextIdentifyId = 100;
  const modelRels = [], modelResources = [], modelBuildItems = [], msObjects = [], msPlates = [];

  for (const ms of mergeSources) {
    const z = ms.entries;
    const mXml = z.get('3D/3dmodel.model').toString('utf8');
    const msXml = z.get('Metadata/model_settings.config').toString('utf8');
    const srcObjMap = new Map();
    for (const m of mXml.matchAll(/<object\s+id="(\d+)"[^>]*>([\s\S]*?)<\/object>/g)) {
      const comp = m[2].match(/<component\s+p:path="([^"]+)"\s+objectid="(\d+)"[^>]*transform="([^"]+)"/);
      if (comp) srcObjMap.set(m[1], { compPath: comp[1].replace(/^\//, ''), oldPartId: comp[2], compTransform: comp[3] });
    }
    const srcItemMap = new Map();
    for (const m of mXml.matchAll(/<item\s+objectid="(\d+)"[^>]*transform="([^"]+)"/g)) srcItemMap.set(m[1], m[2]);
    const srcMsObjMap = new Map();
    for (const m of msXml.matchAll(/<object\s+id="(\d+)">([\s\S]*?)<\/object>/g)) srcMsObjMap.set(m[1], m[2]);
    const srcPlates = [...msXml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)].map((m) => m[1]);
    const srcCols = Math.ceil(Math.sqrt(srcPlates.length));
    const oldToNewObjId = new Map();

    for (const [oldObjId, info] of srcObjMap.entries()) {
      const newPartId = nextPartId++;
      const newObjId = nextPartId++;
      const fileIdx = nextObjFileIdx++;
      const newObjFile = `3D/Objects/object_${fileIdx}.model`;
      oldToNewObjId.set(oldObjId, newObjId);
      let objXml = z.get(info.compPath).toString('utf8');
      objXml = objXml.replace(new RegExp(`<object\\s+id="${info.oldPartId}"`), `<object id="${newPartId}"`);
      t2Out.set(newObjFile, Buffer.from(objXml, 'utf8'));
      modelRels.push(` <Relationship Target="/${newObjFile}" Id="rel-${fileIdx}" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>`);
      modelResources.push(
        `  <object id="${newObjId}" p:UUID="${makeUuid('obj-' + newObjId)}" type="model">\n   <components>\n    <component p:path="/${newObjFile}" objectid="${newPartId}" p:UUID="${makeUuid('comp-' + newPartId)}" transform="${info.compTransform}"/>\n   </components>\n  </object>`,
      );
      let body = srcMsObjMap.get(oldObjId);
      body = body.replace(/<metadata key="extruder" value="\d+"\/>/, `<metadata key="extruder" value="${ms.extruder}"/>`);
      body = body.replace(new RegExp(`<part id="${info.oldPartId}"`), `<part id="${newPartId}"`);
      msObjects.push(`  <object id="${newObjId}">${body}</object>`);
    }

    for (let sp = 0; sp < srcPlates.length; sp++) {
      const srcOriginX = (sp % srcCols) * PLATE_PITCH_MM;
      const srcOriginY = -Math.floor(sp / srcCols) * PLATE_PITCH_MM;
      const dstP = nextPlateIdx++;
      const dstNum = dstP + 1;
      const srcNum = sp + 1;
      const dstOriginX = (dstP % cols) * PLATE_PITCH_MM;
      const dstOriginY = -Math.floor(dstP / cols) * PLATE_PITCH_MM;

      const thumbTags = [];
      for (const [s, d, key] of [
        [`Metadata/plate_${srcNum}.png`, `Metadata/plate_${dstNum}.png`, 'thumbnail_file'],
        [`Metadata/plate_${srcNum}_small.png`, `Metadata/plate_${dstNum}_small.png`, null],
        [`Metadata/plate_no_light_${srcNum}.png`, `Metadata/plate_no_light_${dstNum}.png`, 'thumbnail_no_light_file'],
        [`Metadata/top_${srcNum}.png`, `Metadata/top_${dstNum}.png`, 'top_file'],
        [`Metadata/pick_${srcNum}.png`, `Metadata/pick_${dstNum}.png`, 'pick_file'],
      ]) {
        if (z.has(s)) {
          t2Out.set(d, z.get(s));
          if (key) thumbTags.push(`    <metadata key="${key}" value="${d}"/>`);
        }
      }

      const oldOids = [...srcPlates[sp].matchAll(/key="object_id"\s+value="(\d+)"/g)].map((m) => m[1]);
      const instances = [];
      for (const oldOid of oldOids) {
        const newOid = oldToNewObjId.get(oldOid);
        const tParts = srcItemMap.get(oldOid).split(/\s+/).map(Number);
        tParts[9] = Number((tParts[9] - srcOriginX + dstOriginX).toFixed(5));
        tParts[10] = Number((tParts[10] - srcOriginY + dstOriginY).toFixed(5));
        modelBuildItems.push(`  <item objectid="${newOid}" p:UUID="${makeUuid('item-' + newOid)}" transform="${tParts.join(' ')}" printable="1"/>`);
        instances.push(
          `    <model_instance>\n      <metadata key="object_id" value="${newOid}"/>\n      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="${nextIdentifyId++}"/>\n    </model_instance>`,
        );
      }
      msPlates.push(
        `  <plate>\n    <metadata key="plater_id" value="${dstNum}"/>\n    <metadata key="plater_name" value="${xmlEscape(ms.plateNames[sp])}"/>\n    <metadata key="locked" value="false"/>\n    <metadata key="filament_map_mode" value="Auto For Flush"/>\n    <metadata key="filament_maps" value="1 1 1 1"/>\n    <metadata key="filament_volume_maps" value="0"/>\n${thumbTags.join('\n')}\n${instances.join('\n')}\n  </plate>`,
      );
    }
  }

  t2Out.set('3D/_rels/3dmodel.model.rels', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n${modelRels.join('\n')}\n</Relationships>\n`, 'utf8'));
  t2Out.set('3D/3dmodel.model', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n <metadata name="Application">BambuStudio-02.09.02.65</metadata>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <metadata name="CreationDate">2026-12-27</metadata>\n <metadata name="ModificationDate">2026-12-27</metadata>\n <resources>\n${modelResources.join('\n')}\n </resources>\n <build p:UUID="2c7c17d8-22b5-4d84-8835-1976022ea369">\n${modelBuildItems.join('\n')}\n </build>\n</model>\n`, 'utf8'));
  t2Out.set('Metadata/model_settings.config', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${msObjects.join('\n')}\n${msPlates.join('\n')}\n  <assemble>\n  </assemble>\n</config>\n`, 'utf8'));
  writeZipEntries(T2_OUT_3MF, t2Out);
  console.log(`  ✓ Wrote ${path.basename(T2_OUT_3MF)} (${totalPlates} plates, ${nextObjFileIdx - 1} objects)`);
} else {
  stats = JSON.parse(fs.readFileSync(STATS_JSON, 'utf8'));
}

// ---------------------------------------------------------------------------
// 4. Inject Shared Project Tab & Dedicated Profile Metadata / Covers
// ---------------------------------------------------------------------------
const t1CoverToUse = fs.existsSync(T1_COVER) ? T1_COVER : path.join(PICS_DIR, 'profile_02_core_frame_pla.png');
const t2CoverToUse = fs.existsSync(T2_COVER) ? T2_COVER : path.join(PICS_DIR, 'profile_02_core_frame_pla.png');

console.log('\n=== 6. Injecting Project tab & Profile metadata into Tier 1 & Tier 2 .3mf ===');
const t1Final = readZipEntries(T1_OUT_3MF);
copyAuxAndApplyMeta(
  t1Final,
  sharedMeta,
  srcEntries,
  'Tier 1 - Core Duel Bridge Only (Zero Soldering, 0.20mm, Zero Supports, A1)',
  [
    ['Complete standalone Tier 1 TCGField v3.4 build - elevated dual-glass hologram bridge with leaner 444 mm sled legs, plain card ledges, lower ceiling-glare baffles, and drop-in phone light-seal bezels (6.1-6.3in and 6.7-6.9in). Zero power hub, zero soldering, zero electronics.'],
    [
      `Print Summary (${stats.t1.plates} plates · ${stats.t1.time} · ${stats.t1.grams} g PLA):`,
      '- 02-05_cheek_* (4x 45 deg glass cheeks with plate rails & baffle slots)',
      '- 06-07_top_deck_* (2x screen-down phone cradles)',
      '- 08-09_base_frame_* (2x lower frame halves with captive M3 hex-nut pockets)',
      '- 10_center_blackout_divider (removable grab-lip blackout divider)',
      '- 11-14_leg_* (4x leaner 444 mm tool-free dovetail legs)',
      '- 23_tier1_card_ledge (2x plain player card rests)',
      '- 27_glare_visor (2x trimmed 14 mm overhead glare hoods)',
      '- 28_lower_glare_baffle (2x slide-in lower ceiling-glare baffles)',
      '- 31_phone_bezel_6p1in (2x) + 32_phone_bezel_6p7in (2x drop-in phone light-seal bezels)',
    ],
    [
      'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
      '- Filament: Bambu PLA Pure Absolute Black (or matte black PLA - ~3 spools)',
      '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
    ],
  ],
  t1CoverToUse,
);
writeZipEntries(T1_OUT_3MF, t1Final);
if (fs.existsSync(STALE_T1_3MF)) {
  fs.unlinkSync(STALE_T1_3MF);
  console.log(`  ✓ Removed stale ${path.basename(STALE_T1_3MF)}`);
}
console.log(`  ✓ ${path.basename(T1_OUT_3MF)} (${(fs.statSync(T1_OUT_3MF).size / 1048576).toFixed(2)} MB, cover=${path.basename(t1CoverToUse)})`);

const t2Final = readZipEntries(T2_OUT_3MF);
copyAuxAndApplyMeta(
  t2Final,
  sharedMeta,
  srcEntries,
  'Tier 2 - Bridge + 65W Power Hub & Cable Routes (Zero Soldering, 0.20mm, A1)',
  [
    ['Complete standalone Tier 2 TCGField v3.4 build - full 480 mm chassis with ventilated UGREEN X767 65W GaN power plenum (shortened 34 mm top vents), hidden cheek USB-C cable chimneys, lower ceiling-glare baffles, drop-in phone light-seal bezels, and plain card ledges. Zero soldering, zero physical controls or NFC.'],
    [
      `Print Summary (${stats.t2.plates} plates · ${stats.t2.time} · ${stats.t2.grams} g total):`,
      `- Slot 2 / Plates 1-3 (PETG Matte Black, ${stats.t2.petgGrams} g): 15-16 power plenum & lid + 06-07 top phone decks`,
      `- Slot 1 / Plates 4-${stats.t2.plates} (PLA Pure Black, ${stats.t2.plaGrams} g): 02-05 cheeks, 08-09 base frames, 10 divider, 11-14 legs (480 mm), 23 card ledges, 27 visors, 28 lower baffles, 31-32 phone bezels`,
    ],
    [
      'Pre-Assigned AMS Lite Filaments:',
      '- Slot 1: Bambu PLA Pure Absolute Black -> Plates 4-' + stats.t2.plates,
      '- Slot 2: Bambu PETG Matte Black -> Plates 1-3 (heat parts)',
      '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
    ],
  ],
  t2CoverToUse,
);
writeZipEntries(T2_OUT_3MF, t2Final);
if (fs.existsSync(STALE_T2_3MF)) {
  fs.unlinkSync(STALE_T2_3MF);
  console.log(`  ✓ Removed stale ${path.basename(STALE_T2_3MF)}`);
}
console.log(`  ✓ ${path.basename(T2_OUT_3MF)} (${(fs.statSync(T2_OUT_3MF).size / 1048576).toFixed(2)} MB, cover=${path.basename(t2CoverToUse)})`);
console.log('\nDone!');
