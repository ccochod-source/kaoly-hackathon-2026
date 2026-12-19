# Pitch Brevan OS — version 22 OS

Fil rouge : une panne suivie du coup de fil à la réparation signée (« One call. Zero typing. Repair booked. »).
Même moteur que `pitch/index.html` (lecture auto, flèches, espace, F), au design 22 OS. Le trailer (`pitch/closing.mp4`) ouvre le pitch, puis les slides. Musique de fond locale optionnelle : `pitch/22os/music.m4a` (non versionnée), démarre après le trailer.

- Ouvrir `pitch/22os/index.html` dans Chrome, puis « Play pitch ».
- Une slide = un fichier `slides/NN.js` (`S[N] = {dur, label, foot, css, html, motion(s)}`). Le film démo a été retiré (doublon avec les slides). Ordre : `ORDER` dans `index.html`.
- `?slide=N&at=S` ouvre une slide figée à S secondes.
- Version autonome : `python pitch/22os/pack.py` écrit `pitch/Brevan-22os.html` (police et vidéos intégrées).
- Pour le lien `brevan-pitch-cc26` : déployer `index.html`, `slides/`, `closing.mp4`, `chef.png` et `inter.woff2` dans le même dossier, en remplaçant `../` et `../../public/polices/` par des chemins locaux (ou déployer `Brevan-22os.html` renommé en `index.html`).
