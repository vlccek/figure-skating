#!/usr/bin/env python3
"""
Extracts one clean real-world trial per jump (Salchow, Toeloop, Loop, Flip, Axel)
from the FS-Jump3D JSON archive and writes normalized 18-joint `MocapClip` JSON
files into `public/mocap/`.
"""

import json
import math
import zipfile
from pathlib import Path

ZIP_PATH = Path("/tmp/fs-jump3d-json.zip")
OUT_DIR = Path("public/mocap")

DEFAULT_BONES = [
    ["pelvis", "spine"],
    ["spine", "neck"],
    ["neck", "head"],
    ["neck", "left_shoulder"],
    ["left_shoulder", "left_elbow"],
    ["left_elbow", "left_wrist"],
    ["neck", "right_shoulder"],
    ["right_shoulder", "right_elbow"],
    ["right_elbow", "right_wrist"],
    ["pelvis", "left_hip"],
    ["left_hip", "left_knee"],
    ["left_knee", "left_ankle"],
    ["left_ankle", "left_toe"],
    ["pelvis", "right_hip"],
    ["right_hip", "right_knee"],
    ["right_knee", "right_ankle"],
    ["right_ankle", "right_toe"],
]

FOOT_JOINTS = ("left_ankle", "left_toe", "right_ankle", "right_toe")

JUMPS = [
    ("Salchow", "salchow-jump", "salchow.json"),
    ("Toeloop", "toe-loop-jump", "toe-loop.json"),
    ("Loop", "loop-jump", "loop.json"),
    ("Flip", "flip-jump", "flip.json"),
    ("Axel", "axel-jump", "axel.json"),
]

REQUIRED_MARKERS = [
    "PELVIS",
    "Xiphoid",
    "T10",
    "CLAV",
    "HEAD",
    "L_Shoulder Joint",
    "LELB",
    "LWRT",
    "R_Shoulder Joint",
    "RELB",
    "RWRT",
    "L_Hip Joint",
    "LKNE",
    "LANK",
    "L_Toe",
    "R_Hip Joint",
    "RKNE",
    "RANK",
    "R_Toe",
]


def load_clean_trial(zf: zipfile.ZipFile, jump_folder: str):
    files = sorted(
        n
        for n in zf.namelist()
        if n.endswith(".json") and not n.startswith("__MACOSX") and f"/{jump_folder}/" in n
    )
    # Prefer Skater_B / Skater_C / Skater_A cleanly
    files.sort(key=lambda p: (0 if "Skater_B" in p else 1 if "Skater_C" in p else 2, p))

    for fname in files:
        data = json.loads(zf.read(fname))
        fps = float(data.get("Timebase", {}).get("Frequency", 60.0))
        by_name = {m["Name"]: m for m in data.get("Markers", [])}
        if not all(m in by_name for m in REQUIRED_MARKERS):
            continue

        marker_parts = {}
        ok = True
        for name in REQUIRED_MARKERS:
            parts = by_name[name].get("Parts", [])
            if not parts:
                ok = False
                break
            main_part = max(parts, key=lambda p: p["Range"]["End"] - p["Range"]["Start"])
            marker_parts[name] = main_part
        if not ok:
            continue

        start_frame = max(p["Range"]["Start"] for p in marker_parts.values())
        end_frame = min(p["Range"]["End"] for p in marker_parts.values())
        if end_frame - start_frame < 90:
            continue

        # Extract aligned frames (convert 1-based frame index to slice index)
        num_frames = end_frame - start_frame + 1
        aligned = {}
        for name, part in marker_parts.items():
            offset = start_frame - part["Range"]["Start"]
            vals = part["Values"][offset : offset + num_frames]
            if len(vals) != num_frames or any(
                not math.isfinite(v[0]) or not math.isfinite(v[1]) or not math.isfinite(v[2])
                for v in vals
            ):
                ok = False
                break
            aligned[name] = vals
        if not ok:
            continue

        # Check jump vertical excursion (> 250 mm) and no huge discontinuity
        pelvis_zs = [v[2] for v in aligned["PELVIS"]]
        if max(pelvis_zs) - min(pelvis_zs) < 250:
            continue

        # Build 18-joint y-up frames in meters: (x, y, z)_zup -> (x/1000, z/1000, -y/1000)
        raw_frames = []
        for i in range(num_frames):
            def pt(name):
                x, y, z = aligned[name][i][:3]
                return [x / 1000.0, z / 1000.0, -y / 1000.0]

            xiph = pt("Xiphoid")
            t10 = pt("T10")
            spine = [(xiph[k] + t10[k]) / 2.0 for k in range(3)]
            clav = pt("CLAV")
            head = pt("HEAD")
            neck = [
                clav[0] + (head[0] - clav[0]) * 0.35,
                clav[1] + (head[1] - clav[1]) * 0.35,
                clav[2] + (head[2] - clav[2]) * 0.35,
            ]
            joints = {
                "pelvis": pt("PELVIS"),
                "spine": spine,
                "neck": neck,
                "head": head,
                "left_shoulder": pt("L_Shoulder Joint"),
                "left_elbow": pt("LELB"),
                "left_wrist": pt("LWRT"),
                "right_shoulder": pt("R_Shoulder Joint"),
                "right_elbow": pt("RELB"),
                "right_wrist": pt("RWRT"),
                "left_hip": pt("L_Hip Joint"),
                "left_knee": pt("LKNE"),
                "left_ankle": pt("LANK"),
                "left_toe": pt("L_Toe"),
                "right_hip": pt("R_Hip Joint"),
                "right_knee": pt("RKNE"),
                "right_ankle": pt("RANK"),
                "right_toe": pt("R_Toe"),
            }
            raw_frames.append(joints)

        # Verify upright anatomy on all frames
        if any(
            not (f["pelvis"][1] < f["spine"][1] < f["head"][1])
            for f in raw_frames
        ):
            continue

        # Find apex frame and crop window [-45..+45] or up to 110 frames around apex
        apex_raw = max(range(len(raw_frames)), key=lambda i: raw_frames[i]["pelvis"][1])
        half_win = 50
        w_start = max(0, apex_raw - half_win)
        w_end = min(len(raw_frames), apex_raw + half_win + 1)
        if w_end - w_start < 75:
            w_start = max(0, min(len(raw_frames) - 90, w_start))
            w_end = min(len(raw_frames), w_start + 90)
        window = raw_frames[w_start:w_end]
        if len(window) < 60:
            continue

        # Center XZ around the clip midpoint and anchor min foot Y to 0
        mid_x = sum(f["pelvis"][0] for f in window) / len(window)
        mid_z = sum(f["pelvis"][2] for f in window) / len(window)
        min_foot_y = min(f[fj][1] for f in window for fj in FOOT_JOINTS)

        # Check step size and bounds
        step_ok = True
        for i in range(1, len(window)):
            dx = window[i]["pelvis"][0] - window[i - 1]["pelvis"][0]
            dy = window[i]["pelvis"][1] - window[i - 1]["pelvis"][1]
            dz = window[i]["pelvis"][2] - window[i - 1]["pelvis"][2]
            if math.hypot(dx, dy, dz) >= 0.25:
                step_ok = False
                break
        if not step_ok:
            continue

        # Build MotionFrame objects
        frames = []
        for idx, f in enumerate(window):
            joints_obj = {}
            for jname, xyz in f.items():
                x = round(xyz[0] - mid_x, 4)
                y = round(xyz[1] - min_foot_y, 4)
                z = round(xyz[2] - mid_z, 4)
                if abs(x) > 4.5 or abs(z) > 4.5:
                    step_ok = False
                    break
                joints_obj[jname] = {"x": x, "y": y, "z": z}
            if not step_ok:
                break
            frames.append(
                {
                    "frameIndex": idx,
                    "timestampSec": round(idx / fps, 4),
                    "joints": joints_obj,
                }
            )
        if not step_ok:
            continue

        # Detect takeoff / apex / landing via minimum foot elevation threshold
        apex_idx = max(range(len(frames)), key=lambda i: frames[i]["joints"]["pelvis"]["y"])
        # Feet leave the ice when min foot y exceeds 0.08m
        takeoff_idx = max(0, apex_idx - 16)
        for i in range(apex_idx, -1, -1):
            min_fy = min(frames[i]["joints"][fj]["y"] for fj in FOOT_JOINTS)
            if min_fy <= 0.05:
                takeoff_idx = i
                break
        landing_idx = min(len(frames) - 1, apex_idx + 16)
        for i in range(apex_idx, len(frames)):
            min_fy = min(frames[i]["joints"][fj]["y"] for fj in FOOT_JOINTS)
            if min_fy <= 0.05:
                landing_idx = i
                break

        if not (0 < takeoff_idx < apex_idx < landing_idx < len(frames) - 1):
            # Fallback sensible window around apex
            takeoff_idx = max(5, apex_idx - 15)
            landing_idx = min(len(frames) - 6, apex_idx + 15)

        return fname, {
            "id": jump_folder.lower(),
            "trickId": None,
            "source": "FS-Jump3D",
            "fps": round(fps),
            "coordinateSystem": "y-up",
            "bones": DEFAULT_BONES,
            "frames": frames,
            "keyEvents": {
                "takeoffFrame": takeoff_idx,
                "apexFrame": apex_idx,
                "landingFrame": landing_idx,
            },
        }
    raise RuntimeError(f"No clean FS-Jump3D trial found for {jump_folder}")


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(ZIP_PATH) as zf:
        for jump_folder, trick_id, out_name in JUMPS:
            src_name, clip = load_clean_trial(zf, jump_folder)
            clip["id"] = out_name.replace(".json", "")
            clip["trickId"] = trick_id
            out_path = OUT_DIR / out_name
            out_path.write_text(json.dumps(clip, separators=(",", ":")), encoding="utf-8")
            print(
                f"Wrote {out_path} from {src_name}: {len(clip['frames'])} frames, "
                f"events={clip['keyEvents']}, size={out_path.stat().st_size // 1024} KB"
            )


if __name__ == "__main__":
    main()
