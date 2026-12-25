# Remena! · Brisca, Botifarra i Impostor de Nit web
Joc de cartes tradicional en català, per navegador mòbil o ordinador. Les 40 cartes originals són les de l'app Brisca, servides com PNG en `deck.js`. Joc sense registre, puntuació de 120 punts, individual i per parelles contra IA, i duel entre dues persones.
 
## Portal

La portada `index.html` permet triar Brisca, Botifarra o l’Impostor de Nit, en línia o contra la IA. Les URL anteriors de Brisca continuen funcionant. Botifarra conserva el motor original de l’app Android: 48 cartes, modalitats lliure/obligada, puntuació a 101, recompte i històric. Amb `botifarra.html` es pot convidar una altra persona per jugar junts contra dues IA o en parelles rivals. Amb `botifarra.html?mode=solo` es juga individualment amb tres IA. No cal instal·lar res.

## Jugar en línia
1. Obre `index.html` i tria el joc. Selecciona l’objectiu (Brisca) o la modalitat i els equips (Botifarra) i crea una partida.
2. Envia l'enllaç privat a l'altre jugador. Mantén la pàgina oberta durant la partida.
3. El convidat obre l'enllaç i prem «Uneix-te». Cada pantalla mostra només les seves cartes. Si el convidat es desconnecta, pot tornar a entrar amb el mateix enllaç sempre que l'amfitrió continuï obert.
 
La connexió en línia utilitza WebSocket segur (WSS) amb un relé Cloudflare Workers Free i Durable Objects. GitHub Pages continua servint només els fitxers estàtics. Les cartes i l'estat s'envien xifrats amb AES-GCM entre els dos navegadors; el relé no conserva l'estat de joc. La connexió requereix que el relé estigui disponible i que l'amfitrió mantingui la pàgina oberta. Les sales caduquen al cap de dues hores. El motor és autoritatiu a l'amfitrió: és un joc informal entre persones de confiança, no un sistema antitrampes competitiu. Les partides en línia no s'emmagatzemen ni es publiquen a GitHub.
 
El codi del relé és a `worker.mjs`, amb la configuració a `wrangler.jsonc`. L'adreça pública del relé és a `relay-config.js`. No hi ha credencials personals, analítiques ni permisos d'àudio/vídeo. L'enllaç de la partida és privat, no el publiquis.
 
Motor JavaScript compartit amb Brisca Android 0.1.1. Regles: [Fournier](https://www.nhfournier.es/como-jugar/brisca/).

## L’Impostor de Nit

Versió web basada en els recursos HTML originals de l’APK 6.3.1. Es juga en un únic dispositiu, amb 3–8 jugadors, 125 cartes il·lustrades, 24 avatars, pistes orals i votacions secretes; partides ràpides i tornejos de 3–10 rondes. No utilitza el relé ni cap servidor de joc, ni accedeix al micròfon. Els noms i les preferències només es guarden al navegador si l’usuari ho permet; si es recarrega la pàgina, només es recuperen els resultats acabats del torneig.

## Pantalla completa i instal·lació

Remena! es pot obrir com una app web instal·lable (PWA): manifest, icones i memòria cau només de fitxers estàtics. A Chrome/Android tria Instal·la Remena! o el menú del navegador. A Safari iOS afegeix-la a la pantalla d’inici. El botó de pantalla completa dels jocs utilitza la funció del navegador quan està disponible. L’Impostor de Nit el té a l’inici i al menú de pausa. Les partides online necessiten connexió a internet.

Els codis QR d’invitació de Brisca i Botifarra es generen al navegador, amb QR Code Generator 1.4.4 (MIT; vegeu TAULA-QR-LICENSE.txt). No s’envia l’enllaç privat a cap servei generador de QR.

## Navegació persistent

Els jocs s’obren en un marc del mateix origen dins Remena! La pantalla completa pertany al document exterior, així no es tanca quan es canvia de joc o es torna al menú. Els enllaços antics i d’invitació s’obren al portal mantenint el fragment privat.

## La Veu al Revés

Adaptació browser de la-versió Android 3.5: 1.000 pistes de veu originals, modes de joc, puntuacions i galeria. El micròfon es demana explícitament en gravar. L’àudio és processat i desat localment, sense enviaments al servidor. En sortir del joc es cancel·la el micròfon i el so. La primera vegada necessita descarregar les pistes de veu; la memòria cau només guarda fitxers estàtics. Les gravacions pròpies queden al dispositiu.

## Identitat Remena!

Portada blava, disseny il·lustrat i nou nom del portal. S’han conservat les URL, els modes de joc, el relé, la pantalla completa persistent i els fitxers d’àudio. Els tipus Baloo 2 i Nunito de la portada es reutilitzen amb llicència SIL OFL inclosa a VEU-LICENSE.txt.
