"""Single parametric source of truth for TCGField v3.0 A-Frame Duel Bridge (mm).

v3.0 Upgrades:
  - Phone cradle aperture narrowed to 158 x 60 mm (smaller bare phones cannot drop through)
  - Widened 42 mm +X USB-C exit slot for SUNGUY 90° L-shaped plug boots (B0DCG4X16N)
  - Architectural recessed cheek panels (3.2 mm light-blocking skin) & ribbed top decks (4.5 mm skin)
  - 45° Gothic-truss arch legs, hollow outer piers, 8 mm sled rails & 3 mm plenum walls
  - Tool-free Y = 0 horizontal puzzle-dovetail leg spine joint (nested travel breakdown)
  - Exact BOM Tier 3 Duel Console packaging (ESP32-S3 bay, raised PN532 shelf, EC11 anti-rotation,
    WS2812B backing wall w/ 5.8 mm diffusion gap, 3-point triangulated faceplate mounts)
  - Sculpted face-down printable MX keycap family (Action, Phase, Blank)

Coordinate system:
  X = 0   left-right center (-X left, +X right)
  Y = 0   center spine plane (-Y Player 1, +Y Player 2)
  Z = 0   table surface
"""

import math

# ---------------------------------------------------------------------------
# Printer Build Volume Guard (Bambu Lab A1: 256 x 256 x 256 mm)
# ---------------------------------------------------------------------------
BED_LIMIT_MM = 255.0

# ---------------------------------------------------------------------------
# Optics: 2x 8" x 10" Portrait Tempered Glass + Underside Silver Film
# ---------------------------------------------------------------------------
GLASS_W = 202.0
GLASS_L = 252.0
GLASS_T = 1.9
FILM_T = 0.15
GLASS_ANGLE_DEG = 45.0
SQRT2 = math.sqrt(2.0)
GLASS_PROJ = GLASS_L / SQRT2          # 178.191 mm vertical & horizontal projection

GROOVE_W = 2.45                       # nominal perpendicular retention groove width
GROOVE_W_RELAXED = 2.60               # relaxed test slot on calibration coupon
GROOVE_DEPTH = 4.5                    # recessed depth into each side cheek
GROOVE_X_CLEARANCE = 0.5              # lateral play per side (total slot span 203.0)

INNER_CLEAR_X = GLASS_W - 2.0 * (GROOVE_DEPTH - GROOVE_X_CLEARANCE)  # 194.0 mm (±97)
INNER_SPAN_X = GLASS_W + 2.0 * GROOVE_X_CLEARANCE                    # 203.0 mm (±101.5)
CHEEK_OUTER_T = 13.5
CHEEK_T = GROOVE_DEPTH + CHEEK_OUTER_T                               # 18.0 mm
CHEEK_SKIN_T = 3.2                    # opaque light-blocking inner skin for outer pockets
OUTER_W = INNER_SPAN_X + 2.0 * CHEEK_OUTER_T                         # 230.0 mm (±115)
CHEEK_BOLT_X = 106.0                  # dead-center of ±97..±115 (5.9 mm wall around Ø6.2 cbore!)
CHEEK_BOT_BOLT_YS = (56.0, 164.0)     # clear of Y=±41 & Y=±200 leg sockets
CHEEK_TOP_BOLT_YS = (142.0, 200.0)    # 14.9 mm clear of Y=±124 lay-in channel & Ø6.2 cbore

# Center spine & removable matte-black blackout divider
SPINE_HALF_Y = 4.0                    # glass peaks stop at Y = ±4.0
DIVIDER_T = 1.5                       # slide-in matte-black PLA center sheet
DIVIDER_SLOT_W = 2.0                  # cheek & top deck vertical slot width (±1.0)
DIVIDER_W = 200.0                     # X ∈ [-100, +100] (engages 3 mm per side)
DIVIDER_HUB_CLEAR = 0.30              # side clearance around center hub bay
DIVIDER_TOP_EXTEND = 4.0              # full-width blade rises 4 mm proud above Z=380
DIVIDER_TAB_W = 104.0                 # ergonomic centered pull-tab width (X ∈ [-52, +52])
DIVIDER_TAB_SHOULDER_X = 62.0         # 45° shoulders flare from X=±62 (Z=384) to ±52 (Z=394)
DIVIDER_TAB_H = 14.0                  # total height above Z=380 -> top at Z=394.0 mm
DIVIDER_LIP_H = 5.5                   # finger-hook top grab lip (Z ∈ [388.5, 394.0])
DIVIDER_LIP_DEPTH = 4.5               # protrudes +Y from +0.75 to +5.25 (total 6.0 mm; flat Y=-0.75 bed face!)

# Vertical glass placement (identical for Pane 1 / on -Y and Pane 2 \ on +Y)
GLASS_BOT_Z = 172.0
GLASS_TOP_Z = GLASS_BOT_Z + GLASS_PROJ                  # 350.191 mm
GLASS_CENTER_Z = (GLASS_BOT_Z + GLASS_TOP_Z) / 2.0      # 261.095 mm

GLASS_PEAK_Y_MAG = SPINE_HALF_Y                         # 4.0 mm
GLASS_BOT_Y_MAG = SPINE_HALF_Y + GLASS_PROJ             # 182.191 mm
GLASS_CENTER_Y_MAG = (GLASS_PEAK_Y_MAG + GLASS_BOT_Y_MAG) / 2.0  # 93.095 mm

# ---------------------------------------------------------------------------
# Modular Back-to-Back Halves & Vertical Elevation
# ---------------------------------------------------------------------------
HALF_DEPTH_Y = 220.0                  # P1: [-220, 0], P2: [0, +220] (total 440 mm)

PILLAR_H = 150.0                      # 5.9" open playmat underneath (lower CG!)
DECK_BOT_Z = PILLAR_H                 # 150.0 mm
DECK_BOT_T = 14.0                     # 150.0 .. 164.0 mm
DECK_BOT_TOP_Z = DECK_BOT_Z + DECK_BOT_T  # 164.0 mm

CHEEK_Z_MIN = DECK_BOT_TOP_Z          # 164.0 mm
CHEEK_Z_MAX = 366.0                   # 202.0 mm tall cheeks
CHEEK_H = CHEEK_Z_MAX - CHEEK_Z_MIN

DECK_TOP_Z = CHEEK_Z_MAX              # 366.0 mm
DECK_TOP_T = 14.0                     # 366.0 .. 380.0 mm
DECK_TOP_SKIN_T = 4.5                 # light-blocking top skin over underside pockets
DECK_TOP_TOP_Z = DECK_TOP_Z + DECK_TOP_T  # 380.0 mm

# Removable slide-in anti-peek glare visor strips (top deck prints 100% upright!)
# v3.4: Trimmed 20 -> 14 mm drop to raise tall-player eye ceiling from 471 to 496 mm
VISOR_W = 200.0                       # X ∈ [-100, +100] (engages 3.0 mm per cheek)
VISOR_DROP_Z = 14.0                   # hangs Z = 352.0 .. 366.0
VISOR_T = 1.5                         # prints flat in 4 min, zero supports
VISOR_SLOT_W = 2.0                    # cheek vertical slot width (±1.0 around VISOR_Y_MAG)
VISOR_Y_MAG = 217.0                   # |Y| ∈ [216.0, 218.0] (14 mm clear of Y=±200 bolt!)

# v3.4: Removable slide-in lower ceiling-glare baffle (kills bottom glass ceiling reflection!)
BAFFLE_W = 200.0                      # X ∈ [-100, +100] (engages 3.0 mm per cheek)
BAFFLE_T = 1.5                        # prints flat in 5 min, zero supports
BAFFLE_SLOT_W = 2.0                   # cheek vertical slot width (±1.0 around BAFFLE_Y_MAG)
BAFFLE_Y_MAG = 182.0                  # |Y| ∈ [181.25, 182.75] (+1.72mm from glass, +1.25mm from console!)
BAFFLE_Z_MIN = 176.0                  # flush w/ Tier 1/2 ledge top; tucks behind Tier 3 console
BAFFLE_Z_MAX = 226.0                  # masks Z=172..209 ceiling bounce w/ 10.9mm visor overlap (+55mm below holo!)

# 100% enclosed internal vertical cable chimney inside right cheeks (2.5 mm solid outer wall)
CABLE_TUNNEL_X_MIN = 103.5
CABLE_TUNNEL_X_MAX = 112.5            # 9.0 mm wide x 28.0 mm deep across spine
CABLE_TUNNEL_HALF_Y = 14.0

# Widened enclosed P1<->P2 console wire channel in base frames (passes USB-C plug overmold!)
WIRE_CH_X = 76.0
WIRE_CH_W = 14.0                      # X ∈ [69.0, 83.0]

# ---------------------------------------------------------------------------
# 4 Symmetrical Full-Length Gothic-Truss Arch-Sled Legs (tool-free Y=0 dovetail!)
# ---------------------------------------------------------------------------
PILLAR_COL_W = 30.0                   # X width of leg columns/beam
PILLAR_WALL = 4.0

LEG_HALF_Y = 240.0                    # matches Tier 3 CONSOLE_Y_OUTER = 240.0
LEG_HALF_Y_T1 = 222.0                 # leaner Tier 1 sled matching 34 mm card ledge (max P2 = 231.6 mm)
TIER1_LEDGE_Y_OUTER = 222.0           # sleek Tier 1/2 card-rest depth: Y ∈ [±184, ±222] (38 mm, clears T2 220 mm tongue)
LEG_FOOT_H = 8.0                      # slimmed bottom sled rail (Z = 0 .. 8)
LEG_TOP_BEAM_H = 8.0                  # slimmed top bridge beam (Z = 142 .. 150)
LEG_CENTER_COL_Y = 46.0               # center column half-depth (Y = 0 .. ±46)
LEG_CENTER_HOLLOW_Y = 36.0            # inner cable shaft (Y = 0 .. ±36 -> 72 mm merged)
LEG_OUTER_PIER_Y0 = 184.0
LEG_OUTER_PIER_Y1 = 218.0
LEG_BOLT_Y_INNER = 41.0
LEG_BOLT_Y_OUTER = 200.0

LEG_INWARD_FOOT_X = 35.0              # foot reaches inward from ±115 to ±80
LEG_OUTWARD_EXTRA = 16.0              # symmetric ±131 mm sled stance (262 mm wide)

# Tool-free Y=0 horizontal puzzle-dovetail spine joint (max P2 length = 249.6 <= 255 mm)
LEG_DOVETAIL_LEN = 9.6
LEG_DOVETAIL_NECK_W = 10.0
LEG_DOVETAIL_HEAD_W = 16.0
LEG_DOVETAIL_CLEAR = 0.25             # per-side FDM clearance on P1 socket

# Tapered lift-off alignment pegs (30-sec compact transport; 0.25 mm side clearance)
PEG_H = 8.0                           # Z = 150.0 .. 158.0
PEG_BASE_W = 12.0
PEG_TOP_W = 10.0
PEG_SIDE_CLEAR = 0.25                 # socket is +0.50 mm wider (0.25 mm/side)
PEG_TOP_CLEAR = 0.60                  # socket depth 8.6 mm so shoulder seats flush

BUMPER_D = 9.0
BUMPER_DEPTH = 1.2

# ---------------------------------------------------------------------------
# Captive M3 Fasteners (Zero Heat-Set Inserts — Tier 1 & Tier 2)
# ---------------------------------------------------------------------------
M3_CLEAR_D = 3.40
M3_HEX_AF = 5.70                      # +0.20 mm over 5.5 mm DIN 934 nut for Matte PLA
M3_HEX_DEPTH = 3.00
M3_CBORE_D = 6.20
M3_CBORE_DEPTH = 3.20

# ---------------------------------------------------------------------------
# Universal Phone Cradles (BOTH screen-DOWN on Top Decks)
# ---------------------------------------------------------------------------
PHONE_CENTER_Y = 112.0
PHONE_TRAY_W = 178.0
PHONE_TRAY_H = 90.0
PHONE_TRAY_DEPTH = 9.5                # Z = 370.5 .. 380.0
TOP_APERTURE_W = 158.0                # clears Pro Max / Ultra selfie cameras (±74-76 mm)
TOP_APERTURE_H = 60.0                 # prevents bare iPhone mini (64.2) / 15 (71.6) dropping
USBC_SLOT_W = 42.0                    # wide exit for SUNGUY 90° L-shaped plug boot
USBC_SLOT_Y_INNER = 82.0              # Y = ±82 .. ±124
USBC_SLOT_Y_OUTER = 124.0

# v3.4: Drop-in Phone Light-Seal Bezel Adapters (seals side ceiling light; leaves phone back open!)
BEZEL_OUTER_W = 177.2                 # 0.40 mm drop-in clearance inside 178 x 90 mm tray
BEZEL_OUTER_H = 89.2
BEZEL_OUTER_R = 7.6
BEZEL_INNER_R = 4.0
BEZEL_T = 1.8                         # leaves 7.7 mm cradle depth above adapter
BEZEL_6P1_W = 138.0                   # 6.1"-6.3" (iPhone 15/16 Pro 146.6mm -> 4.3mm seal/side!)
BEZEL_6P1_H = 58.0
BEZEL_6P7_W = 152.0                   # 6.7"-6.9" (Pro Max / Ultra 160-163mm -> 4-5.5mm seal/side!)
BEZEL_6P7_H = 60.0

# ---------------------------------------------------------------------------
# Tier 2: Full-Width Wall-to-Wall Power & Wiring Plenum (under glass panes!)
# ---------------------------------------------------------------------------
HUB_POCKET_X = 75.0                   # +1 mm clearance around 73 x 69 x 29 mm hub
HUB_POCKET_Y = 71.0
HUB_POCKET_Z = 31.0

PLENUM_SIDE_CLEAR = 0.30              # clean drop-in clearance between ±97 cheeks
PLENUM_W = INNER_CLEAR_X - 2.0 * PLENUM_SIDE_CLEAR  # 193.4 mm (wall-to-wall!)
PLENUM_D = 85.0                       # Y: -42.5 .. +42.5
PLENUM_WALL = 3.0
PLENUM_FLOOR_T = 3.0
PLENUM_BODY_H = 36.0                  # Z: 164.0 .. 200.0
PLENUM_LID_T = 3.0                    # Z: 200.0 .. 203.0
PLENUM_TOTAL_H = PLENUM_BODY_H + PLENUM_LID_T       # 39.0 mm

# Legacy aliases retained for readability
HUB_OUTER_X = PLENUM_W
HUB_OUTER_Y = PLENUM_D
HUB_BODY_H = PLENUM_BODY_H
HUB_COVER_T = PLENUM_LID_T
HUB_TOTAL_H = PLENUM_TOTAL_H

HUB_AC_CUT_Y = 28.0                   # -X internal rib AC cord cutout
HUB_AC_CUT_Z = 22.0
HUB_USB_PASS_Y = 58.0                 # +X internal rib USB port opening
HUB_USB_PASS_Z = 24.0
VENT_SLOT_W = 3.0

# ---------------------------------------------------------------------------
# Symmetrical Sliding-Dovetail Tier 3 Duel Consoles (Exact BOM Packaging)
# ---------------------------------------------------------------------------
CONSOLE_SIDE_CLEAR = 0.40             # per side clearance inside ±97 cheeks
CONSOLE_W = INNER_CLEAR_X - 2.0 * CONSOLE_SIDE_CLEAR  # 193.2 mm
CONSOLE_Y_INNER = 184.0
CONSOLE_Y_OUTER = 240.0
CONSOLE_D = CONSOLE_Y_OUTER - CONSOLE_Y_INNER         # 56.0 mm (interior 50.0 mm)
CONSOLE_Z_MIN = DECK_BOT_TOP_Z                        # 164.0 mm
CONSOLE_BODY_H = 24.0                                 # 164.0 .. 188.0 (18 mm inner cavity!)
CONSOLE_Z_MAX = CONSOLE_Z_MIN + CONSOLE_BODY_H        # 188.0 mm
CONSOLE_WALL = 3.0
CONSOLE_FLOOR_T = 6.0                                 # 1.7 mm solid above dovetail groove

# Printed sliding dovetail rails (45° support-free)
DOVETAIL_XS = (-52.0, 52.0)
DOVETAIL_H = 4.0                      # Z = 164.0 .. 168.0
DOVETAIL_BOT_W = 10.0
DOVETAIL_TOP_W = 14.0
DOVETAIL_SIDE_CLEAR = 0.25            # +0.50 mm total groove width
DOVETAIL_TOP_CLEAR = 0.30             # 4.30 mm groove height

FACEPLATE_T = 1.5                     # exact Outemu MX switch snap-in plate thickness
MX_CUTOUT = 14.0
P1_MX_X = (-73.0, -52.0)              # 21 mm pitch -> 3 mm finger gap between 18 mm caps
MX_Y_MAG = 214.0
P1_EC11_X = 76.0
EC11_Y_MAG = 224.0                    # front-right corner; clears 64 x 29 mm ESP32-S3 bay!
EC11_HOLE_D = 7.2                     # M7x0.75 EC11 threaded bushing
EC11_BODY_SPAN = 12.5                 # anti-rotation rail span for 12 x 12 mm EC11 body
CONTROLS_Y_MAG = MX_Y_MAG             # legacy alias

# Center HiLetgo PN532 V3 NFC Module (42.7 x 40.4 x 1.6 mm, component-down)
NFC_Y_MAG = 209.5                     # Y ∈ [±188.5, ±230.5], 1.5 mm behind LED backwall
PN532_W = 44.0
PN532_D = 42.0
PN532_SHELF_Z = CONSOLE_Z_MAX - 2.5   # 185.5 mm (antenna 0.9 mm under faceplate, 15.5 mm tunnel below!)

# WS2812B Black-PCB LED Strip + Internal Backing Wall + Flush Matte White Diffuser
LED_BACKWALL_Y_MAG = 232.0            # 2.0 mm wall -> 5.8 mm air gap behind 1.2 mm diffuser!
LED_CH_W = 166.0
LED_CH_H = 11.5
DIFFUSER_W = 168.0
DIFFUSER_H = 13.5
DIFFUSER_T = 1.2
DIFFUSER_CLEAR = 0.20
DIFFUSER_Z_CENTER = CONSOLE_Z_MIN + CONSOLE_BODY_H / 2.0  # 176.0 mm

# Glass-retaining backstop lip tucked cleanly under glass lower edge
LIP_Y_INNER = 179.0
LIP_Y_OUTER = CONSOLE_Y_INNER
LIP_H = GLASS_BOT_Z - CONSOLE_Z_MIN   # 8.0 mm (touches glass s=0 edge flush)

# Single optional M3 side lock screw per side
CONSOLE_BOLT_Y_MAG = 202.0
CONSOLE_BOLT_ZS = (CONSOLE_Z_MIN + 12.0,)

# Valve-Style Tool-Less Swappable Side Faceplates (all tiers ready!)
SIDE_RAIL_H = 3.5                     # protrudes X=±115.0 .. ±118.5 (12.5 mm inside ±131 sleds!)
SIDE_RAIL_BASE_Z = 3.0                # vertical rail backing height at Z=164..167 & 363..366
SIDE_RAIL_LIP_Z = 3.5                 # 45° angled retaining lip height (167->170.5, 363->359.5)
SIDE_STOP_Y = 1.5                     # spine end-stop rib at |Y| ∈ [0.0, 1.5]
SIDE_FP_T = 3.3                       # faceplate base thickness |X| ∈ [115.0, 118.3]
SIDE_FP_CLEAR = 0.30                  # Z clearance on both 45° bevels (~0.21 mm perp.)
SIDE_FP_Y_MIN = 1.7                   # 0.20 mm clearance from spine stop
SIDE_FP_Y_MAX = 219.5                 # 217.8 mm wide, flush 0.5 mm inside 220 mm cheek edge

# ---------------------------------------------------------------------------
# Face-Down Printable Sculpted MX Keycap Family (Action, Phase, Blank)
# ---------------------------------------------------------------------------
KEYCAP_BASE = 18.0
KEYCAP_TOP = 14.4
KEYCAP_H = 8.5
KEYCAP_WALL = 1.5
KEYCAP_CORNER_R_BASE = 2.4
KEYCAP_CORNER_R_TOP = 2.0
KEYCAP_ICON_DEPTH = 0.40              # 2 layers at 0.20 mm (AMS face-down ready!)
KEYCAP_STEM_OD = 5.8
KEYCAP_CROSS_L = 4.15
KEYCAP_CROSS_W = 1.32
KEYCAP_SLIT_W = 0.40

# ---------------------------------------------------------------------------
# Stability Check Constants (worst-case single-phone tipping audit)
# ---------------------------------------------------------------------------
PLA_EFF_DENSITY_G_CM3 = 0.43
GLASS_DENSITY_G_CM3 = 2.50
HUB_MASS_G = 220.0
PHONE_WORST_CASE_G = 260.0
MIN_FB_TILT_DEG = 40.0
MIN_LR_TILT_DEG = 25.0

# ---------------------------------------------------------------------------
# Seated Adult Eye Reference (for optical_raytrace.py)
# ---------------------------------------------------------------------------
EYE_DIST_Y = 620.0
EYE_HEIGHT_Z = 430.0
