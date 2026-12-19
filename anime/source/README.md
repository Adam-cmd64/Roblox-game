# 紅月の剣士 — Les Lames de la Lune Rouge (code source)

Court métrage d'animation (~5 min) généré entièrement par code : images, musique, bruitages, sous-titres.

Version 2 : animation refaite façon anime classique — personnages en couleur encrés, têtes qui tournent,
ombres cel, champ/contrechamp, poses d'anticipation et traînées de mouvement dans les combats.

Version 3 : nouveaux designs (visages plus adultes et anguleux, regards plus durs, cicatrice et écharpe pour Ren,
mèches longues qui ondulent au vent, silhouettes plus élancées), voix masculines plus graves, vrai duel au sabre
chorégraphié (poses-clés, traînées de lame, arrêts sur image à chaque choc, étincelles, lame de fils du démon)
et bruitages de combat refaits (résonance de l'acier, souffle des lames, crissement des lames croisées).
Voix japonaises : moteur VOICEVOX (image Docker `voicevox/voicevox_engine:cpu-latest`).

## Refaire le film

1. Polices (Google Fonts) dans `fonts/` : Yuji Boku, Yuji Syuku, Noto Serif JP 900, Noto Sans 700 et 600 italique, Cinzel 700
   (noms de fichiers attendus : voir `render/main.js`).
2. `npm install` (installe `@napi-rs/canvas`), `pip install numpy scipy soundfile`.
3. Lancer VOICEVOX : `docker run -d -p 50021:50021 voicevox/voicevox_engine:cpu-latest`
4. `python3 build_timeline.py` — génère les voix et `build/timeline.json` (le montage).
5. `python3 audio.py` — compose la musique, les bruitages, mixe tout dans `build/audio.wav`.
6. `./render_all.sh` — dessine les 7 450 images (4 processus en parallèle) et produit `build/anime.mp4`.

## Fichiers

- `screenplay.py` : scénario, dialogues japonais + sous-titres français, découpage en plans, effets sonores.
- `render/chars.js` : personnages — tête pseudo-3D (pile de sections elliptiques) qui tourne en vue de 3/4,
  encrage (contours), ombrage en aplats (cel shading), synchro labiale, clignements, respiration ;
  personnages en pied en couleur (haori, hakama, sabres) avec visage, et mode silhouette pour les contre-jours.
- `render/lib.js` : décors et effets (lune, bambous, flammes, pétales, coupes de sabre, fils écarlates…).
- `render/duel.js` : moteur de chorégraphie des duels (poses-clés, alignement des lames au choc, traînées,
  arrêts sur image, étincelles).
- `render/shots.js` : les ~73 plans du film.
- `render/main.js` : moteur de rendu (tremblements, flashs, fondus, bandes cinéma, sous-titres).

Crédits voix : VOICEVOX:玄野武宏, VOICEVOX:中部つるぎ, VOICEVOX:青山龍星, VOICEVOX:雀松朱司, VOICEVOX:ちび式じい, VOICEVOX:離途.
