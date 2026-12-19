from pathlib import Path
import base64
s=Path('index.html').read_text()
for f,mime in [('chef.png','image/png'),('demo.mp4','video/mp4'),('closing.mp4','video/mp4')]:
 s=s.replace(f,'"data:'+mime+';base64,'+base64.b64encode(Path(f).read_bytes()).decode()+'"')
Path('Brevan.html').write_text(s)
