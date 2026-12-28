#!/usr/bin/env python3
"""Programmatic QA for the final MP4: frames, size, loudness, black/freeze detection."""
import json
import os
import subprocess
import sys

P = sys.argv[1] if len(sys.argv) > 1 else 'pirate_flag_final.mp4'


def run(*args):
    return subprocess.run(args, capture_output=True, text=True).stdout


d = json.loads(run('ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', P))
v = next(s for s in d['streams'] if s['codec_type'] == 'video')
a = next(s for s in d['streams'] if s['codec_type'] == 'audio')
sz = os.path.getsize(P)
print(f'file: {P}')
print(f'size: {sz / 1e6:.1f} MB ({sz / 2**20:.1f} MiB), duration: {float(d["format"]["duration"]):.3f} s')
print(f'video: {v["codec_name"]} {v["width"]}x{v["height"]} {v["r_frame_rate"]} {v["pix_fmt"]} frames={v.get("nb_frames")}')
print(f'audio: {a["codec_name"]} {a.get("sample_rate")} Hz {a.get("channels")} ch')
assert 200_000_000 <= sz <= 300_000_000, 'size outside 200–300 MB'
assert v['width'] == 1080 and v['height'] == 1920 and v['r_frame_rate'] == '30/1'
assert int(v['nb_frames']) == 2016, 'expected 2016 frames'

blk = run('ffmpeg', '-v', 'info', '-i', P, '-vf', 'blackdetect=d=0.3:pix_th=0.10', '-an', '-f', 'null', '-')
print('blackdetect:', [l.strip() for l in blk.splitlines() if 'black_start' in l] or 'none')

frz = run('ffmpeg', '-v', 'info', '-i', P, '-vf', 'freezedetect=n=-60dB:d=1.5', '-an', '-f', 'null', '-')
print('freezedetect:', [l.strip() for l in frz.splitlines() if 'freeze_start' in l] or 'none')

ebu = run('ffmpeg', '-hide_banner', '-nostats', '-i', P, '-af', 'ebur128=peak=true', '-f', 'null', '-')
summary = ebu.split('Summary:')[-1] if 'Summary:' in ebu else ''
print('loudness:', '\n'.join(l.strip() for l in summary.splitlines() if any(k in l for k in ('I:', 'LRA:', 'Peak:'))))

os.makedirs('checks', exist_ok=True)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', P,
                '-vf', 'fps=0.5,scale=270:480,tile=10x4:padding=4:margin=6:color=white',
                '-frames:v', '1', 'checks/final_contact_sheet.png'], check=True)
print('contact sheet: checks/final_contact_sheet.png')
