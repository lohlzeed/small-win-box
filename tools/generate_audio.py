"""สร้างไฟล์เสียงคำชมทั้งหมดจาก js/messages.js ด้วย edge-tts

วิธีรัน (ต้องมี Node.js, อินเทอร์เน็ต และ pip install edge-tts):
    python tools/generate_audio.py

ได้ไฟล์ assets/audio/*.mp3, รายการ js/cheer-audio.js และอัปเดตรายการไฟล์ใน service-worker.js
ถ้าแก้ข้อความคำชม ให้รันใหม่ แล้วเปลี่ยนเลขเวอร์ชันแคชใน service-worker.js
ส่งเฉพาะคำชมของแอปไปสร้างเสียง ไม่เกี่ยวกับข้อความที่ผู้ใช้เขียน
"""
import asyncio
import hashlib
import json
import re
import subprocess
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / 'assets' / 'audio'
VOICE = 'th-TH-PremwadeeNeural'
RATE = '-8%'
PITCH = '+1Hz'
TRIES = 20  # บริการปิดการเชื่อมต่อบ่อย ต้องลองซ้ำ


def load_categories():
    code = ("const fs=require('fs');"
            "const s=fs.readFileSync('js/messages.js','utf8');"
            "const C=new Function('localStorage', s+';return CATEGORIES')({getItem:()=>''});"
            "process.stdout.write(JSON.stringify(C))")
    result = subprocess.run(['node', '-e', code], cwd=ROOT, capture_output=True, check=True)
    return json.loads(result.stdout.decode('utf-8'))


def with_pauses(text):
    """ภาษาไทยเว้นวรรคระหว่างวลี เปลี่ยนเป็นจุลภาคเพื่อให้เสียงเว้นจังหวะหายใจ"""
    text = re.sub(r'\s+ๆ', 'ๆ', text)  # ไม้ยมกต้องติดกับคำหน้า
    return re.sub(r'(?<![,!?])\s+', ', ', text)


async def synthesize(text, path):
    part = path.with_suffix('.part')
    for attempt in range(1, TRIES + 1):
        try:
            await edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH).save(str(part))
            part.replace(path)
            return attempt
        except Exception as error:  # เครือข่ายหรือบริการล้มเหลวชั่วคราว
            part.unlink(missing_ok=True)
            if attempt == TRIES:
                raise RuntimeError(f'สร้าง {path.name} ไม่ได้: {error}') from error
            await asyncio.sleep(min(2 + attempt, 10))


async def main():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    mapping = {}
    for key, category in load_categories().items():
        for number, message in enumerate(category['messages'], 1):
            text = with_pauses(message)
            # ชื่อไฟล์เปลี่ยนตามข้อความและการตั้งค่า เสียงเก่าจึงไม่ค้างในแคช
            digest = hashlib.sha1(f'{VOICE}|{RATE}|{PITCH}|{text}'.encode('utf-8')).hexdigest()[:6]
            name = f'{key}-{number:02d}-{digest}.mp3'
            if not (AUDIO_DIR / name).exists():
                print(name, 'tries', await synthesize(text, AUDIO_DIR / name), flush=True)
            mapping[message] = f'assets/audio/{name}'

    for old in AUDIO_DIR.glob('*.mp3'):
        if f'assets/audio/{old.name}' not in mapping.values():
            old.unlink()

    header = '// สร้างโดย tools/generate_audio.py ห้ามแก้ด้วยมือ: ข้อความคำชม -> ไฟล์เสียง\n'
    body = json.dumps(mapping, ensure_ascii=False, indent=2)
    (ROOT / 'js' / 'cheer-audio.js').write_text(f'{header}const CHEER_AUDIO = {body};\n', encoding='utf-8')

    worker = ROOT / 'service-worker.js'
    lines = ''.join(f"  './{path}',\n" for path in mapping.values())
    source, count = re.subn(r'(  // เสียงคำชม: เริ่ม\n).*?(  // เสียงคำชม: จบ\n)',
                            lambda m: m[1] + lines + m[2],
                            worker.read_text(encoding='utf-8'), flags=re.S)
    assert count == 1, 'ไม่พบตำแหน่งรายการเสียงใน service-worker.js'
    worker.write_text(source, encoding='utf-8')
    print(len(mapping), 'files,', sum(f.stat().st_size for f in AUDIO_DIR.glob('*.mp3')), 'bytes')


asyncio.run(main())
