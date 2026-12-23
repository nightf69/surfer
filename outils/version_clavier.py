"""Prépare une copie du jeu sans caméra ni téléphone, pour les pages qui interdisent la webcam (artefact claude.ai).
python3 outils/version_clavier.py dossier"""
import os, re, shutil, sys
ici, vers = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'), sys.argv[1]
sauf = re.compile(r'vendor/mediapipe|LICENSE-peerjs|qrcode|peerjs|SOURCES|__pycache__')
for d in ('js', 'polices', 'sons', 'vendor'):
    for r, _, l in os.walk(os.path.join(ici, d)):
        for f in l:
            a = os.path.relpath(os.path.join(r, f), ici)
            if not sauf.search(a) and not f.startswith('.'): os.makedirs(os.path.dirname(os.path.join(vers, a)), exist_ok=True); shutil.copyfile(os.path.join(ici, a), os.path.join(vers, a))
p = os.path.join(vers, 'vendor/three/LICENSE')
if os.path.exists(p): os.replace(p, p + '.txt')
shutil.copyfile(os.path.join(ici, 'style.css'), os.path.join(vers, 'style.css')); s = open(os.path.join(ici, 'index.html'), encoding='utf-8').read()
def change(motif, par):
    global s
    s, n = re.subn(motif, par, s, flags=re.S)
    if n != 1: sys.exit('Motif trouvé %d fois : %s' % (n, motif))
change(r'<title>.*?</title>', "<title>Dré dans l'pentu, version clavier</title>\n<meta name=\"claude:search\" content=\"Jeu de snowboard en 3D au clavier, dans la neige. On descend en poudreuse entre les sapins, ou on court un border cross à quatre avec bosses, virages relevés et balises. Flèches pour tourner et se tasser, Espace pour sauter. Autres noms : jeu de surf des neiges, jeu de ski, snowboard cross.\">")
change(r'\n<script src="vendor/peerjs.*?</script>', ''); change(r'<body data-ecran', '<body data-clavier data-ecran')
change(r'<p class="intro">.*?</p>', '<p class="intro">Du snowboard en poudreuse ou en border cross. Tourne, file accroupi, saute.</p>')
change(r'\n\s*<button class="grand" id="b-pc">.*?</button>\n\s*<button class="grand second" id="b-tel">.*?</button>\n\s*<div class="rang"><button class="lien" id="b-clavier">.*?</button>', '\n      <button class="grand" id="b-clavier">Jouer au clavier</button>\n      <div class="rang">')
change(r'<p class="note" id="n-camera">.*?</p>', '<p class="note" id="n-camera">Cette page interdit la webcam. La version qui lit la position de ton corps est dans le dépôt surfer.</p>')
change(r'(<h2>Comment on joue</h2>).*?(<div class="cote">)', r'\1\n    \2')
open(os.path.join(vers, 'index.html'), 'w', encoding='utf-8').write(s)
