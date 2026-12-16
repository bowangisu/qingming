"""Render the two 3D scene scores with the scroll's zither, flute and room."""
from pathlib import Path
import subprocess
import make_music as m

# Four bars per line. The willow tune leaves open space for the birds.
WILLOW = [
    "3:2 5:.5 6:1.5 | 5~:2 0:2 | 2:1 3^:2 2:1 | 1:2 0:2",
    "5,:1 1:1 2:2 | 3:1.5 5:.5 6~:2 | 5:1 3:1 2:1.5 1:.5 | 2:2 0:2",
    "0:2 6:1 1':1 | 2':2 1':1 6:1 | 5:3 0:1 | 3:2 2:2",
    "3:2 5:.5 6:1.5 | 5:2 0:2 | 2:1 3:1.5 2:.5 1:1 | 1:3 0:1",
    "5,:2 0:2 | 3:1 5:1 6~:2 | 5:1.5 3:.5 2:2 | 1~:4",
]
STREET = [
    "1:1 3:.5 5:.5 6:1 5:1 | 3*:1.5 2:.5 1:1 0:1 | 2:1 3:.5 5:.5 3:1 2:1 | 5^:2 0:2",
    "5:1 6:.5 1':.5 2':1 1':1 | 6:1 5:1 3:1 0:1 | 5:1.5 3:.5 2:1 1:1 | 2~:2 0:2",
    "3:1.5 5:.5 6:2 | 1':2 6:1 5:1 | 0:1 3:1 5:1 2:1 | 1:3 0:1",
    "0:2 1':1 2':1 | 3':1.5 2':.5 1':1 6:1 | 5:2 0:1 3:1 | 2:2 0:2",
    "1>:1 3:.5 5:.5 6:1 5:1 | 3*:1.5 2:.5 1:1 0:1 | 6,:1 1:1 2:1 3:1 | 5~:3 0:1",
    "6:1.5 5:.5 3:1 2:1 | 3:1 5:.5 6:.5 1'~:2 | 5:1 3:1 2:1.5 1:.5 | 1~:4",
]


def render(name, title, bpm, phrases, city):
    m.BEAT = beat = 60 / bpm
    score = m.Score(16 * len(phrases) * beat + 3)
    for i, line in enumerate(phrases):
        notes = m.parse(line)
        t = .35 + i * 16 * beat
        assert sum(n[2] for n in notes) == 16
        if i in (2, 3):
            score.flute(notes, t, vel=.38)
        else:
            score.melody(notes, t, vel=.48)
        if city and i in (1, 2, 4):
            score.chords(notes, t, vel=.21)
        else:
            roots = (1, 6, 5, 1) if i % 2 == 0 else (5, 3, 6, 2)
            for bar, degree in enumerate(roots):
                if bar == 3 and i == len(phrases) - 1:
                    degree = 1
                at = t + bar * 4 * beat
                score.pluck((degree, -2), at, .34)
                score.pluck((degree, -1), at + beat * 1.5, .21, harmonic=True)
                if bar % 2 == 0:
                    score.pluck(m.step((degree, -1), 3), at + beat * 3, .19)
    path = Path(__file__).resolve().parents[1] / 'assets' / 'music' / (name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(m.SR),
                    '-ac', '2', '-i', 'pipe:0', '-metadata', 'title=' + title, '-b:a', '128k', str(path)],
                   input=m.master(score).T.astype('<f4').tobytes(), check=True)


if __name__ == '__main__':
    render('willow-shade', 'Willow Shade', 56, WILLOW, False)
    render('market-steps', 'Market Steps', 79, STREET, True)
