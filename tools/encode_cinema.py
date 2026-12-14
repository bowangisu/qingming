"""Check the Cycles frame sequence, publish an H.264 film and verify playback."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess

FPS, COUNT = 24, 240


def check_sequence(source):
    size = None
    seen = set()
    for frame in range(1, COUNT+1):
        p = source / f'{frame:04d}.png'
        buf = p.read_bytes()
        if not buf.startswith(b'\x89PNG\r\n\x1a\n') or not buf.endswith(b'IEND\xaeB`\x82'):
            raise ValueError(f'Incomplete PNG at {p}')
        dims = struct.unpack('>II', buf[16:24])
        if size and size != dims:
            raise ValueError(f'Size changed at {p}')
        size = dims
        digest = hashlib.sha256(buf).digest()
        if digest in seen:
            raise ValueError(f'Duplicate image at {p}')
        seen.add(digest)
    return size


def verify_movie(video, size):
    meta = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-count_frames', '-of', 'json', '-show_streams', str(video)]))
    stream, = meta['streams']
    if (stream['codec_name'] != 'h264' or int(stream['nb_read_frames']) != COUNT or
            (stream['width'], stream['height']) != size or stream['avg_frame_rate'] != f'{FPS}/1' or
            abs(float(stream['duration']) - COUNT/FPS) > .001):
        raise ValueError('Unexpected frame count, dimensions, timing or codec')
    print(f'{video} · {size[0]} × {size[1]} · {COUNT} frames · {FPS} fps · {COUNT/FPS:g} s')


def encode(source, out):
    size = check_sequence(source)
    out.mkdir(parents=True, exist_ok=True)
    movie = out/'Rainbow Bridge.mp4'
    tmp = out/'Rainbow Bridge.partial.mp4'
    subprocess.run([
        'ffmpeg', '-v', 'error', '-xerror', '-y', '-framerate', str(FPS),
        '-start_number', '1', '-i', str(source/'%04d.png'), '-frames:v', str(COUNT),
        '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-threads', '6',
        '-movflags', '+faststart', '-an', '-metadata', 'title=虹橋 · A Morning on the Bian River',
        str(tmp)], check=True)
    verify_movie(tmp, size)
    tmp.replace(movie)
    shutil.copyfile(source/f'{min(150, COUNT):04d}.png', out/'Rainbow Bridge.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('frames', type=Path)
    parser.add_argument('out', type=Path)
    args = parser.parse_args()
    encode(args.frames, args.out)
