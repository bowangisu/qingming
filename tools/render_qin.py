"""Solo guzheng reduction after Zhu Quan's Shenqi Mipu (1425).
Source: NCL 06794, scanned leaves at PDF pp.30–31 and 33 (read right to left).
https://commons.wikimedia.org/wiki/File:NCL-06794_臞仙神奇秘譜.pdf

This is a free, shortened reading of the qin string patterns. It is not a
transcription of a modern player's rhythm, a modern zheng edition or a recording.
The qin tablature has no metered durations. Retain prominent plucked strings,
collapse repeated stops, translate slides to presses, and repeat the passages
in different registers. Use the project's pluck and room models only.
"""
from pathlib import Path
import subprocess

import numpy as np
from make_music import Score, SR, master, smooth, zheng

# Qin string numbers, NOT scale degrees. Normal tuning, transposed for a D zheng.
# A pair in parentheses is the simultaneous first/sixth string stroke.
# Durations are editorial in seconds.
# No flute or backing part.
MOUNTAIN = (
    '6:1.9 5:1.5 (16):3.4 3:1.3 1:1.7 5:.94 4:.88 3:2.7',
    '3:1.3 3:.62 4:1.2 3:1.9 3:.4 6:1.35 4:.65 3:2.2',
    '4:1.1 4:.57 4:.46 4:1.6 5:1.2 6:1.9 5:.61 6:.65 5:2.7',
)
# Liu Shui, II. Main descending string groups and repeated figures from the
# harmonic passage on the left leaf. The hui changes are simplified.
WATER = (
    '6:.65 5:.48 6:.78 5:.55 6:1.2 3:.48 4:.41 5:1.75',
    '5:.68 4:.46 3:.62 3:.42 3:.71 4:.62 3:.41 2:.52 3:1.4',
    '3:.47 4:.55 3:.56 2:.8 3:.58 2:.34 3:.42 4:.66 3:2.05',
    '6:.73 5:.41 6:.68 5:1.15 4:.53 3:.51 2:.75 3:1.9',
)
OPEN = [0, 110., 123.4708, 146.8324, 164.8138, 184.9972, 220., 246.9417]


def render():
    events = []
    time = .18
    for phrases, register, pace, weight, touched in [
        (MOUNTAIN, 1, 1.05, .84, False),
        (WATER, 1, 1.1, .64, True),
        (WATER, 2, .92, .72, False),
        (MOUNTAIN[:1], 2, 1.17, .68, False)
    ]:
        for phrase in phrases:
            for i, token in enumerate(phrase.split()):
                strings, duration = token.strip('(').split(':')
                delay = float(duration)*pace
                for string in strings.rstrip(')'):
                    events.append((time, int(string), register, delay, weight, touched, i))
                time += delay
            time += .48
        time += 1.12
    score = Score(time+3)
    for at, string, register, delay, strength, touched, i in events:
        hz = OPEN[string]*register
        # Broad presses at resting points and a light vibrato as the string decays.
        def bend(t):
            return (11*np.sin(2*np.pi*4.45*t)*smooth((t-.28)/.46)
                    + (52 if delay>1.8 else 14)*smooth((t-.09)/.24)*smooth((.81-t)/.33))
        amplitude = strength*(.84+.09*np.cos(i*1.91)+.16*min(1.,delay/1.6))
        wave=zheng(hz,amplitude,None if touched else bend,harmonic=touched,
                   ring=min(6.5,1.9+delay*1.6))
        score.add(wave,at,pan=(string-4)*.085,rev=.39 if touched else .29)
    path=Path(__file__).resolve().parents[1]/'assets/music/mountains-water.mp3'
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0',
                    '-metadata','title=高山 · 流水 | High Mountains · Flowing Water',
                    '-metadata','comment=Guzheng adaptation of excerpts from Shenqi Mipu (1425), NCL 06794',
                    '-af','lowpass=f=9200','-b:a','160k',str(path)],
                   input=master(score).T.astype('<f4').tobytes(),check=True)
    print(path,round(time+3,1),'seconds')


if __name__=='__main__':
    render()
