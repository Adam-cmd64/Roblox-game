# 紅月の剣士 — Les Lames de la Lune Rouge (code source)

Court métrage d'animation (~5 min) généré entièrement par code : images, musique, bruitages, sous-titres.
Voix japonaises : moteur VOICEVOX (image Docker `voicevox/voicevox_engine:cpu-latest`).

## Refaire le film

1. Polices (Google Fonts) dans `fonts/` : Yuji Boku, Yuji Syuku, Noto Serif JP 900, Noto Sans 700 et 600 italique, Cinzel 700
   (noms de fichiers attendus : voir `render/main.js`).
2. `npm install` (installe `@napi-rs/canvas`), `pip install numpy scipy soundfile`.
3. Lancer VOICEVOX : `docker run -d -p 50021:50021 voicevox/voicevox_engine:cpu-latest`
4. `python3 build_timeline.py` — génère les voix et `build/timeline.json` (le montage).
5. `python3 audio.py` — compose la musique, les bruitages, mixe tout dans `build/audio.wav`.
6. `./render_all.sh` — dessine les 7 100 images (4 processus en parallèle) et produit `build/anime.mp4`.

## Fichiers

- `screenplay.py` : scénario, dialogues japonais + sous-titres français, découpage en plans, effets sonores.
- `render/chars.js` : personnages (bustes avec synchro labiale, yeux, silhouettes en pied, sabres).
- `render/lib.js` : décors et effets (lune, bambous, flammes, pétales, coupes de sabre, fils écarlates…).
- `render/shots.js` : les ~68 plans du film.
- `render/main.js` : moteur de rendu (tremblements, flashs, fondus, bandes cinéma, sous-titres).

Crédits voix : VOICEVOX:玄野武宏, VOICEVOX:中部つるぎ, VOICEVOX:青山龍星, VOICEVOX:雀松朱司, VOICEVOX:ちび式じい, VOICEVOX:離途.
