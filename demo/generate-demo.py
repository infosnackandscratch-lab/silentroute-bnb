#!/usr/bin/env python3
"""
Generate a crisp 1280x720 H.264 silent demo video for SilentRoute-BNB.
Uses Pillow (PIL) + ffmpeg (libx264, yuv420p, +faststart).
"""
import os
import subprocess
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
OUT_DIR = os.path.dirname(os.path.abspath(__file__))
FRAMES_DIR = os.path.join(OUT_DIR, "frames")
os.makedirs(FRAMES_DIR, exist_ok=True)

def load_font(size, bold=False, mono=False):
    candidates = []
    if mono:
        candidates = [
            "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
        ]
    else:
        candidates = [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
    for p in candidates:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

F_H1 = load_font(46, bold=True)
F_H2 = load_font(30, bold=True)
F_BODY = load_font(22)
F_SMALL = load_font(18)
F_MONO = load_font(19, mono=True)
F_MONO_B = load_font(20, bold=True, mono=True)

BG = (11, 14, 20)
PANEL = (18, 23, 34)
PANEL2 = (24, 32, 48)
BORDER = (38, 49, 71)
TEXT = (230, 237, 247)
MUTED = (143, 161, 191)
BNB = (240, 185, 11)
NEAR = (0, 236, 151)
DANGER = (255, 92, 119)

def base_canvas(step_label, slide_num, total_slides):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    # Top bar
    d.rectangle([0, 0, W, 68], fill=PANEL)
    d.line([0, 68, W, 68], fill=BORDER, width=2)
    d.rounded_rectangle([32, 15, 72, 53], radius=8, fill=BNB)
    d.text((40, 22), "SR", fill=BG, font=F_MONO_B)
    d.text((88, 17), "SilentRoute-BNB", fill=TEXT, font=load_font(24, bold=True))
    d.text((88, 44), "NEAR Confidential Intents Router & Privacy Auditor  |  NullTrace Labs", fill=MUTED, font=load_font(14))
    d.text((W - 260, 24), f"{step_label}  [{slide_num}/{total_slides}]", fill=NEAR, font=F_MONO)
    # Bottom progress bar
    d.rectangle([0, H - 6, W, H], fill=PANEL2)
    d.rectangle([0, H - 6, int(W * slide_num / total_slides), H], fill=NEAR)
    return img, d

def draw_card(d, xy, fill=PANEL, outline=BORDER):
    d.rounded_rectangle(xy, radius=14, fill=fill, outline=outline, width=2)

# Slide 1: Hero & Problem
img, d = base_canvas("OVERVIEW", 1, 5)
d.text((64, 115), "Close the Last-Mile Correlation Leak", fill=TEXT, font=F_H1)
d.text((64, 172), "on BNB Smart Chain with NEAR Confidential Intents", fill=NEAR, font=F_H2)

draw_card(d, [64, 235, 1216, 455])
d.text((92, 260), "THE REAL-WORLD PROBLEM (from NEAR Intents Security Docs):", fill=BNB, font=F_MONO_B)
lines1 = [
    "• NEAR Confidential Intents shields swaps & balances on intents.far (no public RPC).",
    "• BUT cross-chain deposits on BNB Chain and withdrawals on destination chains are PUBLIC.",
    "• Observers easily link single swaps via: (1) Exact amount fingerprint, (2) 40s block timing,",
    "  (3) refundTo == recipient address reuse, and (4) deprecated nep245 BSC bridge assets."
]
y = 305
for ln in lines1:
    d.text((92, y), ln, fill=TEXT, font=F_BODY)
    y += 34

draw_card(d, [64, 485, 425, 650], fill=PANEL2)
d.text((88, 508), "ZERO CUSTODY", fill=NEAR, font=F_MONO_B)
d.text((88, 545), "No private keys ever\ntouch SilentRoute-BNB.\nAll quotes default dry=true.", fill=MUTED, font=F_SMALL)

draw_card(d, [460, 485, 820, 650], fill=PANEL2)
d.text((484, 508), "LIVE 1-CLICK API", fill=BNB, font=F_MONO_B)
d.text((484, 545), "235 live tokens across\n39 blockchains & 9 active\nBNB Smart Chain assets.", fill=MUTED, font=F_SMALL)

draw_card(d, [855, 485, 1216, 650], fill=PANEL2)
d.text((879, 508), "PRIVACY LIFT", fill=NEAR, font=F_MONO_B)
d.text((879, 545), "5-factor scorer + multi-\ntranche split planner lifts\nscore 42 -> 99 / 100.", fill=MUTED, font=F_SMALL)
img.save(os.path.join(FRAMES_DIR, "slide1.png"))

# Slide 2: Architecture
img, d = base_canvas("ARCHITECTURE", 2, 5)
d.text((64, 102), "End-to-End Confidential Routing Architecture", fill=TEXT, font=F_H2)

boxes = [
    (64, 180, 315, 360, "1. BNB Chain Input", "Active nep141 BSC\nBNB / USDT / USDC\n(Blocks legacy nep245)", BNB),
    (365, 180, 645, 360, "2. SilentRoute Engine", "5-Factor Risk Scorer\nSplit-Intent Planner\nEd25519 Quote Auditor", NEAR),
    (695, 180, 965, 360, "3. NEAR 1-Click API", "confidentiality:\n  basic | advanced\nintents.far private shard", BNB),
    (1015, 180, 1216, 360, "4. Unlinkable Exit", "Staged INTENTS\nbalance or\nETH / ZEC / Aleo", NEAR),
]
for x1, y1, x2, y2, title, body, col in boxes:
    draw_card(d, [x1, y1, x2, y2], fill=PANEL2, outline=col)
    d.text((x1 + 18, y1 + 20), title, fill=col, font=F_MONO_B)
    d.text((x1 + 18, y1 + 64), body, fill=TEXT, font=F_SMALL)
for ax in [320, 650, 970]:
    d.text((ax + 8, 252), "-->", fill=TEXT, font=F_MONO_B)

draw_card(d, [64, 410, 1216, 655])
d.text((92, 434), "5-FACTOR ANTI-CORRELATION PRIVACY MODEL (0-100):", fill=NEAR, font=F_MONO_B)
factors = [
    ("1. Confidentiality Tier (30 pts)", "public (4) vs basic (22) vs advanced NEAR Confidential Intents on intents.far (30)"),
    ("2. Address Unlinkability (25 pts)", "Flags refundTo == recipient (2) vs fresh address (18) vs INTENTS staging (25)"),
    ("3. Amount Fingerprint (20 pts)", "Replaces exact decimals with non-uniform clean-bucketed tranches"),
    ("4. Timing Decorrelation (15 pts)", "Staggers execution across randomized 3-25 min windows instead of 1 atomic hop"),
    ("5. Destination Anonymity Set (10 pts)", "Rewards INTENTS balance staging and shielded chains (ZEC / Aleo / Miden)"),
]
y = 474
for k, v in factors:
    d.text((92, y), k, fill=BNB, font=F_MONO)
    d.text((480, y), v, fill=TEXT, font=F_SMALL)
    y += 34
img.save(os.path.join(FRAMES_DIR, "slide2.png"))

# Slide 3: Real Live CLI Smoke Test Output
img, d = base_canvas("LIVE API DEMO", 3, 5)
d.text((64, 100), "Verified Live Read-Only Smoke Test (1click.chaindefuser.com)", fill=TEXT, font=F_H2)
draw_card(d, [64, 155, 1216, 655], fill=(8, 11, 16), outline=NEAR)
term_lines = [
    ("$ npm run smoke", BNB),
    ("=== SilentRoute-BNB Live Read-Only Smoke Test ===", NEAR),
    ("", TEXT),
    ("[1/3] GET /v0/tokens OK: 235 total tokens, 39 blockchains, 9 active BSC assets", TEXT),
    ("      Active BSC: BNB ($450.37), USDT, USDC, ASTER, SWEAT, RHEA, NEAR, nrUsdt, AURORA", MUTED),
    ("      Auto-filtered 7 deprecated nep245:v2_1.omni.hot.tg:56_* bridge entries", MUTED),
    ("", TEXT),
    ("[2/3] POST /v0/quote OK (HTTP 201): 0.1 BNB -> 44.546536 ETH:USDC", TEXT),
    ("      Audit: PASS (5/6) | Spread: 108 bps | ETA: 42s | Valid ed25519 signature", NEAR),
    ("      Confidential 'advanced' auth check: Verified HTTP 401 guard (NEAR_INTENTS_JWT)", MUTED),
    ("", TEXT),
    ("[3/3] Split-Intent Plan OK [sr-c2acfa22c2]:", TEXT),
    ("      Privacy: 42/100 (D Leaky) ==> 99/100 (A Hardened) [+57 pts] across 3 tranches", NEAR),
    ("", TEXT),
    ("=== ALL LIVE SMOKE CHECKS PASSED ===", NEAR),
    ("$ npm test   -->   8/8 deterministic unit tests PASSED (0 external dependencies)", BNB),
]
y = 180
for txt, col in term_lines:
    d.text((92, y), txt, fill=col, font=F_MONO)
    y += 28
img.save(os.path.join(FRAMES_DIR, "slide3.png"))

# Slide 4: Privacy Lift & Split Plan Comparison
img, d = base_canvas("PRIVACY LIFT", 4, 5)
d.text((64, 100), "Before vs. After: 0.5 BNB -> ETH:USDC Confidential Split Plan", fill=TEXT, font=F_H2)

draw_card(d, [64, 160, 580, 410], fill=PANEL2, outline=DANGER)
d.text((92, 185), "NAIVE SINGLE-SWAP (PUBLIC)", fill=DANGER, font=F_MONO_B)
d.text((92, 228), "42 / 100", fill=DANGER, font=load_font(56, bold=True))
d.text((92, 300), "Grade: D (Leaky)", fill=TEXT, font=F_BODY)
d.text((92, 336), "• Public NEAR routing exposed\n• Single 42s timing window (1:1 matchable)", fill=MUTED, font=F_SMALL)

d.text((605, 265), "==>", fill=BNB, font=load_font(38, bold=True))

draw_card(d, [695, 160, 1216, 410], fill=PANEL2, outline=NEAR)
d.text((723, 185), "SILENTROUTE HARDENED (ADVANCED)", fill=NEAR, font=F_MONO_B)
d.text((723, 228), "99 / 100", fill=NEAR, font=load_font(56, bold=True))
d.text((723, 300), "Grade: A (Hardened)  [+57 pts]", fill=TEXT, font=F_BODY)
d.text((723, 336), "• NEAR Confidential Intents (intents.far)\n• 3 non-uniform tranches + INTENTS staging", fill=MUTED, font=F_SMALL)

draw_card(d, [64, 440, 1216, 655])
d.text((92, 462), "GENERATED MULTI-TRANCHE SCHEDULE (Exact BigInt Conservation = 0.500000 BNB):", fill=BNB, font=F_MONO_B)
tranches = [
    ("Tranche #1", "0.14 BNB (~$63.05)", "T+0m (immediate)", "BSC -> Confidential INTENTS (intents.far)"),
    ("Tranche #2", "0.19 BNB (~$85.57)", "T+6m (360s jitter)", "BSC -> Confidential INTENTS (intents.far)"),
    ("Tranche #3", "0.17 BNB (~$76.56)", "T+15m (900s jitter)", "BSC -> Confidential INTENTS (intents.far)"),
]
y = 508
for a, b, c, e in tranches:
    draw_card(d, [92, y - 6, 1188, y + 34], fill=PANEL2)
    d.text((112, y + 2), a, fill=NEAR, font=F_MONO_B)
    d.text((280, y + 2), b, fill=TEXT, font=F_MONO)
    d.text((560, y + 2), c, fill=BNB, font=F_MONO)
    d.text((810, y + 2), e, fill=MUTED, font=F_SMALL)
    y += 48
img.save(os.path.join(FRAMES_DIR, "slide4.png"))

# Slide 5: Production Readiness & Links
img, d = base_canvas("READY TODAY", 5, 5)
d.text((64, 110), "SilentRoute-BNB — Production-Ready & Open Source", fill=TEXT, font=F_H1)
d.text((64, 170), "Built for BNB Privacy Hackathon: NEAR Intents (Confidential Intents) Track", fill=BNB, font=F_H2)

draw_card(d, [64, 235, 1216, 515])
items = [
    ("Interactive Web App:", "https://infosnackandscratch-lab.github.io/silentroute-bnb/"),
    ("GitHub Repository:", "https://github.com/infosnackandscratch-lab/silentroute-bnb"),
    ("Zero-Dependency CLI:", "npm test (8/8 pass)  |  npm run smoke (live 1-Click API verified)"),
    ("Confidentiality Spec:", "Full support for basic & advanced modes + confidential rebates"),
    ("Builder / License:", "NullTrace Labs  |  MIT License  |  Zero Custody, Zero Private Keys"),
]
y = 268
for k, v in items:
    d.text((92, y), k, fill=NEAR, font=F_MONO_B)
    d.text((370, y), v, fill=TEXT, font=F_BODY)
    y += 46

d.text((64, 560), "Thank you, judges!  Try the live 1-Click quote & privacy auditor directly in your browser.", fill=MUTED, font=F_BODY)
img.save(os.path.join(FRAMES_DIR, "slide5.png"))

# Concatenate slides (5 seconds each = 25s crisp H.264 video)
concat_txt = os.path.join(FRAMES_DIR, "concat.txt")
with open(concat_txt, "w") as f:
    for i in range(1, 6):
        f.write(f"file 'slide{i}.png'\n")
        f.write("duration 5\n")
    f.write("file 'slide5.png'\n")

out_mp4 = os.path.join(OUT_DIR, "silentroute-bnb-demo.mp4")
cmd = [
    "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", concat_txt,
    "-vf", "fps=24,format=yuv420p",
    "-c:v", "libx264", "-preset", "medium", "-crf", "22",
    "-movflags", "+faststart",
    out_mp4
]
subprocess.run(cmd, check=True)
print("Generated:", out_mp4)
