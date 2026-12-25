# La Taula · Brisca i Botifarra web
Joc de cartes tradicional en català, per navegador mòbil o ordinador. Les 40 cartes originals són les de l'app Brisca, servides com PNG en `deck.js`. Joc sense registre, puntuació de 120 punts, individual i per parelles contra IA, i duel entre dues persones.
 
## Portal

La portada `index.html` permet triar Brisca o Botifarra, en línia o contra la IA. Les URL anteriors de Brisca continuen funcionant. Botifarra conserva el motor original de l’app Android: 48 cartes, modalitats lliure/obligada, puntuació a 101, recompte i històric. Amb `botifarra.html` es pot convidar una altra persona per jugar junts contra dues IA o en parelles rivals. Amb `botifarra.html?mode=solo` es juga individualment amb tres IA. No cal instal·lar res.

## Jugar en línia
1. Obre `index.html` i tria el joc. Selecciona l’objectiu (Brisca) o la modalitat i els equips (Botifarra) i crea una partida.
2. Envia l'enllaç privat a l'altre jugador. Mantén la pàgina oberta durant la partida.
3. El convidat obre l'enllaç i prem «Uneix-te». Cada pantalla mostra només les seves cartes. Si el convidat es desconnecta, pot tornar a entrar amb el mateix enllaç sempre que l'amfitrió continuï obert.
 
La connexió en línia utilitza WebSocket segur (WSS) amb un relé Cloudflare Workers Free i Durable Objects. GitHub Pages continua servint només els fitxers estàtics. Les cartes i l'estat s'envien xifrats amb AES-GCM entre els dos navegadors; el relé no conserva l'estat de joc. La connexió requereix que el relé estigui disponible i que l'amfitrió mantingui la pàgina oberta. Les sales caduquen al cap de dues hores. El motor és autoritatiu a l'amfitrió: és un joc informal entre persones de confiança, no un sistema antitrampes competitiu. Les partides en línia no s'emmagatzemen ni es publiquen a GitHub.
 
El codi del relé és a `worker.mjs`, amb la configuració a `wrangler.jsonc`. L'adreça pública del relé és a `relay-config.js`. No hi ha credencials personals, analítiques ni permisos d'àudio/vídeo. L'enllaç de la partida és privat, no el publiquis.
 
Motor JavaScript compartit amb Brisca Android 0.1.1. Regles: [Fournier](https://www.nhfournier.es/como-jugar/brisca/).
