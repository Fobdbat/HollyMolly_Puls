# Holy Molly · Puls — «Aceeași bătaie»

Joc de ritme per al navegador (mòbil vertical i ordinador). Interfície en romanès.

- **1 jugador:** dues mans. Polze esquerre a la part negra, polze dret a la part blanca. El joc mesura la fidelitat al ritme de cada mà i la sincronia entre les dues mans (notes vermelles = totes dues alhora).
- **2 jugadors:** el mòbil entre els dos, cadascú a la seva banda. Tots dos toquen les mateixes notes: es mesura qui ha estat més fidel al ritme i com de sincronitzats han anat entre ells.
- Notes llargues («INSPIRĂ», «CUTREMUR», «ULTIMA BĂTAIE»): cal mantenir el dit fins al final.
- Ordinador: tecles F i J (o fletxes). P o Esc = pausa.

## Fitxers

| Fitxer | Què és |
|---|---|
| `index.html` | Pàgina, estils i textos de la interfície |
| `joc.js` | Motor del joc |
| `nivell.js` | Partitura de notes (generada a partir de l'anàlisi de la cançó: 87,5 BPM) |
| `puls.mp3` | Àudio (MP3 256 kbps a partir del WAV) |
| `art/` | Cor, rosa i portada |
| `fonts/` | Anton i Space Mono (llicència OFL) |
| `icona-*.png`, `manifest.webmanifest`, `og.jpg` | Icones, instal·lació a la pantalla d'inici i imatge per compartir |
| `versuri.txt` | Lletra del client (UTF-8), sincronitzada vers per vers |

## Lletra (`versuri.txt`)

- Text pla, **UTF-8**, un vers per línia, amb els títols de secció entre claudàtors (`[Strofa 1]`, `[Pre-refren]`, `[Refren]`, `[Outro]`).
- Els 50 versos tenen el temps d'inici mesurat sobre la veu (reconeixement de veu en romanès + inicis de síl·laba de la veu separada). La taula és a `nivell.js` (`lt`).
- La taula s'aplica si el fitxer té els mateixos 50 versos en el mateix ordre (es comproven el nombre de versos i algunes paraules clau). Si es canvia una paraula es manté la sincronia; si s'afegeixen o es treuen versos, el joc torna al mode aproximat (reparteix els versos dins de cada secció).
- Les etiquetes vermelles sobre el cor (ACUM, CUTREMUR, PULS · PULS, DE JOS PÂNĂ SUS, INSPIRĂ/EXPIRĂ/TAC) segueixen la mateixa sincronia i no depenen del fitxer.

## Enllaços del final

A dalt de tot de `joc.js`, objecte `LINKS` (ja hi ha els de Spotify i YouTube de la cançó).

## Publicar (GitHub Pages)

1. Pujar tot el contingut d'aquesta carpeta a l'arrel del repositori.
2. Settings → Pages → Branch `main` / `root`.
3. Opcional: canviar `og:image` d'`index.html` per l'URL absolut (`https://…/og.jpg`) perquè la vista prèvia surti bé a WhatsApp/Facebook.

No hi ha cap estadística (GoatCounter) ni Cloudflare activat.

## Sincronització

- El temps del joc es llegeix del rellotge d'àudio del navegador (no del rellotge de pantalla) i compensa la latència de sortida que declara el dispositiu.
- Amb auriculars Bluetooth pot quedar un retard: botó «SINCRONIZARE» → TEST → tocar a cada clic. El valor queda desat al mòbil.

## Proves

- `index.html?demo=1` — el joc es juga sol (per ensenyar-lo o comprovar-lo).
- Provat a Chromium (mòbil 390×844 i 375×667, ordinador 1280×800), amb dos dits simultanis simulats. **No provat encara en un iPhone ni un Android reals.**

© EMS – www.europemultimediaservice.com
