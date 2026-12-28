#!/usr/bin/env python3
"""Assemble the 20 rendered chunks, mux boosted voice + SFX (no music), 10–100 MB at max quality."""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CH = os.path.join(HERE, 'chunks')
TOTAL = 2016
LOW, HIGH = 10_000_000, 100_000_000
TARGET_BYTES = 97_000_000  # aim just under the 100 MB ceiling, max quality


def probe(path):
    out = subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=nb_frames,width,height,r_frame_rate,codec_name,pix_fmt',
        '-show_entries', 'format=duration', '-of', 'json', path], text=True)
    d = json.loads(out)
    return d['streams'][0], float(d['format']['duration'])


def main():
    files = []
    for i in range(20):
        p = os.path.join(CH, f'c{i:02d}.mp4')
        if not os.path.exists(p):
            sys.exit(f'missing chunk {p}')
        st, _ = probe(p)
        assert st['codec_name'] == 'h264' and st['width'] == 1080 and st['height'] == 1920, (p, st)
        assert st['r_frame_rate'] == '30/1' and st['pix_fmt'] == 'yuv420p', (p, st)
        want = (i + 1) * TOTAL // 20 - i * TOTAL // 20
        assert int(st['nb_frames']) == want, (p, st['nb_frames'], want)
        files.append(p)
    frames = sum(int(probe(p)[0]['nb_frames']) for p in files)
    print('chunks:', len(files), 'frames:', frames, 'expected:', TOTAL, flush=True)
    assert frames == TOTAL

    lst = os.path.join(HERE, 'concat.txt')
    with open(lst, 'w') as f:
        for p in files:
            f.write(f"file '{p}'\n")
    silent = os.path.join(HERE, 'video_silent.mp4')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0',
                    '-i', lst, '-c', 'copy', silent], check=True)
    st, _ = probe(silent)
    print('concat frames:', st['nb_frames'], 'size MB:', round(os.path.getsize(silent) / 1e6, 1), flush=True)
    assert int(st['nb_frames']) == TOTAL

    final = os.path.join(HERE, 'pirate_flag_final.mp4')
    mix = os.path.join(HERE, 'mix.m4a')
    if LOW <= os.path.getsize(silent) + os.path.getsize(mix) <= HIGH:
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', silent, '-i', mix,
                        '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy',
                        '-movflags', '+faststart', final], check=True)
    else:
        log = os.path.join('/tmp', 'pirate_flag_2pass')
        _, dur = probe(silent)
        audio_bytes = os.path.getsize(mix)
        # Highest-quality 2-pass encode that still fits under 100 MB.
        video_bits = max(800_000, (TARGET_BYTES - audio_bytes - 1_000_000) * 8 * 0.98)
        vk = int(video_bits / dur / 1000)
        print(f'2-pass target video bitrate: {vk} kbps (duration {dur:.2f}s)', flush=True)
        common = ['-i', silent, '-i', mix, '-map', '0:v:0', '-map', '1:a:0',
                  '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high',
                  '-b:v', f'{vk}k', '-maxrate', f'{int(vk * 1.08)}k',
                  '-bufsize', f'{vk * 2}k', '-pix_fmt', 'yuv420p', '-c:a', 'copy',
                  '-passlogfile', log]
        subprocess.run(['ffmpeg', '-y', '-v', 'error', *common, '-pass', '1', '-f', 'null', '/dev/null'], check=True)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', *common, '-pass', '2',
                        '-movflags', '+faststart', final], check=True)

    st, dur = probe(final)
    mb = os.path.getsize(final) / 1e6
    print('FINAL:', final, st['nb_frames'], 'frames,', round(dur, 2), 's,', round(mb, 1), 'MB', flush=True)
    assert int(st['nb_frames']) == TOTAL, 'final frame count mismatch'
    assert LOW <= os.path.getsize(final) <= HIGH, f'final size {mb:.1f} MB outside 10–100 MB'
    os.makedirs(os.path.join(HERE, 'checks'), exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', final,
                    '-vf', 'fps=0.5,scale=270:480,tile=10x4:padding=4:margin=6:color=white',
                    '-frames:v', '1', os.path.join(HERE, 'checks', 'contact_sheet.png')], check=True)


if __name__ == '__main__':
    main()
