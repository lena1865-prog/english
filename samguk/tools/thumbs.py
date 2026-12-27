# 성 그림을 작게 줄여 한 장에 모은다: img/thumbs.webp(봄~가을), img/thumbs-w.webp(겨울). 13x8칸, 순서는 data.js의 cities. 성 그림을 새로 찍은 뒤 실행한다
import json, os, subprocess
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ids = json.loads(subprocess.check_output(['node', '-e', "console.log(JSON.stringify(Object.keys(require('./data.js').cities)))"], cwd=R))
for d, out in (('c', 'thumbs'), ('w', 'thumbs-w')):
    s = Image.new('RGB', (13 * 208, 8 * 117))
    for k, i in enumerate(ids):
        im = Image.open(f'{R}/img/{d}/{i}.webp').convert('RGB'); w, h = im.size
        s.paste(im.crop((int(w * .17), int(h * .12), int(w * .83), int(h * .12 + w * .66 * 9 / 16))).resize((208, 117), Image.LANCZOS), (k % 13 * 208, k // 13 * 117))
    s.save(f'{R}/img/{out}.webp', quality=76, method=6)
