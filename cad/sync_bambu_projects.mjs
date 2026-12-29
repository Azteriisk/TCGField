/**
 * TCGField v3.4 — Sync Project Metadata Across All .3mf Bundles & Build 18-Plate 4-Slot Master .3mf
 *
 * 1. Reads the user's saved Project tab (Title, Description, DesignerCover, DesignerUserId,
 *    Auxiliaries/Model Pictures, Assembly Guide, Bill of Materials, .thumbnails) verbatim from
 *    `profiles/project_tab_source.3mf` (backed up from `00_Calibration_Test_PLA_Pure.3mf`).
 * 2. Updates Project Title/Description for v3.4 (top-side film, glare baffles, phone bezels)
 *    and syncs into ALL 9 bundles (`00` through `08`) with dedicated Profile titles/covers.
 * 3. Merges all 18 plates from `00`–`08` into a unified 4-filament AMS Lite
 *    `TCGField_v3.4_Full_A1_Master.3mf` using the real GUI-saved 4-slot config.
 *
 * Usage:
 *   node cad/sync_bambu_projects.mjs
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const OUT_ROOT = path.join(__dirname, 'exports', 'bambu_a1');
const PLATES_DIR = path.join(OUT_ROOT, 'plates');
const PICS_DIR = path.join(REPO_ROOT, 'docs', 'release', 'pictures');
const PROFILE_PICS_DIR = path.join(PICS_DIR, 'profiles');
const RENDERS_DIR = path.join(__dirname, 'renders');

const SOURCE_3MF = path.join(PLATES_DIR, '00_Calibration_Test_PLA_Pure.3mf');
const PROJECT_SOURCE_3MF = path.join(OUT_ROOT, 'profiles', 'project_tab_source.3mf');
const MASTER_CFG_PATH = path.join(OUT_ROOT, 'profiles', 'master_4slot_project_settings.config');
const MASTER_NAME = 'TCGField_v3.4_Full_A1_Master.3mf';
const STALE_MASTER_3MF = path.join(PLATES_DIR, 'TCGField_v3.3_Full_A1_Master.3mf');
const MASTER_3MF = path.join(PLATES_DIR, MASTER_NAME);
const PLATE_PITCH_MM = 307.2; // 256 * 1.2

// ---------------------------------------------------------------------------
// Pure-Node ZIP Reader & Writer (method 0 store / method 8 deflate)
// ---------------------------------------------------------------------------
function readZipEntries(zipPath) {
  const buf = fs.readFileSync(zipPath);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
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
    const entryName = buf.toString('utf8', ptr + 46, ptr + 46 + nameLen);

    const lNameLen = buf.readUInt16LE(localHeaderOff + 26);
    const lExtraLen = buf.readUInt16LE(localHeaderOff + 28);
    const dataStart = localHeaderOff + 30 + lNameLen + lExtraLen;
    const compData = buf.subarray(dataStart, dataStart + compSize);

    let raw;
    if (method === 0) raw = Buffer.from(compData);
    else if (method === 8) raw = zlib.inflateRawSync(compData);
    else throw new Error(`Unsupported ZIP compression method ${method} on ${entryName}`);

    entries.set(entryName, raw);
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function writeZipEntries(outPath, entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  let count = 0;

  for (const [name, dataBuf] of entries.entries()) {
    const raw = Buffer.isBuffer(dataBuf) ? dataBuf : Buffer.from(dataBuf, 'utf8');
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = zlib.crc32(raw) >>> 0;
    const isBinaryPrecomp = /\.(png|jpg|jpeg|pdf|webp)$/i.test(name);
    const method = isBinaryPrecomp ? 0 : 8;
    const comp = method === 8 ? zlib.deflateRawSync(raw, { level: 6 }) : raw;

    const lfh = Buffer.alloc(30 + nameBuf.length);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed
    lfh.writeUInt16LE(0x0800, 6); // UTF-8 flag
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(0, 10); // mod time
    lfh.writeUInt16LE(0x5d9b, 12); // mod date (2026-12-27)
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(comp.length, 18);
    lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);
    nameBuf.copy(lfh, 30);

    localParts.push(lfh, comp);

    const cdh = Buffer.alloc(46 + nameBuf.length);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4); // version made by
    cdh.writeUInt16LE(20, 6); // version needed
    cdh.writeUInt16LE(0x0800, 8); // UTF-8 flag
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(0, 12);
    cdh.writeUInt16LE(0x5d9b, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(comp.length, 20);
    cdh.writeUInt32LE(raw.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);
    nameBuf.copy(cdh, 46);

    centralParts.push(cdh);
    offset += lfh.length + comp.length;
    count++;
  }

  const cdBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(count, 8);
  eocd.writeUInt16LE(count, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(outPath, Buffer.concat([...localParts, cdBuf, eocd]));
}

// ---------------------------------------------------------------------------
// XML / Bambu Studio 2.9 Metadata Encoding Helpers
// ---------------------------------------------------------------------------
function xmlEscape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function htmlEscape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Matches Bambu Studio 2.9 Project tab's double-escaped HTML inside <metadata>. */
function encodeBambuProfileHtml(paragraphs) {
  const html = paragraphs
    .map((lines) => `<p>${lines.map((l) => htmlEscape(l)).join('<br>')}</p>`)
    .join('');
  return xmlEscape(html);
}

function getMetadataTagValue(xml, name) {
  const re = new RegExp(`<metadata\\s+name="${name}">([\\s\\S]*?)<\\/metadata>`);
  const m = xml.match(re);
  return m ? m[1] : null;
}

function setMetadataTag(xml, name, rawEscapedValue) {
  const re = new RegExp(`<metadata\\s+name="${name}">[\\s\\S]*?<\\/metadata>`);
  const tag = `<metadata name="${name}">${rawEscapedValue}</metadata>`;
  if (re.test(xml)) {
    return xml.replace(re, tag);
  }
  return xml.replace(/(\s*<resources>)/, `\n ${tag}$1`);
}

function ensureAuxRelInRootRels(relsXml) {
  if (relsXml.includes('/Auxiliaries/.thumbnails/thumbnail_3mf.png')) return relsXml;
  const relTag =
    ' <Relationship Target="/Auxiliaries/.thumbnails/thumbnail_3mf.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2021/cover-thumbnail"/>\n';
  return relsXml.replace('</Relationships>', `${relTag}</Relationships>`);
}

function copyMatchingAuxiliaries(srcEntries, dstEntries) {
  // Remove any stale Auxiliaries/ first
  for (const k of [...dstEntries.keys()]) {
    if (k.startsWith('Auxiliaries/')) dstEntries.delete(k);
  }
  for (const [k, v] of srcEntries.entries()) {
    if (
      k.startsWith('Auxiliaries/.thumbnails/') ||
      k.startsWith('Auxiliaries/Assembly Guide/') ||
      k.startsWith('Auxiliaries/Bill of Materials/') ||
      k.startsWith('Auxiliaries/Model Pictures/')
    ) {
      dstEntries.set(k, v);
    }
  }
}

function applyProjectAndProfileMetadata(entries, sharedMeta, srcEntries, profileSpec) {
  let modelXml = entries.get('3D/3dmodel.model').toString('utf8');

  // Shared Project tab metadata copied verbatim from 00
  for (const [key, val] of Object.entries(sharedMeta)) {
    if (val !== null) modelXml = setMetadataTag(modelXml, key, val);
  }

  // Per-profile metadata (matching Bambu Studio 2.9 escaping)
  modelXml = setMetadataTag(modelXml, 'ProfileTitle', xmlEscape(xmlEscape(profileSpec.title)));
  modelXml = setMetadataTag(modelXml, 'ProfileDescription', encodeBambuProfileHtml(profileSpec.paragraphs));
  modelXml = setMetadataTag(modelXml, 'ProfileCover', xmlEscape(path.basename(profileSpec.coverPath)));
  modelXml = setMetadataTag(modelXml, 'Thumbnail_Middle', '/Metadata/plate_1.png');
  modelXml = setMetadataTag(modelXml, 'Thumbnail_Small', '/Metadata/plate_1_small.png');

  entries.set('3D/3dmodel.model', Buffer.from(modelXml, 'utf8'));

  // Shared Auxiliaries + dedicated Profile Picture
  copyMatchingAuxiliaries(srcEntries, entries);
  const coverBytes = fs.readFileSync(profileSpec.coverPath);
  entries.set(`Auxiliaries/Profile Pictures/${path.basename(profileSpec.coverPath)}`, coverBytes);

  // Ensure root _rels/.rels matches 00's thumbnail relationship verbatim if present
  const srcRels = srcEntries.get('_rels/.rels').toString('utf8');
  if (srcRels.includes('/Auxiliaries/.thumbnails/thumbnail_3mf.png')) {
    const matchLine = srcRels.match(/<Relationship[^>]*\/Auxiliaries\/\.thumbnails\/thumbnail_3mf\.png[^>]*\/>/);
    let dstRels = entries.get('_rels/.rels').toString('utf8');
    if (matchLine && !dstRels.includes('/Auxiliaries/.thumbnails/thumbnail_3mf.png')) {
      dstRels = dstRels.replace('</Relationships>', ` ${matchLine[0]}\n</Relationships>`);
      entries.set('_rels/.rels', Buffer.from(dstRels, 'utf8'));
    }
  } else {
    const dstRels = ensureAuxRelInRootRels(entries.get('_rels/.rels').toString('utf8'));
    entries.set('_rels/.rels', Buffer.from(dstRels, 'utf8'));
  }
}

// ---------------------------------------------------------------------------
// Bundle Profile Definitions (v3.4 Exact Measured Stats, Zero Forbidden Chars)
// ---------------------------------------------------------------------------
const SYNC_TARGETS = [
  {
    file: '00_Calibration_Test_PLA_Pure.3mf',
    title: '00 - Calibration Test Coupon & MX Keycap (PLA Pure, 0.20mm, A1)',
    coverPath: path.join(PROFILE_PICS_DIR, 'profile_00_calibration_test.png'),
    paragraphs: [
      ['Print this quick 55-minute tolerance check first before committing ~3 spools of filament! Now natively exported face-down (Z = 0..14 mm) with zero manual flipping required.'],
      [
        'Parts included (1 plate · 55m · 28.8 g):',
        '- 01_calibration_coupon (tests 1.9 mm glass + film groove, captive M3 hex-nut pockets, MX cutout & EC11 anti-rotation rails)',
        '- 24_mx_keycap_action (confirms snug cross-stem press-fit on your MX switch)',
      ],
      [
        'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
        '- Filament: Bambu PLA Pure Absolute Black',
        '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
      ],
    ],
  },
  {
    file: '01_Heat_Parts_PETG_Matte_Black.3mf',
    title: '01 - Heat-Exposed Power Plenum & Top Phone Decks (PETG Matte, 0.20mm, A1)',
    coverPath: path.join(PROFILE_PICS_DIR, 'profile_01_heat_parts_petg.png'),
    paragraphs: [
      ['Heat-resistant PETG plates for parts that sit directly against the 65W GaN charger and both charging phones (Tier 2 & Tier 3; Tier 1 still needs the two Top Decks).'],
      [
        'Parts included (3 plates · 13h 03m · 516.1 g):',
        '- 15_power_plenum & 16_power_plenum_lid (v3.4 shortened 34 mm top vents strictly over the UGREEN X767 65W GaN footprint)',
        '- 06_top_deck_p1 & 07_top_deck_p2 (dual phone cradles + angled USB-C cable channels)',
      ],
      [
        'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
        '- Filament: Bambu PETG Matte Black (recommended over PLA for heat resistance near charging phones & PSU)',
        '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
      ],
    ],
  },
  {
    file: '02_Core_Frame_PLA_Pure_Black.3mf',
    title: '02 - Core Hologram Bridge Frame, Legs & Glare Baffles (PLA Pure, 0.20mm, A1)',
    coverPath: path.join(PROFILE_PICS_DIR, 'profile_02_core_frame_pla.png'),
    paragraphs: [
      ['Complete structural frame for TCGField v3.4 (required for all tiers: Tier 1, 2, and 3). Includes both v3.4 lower ceiling-glare baffles and trimmed 14 mm top glare visors.'],
      [
        'Parts included (8 plates · 61h 21m · 2,160.1 g — requires 3 spools of 1 kg black):',
        '- 02-05_cheek_* (4x 45 deg glass side cheeks w/ slide-in plate rails & lower baffle slots)',
        '- 08-09_base_frame_* (2x lower frame halves with captive M3 nut pockets)',
        '- 10_center_blackout_divider (removable matte-black anti-crosstalk divider w/ grab lip)',
        '- 11-14_leg_* (4x tool-free dovetail legs)',
        '- 27_glare_visor (2x trimmed 14 mm overhead glare hoods)',
        '- 28_lower_glare_baffle (2x v3.4 slide-in lower ceiling-glare baffles)',
      ],
      [
        'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
        '- Filament: Bambu PLA Pure Absolute Black (matte black kills internal reflections)',
        '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
      ],
    ],
  },
  {
    file: '03_Tier3_Consoles_PLA_Pure_Black.3mf',
    title: '03 - Tier 3 Dual Player Consoles (ESP32-S3 + NFC + MX, 0.20mm, A1)',
    coverPath: path.join(PROFILE_PICS_DIR, 'profile_03_tier3_consoles.png'),
    paragraphs: [
      ['Mirrored Player 1 & Player 2 physical control consoles for Tier 3 (ESP32-S3, PN532 NFC reader pocket, EC11 rotary encoder, 2x MX switches, and WS2812B LED bar).'],
      [
        'Parts included (1 plate · 5h 14m · 185.1 g):',
        '- 17_console_p1_body & 20_console_p2_body',
        '- 18_console_p1_faceplate & 21_console_p2_faceplate (pre-oriented face-down on Textured PEI for a clean matte-textured front face)',
      ],
      [
        'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
        '- Filament: Bambu PLA Pure Absolute Black (or matte black PLA)',
        '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
      ],
    ],
  },
  {
    file: '04_LED_Diffusers_PLA_Matte_IvoryWhite.3mf',
    title: '04 - Tier 3 WS2812B LED Diffuser Bars (PLA Matte Ivory White, 0.20mm, A1)',
    coverPath: path.join(PROFILE_PICS_DIR, 'profile_04_led_diffusers.png'),
    paragraphs: [
      ['Snap-in optical light diffusers for the Player 1 & Player 2 WS2812B status LED strips (Tier 3).'],
      [
        'Parts included (1 plate · 12m · 7.0 g):',
        '- 19_led_diffuser_p1 & 22_led_diffuser_p2',
      ],
      [
        'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
        '- Filament: Bambu PLA Matte Ivory White (scatters LED hotspots much more evenly than glossy white)',
        '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
      ],
    ],
  },
  {
    file: '05_MX_Keycaps_012mm_PLA_Matte_ScarletRed.3mf',
    title: '05 - Tier 3 Tactile MX Keycaps (0.12mm High Quality, Zero Supports, A1)',
    coverPath: path.join(PROFILE_PICS_DIR, 'profile_05_mx_keycaps.png'),
    paragraphs: [
      ['Custom low-profile Cherry MX keycaps for Player 1 & Player 2 Action and Phase buttons (Tier 3). Sliced at 0.12 mm for crisp tactile legends and tight MX cross-stem grip.'],
      [
        'Parts included (1 plate · 31m · 5.7 g):',
        '- 24_mx_keycap_action (2x)',
        '- 25_mx_keycap_phase (2x)',
      ],
      [
        'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
        '- Filament: Bambu PLA Matte Scarlet Red (or any accent PLA)',
        '- Layer Height: 0.12 mm | Walls: 3 | Infill: 20% Gyroid | Supports: OFF',
      ],
    ],
  },
  {
    file: '06_Optional_Side_Plate_Blank_PLA_Pure.3mf',
    title: '06 - Optional Tool-Free Slide-In Side Faceplate Blank (0.20mm, A1)',
    coverPath: path.join(PROFILE_PICS_DIR, 'profile_06_side_plate_blank.png'),
    paragraphs: [
      ['Optional flat slide-in side panel that locks tool-free into the 45 deg cheek rails (print 1-4 copies). Ideal as a blank canvas for hand-painting, vinyl decals, multi-color AMS graphics, or custom remix geometry.'],
      [
        'Parts included (1 plate · 2h 26m · 99.2 g per plate):',
        '- 29_side_faceplate_blank',
      ],
      [
        'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
        '- Filament: Bambu PLA Pure Absolute Black (or any accent or Silk PLA)',
        '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
      ],
    ],
  },
  {
    file: '07_Phone_Bezels_6p1in_PLA_Pure.3mf',
    title: '07 - Phone Light-Seal Bezels 6.1-6.3in (iPhone 15 Pro, 0.20mm, A1)',
    coverPath: path.join(RENDERS_DIR, '01_eyeball_P1_200lux_topside_film.png'),
    paragraphs: [
      ['Required v3.4 drop-in light-seal bezel adapters for 6.1-6.3 inch phones (such as iPhone 15/16 Pro). Eliminates both vertical ceiling-light side leaks while leaving the phone back open to room air for passive cooling during USB-C charging.'],
      [
        'Parts included (1 plate · 58m · 32.8 g):',
        '- 31_phone_bezel_6p1in (2x, 177.2 x 89.2 x 1.8 mm, 138 x 58 mm active window)',
      ],
      [
        'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
        '- Filament: Bambu PLA Pure Absolute Black (matte black kills internal glare)',
        '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
      ],
    ],
  },
  {
    file: '08_Optional_Phone_Bezels_6p7in_PLA_Pure.3mf',
    title: '08 - Optional Phone Light-Seal Bezels 6.7-6.9in (Pro Max-Ultra, 0.20mm, A1)',
    coverPath: path.join(RENDERS_DIR, '01_eyeball_P1_200lux_topside_film.png'),
    paragraphs: [
      ['Optional v3.4 drop-in light-seal bezel adapters for larger 6.7-6.9 inch phones (Pro Max / Ultra class). Use instead of or alongside the 6.1-6.3 inch bezels.'],
      [
        'Parts included (1 plate · 52m · 28.2 g):',
        '- 32_phone_bezel_6p7in (2x, 177.2 x 89.2 x 1.8 mm, 152 x 60 mm active window)',
      ],
      [
        'Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
        '- Filament: Bambu PLA Pure Absolute Black (matte black kills internal glare)',
        '- Layer Height: 0.20 mm | Walls: 3 | Infill: 15% Gyroid | Supports: OFF | Brim: Auto',
      ],
    ],
  },
];

// ---------------------------------------------------------------------------
// Step 1: Read Shared Project Tab from Backed-Up project_tab_source.3mf
// ---------------------------------------------------------------------------
const projectSrcPath = fs.existsSync(PROJECT_SOURCE_3MF) ? PROJECT_SOURCE_3MF : SOURCE_3MF;
console.log(`=== 1. Reading shared Project metadata from ${path.basename(projectSrcPath)} ===`);
if (!fs.existsSync(projectSrcPath)) throw new Error(`Source .3mf not found: ${projectSrcPath}`);
const srcEntries = readZipEntries(projectSrcPath);
const srcModelXml = srcEntries.get('3D/3dmodel.model').toString('utf8');

const rawTitle = getMetadataTagValue(srcModelXml, 'Title');
const rawDesc = getMetadataTagValue(srcModelXml, 'Description');
const sharedMeta = {
  Title: rawTitle ? rawTitle.replace(/v3\.3/g, 'v3.4') : null,
  Description: rawDesc
    ? rawDesc
        .replace(/v3\.3/g, 'v3.4')
        .replace(/underside reflective mirror film/gi, 'top-side (first-surface) reflective mirror film')
        .replace(/overhead glare/gi, 'overhead &amp;amp; lower ceiling-glare')
    : null,
  DesignerCover: getMetadataTagValue(srcModelXml, 'DesignerCover'),
  DesignerUserId: getMetadataTagValue(srcModelXml, 'DesignerUserId'),
};
console.log(`  ✓ Title: ${sharedMeta.Title?.slice(0, 72)}...`);
console.log(`  ✓ DesignerCover: ${sharedMeta.DesignerCover} | DesignerUserId: ${sharedMeta.DesignerUserId}`);
const auxCount = [...srcEntries.keys()].filter(
  (k) =>
    k.startsWith('Auxiliaries/.thumbnails/') ||
    k.startsWith('Auxiliaries/Assembly Guide/') ||
    k.startsWith('Auxiliaries/Bill of Materials/') ||
    k.startsWith('Auxiliaries/Model Pictures/'),
).length;
console.log(`  ✓ Shared Auxiliary files to sync: ${auxCount}`);

// ---------------------------------------------------------------------------
// Step 2: Sync Shared Project Tab + Dedicated Profile Details into 00–08
// ---------------------------------------------------------------------------
console.log('\n=== 2. Syncing Project tab & Profile details into 00–08 ===');
for (const spec of SYNC_TARGETS) {
  const fullPath = path.join(PLATES_DIR, spec.file);
  if (!fs.existsSync(fullPath)) throw new Error(`Missing target .3mf: ${fullPath}`);
  if (!fs.existsSync(spec.coverPath)) throw new Error(`Missing profile cover PNG: ${spec.coverPath}`);

  const entries = readZipEntries(fullPath);
  const beforeObjs = [...entries.keys()].filter((k) => k.startsWith('3D/Objects/')).length;
  const beforeSlice = entries.has('Metadata/slice_info.config');
  applyProjectAndProfileMetadata(entries, sharedMeta, srcEntries, spec);
  writeZipEntries(fullPath, entries);

  const sizeMb = (fs.statSync(fullPath).size / (1024 * 1024)).toFixed(2);
  console.log(`  ✓ ${spec.file.padEnd(44)} ${sizeMb} MB | objs=${beforeObjs} | slice_info=${beforeSlice}`);
}

// ---------------------------------------------------------------------------
// Step 3: Build Unified 18-Plate 4-Filament AMS Lite Master .3mf
// ---------------------------------------------------------------------------
console.log('\n=== 3. Merging 00–08 into unified 18-plate 4-slot Master .3mf ===');

const MASTER_SOURCES = [
  {
    file: '00_Calibration_Test_PLA_Pure.3mf',
    plateNames: ['00 Calibration Test (PLA)'],
    extruder: 1,
    keycap012: false,
  },
  {
    file: '01_Heat_Parts_PETG_Matte_Black.3mf',
    plateNames: [
      '01a Power Plenum & Lid (PETG)',
      '01b Top Phone Deck P1 (PETG)',
      '01c Top Phone Deck P2 (PETG)',
    ],
    extruder: 2,
    keycap012: false,
  },
  {
    file: '02_Core_Frame_PLA_Pure_Black.3mf',
    plateNames: [
      '02a Core Frame Plate 1 (PLA)',
      '02b Core Frame Plate 2 (PLA)',
      '02c Core Frame Plate 3 (PLA)',
      '02d Core Frame Plate 4 (PLA)',
      '02e Core Frame Plate 5 (PLA)',
      '02f Core Frame Plate 6 (PLA)',
      '02g Core Frame Plate 7 (PLA)',
      '02h Core Frame Plate 8 (PLA)',
    ],
    extruder: 1,
    keycap012: false,
  },
  {
    file: '03_Tier3_Consoles_PLA_Pure_Black.3mf',
    plateNames: ['03 Tier 3 Duel Consoles (PLA)'],
    extruder: 1,
    keycap012: false,
  },
  {
    file: '04_LED_Diffusers_PLA_Matte_IvoryWhite.3mf',
    plateNames: ['04 LED Diffusers (Ivory PLA)'],
    extruder: 3,
    keycap012: false,
  },
  {
    file: '05_MX_Keycaps_012mm_PLA_Matte_ScarletRed.3mf',
    plateNames: ['05 MX Keycaps 0.12mm (Scarlet)'],
    extruder: 4,
    keycap012: true,
  },
  {
    file: '07_Phone_Bezels_6p1in_PLA_Pure.3mf',
    plateNames: ['07 Phone Bezels 6.1-6.3in (PLA)'],
    extruder: 1,
    keycap012: false,
  },
  {
    file: '08_Optional_Phone_Bezels_6p7in_PLA_Pure.3mf',
    plateNames: ['08 Opt Phone Bezels 6.7-6.9in (PLA)'],
    extruder: 1,
    keycap012: false,
  },
  {
    file: '06_Optional_Side_Plate_Blank_PLA_Pure.3mf',
    plateNames: ['06 Optional Side Plate (PLA)'],
    extruder: 1,
    keycap012: false,
  },
];

const masterEntries = new Map();
masterEntries.set(
  '[Content_Types].xml',
  Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
 <Default Extension="png" ContentType="image/png"/>
 <Default Extension="gcode" ContentType="text/x.gcode"/>
</Types>`,
    'utf8',
  ),
);
masterEntries.set(
  '_rels/.rels',
  Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
 <Relationship Target="/Auxiliaries/.thumbnails/thumbnail_3mf.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>
 <Relationship Target="/Metadata/plate_1.png" Id="rel-4" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-middle"/>
 <Relationship Target="/Metadata/plate_1_small.png" Id="rel-5" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-small"/>
</Relationships>`,
    'utf8',
  ),
);

// Load the genuine Bambu Studio GUI-saved 4-filament AMS Lite project_settings.config verbatim.
// (Hand-expanding partial filament arrays crashes Bambu Studio's C++ config loader.)
if (!fs.existsSync(MASTER_CFG_PATH)) {
  throw new Error(`Missing genuine 4-filament config backup: ${MASTER_CFG_PATH}`);
}
masterEntries.set('Metadata/project_settings.config', fs.readFileSync(MASTER_CFG_PATH));

// Count total plates dynamically so the grid never overlaps
let totalMasterPlates = 0;
for (const srcSpec of MASTER_SOURCES) {
  const z = readZipEntries(path.join(PLATES_DIR, srcSpec.file));
  const msXml = z.get('Metadata/model_settings.config').toString('utf8');
  totalMasterPlates += (msXml.match(/<plate>/g) || []).length;
}

let nextPartId = 1; // odd: 1, 3, 5, ...
let nextObjFileIdx = 1;
let nextPlateIdx = 0;
let nextIdentifyId = 100;
const TARGET_GRID_COLS = Math.ceil(Math.sqrt(totalMasterPlates));

const modelRels = [];
const modelResources = [];
const modelBuildItems = [];
const msObjects = [];
const msPlates = [];

function makeUuid(seed) {
  const h = crypto.createHash('sha1').update(`tcgfield-master-${seed}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

for (const srcSpec of MASTER_SOURCES) {
  const fullPath = path.join(PLATES_DIR, srcSpec.file);
  const z = readZipEntries(fullPath);
  const mXml = z.get('3D/3dmodel.model').toString('utf8');
  const msXml = z.get('Metadata/model_settings.config').toString('utf8');

  // Parse source <object id="X"> ... <component p:path="..." objectid="Y" transform="..."/>
  const srcObjMap = new Map();
  for (const m of mXml.matchAll(/<object\s+id="(\d+)"[^>]*>([\s\S]*?)<\/object>/g)) {
    const comp = m[2].match(/<component\s+p:path="([^"]+)"\s+objectid="(\d+)"[^>]*transform="([^"]+)"/);
    if (!comp) continue;
    srcObjMap.set(m[1], {
      oldObjId: m[1],
      compPath: comp[1].replace(/^\//, ''),
      oldPartId: comp[2],
      compTransform: comp[3],
    });
  }

  // Parse source <item objectid="X" transform="..."/>
  const srcItemMap = new Map();
  for (const m of mXml.matchAll(/<item\s+objectid="(\d+)"[^>]*transform="([^"]+)"/g)) {
    srcItemMap.set(m[1], m[2]);
  }

  // Parse source <object id="X"> blocks inside model_settings.config
  const srcMsObjMap = new Map();
  for (const m of msXml.matchAll(/<object\s+id="(\d+)">([\s\S]*?)<\/object>/g)) {
    srcMsObjMap.set(m[1], m[2]);
  }

  // Parse source <plate> blocks
  const srcPlates = [...msXml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)].map((m) => m[1]);
  const srcCols = Math.ceil(Math.sqrt(srcPlates.length));

  const oldToNewObjId = new Map();

  for (const [oldObjId, info] of srcObjMap.entries()) {
    const newPartId = nextPartId++;
    const newObjId = nextPartId++;
    const fileIdx = nextObjFileIdx++;
    const newObjFile = `3D/Objects/object_${fileIdx}.model`;

    oldToNewObjId.set(oldObjId, newObjId);

    // Copy object_*.model and rewrite its inner <object id="...">
    let objModelXml = z.get(info.compPath).toString('utf8');
    objModelXml = objModelXml.replace(
      new RegExp(`<object\\s+id="${info.oldPartId}"`),
      `<object id="${newPartId}"`,
    );
    masterEntries.set(newObjFile, Buffer.from(objModelXml, 'utf8'));

    modelRels.push(
      ` <Relationship Target="/${newObjFile}" Id="rel-${fileIdx}" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>`,
    );
    modelResources.push(
      `  <object id="${newObjId}" p:UUID="${makeUuid('obj-' + newObjId)}" type="model">\n` +
        `   <components>\n` +
        `    <component p:path="/${newObjFile}" objectid="${newPartId}" p:UUID="${makeUuid('comp-' + newPartId)}" transform="${info.compTransform}"/>\n` +
        `   </components>\n` +
        `  </object>`,
    );

    // Rewrite model_settings <object> block with new IDs, exact AMS Lite extruder slot, and optional 0.12mm overrides
    let body = srcMsObjMap.get(oldObjId);
    if (!body) throw new Error(`Missing model_settings object ${oldObjId} in ${srcSpec.file}`);
    body = body.replace(/<metadata key="extruder" value="\d+"\/>/, `<metadata key="extruder" value="${srcSpec.extruder}"/>`);
    body = body.replace(new RegExp(`<part id="${info.oldPartId}"`), `<part id="${newPartId}"`);
    if (srcSpec.keycap012) {
      const overrideTags =
        '    <metadata key="layer_height" value="0.12"/>\n' +
        '    <metadata key="sparse_infill_density" value="20%"/>\n';
      body = body.replace(/(<metadata key="extruder" value="\d+"\/>\s*\n)/, `$1${overrideTags}`);
    }
    msObjects.push(`  <object id="${newObjId}">${body}</object>`);
  }

  // Remap every plate's objects onto the 4x4 target grid
  for (let sp = 0; sp < srcPlates.length; sp++) {
    const srcCol = sp % srcCols;
    const srcRow = Math.floor(sp / srcCols);
    const srcOriginX = srcCol * PLATE_PITCH_MM;
    const srcOriginY = -srcRow * PLATE_PITCH_MM;

    const dstP = nextPlateIdx++;
    const dstNum = dstP + 1;
    const srcNum = sp + 1;
    const dstCol = dstP % TARGET_GRID_COLS;
    const dstRow = Math.floor(dstP / TARGET_GRID_COLS);
    const dstOriginX = dstCol * PLATE_PITCH_MM;
    const dstOriginY = -dstRow * PLATE_PITCH_MM;

    // Copy plate preview thumbnails renumbered to dstNum (skip heavy .gcode)
    const thumbTags = [];
    const thumbSpecs = [
      [`Metadata/plate_${srcNum}.png`, `Metadata/plate_${dstNum}.png`, 'thumbnail_file'],
      [`Metadata/plate_${srcNum}_small.png`, `Metadata/plate_${dstNum}_small.png`, null],
      [`Metadata/plate_no_light_${srcNum}.png`, `Metadata/plate_no_light_${dstNum}.png`, 'thumbnail_no_light_file'],
      [`Metadata/top_${srcNum}.png`, `Metadata/top_${dstNum}.png`, 'top_file'],
      [`Metadata/pick_${srcNum}.png`, `Metadata/pick_${dstNum}.png`, 'pick_file'],
    ];
    for (const [srcThumb, dstThumb, metaKey] of thumbSpecs) {
      if (z.has(srcThumb)) {
        masterEntries.set(dstThumb, z.get(srcThumb));
        if (metaKey) thumbTags.push(`    <metadata key="${metaKey}" value="${dstThumb}"/>`);
      }
    }

    const plateXml = srcPlates[sp];
    const oldOids = [...plateXml.matchAll(/key="object_id"\s+value="(\d+)"/g)].map((m) => m[1]);
    const instances = [];

    for (const oldOid of oldOids) {
      const newOid = oldToNewObjId.get(oldOid);
      if (!newOid) throw new Error(`Unmapped object ${oldOid} in ${srcSpec.file}`);
      const tParts = srcItemMap.get(oldOid).split(/\s+/).map(Number);
      tParts[9] = Number((tParts[9] - srcOriginX + dstOriginX).toFixed(5));
      tParts[10] = Number((tParts[10] - srcOriginY + dstOriginY).toFixed(5));

      modelBuildItems.push(
        `  <item objectid="${newOid}" p:UUID="${makeUuid('item-' + newOid)}" transform="${tParts.join(' ')}" printable="1"/>`,
      );
      instances.push(
        `    <model_instance>\n` +
          `      <metadata key="object_id" value="${newOid}"/>\n` +
          `      <metadata key="instance_id" value="0"/>\n` +
          `      <metadata key="identify_id" value="${nextIdentifyId++}"/>\n` +
          `    </model_instance>`,
      );
    }

    const plateName = srcSpec.plateNames[sp] || `Plate ${dstNum}`;
    msPlates.push(
      `  <plate>\n` +
        `    <metadata key="plater_id" value="${dstNum}"/>\n` +
        `    <metadata key="plater_name" value="${xmlEscape(plateName)}"/>\n` +
        `    <metadata key="locked" value="false"/>\n` +
        `    <metadata key="filament_map_mode" value="Auto For Flush"/>\n` +
        `    <metadata key="filament_maps" value="1 1 1 1"/>\n` +
        `    <metadata key="filament_volume_maps" value="0"/>\n` +
        (thumbTags.length ? thumbTags.join('\n') + '\n' : '') +
        instances.join('\n') +
        `\n  </plate>`,
    );
  }
  console.log(`  + ${srcSpec.file.padEnd(44)} -> ${srcPlates.length} plate(s)`);
}

masterEntries.set(
  '3D/_rels/3dmodel.model.rels',
  Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n${modelRels.join('\n')}\n</Relationships>\n`,
    'utf8',
  ),
);

masterEntries.set(
  '3D/3dmodel.model',
  Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">
 <metadata name="Application">BambuStudio-02.09.02.65</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="CreationDate">2026-12-27</metadata>
 <metadata name="ModificationDate">2026-12-27</metadata>
 <resources>
${modelResources.join('\n')}
 </resources>
 <build p:UUID="2c7c17d8-22b5-4d84-8835-1976022ea369">
${modelBuildItems.join('\n')}
 </build>
</model>
`,
    'utf8',
  ),
);

masterEntries.set(
  'Metadata/model_settings.config',
  Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${msObjects.join('\n')}\n${msPlates.join('\n')}\n  <assemble>\n  </assemble>\n</config>\n`,
    'utf8',
  ),
);

// ---------------------------------------------------------------------------
// Step 4: Inject Project Tab + Master Profile Info & Write Master .3mf
// ---------------------------------------------------------------------------
console.log('\n=== 4. Injecting Project tab & Master Profile info into Master .3mf ===');

const masterProfileSpec = {
  title: 'All-In-One Tier 3 Master (18 Plates · 4-Slot AMS Lite · Zero Supports · A1)',
  coverPath: path.join(PICS_DIR, '04_Build_Plates_Overview.png'),
  paragraphs: [
    ['Complete TCGField v3.4 project in one Prepare-ready .3mf file with all 4 AMS Lite filaments pre-assigned and per-object 0.12 mm / 20% Gyroid overrides on Plate 15 MX keycaps.'],
    [
      'Pre-Assigned AMS Lite Filament Slots:',
      '- Slot 1: Bambu PLA Pure Absolute Black (#000000) -> Plates 1, 5-13, 16-18',
      '- Slot 2: Bambu PETG Matte Black (#000000) -> Plates 2-4 (heat-exposed plenum & top decks)',
      '- Slot 3: Bambu PLA Matte Ivory White (#FFFFFF) -> Plate 14 (LED diffusers)',
      '- Slot 4: Bambu PLA Matte Scarlet Red (#DE4343) -> Plate 15 (MX keycaps, 0.12 mm override)',
    ],
    [
      'Plate Overview (18 plates total; core Tier 3 = 15 plates · 81h 19m · 2,906.8 g):',
      '- Plate 1: 00 Calibration Test (print first! 55m · 28.8 g)',
      '- Plates 2-4: 01 Heat Parts PETG (13h 03m · 516.1 g)',
      '- Plates 5-12: 02 Core Frame, Legs, Visors & Lower Baffles PLA (61h 21m · 2,160.1 g)',
      '- Plate 13: 03 Tier 3 Duel Consoles PLA (5h 14m · 185.1 g)',
      '- Plate 14: 04 LED Diffusers Ivory PLA (12m · 7.0 g)',
      '- Plate 15: 05 MX Keycaps 0.12mm Scarlet PLA (31m · 5.7 g)',
      '- Plate 16: 07 Phone Bezels 6.1-6.3in PLA (58m · 32.8 g)',
      '- Plate 17: 08 Optional Phone Bezels 6.7-6.9in PLA (52m · 28.2 g)',
      '- Plate 18: 06 Optional Slide-In Side Plate Blank PLA (2h 26m · 99.2 g)',
    ],
    [
      'Global Baseline Settings (Bambu Lab A1 · 0.4 mm nozzle · Textured PEI Plate):',
      '- Layer Height: 0.20 mm (0.12 mm override on Plate 15 keycaps)',
      '- Walls: 3 loops | Infill: 15% Gyroid (20% on keycaps) | Supports: OFF | Brim: Auto',
    ],
  ],
};

applyProjectAndProfileMetadata(masterEntries, sharedMeta, srcEntries, masterProfileSpec);
writeZipEntries(MASTER_3MF, masterEntries);

// Verify preserved plate names & config baseline
const masterMsCheck = masterEntries.get('Metadata/model_settings.config').toString('utf8');
const namedPlates = [...masterMsCheck.matchAll(/key="plater_name"\s+value="([^"]*)"/g)].map((m) => m[1]);
const projCfg = JSON.parse(masterEntries.get('Metadata/project_settings.config').toString('utf8'));
const thumbCount = [...masterEntries.keys()].filter((k) => /^Metadata\/plate_\d+\.png$/.test(k)).length;
console.log(`  ✓ Master saved: ${(fs.statSync(MASTER_3MF).size / (1024 * 1024)).toFixed(2)} MB (${nextPlateIdx} plates, ${nextObjFileIdx - 1} objects, ${thumbCount} plate thumbnails)`);
console.log(`  ✓ project_settings filaments (${(projCfg.filament_settings_id || []).length}): ${(projCfg.filament_settings_id || []).join(', ')}`);
console.log(`  ✓ Named plates (${namedPlates.length}): ${namedPlates.slice(0, 4).join(' | ')} ... ${namedPlates.slice(-3).join(' | ')}`);
if (fs.existsSync(STALE_MASTER_3MF)) {
  fs.unlinkSync(STALE_MASTER_3MF);
  console.log(`  ✓ Removed stale ${path.basename(STALE_MASTER_3MF)}`);
}
console.log('\nAll done!');
