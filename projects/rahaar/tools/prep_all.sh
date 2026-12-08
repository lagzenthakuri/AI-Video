#!/bin/sh
# Rahaar's own photos and project screens → printed manga (ink, paper, screentone) in film/img/.
HERE=$(cd "$(dirname "$0")/.." && pwd)
PY=${PY:-"$LIB/.venv/bin/python"}
cd "$HERE"
S=src/photos; Wk=src/work
p() { "$PY" tools/prep.py "$@" >/dev/null; }
p $S/hero-team.webp   team    --crop 0,390,800,1000  --width 1400 --cell 7 --noacc --blur .8
p $S/office-2.webp    duo     --crop 0,330,960,1280  --width 1100 --cell 7 --noacc --blur .8 --gamma .8
p $S/office-7.webp    table   --crop 0,640,1000,1250 --width 1500 --cell 7 --noacc --blur .8 --gamma .55
p $S/office-1.webp    desk    --crop 0,520,1000,1333 --width 1300 --cell 7 --noacc --blur .8 --gamma .75
p $S/office-4.webp    expo    --crop 0,620,960,1280  --width 1300 --cell 7 --noacc --blur .8 --gamma .8
p $Wk/kripawebsite.png kripa  --width 1300 --cell 6 --noacc --lo .25 --hi .92
p $Wk/secyourflow.png  syf    --width 1300 --cell 6 --noacc --invert --lo .25 --hi .92
p $Wk/flagforge.png    flag   --width 1300 --cell 6 --noacc --invert --lo .25 --hi .92
p $Wk/thaun.png        thaun  --width 1300 --cell 6 --noacc --invert --lo .25 --hi .92
"$PY" - "$HERE" <<'PYEOF'
# Rahaar R mark → flat brand coral with a paper rim (the logo is the user's own; set flat, not redrawn)
import sys, numpy as np
from PIL import Image
H = sys.argv[1]
im = Image.open(f'{H}/src/brand/rahaar_logo.png').convert('RGBA')
a = np.asarray(im).astype(np.float32)[..., 3] / 255
out = np.zeros(a.shape + (4,), np.uint8); out[..., 0], out[..., 1], out[..., 2] = 255, 117, 94
out[..., 3] = (np.clip((a - .35) / .3, 0, 1) * 255).astype(np.uint8)
ys, xs = np.where(a > .5); o = Image.fromarray(out).crop((xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5))
o.save(f'{H}/film/img/logo.png'); print('logo', o.size)
PYEOF
ls film/img
