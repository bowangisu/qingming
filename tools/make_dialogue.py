"""Render English and Mandarin NPC lines locally with kokoro-onnx, ffmpeg and Node.
Usage: python tools/make_dialogue.py kokoro-v1.0.onnx voices-v1.0.bin [--mandarin] [--missing] [role ...]
Weights and voice packs: github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
"""
import json
import re
import onnxruntime as ort
from pathlib import Path
import subprocess
import sys

from kokoro_onnx import Kokoro

# Keep the original speakers' recorded pacing. New roles use normal speed.
SPEED = {
    'Tavern Street tea host': .98, 'Basket maker': .97, 'Reed binder': 1.01,
    'Garland maker': 1.02, 'Mother at the counter': .93, 'Aunt at the counter': 1.02,
    'Boatman': 1.01, 'Tea seller': .98, 'Carpenter': .97,
    'Grain porter': 1.03, 'Tally keeper': 1.02, 'Drover': .96,
    'Wayfarer': .98, 'Caravan hand': .99, 'Gate porter': .95,
    'Storyteller': .96, 'Innkeeper': .97, 'Water carrier': .99, 'Street vendor': 1.02,
}
MANDARIN = {
    'am_onyx': 'zm_yunyang', 'bm_lewis': 'zm_yunjian', 'bm_george': 'zm_yunxi',
    'bm_daniel': 'zm_yunyang', 'am_fenrir': 'zm_yunjian', 'am_eric': 'zm_yunxi',
    'bm_fable': 'zm_yunjian', 'am_echo': 'zm_yunxia', 'am_michael': 'zm_yunxi',
    'am_adam': 'zm_yunyang', 'am_liam': 'zm_yunxia', 'am_puck': 'zm_yunxia',
    'af_kore': 'zf_xiaoxiao', 'bf_alice': 'zf_xiaobei', 'bf_lily': 'zf_xiaoni',
    'bf_emma': 'zf_xiaoyi', 'af_jessica': 'zf_xiaobei', 'af_heart': 'zf_xiaoxiao',
    'af_bella': 'zf_xiaoni', 'bf_isabella': 'zf_xiaoyi',
}
ROOT = Path(__file__).resolve().parents[1]


# Tone overrides for polyphonic characters in the script. Match phrases
# before segmentation so a word boundary cannot change the intended reading.
READINGS = {
    r'(?<=茶)筅|(?<=运)筅': 'xian3',
    r'(?<=一)撮(?=茶)': 'cuo1',
    r'(?<=细细)碾|(?<=茶)碾': 'nian3',
    r'(?<=打)结': 'jie2',
    r'(?<=那)只(?=高高的青罐子)': 'zhi1',
    r'干(?=柳条)': 'gan1',
    r'调(?=成细膏)': 'tiao2',
    r'还(?=给你留着座)': 'hai2',
    r'扎(?=到轿顶)': 'za1',
    r'一(?=盏|撮茶|开门|枝插|头骆驼|拐弯|根柳条|收,)': 'yi4',
    r'一(?=粒粉末|路上每见|下, 我们就能回家)': 'yi2',
    r'长(?=签|棚|木|溜|梁|包|的竹)': 'chang2',
    r'数(?!目|, 今)': 'shu3',
    r'(?<=[一几])担': 'dan4',
    r'系(?=了|着|好|牢)': 'ji4',
    r'背(?=四|的全|不)': 'bei1',
    r'缝(?=了|牢|衣|好)': 'feng2',
    r'铺(?=着)': 'pu1',
    r'盛(?=小半)': 'cheng2',
    r'量(?=了两遍)': 'liang2',
    r'重(?=讲)': 'chong2',
    r'发(?=带)': 'fa4',
    r'(?<=[放不])倒': 'dao3',
    r'只(?=[筐乌小茶手浅气桶])': 'zhi1',
    r'(?<=灰)落': 'luo4',
    r'(?<=[闭空])着': 'zhe5',
    r'(?<=得)着': 'zhao2',
    r'得': 'de5',
    r'(?<=筐)得(?=一般重)': 'dei3',
    r'(?<=[我还又就都也全可人信们船事起篙中])得': 'dei3',
    r'^得|(?<=, )得|(?<=怕是)得|(?<=东西)得': 'dei3',
}


def mandarin_ipa(text, frontend):
    import jieba
    from pypinyin import lazy_pinyin, Style
    text = frontend.map_punctuation(text)
    overrides = {m.start(): tone for pattern, tone in READINGS.items()
                 for m in re.finditer(pattern, text)}
    result = []
    for segment in re.finditer(r'[\u4e00-\u9fff]+|[^\u4e00-\u9fff]+', text):
        phrase = segment.group()
        if not '\u4e00' <= phrase[0] <= '\u9fff':
            result.append(phrase)
            continue
        words = []
        i = segment.start()
        for word in jieba.lcut(phrase):
            syllables = lazy_pinyin(word, style=Style.TONE3, neutral_tone_with_five=True)
            assert len(syllables) == len(word)
            words.append(''.join(frontend.py2ipa(overrides.get(i+j, py))
                                 for j, py in enumerate(syllables)))
            i += len(word)
        result.append(' '.join(words))
    return ''.join(result).replace(chr(815), '')


def render(model, voices, *roles):
    clips, cast = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
        "import {scripts,cast} from './src/conversations.js'; console.log(JSON.stringify([scripts,cast]))"], cwd=ROOT))
    assert clips.keys() == cast.keys()
    chinese = '--mandarin' in roles
    folder = ROOT / 'assets' / 'voices'
    if chinese:
        from misaki.zh import ZHG2P
        phonemes = ZHG2P()
        translations = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
            "import {mandarin} from './src/mandarin.js'; console.log(JSON.stringify(mandarin))"], cwd=ROOT))
        folder /= 'zh'
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    session = ort.InferenceSession(model, opts, providers=['CPUExecutionProvider'])
    engine = Kokoro.from_session(session, voices)
    folder.mkdir(parents=True, exist_ok=True)
    for role in [r for r in roles if not r.startswith('--')] or cast:
        voice, speed = cast[role], SPEED.get(role, 1.0)
        if voice == 'local':
            continue
        if chinese:
            voice = MANDARIN[voice]
            assert translations[role].keys() == clips[role].keys(), role
        for key, text in clips[role].items():
            output = folder / f"{role.lower().replace(' ', '-')}-{key}.mp3"
            if '--missing' in roles and output.exists():
                continue
            if '--returns' in roles and key != 'again':
                continue
            if '--brush' in roles and key != 'brush':
                continue
            if '--stories' in roles and not key.startswith('tale'):
                continue
            if chinese:
                text = translations[role][key]
                sounds = mandarin_ipa(text, phonemes)
                samples, rate = engine.create(sounds, voice=voice, speed=speed, is_phonemes=True)
            else:
                samples, rate = engine.create(text, voice=voice, speed=speed,
                                              lang='en-gb' if voice.startswith('b') else 'en-us')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate),
                            '-ac', '1', '-i', 'pipe:0', '-af', 'highpass=f=75,loudnorm=I=-18:TP=-2:LRA=8',
                            '-ar', '24000', '-b:a', '64k', str(output)],
                           input=samples.astype('<f4').tobytes(), check=True)
            print(output.name, round(len(samples)/rate, 2), flush=True)


if __name__ == '__main__':
    render(*sys.argv[1:])
