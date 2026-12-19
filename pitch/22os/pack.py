# Construit Brevan-22os.html autonome : slides, police et médias intégrés.
from pathlib import Path
import base64, re
here = Path(__file__).parent
s = (here / 'index.html').read_text(encoding='utf-8')
s = re.sub(r'<script src="slides/(\d+)\.js"></script>', lambda m: '<script>' + (here / 'slides' / (m.group(1) + '.js')).read_text(encoding='utf-8') + '</script>' if (here / 'slides' / (m.group(1) + '.js')).exists() else '', s)
def data(path, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode()
s = s.replace('../../public/polices/inter.woff2', data(here / '../../public/polices/inter.woff2', 'font/woff2'))
for name, mime in [('closing.mp4', 'video/mp4'), ('chef.png', 'image/png')]:
    s = s.replace('../' + name, data(here / '..' / name, mime))
# Musique locale (non versionnée, morceau protégé) : intégrée seulement si présente. Ne pas mettre ce fichier en ligne.
if (here / 'music.m4a').exists():
    s = s.replace('src=music.m4a', 'src="' + data(here / 'music.m4a', 'audio/mp4') + '"')
(here / '..' / 'Brevan-22os.html').write_text(s, encoding='utf-8')
print('ok', len(s) // 1024, 'Ko')
