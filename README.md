# Dré dans l'pentu

Un jeu de snowboard en 3D, dans le navigateur. Une caméra te filme et le surfeur suit ton corps : tu te penches, il tourne ; tu plies les genoux, il file ; tu te détends d'un coup, il saute. « Dré dans l'pentu », en Savoie, veut dire tout droit dans la pente.

Deux descentes. En poudreuse, tu passes où tu veux entre les sapins, sur 3 450 mètres. En border cross, tu cours à quatre sur une piste de 1 050 mètres, avec des bosses, des virages relevés, des balises et du public à l'arrivée. Le border cross se court aussi en ligne, de deux à quatre joueurs.

## Jouer

1. Ouvre https://nightf69.github.io/surfer/ dans Chrome ou Edge, sur un PC, branché à la télé si tu peux. (La page existe une fois GitHub Pages activé sur ce dépôt.)
2. Choisis la caméra du PC, ou le téléphone : dans ce cas, scanne le code affiché à l'écran.
3. Place-toi à deux ou trois mètres de la caméra, visible de la tête aux pieds, avec une lumière devant toi.
4. Suis l'échauffement, un geste à la fois. Lève les deux bras pour le passer.

Tu peux te tenir face à l'écran ou de profil, comme sur une vraie planche. Choisis ton pied avant sur l'accueil.

## Les gestes

Pour tourner, laisse tout le corps partir sur le côté, à droite ou à gauche. Le trait orange en bas de l'écran montre l'angle lu. Une quinzaine de degrés donne le virage le plus serré ; en dessous de deux degrés et demi, le surfeur va droit.

Plie les genoux pour prendre de la vitesse : l'air te freine moins.

Pour sauter, tasse-toi puis détends-toi d'un coup, au sommet d'une bosse si tu veux aller loin. En l'air, penche-toi pour tourner sur toi-même, plus vite si tu restes groupé. Une main vers les genoux attrape la planche.

Lève les deux bras au-dessus de la tête pour ralentir. Le même geste reprend une partie en pause et relance une descente depuis l'écran de fin.

## La poudreuse

Chaque descente tire une montagne au hasard, avec son numéro. Les sauts, les rotations, les longues courbes et les sapins frôlés rapportent des points, et leur valeur monte tant que tu les enchaînes. Un tronc ou un gros rocher fait tomber et casse la série. Le record est gardé dans le navigateur.

Pour redescendre la même montagne, garde son numéro et ajoute-le à l'adresse (`?montagne=4807`).

## Le border cross

L'épreuve compte trois manches : quart de finale, demi-finale, finale. Les deux premiers passent. Tasse-toi au portillon et détends-toi quand le quatrième feu passe au vert : plus tu réagis vite, plus tu pars vite. Une balise passée du mauvais côté te ralentit. Derrière un adversaire, l'air te retient moins.

Le contre-la-montre se court seul, avec deux temps intermédiaires comparés à ton record.

## À plusieurs, en ligne

Chacun joue devant son écran, avec sa caméra, son téléphone ou son clavier.

1. Sur l'accueil, choisis « Courir à plusieurs, en ligne », écris ton nom et crée une partie.
2. Donne le code de cinq caractères aux autres, ou envoie-leur le lien du salon.
3. Chacun choisit ses commandes. Avec une caméra, l'échauffement se fait à ce moment-là.
4. Le créateur lance la course d'un clic. Quand tout le monde est prêt, il peut aussi lever les deux bras, sans revenir au clavier.

Les adversaires du jeu prennent les places vides et se règlent sur le milieu du groupe des joueurs. La difficulté choisie par le créateur vaut pour tous. Après l'arrivée, le salon garde le compte des victoires.

Échap ouvre le menu et la course continue : personne ne peut arrêter les autres. Si un joueur s'en va, son surfeur disparaît. Si le créateur s'en va, la partie s'arrête.

Quelqu'un peut arriver pendant une course, il prend le départ de la suivante.

## Au clavier

Flèches gauche et droite pour se pencher, flèche haut pour se tasser, flèche bas pour freiner. Garde Espace enfoncé puis relâche pour sauter ou prendre le départ. X attrape la planche en l'air. Échap met en pause, M coupe le son.

## Ce que voit la caméra

L'image reste dans l'appareil qui filme. Avec le téléphone, seules les positions de dix-sept points du corps partent vers le PC, en liaison directe. Le service public de PeerJS met les deux appareils en relation au départ. S'il ne répond pas, il reste la caméra du PC.

En ligne, ton nom et les mouvements de ton surfeur partent chez les autres joueurs, jamais l'image. La liaison est directe, et les autres peuvent donc connaître ton adresse internet. Si un réseau refuse la liaison directe, elle passe, chiffrée, par un relais public de PeerJS.

## Ce qui a été essayé, et ce qui ne l'a pas été

Aucune vraie personne n'a encore joué avec la caméra. Les essais ont été faits avec des personnages 3D filmés par une caméra virtuelle et lus par MediaPipe, sur 617 secondes de film. Un salon sombre ou des habits amples donneront de moins bons chiffres.

Vu de la tête aux pieds, le personnage est lu du bon côté sur toutes les images où il se penche, avec un retard de 0,05 seconde dû au filtrage (le calcul de MediaPipe s'y ajoute). Quand la caméra coupe les genoux, le bon côté tombe à 96 %. Les détentes sont vues 38 fois sur 42, avec trois sauts en trop, tous avec les genoux coupés. Deux fois, le personnage s'est relevé lentement et le jeu a cru à un saut. Les deux bras levés sont vus 14 fois sur 15 avec les pieds dans l'image, 4 fois sur 7 sans. La main vers la planche est le geste le moins sûr : 5 fois sur 7 de face, jamais de profil dans ces films, et le jeu l'invente parfois quand les genoux sont coupés. Elle ne change que les points.

La difficulté a été réglée avec des joueurs simulés, plus ou moins lents et imprécis, à raison de 108 courses par difficulté. En facile, le débutant (82 secondes de course) gagne près d'une finale sur deux. En normal, le joueur moyen (72 secondes) passe toujours le quart, gagne sa place en finale trois fois sur quatre et y finit deuxième ou troisième. En difficile, le bon joueur (64 secondes) n'a gagné aucune finale sur douze. Une descente en poudreuse dure entre 3 min 20 et 4 min avec ces mêmes joueurs.

La liaison avec le téléphone a été testée entre deux fenêtres du même ordinateur, sans vrai téléphone. Le jeu n'a pas été mesuré sur une vraie carte graphique.

Le jeu en ligne a été essayé avec des navigateurs sur la même machine : des courses à deux et à quatre, puis des départs en pleine course, un onglet caché, une partie pleine et des paquets falsifiés. Avec 90 millièmes de seconde de retard et 5 % de paquets perdus, la moitié du temps, un adversaire est affiché à moins de 5 centimètres de sa vraie place dans le sens de la pente et à moins de 25 sur le côté. À quatre, avec un PC qui n'affiche que 7 images par seconde, il peut sauter de plusieurs mètres. Aucune partie n'a été jouée entre deux vraies maisons, et les relais de PeerJS n'ont pas été essayés.

## Si le jeu rame

Au chargement, le jeu chronomètre la carte graphique et choisit une qualité d'image. La page peut se recharger une ou deux fois au premier lancement, le temps de trouver la bonne. En partie, il baisse la définition dès que des images arrivent en retard et la remonte quand il y a de la marge. Le menu pause permet de choisir l'image à la main.

Si l'accueil prévient que la 3D est calculée sans la carte graphique, active l'accélération graphique dans les paramètres du navigateur, rubrique Système. Un PC portable sur batterie peut aussi brider le navigateur : branche-le.

## Réglages dans l'adresse

`?qualite=haute`, `moyenne`, `basse` ou `legere` fixe la qualité d'image.

`?piste=course&niveau=difficile&pied=droit` prépare l'accueil. Les autres valeurs sont `poudreuse`, `facile`, `normal` et `gauche`.

`?partie=KX4P9` ouvre l'écran en ligne avec ce code. C'est le lien que copie le salon.

`?lecture=CPU-lite` force la lecture du corps sur le processeur, utile si la carte graphique pose problème. Autres valeurs : `GPU-full`, `GPU-lite`, `CPU-full`.

## Lancer en local

Il n'y a rien à compiler.

```bash
python3 -m http.server 8000
```

Puis ouvre http://localhost:8000. La caméra du téléphone exige une adresse en https : elle ne marche donc qu'une fois le jeu en ligne.

## Le code

`js/main.js` tient les écrans, les entrées et la boucle. `glisse.js` contient la physique de la planche, `course.js` les règles et les adversaires. `montagne.js` et `sapins.js` font la descente libre, `stade.js` la piste de border cross, `terrain.js` le relief et la neige, `poudre.js` les gerbes et la trace. `surfeur.js` dessine et anime le personnage, `vue.js` place la caméra, `rendu.js` fait l'image, `son.js` les bruits et la musique. `reglage.js` choisit la qualité d'image.

`pose.js` ouvre la webcam, `corps.js` transforme les points du corps en commandes, `echauffement.js` enchaîne les gestes du début, `lien.js` relie le téléphone.

`partie.js` tient le salon et la liaison entre joueurs : tous sont reliés au créateur, qui fait passer. `ligne.js` fait la course en ligne. Chaque PC calcule son propre surfeur, celui du créateur calcule aussi les adversaires du jeu, et chacun envoie l'état des siens vingt fois par seconde. À la réception, la même physique prolonge cet état jusqu'à l'instant présent. Les temps d'arrivée sont mesurés chez celui qui court.

`outils/` ne sert pas au jeu. On y trouve le montage des sons, le banc d'essai des gestes (`outils/gestes/`, qui a besoin du dépôt f1 à côté de celui-ci) et `outils/version_clavier.py`, qui prépare une copie sans caméra pour les pages qui interdisent la webcam.

## Sources

Montagnes, sapins, surfeurs et textures sont faits par du code. Les noms sur les banderoles sont inventés. Musiques et bruitages viennent d'enregistrements CC0 dont la liste est dans `sons/SOURCES.md`.

Bibliothèques incluses dans `vendor/` : Three.js (MIT), MediaPipe Tasks Vision et ses modèles de pose (Apache 2.0), PeerJS (MIT), qrcode-generator de Kazuhiko Arase (MIT). Polices : Bowlby One et Familjen Grotesk (SIL Open Font License 1.1).
