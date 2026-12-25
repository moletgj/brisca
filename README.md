# Brisca web
Joc de cartes tradicional en català, per navegador mòbil o ordinador. Les 40 cartes originals són les de l'app Brisca, servides com PNG en `deck.js`. Joc sense registre, puntuació de 120 punts, individual i per parelles contra IA, i duel entre dues persones.
 
## Jugar en línia
1. Obre `online.html`, tria l'objectiu i crea una partida.
2. Envia l'enllaç privat a l'altre jugador. Mantén la pàgina oberta durant la partida.
3. El convidat obre l'enllaç i prem «Uneix-te». Cada pantalla mostra només les seves cartes. Si el convidat es desconnecta, pot tornar a entrar amb el mateix enllaç sempre que l'amfitrió continuï obert.
 
La connexió en línia utilitza WebSocket segur (WSS) amb un relé Cloudflare Workers Free i Durable Objects. GitHub Pages continua servint només els fitxers estàtics. Les cartes i l'estat s'envien xifrats amb AES-GCM entre els dos navegadors; el relé no conserva l'estat de joc. La connexió requereix que el relé estigui disponible i que l'amfitrió mantingui la pàgina oberta. Les sales caduquen al cap de dues hores. El motor és autoritatiu a l'amfitrió: és un joc informal entre persones de confiança, no un sistema antitrampes competitiu. Les partides en línia no s'emmagatzemen ni es publiquen a GitHub.
 
El codi del relé és a `worker.mjs`, amb la configuració a `wrangler.jsonc`. L'adreça pública del relé és a `relay-config.js`. No hi ha credencials personals, analítiques ni permisos d'àudio/vídeo. L'enllaç de la partida és privat, no el publiquis.
 
Motor JavaScript compartit amb Brisca Android 0.1.1. Regles: [Fournier](https://www.nhfournier.es/como-jugar/brisca/).
