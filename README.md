# Brisca web
Joc de cartes tradicional en català, per navegador mòbil o ordinador. Les 40 cartes originals són les de l'app Brisca, servides com PNG en `deck.js`. Joc sense registre, puntuació de 120 punts, individual i per parelles contra IA, i duel entre dues persones.
 
## Jugar en línia
1. Obre `online.html`, tria l'objectiu i crea una partida.
2. Envia l'enllaç privat a l'altre jugador. Mantén la pàgina oberta durant la partida.
3. El convidat obre l'enllaç i prem «Uneix-te». Cada pantalla mostra només les seves cartes. Si el convidat es desconnecta, pot tornar a entrar amb el mateix enllaç sempre que l'amfitrió continuï obert.
 
La partida utilitza WebRTC DataChannel, amb el servei públic PeerJS per a la senyalització i els serveis ICE que proporciona PeerJS. No es desplega cap servidor propi ni base de dades; GitHub Pages serveix els fitxers estàtics. Segons la xarxa, pot haver-hi relé i el servei pot no estar disponible. El motor és autoritatiu a l'amfitrió: és un joc informal entre persones de confiança, no un sistema antitrampes competitiu. Les partides en línia són efímeres; no s'emmagatzemen ni es publiquen a GitHub.
 
Client PeerJS 1.5.5 inclòs amb la seva llicència MIT al repositori (`PEERJS-LICENSE.txt`). No hi ha credencials personals, analítiques ni permisos d'àudio/vídeo. L'enllaç de la partida és privat, no el publiquis.
 
Motor JavaScript compartit amb Brisca Android 0.1.1. Regles: [Fournier](https://www.nhfournier.es/como-jugar/brisca/).
