#!/usr/bin/env python3
"""Deterministic voice (boosted) + procedural nautical SFX mix for «Пираты и флаги».
No music. SFX aligned to exact word timestamps from words_aligned.json and to physical
events in web/scene.js. Voice stays in the foreground; no ducking, no timing shift.
"""
import json, os, re, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE = os.path.join(HERE, 'voice_loud.wav')
W = json.load(open(os.path.join(HERE, 'words_aligned.json')))
DUR = 67.2


def t(word):
    for x in W:
        if x['w'].lower().startswith(word.lower()):
            return x['s']
    raise KeyError(word)


EVENTS = [
    ('sea',     0.0,  DUR, 0.055),   # continuous quiet wind + swell + foam bed
    # opening: hoisting the merchant flag, merchant ships coming alongside
    ('rope',    t('поднимали') - 0.15, 1.55, 0.085),
    ('flag',    t('флаг,') - 0.06,     1.25, 0.10),
    ('gull',    t('суда') - 0.20,      1.15, 0.055),
    ('splash',  t('борту.') - 0.45,    1.40, 0.075),
    # flag as a document, not an ornament
    ('brass',   t('документ.') - 0.10, 0.70, 0.075),
    # black flag with skull: distant cannon, rigging creak
    ('flag',    t('Чёрный') - 0.05,    1.25, 0.095),
    ('cannon',  t('бою.') - 0.30,      1.60, 0.11),
    ('creak',   t('Поэтому') - 0.20,   1.80, 0.075),
    # sailing under false colours (trade / fishing / distress)
    ('flag',    t('торговым,') - 0.10, 1.25, 0.070),
    ('gull',    t('рыбацким') - 0.15,  1.15, 0.050),
    ('flag',    t('бедствие».') - 0.30, 1.25, 0.070),
    # victim sees a peaceful ship, does not change course
    ('creak',   t('Жертва') - 0.15,    1.80, 0.065),
    ('splash',  t('курс.') - 0.55,     1.40, 0.065),
    # captains laugh
    ('murmur',  t('смеялись:') - 0.12, 2.10, 0.085),
    ('murmur',  t('«Да') - 0.08,       2.10, 0.070),
    ('murmur',  t('«Может,') - 0.08,   2.10, 0.070),
    ('gull',    t('продадут?') + 0.10, 1.15, 0.045),
    # an hour later, the "trading vessel" closes in
    ('bell',    t('час') - 0.12,       2.40, 0.10),
    ('steps',   t('подходило') - 0.35, 2.00, 0.070),
    ('creak',   t('ближе.') - 0.20,    1.80, 0.075),
    ('splash',  t('ближе.') - 0.25,    1.40, 0.065),
    # halyard tug: merchant flag falls, black flag runs up
    ('rope',    t('дёргали') - 0.08,   1.55, 0.135),
    ('rope',    t('верёвку') - 0.10,   1.55, 0.110),
    ('flag',    t('падал.') - 0.06,    1.25, 0.125),
    ('gasp',    t('На') + 1.90,        0.55, 0.075),
    ('rope',    t('поднимался') - 0.12, 1.55, 0.125),
    ('flag',    t('чёрный.') - 0.08,   1.25, 0.145),
    ('cannon',  t('броска.') - 0.20,   1.60, 0.115),
    ('splash',  t('броска.') - 0.15,   1.40, 0.075),
    # they don't chase ships, they make ships come to them
    ('creak',   t('кораблями.') - 0.20, 1.80, 0.065),
    ('steps',   t('подойти') - 0.40,   2.00, 0.070),
    ('rope',    t('ним.') - 0.30,      1.55, 0.075),
    # robber knocking with a pizza, not a weapon
    ('knock',   t('стучался') - 0.05,  1.20, 0.145),
    ('brass',   t('пиццей.') - 0.10,   0.70, 0.090),
    # flag as a mask, the final reveal on deck
    ('flag',    t('маску.') - 0.10,    1.25, 0.080),
    ('flag',    t('защищал') - 0.05,   1.25, 0.075),
    ('flag',    t('развевался') - 0.15, 1.25, 0.125),
    ('rope',    t('развевался') - 0.45, 1.55, 0.080),
    ('gull',    t('чёрный.') + 0.15,   1.15, 0.045),
]


def run(cmd):
    return subprocess.check_output(cmd, stderr=subprocess.STDOUT, text=True)


def measure(path):
    out = run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
    i = re.findall(r'I:\s*(-?[0-9.]+) LUFS', out)
    tp = re.findall(r'Peak:\s*(-?[0-9.]+) dBFS', out)
    return (float(i[-1]) if i else -16.0, float(tp[-1]) if tp else -1.0)


def main():
    inputs = ['-i', VOICE]
    parts = [f'[0:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{DUR},asetpts=PTS-STARTPTS[v]']
    labels = ['[v]']
    for i, (name, start, dur, gain) in enumerate(EVENTS, 1):
        p = os.path.join(HERE, 'sfx', name + '.wav')
        inputs += ['-i', p]
        fade_out = max(0.06, min(0.8, dur * 0.22))
        parts.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,'
                     f'atrim=0:{dur},asetpts=PTS-STARTPTS,'
                     f'afade=t=in:st=0:d={min(0.05, dur*0.2):.3f},'
                     f'afade=t=out:st={dur-fade_out:.3f}:d={fade_out:.3f},'
                     f'volume={gain}[s{i}]')
        delay = max(0, int(round(start * 1000)))
        parts.append(f'[s{i}]adelay={delay}|{delay}[d{i}]')
        labels.append(f'[d{i}]')
    parts.append(''.join(labels) + f'amix=inputs={len(labels)}:duration=first:'
                                   'dropout_transition=0:normalize=0,'
                                   f'atrim=0:{DUR},alimiter=limit=0.89:level=false[raw]')
    raw = os.path.join(HERE, 'mix_raw.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *inputs,
                    '-filter_complex', ';'.join(parts), '-map', '[raw]',
                    '-c:a', 'pcm_s16le', raw], check=True)
    measured, peak = measure(raw)
    gain_db = -13.2 - measured
    final = os.path.join(HERE, 'mix.m4a')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw,
                    '-af', f'volume={gain_db:.2f}dB,alimiter=limit=0.88:level=false',
                    '-t', str(DUR), '-c:a', 'aac', '-b:a', '192k', final], check=True)
    mi, mp = measure(final)
    print(f'raw I={measured:.2f} LUFS peak={peak:.2f} dBFS; gain={gain_db:+.2f} dB')
    print(f'final I={mi:.2f} LUFS peak={mp:.2f} dBFS; events={len(EVENTS)}; {final}')


if __name__ == '__main__':
    main()
