
        // --- TAB NAVIGATION ---
        function switchTab(tabId, el) {
            if (gameState.active) return; // No canviar pestanya durant el joc
            cancelAdventureCelebration();

            soundManager.play('ui');

            // Amagar totes les pestanyes
            document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
            document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));

            // CLOSE ALL MODALS to ensure the tab is visible and not blocked by a "window"
            document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none');

            // Mostrar la pestanya seleccionada
            const targetTab = document.getElementById(`tab-${tabId}`);
            if (targetTab) targetTab.classList.add('active');

            // Activar l'ítem de la nav (si s'ha passat l'element o el busquem)
            if (el) {
                el.classList.add('active');
            } else {
                const navItems = document.querySelectorAll('.nav-item');
                const indexMap = { 'jugar': 0, 'botiga': 1, 'records': 2, 'ajustos': 4 };
                if (navItems[indexMap[tabId]]) navItems[indexMap[tabId]].classList.add('active');
            }

            // Carregar contingut específic
            if (tabId === 'botiga') renderShopTab();
            if (tabId === 'records') renderRecordsTab();
            if (tabId === 'ajustos') renderSettingsTab();
        }

        // Redirecció de funcions existents cap a pestanyes
        function openShop() { switchTab('botiga'); }
        function openHelpModal() { settingsState = 'help'; switchTab('ajustos'); }

        let mcShopSelected=null;
        const mcShopArt={animals:'animals',movies:'cinema',univers:'univers',monuments:'monuments',retro:'retro',terror:'terror'};
        function renderShopTab(){
            const container=document.getElementById('shop-container-tab');if(!container)return;
            if(!DECKS[mcShopSelected])mcShopSelected=nextDeckGoal(currentUser)?.id||currentUser.inventory.activeDeck;
            const goal=document.getElementById('mc-shop-goal');if(goal)goal.innerHTML=goalMarkup(currentUser);
            container.replaceChildren();
            Object.values(DECKS).forEach(deck=>{const owned=currentUser.inventory.decks.includes(deck.id),equipped=currentUser.inventory.activeDeck===deck.id;
              const el=document.createElement('button');el.type='button';el.className='shop-item mc-shop-card '+(owned?'owned':'locked')+(equipped?' equipped':'')+(mcShopSelected===deck.id?' selected':'');el.setAttribute('aria-pressed',String(mcShopSelected===deck.id));
              el.innerHTML='<span class="mc-shop-art"><img src="mc-shop-'+mcShopArt[deck.id]+'.webp" alt=""><b>'+deck.name+'</b></span><span class="mc-shop-price">'+(equipped?'✓ Equipada':owned?'✓ Disponible':currentUser.starterProgress&&currentUser.completedGames===0&&deck.id==='movies'?'🎁 Premi inicial':'🪙 '+deck.price.toLocaleString('ca-ES'))+'</span>';
              el.onclick=()=>{soundManager.play('ui');mcShopSelected=deck.id;renderShopTab();container.querySelector('[aria-pressed="true"]').focus({preventScroll:true});const preview=document.getElementById('mc-shop-preview'),tab=document.getElementById('tab-botiga'),nav=document.getElementById('bottom-nav');if(preview&&tab&&nav){const limit=Math.min(tab.getBoundingClientRect().bottom,nav.getBoundingClientRect().top),extra=preview.getBoundingClientRect().bottom-limit;if(extra>0)tab.scrollBy({top:extra+8,behavior:advReducedMotion()?'auto':'smooth'})}};container.append(el)
            });
            const d=DECKS[mcShopSelected],owned=currentUser.inventory.decks.includes(d.id),equipped=currentUser.inventory.activeDeck===d.id,firstGift=currentUser.starterProgress&&currentUser.completedGames===0&&d.id==='movies'&&!owned,preview=document.getElementById('mc-shop-preview');
            const missing=Math.max(0,d.price-currentUser.coins);
            const reason=firstGift?'Completa la primera partida per guanyar-la.':!owned&&missing?'Et falten '+missing.toLocaleString('ca-ES')+' monedes.':d.desc;
            preview.innerHTML='<img src="mc-shop-'+mcShopArt[d.id]+'.webp" alt=""><div><b>'+d.name+'</b><small>'+reason+'</small><button class="mc-details" onclick="openDeckDetails(mcShopSelected)">Veure cartes i poder</button></div><button class="mc-cta green" '+(equipped||firstGift||(!owned&&missing)?'disabled':'')+' onclick="mcShopAction()">'+(equipped?'Equipada ✓':owned?'Equipa ✓':firstGift?'Premi 🎁':missing?'Falten '+missing.toLocaleString('ca-ES'):'Compra · '+d.price.toLocaleString('ca-ES'))+'</button>';
        }
        function mcShopAction(){const d=DECKS[mcShopSelected];if(!d)return;if(currentUser.inventory.decks.includes(d.id))equipDeck(d.id);else buyDeck(d.id);renderShopTab()}
        function renderRecordsTab(){mcShowOverview()}
        function renderHofInContainer(container) {
            container.innerHTML = '<p style="text-align:center; opacity:0.6;">Carregant...</p>';
            const key = `hof_${hofState.cat}_${hofState.sub}`;
            let list = rankRead(key);

            if (list.length === 0) {
                container.innerHTML = '<p style="text-align:center; padding:20px; opacity:0.6;">Encara no hi ha rècords en aquesta categoria.</p>';
                return;
            }

            container.innerHTML = list.map((entry, i) => `
                    <div class="rank-row" style="border-bottom: 1px solid rgba(255,255,255,0.1); padding: 12px 5px;">
                        <span class="rank-pos" style="color: ${i < 3 ? 'gold' : 'rgba(255,255,255,0.6)'}">${i + 1}</span>
                        <span class="rank-name" style="color:white; font-weight:600;">${esc(entry.name)}</span>
                        <span class="rank-score" style="color:var(--secondary)">${esc(entry.score)}</span>
                    </div>
                `).join('');
        }

        function switchSettingsTab(tab) {
            soundManager.play('ui');
            settingsState = tab;
            renderSettingsTab();
        }

        function renderSettingsTab() {
            const container = document.getElementById('settings-container-tab');
            if (!container) return;

            const isSettings = settingsState === 'settings';
            const isHelp = settingsState === 'help';

            const tabs = `<div class="mc-settings-tabs" role="group" aria-label="Seccions d’ajustos">
                 <button class="${isSettings?'selected':''}" type="button" aria-pressed="${isSettings}" onclick="switchSettingsTab('settings')"><img src="mc-nav-settings.webp" alt=""> Perfil i so</button>
                 <button class="${isHelp?'selected':''}" type="button" aria-pressed="${isHelp}" onclick="switchSettingsTab('help')"><img src="mc-nav-play.webp" alt=""> Ajuda</button>
               </div>`;
            let content=tabs;
            if(isSettings){
                content+='<div class="mc-paper-box mc-profile-card"><h3>Perfil del jugador</h3><div class="mc-avatar-choose"><button aria-label="Avatar anterior" onclick="mcCycleAvatar(-1)">‹</button><div class="mc-avatar-big" aria-label="Avatar">'+esc(currentUser.avatar)+'</div><button aria-label="Avatar següent" onclick="mcCycleAvatar(1)">›</button></div><div class="mc-name-ribbon">'+esc(currentUser.name)+'</div><div class="mc-rank-label">'+esc(getRankName(getUserRank(currentUser)))+'</div><button type="button" class="mc-cta green" onclick="openRenameUserModal()">✎ Edita el nom</button><button type="button" class="mc-cta" onclick="openUserModal()">Canvia jugador</button></div><div class="mc-paper-box mc-audio-card"><div><b>♫ Efectes de so</b><button type="button" class="mc-switch '+(soundManager.sfxEnabled?'on':'')+'" role="switch" aria-checked="'+soundManager.sfxEnabled+'" aria-label="Efectes de so" onclick="toggleSfx();renderSettingsTab()"><i></i></button></div><label>Volum <input type="range" min="0" max="1" step="0.1" value="'+soundManager.sfxVol+'" oninput="updateSfxVolume(this.value)"></label></div>';
            } else {
                const helpChapter=(art,title,subtitle,body,open=false)=>`<details class="mc-help-chapter" ${open?'open':''}><summary><img src="${art}" alt=""><span><b>${title}</b><small>${subtitle}</small></span><i aria-hidden="true">⌄</i></summary><div class="mc-help-copy">${body}</div></details>`;
                const mode=(art,title,desc)=>`<div class="mc-help-entry"><img src="${art}" alt=""><div><b>${title}</b><p>${desc}</p></div></div>`;
                content+=`<div class="mc-help-book" aria-label="Guia de joc">
                  ${helpChapter('mc-home-quick.webp','Troba parelles','Els tres passos del Memory',`<ol><li>Gira una carta i mira la imatge.</li><li>Gira’n una altra. Si són iguals, has fet una parella.</li><li>Si no coincideixen, memoritza on són i torna-ho a provar.</li></ol><p><strong>Combos:</strong> 100 punts pel primer encert, 200 pel segon seguit, 300 pel tercer. Un error torna el combo a ×1.</p>`,true)}
                  ${helpChapter('mc-home-adventure.webp','Modes de joc','Quatre maneres de jugar',[
                   mode('mc-home-adventure.webp','Aventura','Recorre els 25 nivells amb proves de temps, vides i duels contra la màquina.'),
                   mode('mc-home-league.webp','Lliga','Cinc divisions, cinc jornades per temporada. Una victòria suma 3 punts; un empat, 1. Els dos primers pugen i els dos últims baixen quan escau.'),
                   mode('mc-home-duel.webp','Duel','Al mateix dispositiu o en línia. Encertar una parella et permet repetir torn.'),
                   mode('mc-home-quick.webp','Partida ràpida','Clàssica, Contrarellotge o Supervivència. Tria 12, 20 o 30 cartes.')].join(''))}
                  ${helpChapter('mc-nav-shop.webp','Baralles i poders','Compra i equipa baralles',Object.values(DECKS).map(d=>mode('mc-shop-'+mcShopArt[d.id]+'.webp',d.name+(d.price?' · '+d.price.toLocaleString('ca-ES')+' monedes':''),mcDeckPowers[d.id][1])).join(''))}
                  ${helpChapter('mc-quick-time.webp','Cartes especials','Bombes i rellotges',[
                   mode('mem-special-bomba.svg','Bomba','En Contrarellotge perds 10 segons cada vegada que la toques. En Supervivència, la segona vegada perds una vida.'),
                   mode('mem-special-rellotge.svg','Rellotge','Toca’l per guanyar 10 segons en Contrarellotge o una vida en Supervivència.')].join(''))}
                  ${helpChapter('mc-record-trophy.webp','Rangs i monedes','Fes créixer la col·lecció',`<p>El teu progrés a Aventura i Lliga et fa passar de Bronze a Plata, Or i Platí.</p><p>Guanya monedes superant nivells i jugant partides. A la Botiga les pots bescanviar per noves baralles.</p>`)}
                </div>`;
            }

            container.innerHTML = content;
            if(isSettings){const panel=document.createElement('div');panel.className='mc-paper-box mc-audio-card';panel.innerHTML='<div><b>Animacions</b><button type="button" class="mc-switch '+(!document.body.classList.contains('mc-no-motion')?'on':'')+'" role="switch" aria-label="Animacions" aria-checked="'+(!document.body.classList.contains('mc-no-motion'))+'" onclick="mcToggleMotion()"><i></i></button></div><button class="mc-cta green" onclick="mcFullScreen()">⛶ Pantalla completa</button>';container.append(panel)}
        }



        // --- GLOBAL VARIABLES ---
        let settingsState = 'settings'; // Moved to top
        let savedUsers = [];
        let currentUser = null;
        let tempPlayer2 = { name: 'Jugador 2', avatar: '👤' };
        let tempAvatarSelection = '🐶';
        let p2TempAvatarSelection = '🐱';
        let activeTimeouts = [];
        let pendingGameConfig = null;
        let currentLeagueView = 'div5';
        // removed old settingsState line
        let cameFromGame = false;
        let victoryInterval = null;
        let animationId = null;
        let particles = [];
        const imageCache = [];
        let pendingSetupType = 'quick'; // 'quick' or 'local'

        // --- TOURNAMENT SYSTEM STATE ---
        let tournamentState = {
            active: false,
            mode: null,      // 'classic' or 'crazy'
            winsP1: 0,
            winsP2: 0,
            currentRound: 1
        };

        // Tournament round configurations
        const TOURNAMENT_CONFIGS = {
            classic: [
                { round: 1, name: "L'Escalfament", size: 'small', modifiers: {}, desc: 'Tauler petit per escalfar' },
                { round: 2, name: 'El Repte', size: 'medium', modifiers: {}, desc: 'Puja la dificultat' },
                { round: 3, name: 'Visió Ràpida 👀', size: 'medium', modifiers: { peekAtStart: true }, desc: 'Mira ràpid abans de començar!' },
                { round: 4, name: 'Expert en Memòria', size: 'large', modifiers: {}, desc: 'El tauler més gran!' },
                { round: 5, name: 'La Gran Final 🏆', size: 'large', modifiers: { peekAtStart: true }, desc: 'Tot o res amb un cop d\'ull!' }
            ],
            crazy: [
                { round: 1, name: 'Apagada Total 🔦', size: 'medium', modifiers: { flashlight: true }, desc: 'Només veus on toques!' },
                { round: 2, name: 'Camp Minat 💣', size: 'medium', modifiers: { bombs: 4 }, desc: 'Vigileu les bombes!' },
                { round: 3, name: 'Visió de Centella ⚡', size: 'medium', modifiers: { peekAtStart: true, bombs: 4 }, desc: 'Visió ràpida en camp minat!' },
                { round: 4, name: 'Terratrèmol 🔄', size: 'large', modifiers: { shuffle: true }, desc: 'Tot es mourà!' },
                { round: 5, name: 'El Caos Absolut 🌀', size: 'large', modifiers: { flashlight: true, bombs: 6, shuffle: true, peekAtStart: true }, desc: 'El repte definitiu per a la teva ment!' }
            ]
        };

        function getUserRank(user) {
            if (!user) return 'rank-bronze';
            const lvl = user.advLevel || 1;
            const league = user.leagueRank || 'div5';
            if (league === 'div1' || lvl >= 25) return 'rank-platinum';
            if (league === 'div2' || lvl >= 18) return 'rank-gold';
            if (league === 'div4' || league === 'div3' || lvl >= 8) return 'rank-silver';
            return 'rank-bronze';
        }

        function getRivalRank(tierKey) {
            if (tierKey === 'div1') return 'rank-platinum';
            if (tierKey === 'div2') return 'rank-gold';
            if (tierKey === 'div4' || tierKey === 'div3') return 'rank-silver';
            return 'rank-bronze';
        }



        function getRankName(rankClass) {
            if (rankClass === 'rank-platinum') return 'PLATÍ 💎';
            if (rankClass === 'rank-gold') return 'OR 🥇';
            if (rankClass === 'rank-silver') return 'PLATA 🥈';
            return 'BRONZE 🥉';
        }

        function getRankBadgeClass(rankClass) {
            if (rankClass === 'rank-platinum') return 'badge-platinum';
            if (rankClass === 'rank-gold') return 'badge-gold';
            if (rankClass === 'rank-silver') return 'badge-silver';
            return 'badge-bronze';
        }

        // IMPORTANT: Define config first
        const config = {
            sizes: {
                small: { cols: 3, pairs: 6 },
                medium: { cols: 4, pairs: 10 },
                large: { cols: 5, pairs: 15 }
            }
        };

        const DECKS = {
            'animals': { id: 'animals', name: 'Animals', price: 0, icon: '🐻', iconImg: 'mem-animals-01.webp', desc: 'Baralla Bàsica' },
            'movies': { id: 'movies', name: 'Cinema', price: 500, icon: '🎬', iconImg: 'mem-cinema-01.webp', desc: 'Poder: Curació' },
            'univers': { id: 'univers', name: 'Univers', price: 1000, icon: '🌌', iconImg: 'mem-univers-01.webp', desc: 'Poder: Tanc (+1 Vida)' },
            'monuments': { id: 'monuments', name: 'Monuments', price: 1500, icon: '🗿', iconImg: 'mem-monuments-01.webp', desc: 'Poder: Escut' },
            'retro': { id: 'retro', name: 'Retro', price: 2000, icon: '🕹️', iconImg: 'mem-retro-01.webp', desc: 'Poder: Temps' },
            'terror': { id: 'terror', name: 'Terror', price: 3000, icon: '👻', iconImg: 'mem-terror-01.webp', desc: 'Poder: Visió' }
        };

        // --- PHASE 3: DECK ASSETS ---
        const DECK_ASSETS = {
            'animals': {
                imgs: ['mem-animals-01.webp', 'mem-animals-02.webp', 'mem-animals-03.webp', 'mem-animals-04.webp', 'mem-animals-05.webp', 'mem-animals-06.webp', 'mem-animals-07.webp', 'mem-animals-08.webp', 'mem-animals-09.webp', 'mem-animals-10.webp', 'mem-animals-11.webp', 'mem-animals-12.webp', 'mem-animals-13.webp', 'mem-animals-14.webp', 'mem-animals-15.webp'],
                back: '#ff4757', // Original Red
                emojis: ['🦘', '🐘', '🐿️', '🦒', '🐸', '🦁', '🐺', '🐞', '🦉', '🐼', '🦋', '🐧', '🦈', '🐯', '🦓']
            },
            'movies': {
                imgs: ['mem-cinema-01.webp', 'mem-cinema-02.webp', 'mem-cinema-03.webp', 'mem-cinema-04.webp', 'mem-cinema-05.webp', 'mem-cinema-06.webp', 'mem-cinema-07.webp', 'mem-cinema-08.webp', 'mem-cinema-09.webp', 'mem-cinema-10.webp', 'mem-cinema-11.webp', 'mem-cinema-12.webp', 'mem-cinema-13.webp', 'mem-cinema-14.webp', 'mem-cinema-15.webp'],
                back: '#2f3542', // Dark Grey
                emojis: ['🎬','🎥','🎞️','🎟️','🍿','📽️','🎭','🎤','🎧','💡','🪑','📜','📣','🎦','⭐']
            },
            'univers': {
                imgs: ['mem-univers-01.webp', 'mem-univers-02.webp', 'mem-univers-03.webp', 'mem-univers-04.webp', 'mem-univers-05.webp', 'mem-univers-06.webp', 'mem-univers-07.webp', 'mem-univers-08.webp', 'mem-univers-09.webp', 'mem-univers-10.webp', 'mem-univers-11.webp', 'mem-univers-12.webp', 'mem-univers-13.webp', 'mem-univers-14.webp', 'mem-univers-15.webp'],
                back: '#1a1a2e', // Deep space blue
                emojis: ['👨‍🚀', '🚀', '🛸', '⭐', '✨', '🌌', '🌙', '🔴', '☄️', '🛰️', '🪐', '💫', '📡', '💥', '🌍', '🌠']
            },
            'monuments': {
                imgs: ['mem-monuments-01.webp', 'mem-monuments-02.webp', 'mem-monuments-03.webp', 'mem-monuments-04.webp', 'mem-monuments-05.webp', 'mem-monuments-06.webp', 'mem-monuments-07.webp', 'mem-monuments-08.webp', 'mem-monuments-09.webp', 'mem-monuments-10.webp', 'mem-monuments-11.webp', 'mem-monuments-12.webp', 'mem-monuments-13.webp', 'mem-monuments-14.webp', 'mem-monuments-15.webp'],
                back: '#74b9ff', // Light Blue
                emojis: ['🕰️', '🏟️', '🇧🇷', '🧱', '🗽', '⛰️', '🗿', '🌬️', '🎭', '🏜️', '⛪', '🕌', '🏛️', '🏢', '🗼']
            },
            'retro': {
                imgs: ['mem-retro-01.webp', 'mem-retro-02.webp', 'mem-retro-03.webp', 'mem-retro-04.webp', 'mem-retro-05.webp', 'mem-retro-06.webp', 'mem-retro-07.webp', 'mem-retro-08.webp', 'mem-retro-09.webp', 'mem-retro-10.webp', 'mem-retro-11.webp', 'mem-retro-12.webp', 'mem-retro-13.webp', 'mem-retro-14.webp', 'mem-retro-15.webp'],
                back: '#000000', // Black Neon
                emojis: ['👾', '⚽', '🍄', '📼', '❤️', '💾', '⚔️', '🎮', '🕹️', '🎮', '🪙', '👻', '🧪', '🦔', '🧱']
            },
            'terror': {
                imgs: ['mem-terror-01.webp', 'mem-terror-02.webp', 'mem-terror-03.webp', 'mem-terror-04.webp', 'mem-terror-05.webp', 'mem-terror-06.webp', 'mem-terror-07.webp', 'mem-terror-08.webp', 'mem-terror-09.webp', 'mem-terror-10.webp', 'mem-terror-11.webp', 'mem-terror-12.webp', 'mem-terror-13.webp', 'mem-terror-14.webp', 'mem-terror-15.webp'],
                back: '#574b90', // Purple
                emojis: ['🕷️', '🎩', '💀', '🎃', '🏚️', '👻', '🐈‍⬛', '🐺', '🖐️', '🧟', '🧙', '🤡', '🦇', '⚰️', '🧛']
            }
        };

        // ACHIEVEMENTS CONFIGURATION
        const ACHIEVEMENTS = {
            'first_win': { id: 'first_win', icon: '🐣', name: 'El Primer Pas', desc: 'Guanyar la teva primera partida', reward: 50 },
            'combo_master': { id: 'combo_master', icon: '🔥', name: 'On Fire', desc: 'Aconseguir un Combo x5 en una partida', reward: 100 },
            'flash': { id: 'flash', icon: '⚡', name: 'Flash', desc: 'Guanyar Contrarellotge sobrant-te +20 segons', reward: 150 },
            'immortal': { id: 'immortal', icon: '❤️', name: 'Immortal', desc: 'Guanyar Supervivència sense perdre cap vida', reward: 200 },
            'elephant': { id: 'elephant', icon: '🧠', name: "Memòria d'Elefant", desc: 'Guanyar al nivell "Gran" (Hard)', reward: 250 },
            'champion': { id: 'champion', icon: '⚽', name: 'Campió de Lliga', desc: 'Arribar a la 1a Divisió', reward: 500 },
            'big_spender': { id: 'big_spender', icon: '🛍️', name: 'Big Spender', desc: 'Comprar la teva primera baralla a la Botiga', reward: 75 },
            'millionaire': { id: 'millionaire', icon: '💎', name: 'Milionari', desc: 'Acumular 1.000 monedes al moneder', reward: 300 }
        };


        let gameState = {
            active: false, paused: false,
            type: 'quick', mode: 'solo', subMode: 'classic',
            boardSize: 'medium', cards: [], flipped: [],
            locked: false, matches: 0, totalPairs: 0,
            score: 0, combo: 1, maxCombo: 1, lives: 0, livesLost: 0, seconds: 0, timer: null, timerStarted: false,
            turn: 'p1', cpuScore: 0, // cpuScore s'usa com a punts del rival (CPU o Jugador 2)
            aiMemory: [], rival: { name: 'CPU', avatar: '🤖' },
            aiStats: { mem: 4, forget: 0.2, mistake: 0.1 },
            specialMode: null, activeItems: {}, bombExploded: {}, hourglassUsed: {}
        };
        let hofState = { cat: 'adventure', sub: 'medium', quickMode:'classic' };

        // Aventura v99. Keep the 25 existing checkpoints and their reward/save
        // identities. Balance against learning-player finite recall and tap pace,
        // accounting for 6/10/15 pairs, special-card substitutions, mismatch locks,
        // repeated −10s bombs and one life penalty after a survival bomb revisit.
        const adventurePath = [
            // 1–5: learn the rules, then the medium board.
            { mode: 'time', val: 90, size: 'small', desc: 'Hola Colibrí!', items: {} },
            { mode: 'survival', val: 10, size: 'small', desc: 'Primer Repte', items: {} },
            { mode: 'time', val: 60, size: 'small', desc: 'Més Ràpid!', items: {} },
            { mode: 'time', val: 120, size: 'medium', desc: 'Tauler Mitjà', items: {} },
            { mode: 'survival', val: 18, size: 'medium', desc: 'Resistència', items: {} },

            // 6–10: practice against a gentle opponent and introduce 30 cards.
            { mode: 'vs', val: 0, size: 'small', desc: 'Duel de Pràctica', aiStats: { mem: 2, forget: 0.7, mistake: 0.8 }, rivalData: { name: 'CPU Fàcil', avatar: '👶' } },
            { mode: 'survival', val: 8, size: 'small', desc: 'Precisió', items: {} },
            { mode: 'time', val: 110, size: 'medium', desc: 'Accelera!', items: {} },
            { mode: 'time', val: 205, size: 'large', desc: 'El Gran Tauler', items: {} },
            { mode: 'survival', val: 32, size: 'large', desc: 'Marató', items: {} },

            // 11–15: first hazards; allow enough room to learn their rules.
            { mode: 'time', val: 55, size: 'small', desc: 'Sprint', items: {} },
            { mode: 'vs', val: 0, size: 'medium', desc: 'Duel de Rivals', aiStats: { mem: 4, forget: 0.5, mistake: 0.3 }, rivalData: { name: 'CPU Normal', avatar: '👦' } },
            { mode: 'time', val: 165, size: 'medium', desc: 'Atenció! Bomba', items: { specialSets: 1 } },
            { mode: 'time', val: 125, size: 'medium', desc: 'A les Fosques', special: 'flashlight', items: {} },
            { mode: 'survival', val: 16, size: 'medium', desc: 'Camp Minat', items: { specialSets: 1 } },

            // 16–20: larger boards, then a short precision challenge.
            { mode: 'vs', val: 0, size: 'large', desc: 'Duel de Titans', aiStats: { mem: 7, forget: 0.35, mistake: 0.2 }, rivalData: { name: 'CPU Avançada', avatar: '👨' } },
            { mode: 'time', val: 225, size: 'large', desc: 'Foscor Extrema', special: 'flashlight', items: {} },
            { mode: 'survival', val: 30, size: 'large', desc: 'Supervivència Gran', items: { specialSets: 2 } },
            { mode: 'survival', val: 7, size: 'small', desc: 'Precisió avançada', items: {} },
            { mode: 'time', val: 240, size: 'medium', desc: 'Caos Total', items: { specialSets: 3 } },

            // 21–25: expert challenges with a feasible, not near-perfect, margin.
            { mode: 'vs', val: 0, size: 'large', desc: 'Duel de Mestres', aiStats: { mem: 9, forget: 0.32, mistake: 0.2 }, rivalData: { name: 'CPU Mestra', avatar: '🧙' } },
            { mode: 'time', val: 300, size: 'large', desc: 'Foscor i Bombes', special: 'flashlight', items: { specialSets: 2 } },
            { mode: 'time', val: 48, size: 'small', desc: 'Hyper Sprint', items: {} },
            { mode: 'survival', val: 6, size: 'small', desc: "Camí de l'Expert", items: {} },
            { mode: 'vs', val: 0, size: 'large', desc: 'EL DUEL FINAL', aiStats: { mem: 10, forget: 0.32, mistake: 0.18 }, rivalData: { name: 'CPU Llegendària', avatar: '👑' } }
        ];

        // One source of truth for map consultation, Continue and Retry.
        function adventureConfig(n) {
            const data=adventurePath[n-1];
            if(!data)return null;
            const sets=data.items?.specialSets||0;
            const bombs=Math.ceil(sets/2)*2,hourglasses=Math.floor(sets/2)*2;
            const pairs=config.sizes[data.size].pairs-sets;
            const tips=[];
            if(bombs)tips.push(data.mode==='time'?'Bomba: −10 s cada toc.':'La bomba avisa; si la repeteixes, pots perdre una vida.');
            if(hourglasses)tips.push(data.mode==='time'?'Rellotges: +10 s per parella de rellotges.':'Rellotges: +1 vida per parella de rellotges.');
            if(data.special==='flashlight')tips.push('La llanterna segueix el dit.');
            const extraText=data.mode==='time'?(data.val<60?data.val+' s':Math.floor(data.val/60)+' min'+(data.val%60?' '+data.val%60+' s':'')):
                data.mode==='survival'?data.val+' vides':null;
            return {type:'adventure',mode:data.mode==='vs'?'vs':'solo',subMode:data.mode==='vs'?'classic':data.mode,
                size:data.size,title:'Nivell '+n,desc:data.desc,extraText,extraVal:data.val,
                special:data.special,items:data.items,levelNum:n,locked:n>(currentUser.advLevel||1),
                aiStats:data.aiStats,rivalData:data.rivalData,pairs,bombs,hourglasses,tips:tips.join(' ')};
        }
        function replayAdventureLevel(){
            if(gameState.active||gameState.type!=='adventure')return;
            const cfg=adventureConfig(gameState.adventureLevelNum);
            if(!cfg||cfg.locked)return;
            resetToMenu();initGame(cfg);
        }

        // --- SOUND MANAGER FIX (ROBUST & iOS FRIENDLY) ---
        class SoundManager {
          constructor(){this.context=null;this.sfxEnabled=localStorage.getItem('mem_sfx_enabled')!=='false';this.sfxVol=0.25;this.bgmEnabled=false;this.bgmVol=0;try{const v=Number(localStorage.getItem('mem_sfx_vol'));if(Number.isFinite(v)&&localStorage.getItem('mem_sfx_vol')!==null)this.sfxVol=Math.max(0,Math.min(1,v));}catch{}}
          startMusic(){} stopMusic(){} toggleBgmState(){return false} setBgmVolume(){}
          setSfxVolume(v){this.sfxVol=Math.max(0,Math.min(1,Number(v)||0));localStorage.setItem('mem_sfx_vol',this.sfxVol)}
          toggleSfxState(){this.sfxEnabled=!this.sfxEnabled;localStorage.setItem('mem_sfx_enabled',this.sfxEnabled);return this.sfxEnabled}
          play(name){if(!this.sfxEnabled||!this.sfxVol||document.hidden)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!this.context)this.context=new AC();if(this.context.state==='suspended')this.context.resume().catch(()=>{});const osc=this.context.createOscillator(),gain=this.context.createGain(),now=this.context.currentTime;osc.type='sine';osc.frequency.setValueAtTime(name==='error'?170:name==='match'?720:440,now);osc.frequency.exponentialRampToValueAtTime(name==='error'?110:name==='match'?950:310,now+.09);gain.gain.setValueAtTime(this.sfxVol*.12,now);gain.gain.exponentialRampToValueAtTime(.001,now+.12);osc.connect(gain);gain.connect(this.context.destination);osc.start(now);osc.stop(now+.13)}catch{}}
        }
        const soundManager = new SoundManager();

        // --- GLOBAL SOUND WRAPPERS ---
        function toggleSfx() {
            soundManager.toggleSfxState();
        }
        function updateSfxVolume(val) {
            soundManager.setSfxVolume(val);
        }
        function toggleBgm() {
            soundManager.toggleBgmState();
        }
        function updateBgmVolume(val) {
            soundManager.setBgmVolume(val);
        }

        // --- DATA ---
        const imageList = DECK_ASSETS.animals.imgs;
        const avatars = ['🐶', '🐱', '🦊', '🦁', '🐸', '🦄', '🤖', '👽', '💀', '🤡'];

        // --- FIX: ASSIGN UNIQUE EMOJIS TO EACH IMAGE FOR FALLBACK ---
        const backupEmojis = ['🦘', '🐘', '🐿️', '🦒', '🐸', '🦁', '🐺', '🐞', '🦉', '🐼', '🦋', '🐧', '🦈', '🐯', '🦓'];
        const iconMap = {};
        imageList.forEach((img, i) => {
            iconMap[img] = backupEmojis[i] || '❓';
        });

        // --- FUNCTIONS MUST BE DEFINED BEFORE WINDOW.ONLOAD ---
        function handleImageError(img, emoji) {
            img.style.display = 'none'; const div = document.createElement('div'); div.style.fontSize = '3rem'; div.style.display = 'flex'; div.style.justifyContent = 'center'; div.style.alignItems = 'center'; div.style.height = '100%'; div.style.width = '100%'; div.textContent = emoji; img.parentElement.appendChild(div);
        };
        window.handleImageError = handleImageError;

        function shuffleArray(array, cols = 0) {
            // 1. Fischer-Yates Shuffle robust
            for (let i = array.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [array[i], array[j]] = [array[j], array[i]];
            }

            // 2. Protecció contra "Parelles seguides" (Grid-aware): 
            // Evitem que cartes idèntiques estiguin juntes horitzontalment o verticalment.
            if (array.length > 4) {
                for (let pass = 0; pass < 3; pass++) {
                    for (let i = 0; i < array.length; i++) {
                        const a = array[i];
                        const adjacencies = [];
                        if (i + 1 < array.length) adjacencies.push(i + 1); // Següent
                        if (cols > 0 && i + cols < array.length) adjacencies.push(i + cols); // A sota

                        for (const nextIdx of adjacencies) {
                            const b = array[nextIdx];
                            let isMatch = false;
                            if (a && b && typeof a === 'object' && typeof b === 'object') {
                                isMatch = (a.matchId !== undefined && a.matchId === b.matchId) ||
                                    (a.img !== undefined && a.img === b.img);
                            } else {
                                isMatch = (a === b);
                            }

                            if (isMatch) {
                                // Movem el segon element a una posició aleatòria distanciada
                                let swapIdx = (nextIdx + Math.floor(array.length / 4) + Math.floor(Math.random() * (array.length / 2))) % array.length;
                                [array[nextIdx], array[swapIdx]] = [array[swapIdx], array[nextIdx]];
                            }
                        }
                    }
                }
            }
            return array;
        }


        window.renderNewUserAvatars = renderNewUserAvatars;

        function cleanName(v){return String(v??'Jugador').replace(/[<>&\u0000-\u001f]/g,'').trim().slice(0,32)||'Jugador'}
        function cleanAvatar(v){return Array.isArray(avatars)&&avatars.includes(v)?v:'👤'}
        function safeRead(key,fallback){try{const data=JSON.parse(localStorage.getItem(key));return data??fallback}catch{return fallback}}
        function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
        function num(v,min,max,def){return Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.floor(Number(v)))):def}
        const QUICK_SIZE_LABELS={small:12,medium:20,large:30};
        function normalizeQuickTimes(o){return Object.fromEntries(Object.keys(QUICK_SIZE_LABELS).map(k=>[k,num(o?.[k],0,1000000,0)]))}
        function formatQuickTime(time){return time>0?String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0'):'—'}
        function newUserProfile(u){return normalizeUser({...u,coins:100,starterProgress:true})}
        function recordQuickTime(user,size,elapsed){if(!Object.hasOwn(QUICK_SIZE_LABELS,size))return false;const time=Math.max(1,num(elapsed,0,1000000,0));user.bestQuickTimes=normalizeQuickTimes(user.bestQuickTimes);const old=user.bestQuickTimes[size];if(!old||time<old){user.bestQuickTimes[size]=time;return true}return false}
        function nextDeckGoal(user){return Object.values(DECKS).filter(d=>!user.inventory.decks.includes(d.id)).sort((a,b)=>a.price-b.price)[0]||null}
        function starterPrize(user){
            if(!user.starterProgress)return null;
            const n=user.completedGames,prize={deck:null,coins:0};
            if(n===1&&!user.inventory.decks.includes('movies')){user.inventory.decks.push('movies');prize.deck='movies'}
            const milestones={3:250,5:400,8:500};if(milestones[n]){user.coins+=milestones[n];prize.coins=milestones[n]}
            return prize.deck||prize.coins?prize:null
        }
        function goalMarkup(user){const next=nextDeckGoal(user);if(!next)return '<b>Col·lecció completa! 🏆</b><small>Ja tens les sis baralles.</small>';
          if(user.starterProgress&&user.completedGames===0&&!user.inventory.decks.includes('movies'))return '<b>🎁 Cinema, el teu primer premi!</b><small>Completa la primera partida i serà teva. No cal gastar monedes.</small>';
          const missing=Math.max(0,next.price-user.coins),pct=Math.min(100,Math.floor(user.coins/next.price*100));
          return '<b>Següent baralla: '+esc(next.name)+'</b><small>'+(missing?'Et falten '+missing.toLocaleString('ca-ES')+' monedes':'Ja la pots comprar!')+'</small><div class="mc-goal-track"><i style="width:'+pct+'%"></i></div>'
        }
        function showResultProgress(prize,record){const node=document.getElementById('mem-result-progress');node.replaceChildren();node.hidden=!prize&&!record&&!nextDeckGoal(currentUser);if(node.hidden)return;
          if(record){const b=document.createElement('b');b.className='mc-personal-record';b.textContent=(record.improved?'★ Nou rècord personal!':'Millor temps personal')+' · '+QUICK_SIZE_LABELS[record.size]+' cartes: '+formatQuickTime(currentUser.bestQuickTimes[record.size]);node.append(b)}
          if(prize){const gift=document.createElement('strong');gift.className='mc-prize';gift.textContent=prize.deck?'🎁 Baralla Cinema desbloquejada!':('Premi de progrés: +'+prize.coins+' monedes');node.append(gift)}
          if(nextDeckGoal(currentUser)||prize){const goal=document.createElement('div');goal.className='mc-goal-copy';goal.innerHTML=goalMarkup(currentUser);node.append(goal);const button=document.createElement('button');button.type='button';button.className='mc-goal-link';button.textContent=prize?.deck?'Veure la nova baralla':'Veure la botiga';button.onclick=()=>{resetToMenu();mcShopSelected=prize?.deck||nextDeckGoal(currentUser)?.id||currentUser.inventory.activeDeck;switchTab('botiga')};node.append(button)}
        }
        function renderQuickTimeRecord(cont){const size=hofState.sub,value=currentUser.bestQuickTimes[size]||0,box=document.createElement('div');box.className='mc-quick-time-record';
          const title=document.createElement('b');title.textContent='⏱ Millor temps personal · '+QUICK_SIZE_LABELS[size]+' cartes';const time=document.createElement('strong');time.textContent=formatQuickTime(value);box.append(title,time);
          const desc=document.createElement('small');desc.textContent=value?'Partida ràpida clàssica completada':'Completa una partida clàssica d’aquesta mida per registrar-lo.';box.append(desc);
          if(currentUser.bestQuickTime>0){const legacy=document.createElement('small');legacy.className='mc-legacy-time';legacy.textContent='Rècord anterior: '+formatQuickTime(currentUser.bestQuickTime)+' (mida desconeguda)';box.append(legacy)}cont.append(box)
        }
        function normalizeUser(u){u=u&&typeof u==='object'?u:{};const rank=/^div[1-5]$/.test(u.leagueRank)?u.leagueRank:'div5';let owned=Array.isArray(u.inventory?.decks)?u.inventory.decks.filter(d=>Object.hasOwn(DECKS,d)):[];owned=[...new Set(['animals',...owned])];return {name:cleanName(u.name),avatar:cleanAvatar(u.avatar),advLevel:num(u.advLevel,1,26,1),leagueRank:rank,matchesPlayed:num(u.matchesPlayed,0,5,0),leaguePoints:num(u.leaguePoints,0,15,0),coins:num(u.coins,0,100000000,5000),completedGames:num(u.completedGames,0,1000000,0),bestQuickTime:num(u.bestQuickTime,0,1000000,0),bestQuickTimes:normalizeQuickTimes(u.bestQuickTimes),starterProgress:u.starterProgress===true,inventory:{decks:owned,activeDeck:owned.includes(u.inventory?.activeDeck)?u.inventory.activeDeck:'animals'},unlockedAchievements:Array.isArray(u.unlockedAchievements)?u.unlockedAchievements.filter(x=>Object.hasOwn(ACHIEVEMENTS,x)):[],leagueRivalsData:Array.isArray(u.leagueRivalsData)&&u.leagueRivalsData.length===leagueData[rank].rivals.length?leagueData[rank].rivals.map((r,i)=>({name:r.n,avatar:r.a,rank:r.rank,p:num(u.leagueRivalsData[i]?.p,0,15,0)})):null}}
        function rankRead(key){const v=safeRead(key,[]);return Array.isArray(v)?v.filter(x=>x&&Number.isFinite(Number(x.pts))).map(x=>({name:cleanName(x.name),avatar:cleanAvatar(x.avatar),pts:num(x.pts,0,100000000,0),date:String(x.date||'').slice(0,40)})):[]}
        let memoryToken=null;
        function memTelemetry(name,...args){try{return parent!==window&&parent.location.origin===location.origin?parent.RemenaTelemetry?.[name]?.(...args):null}catch{return null}}
        function memEnd(done){if(memoryToken){memTelemetry(done?'finish':'abandon',memoryToken);memoryToken=null}}
        window.addEventListener('pagehide',()=>{memEnd(false);clearAllTimeouts();clearInterval(gameState.timer)});
        function initialMemoryName(){try{return cleanName(localStorage.getItem('remena-player-alias-v1')?.trim()||'Jugador 1')}catch{return 'Jugador 1'}}
        function loadUsers(){const stored=safeRead('mem_users_v5',[]);savedUsers=(Array.isArray(stored)?stored:[]).slice(0,40).map(normalizeUser);if(!savedUsers.length)savedUsers=[newUserProfile({name:initialMemoryName(),avatar:'🐶'})];const idx=num(localStorage.getItem('mem_last_idx'),0,savedUsers.length-1,0);currentUser=savedUsers[idx];if(!currentUser.leagueRivalsData)initLeagueSeason();saveUsers();updateProfileUI();}
        function initLeagueSeason() {
            const rKey = currentUser.leagueRank || 'div5';
            const tier = leagueData[rKey];
            currentUser.matchesPlayed = 0;
            currentUser.leaguePoints = 0;
            currentUser.leagueRivalsData = tier.rivals.map(r => ({ name: r.n, avatar: r.a, p: 0, rank: r.rank }));
            saveUsers();
        }

        function saveUsers() { localStorage.setItem('mem_users_v5', JSON.stringify(savedUsers)); }

        function updateProfileUI() {
            const avatarEl = document.getElementById('display-avatar');
            if (!avatarEl) return;

            // Reset content to avatar + label container 
            const rankClass = getUserRank(currentUser);
            avatarEl.innerHTML = `${esc(currentUser.avatar)}<div id="avatar-rank-label" class="rank-label-mini"></div>`;
            avatarEl.className = 'pill-avatar ' + rankClass;

            // Set mini label (level)
            const lvl = currentUser.advLevel || 1;
            const rankLabelEl = document.getElementById('avatar-rank-label');
            if (rankLabelEl) rankLabelEl.innerText = lvl;

            // Set Name
            const nameEl = document.getElementById('display-name');
            if (nameEl) nameEl.innerText = currentUser.name;

            // Set Rank Text in Header
            const rankTextEl = document.getElementById('display-rank-text');
            if (rankTextEl) {
                rankTextEl.innerText = getRankName(rankClass);
                // No need to change class if it's just text color, but we could add style if preferred
                const badgeClass = getRankBadgeClass(rankClass);
                // Mapping badge class to color or just hardcode for simplified header
                let colors = { 'badge-platinum': '#e5e4e2', 'badge-gold': '#ffbc00', 'badge-silver': '#bdc3c7', 'badge-bronze': '#cd7f32' };
                rankTextEl.style.color = colors[badgeClass] || '#fff';
            }

            // Update Adventure Bar (if visible)
            const advDesc = document.getElementById('btn-adv-desc');
            if (advDesc) advDesc.innerText = `Continuar: Nivell ${Math.min(lvl,25)}/25`;

            const advBar = document.getElementById('adv-bar');
            if (advBar) {
                const pctAdv = Math.max(0, ((lvl - 1) / 25) * 100);
                advBar.style.width = `${pctAdv}%`;
            }

            const rKey = currentUser.leagueRank || 'div5';
            const tier = leagueData[rKey];

            const leagueIcon = document.getElementById('league-btn-icon');
            if (leagueIcon) leagueIcon.innerText = tier.icon;

            const leagueText = document.getElementById('btn-league-text');
            if (leagueText) leagueText.innerText = tier.name;

            const leagueOrder = ['div5', 'div4', 'div3', 'div2', 'div1'];
            const currentLeagueIdx = leagueOrder.indexOf(rKey);

            leagueOrder.forEach((r, idx) => {
                const el = document.getElementById(`seg-${r}`);
                if (el) {
                    el.className = 'league-dot';
                    // Active current and all inferior leagues
                    if (idx <= currentLeagueIdx) {
                        el.classList.add('active');
                    }
                }
            });

            // Update Coins UI
            const coinsEl = document.getElementById('display-coins');
            if (coinsEl) {
                coinsEl.textContent = currentUser.coins.toLocaleString('ca-ES');
                coinsEl.closest('button').setAttribute('aria-label', 'Botiga, ' + coinsEl.textContent + ' monedes');
            }
        }

        // --- SHOP FUNCTIONS ---

        function renderShop() {
            const container = document.getElementById('shop-container');
            const coinsDisplay = document.getElementById('shop-coins-display');
            coinsDisplay.innerText = currentUser.coins;

            container.innerHTML = '';

            Object.values(DECKS).forEach(deck => {
                const isOwned = currentUser.inventory.decks.includes(deck.id);
                const isEquipped = currentUser.inventory.activeDeck === deck.id;
                let statusClass = isOwned ? 'owned' : 'locked';
                if (isEquipped) statusClass += ' equipped';

                let btnHtml = '';
                if (isEquipped) {
                    btnHtml = `<button class="item-action btn-equipped" onclick="event.stopPropagation()">EQUIPADA</button>`;
                } else if (isOwned) {
                    btnHtml = `<button class="item-action btn-equip" onclick="event.stopPropagation(); equipDeck('${deck.id}')">EQUIPAR</button>`;
                } else {
                    btnHtml = `<button class="item-action btn-buy" onclick="event.stopPropagation(); buyDeck('${deck.id}')">${deck.price} 💰</button>`;
                }

                const el = document.createElement('div');
                el.className = `shop-item ${statusClass}`;
                el.onclick = () => openDeckDetails(deck.id);
                el.style.cursor = 'pointer';
                const iconHtml = deck.iconImg ? `<img src="${cardArt(deck.iconImg)}" alt="${deck.name}" onerror="this.onerror=null; this.style.display='none'; this.parentElement.innerHTML='${deck.icon}';">` : deck.icon;
                el.innerHTML = `
                <div class="item-icon">${iconHtml}</div>
                <div class="item-name">${deck.name}</div>
                <div class="item-desc">${deck.desc}</div>
                ${btnHtml}
            `;
                container.appendChild(el);
            });
        }

        const mcDeckPowers = {
            animals: ['Baralla inicial', 'La baralla clàssica de Memory Colibrí. No té cap poder especial.'],
            movies: ['Curació', 'En Supervivència, recuperes una vida cada quatre encerts consecutius.'],
            univers: ['Vitalitat', 'Comences amb una vida extra en mode Supervivència.'],
            monuments: ['Escut', 'El primer error no et fa perdre cap vida.'],
            retro: ['Temps', 'Tens un 15% més de temps en Contrarellotge.'],
            terror: ['Visió', 'Veus totes les cartes durant un segon a l’inici.']
        };

        function closeDeckDetails() {
            soundManager.play('ui');
            document.getElementById('deck-details-modal').style.display = 'none';
            const details = document.querySelector('#tab-botiga.active #mc-shop-preview .mc-details');
            if (details) details.focus({preventScroll:true});
        }

        function openDeckDetails(deckId) {
            if (!Object.hasOwn(DECKS, deckId)) return;
            soundManager.play('ui');
            const deck = DECKS[deckId], assets = DECK_ASSETS[deckId];
            const owned = currentUser.inventory.decks.includes(deckId);
            const equipped = currentUser.inventory.activeDeck === deckId;
            const gift = !owned && currentUser.starterProgress && currentUser.completedGames === 0 && deckId === 'movies';
            const missing = Math.max(0, deck.price - currentUser.coins);
            const fmt = n => n.toLocaleString('ca-ES');
            const [power, explanation] = mcDeckPowers[deckId];
            const action = equipped ? 'Equipada ✓' : owned ? 'Equipa la baralla' : gift ? 'Premi de la primera partida' : missing ? 'Falten ' + fmt(missing) + ' monedes' : 'Compra · ' + fmt(deck.price) + ' monedes';
            const state = equipped ? 'En ús' : owned ? 'A la col·lecció' : gift ? 'Premi inicial' : 'Per desbloquejar';
            const samples = (deckId === 'movies' ? [0,1,4] : [0,1,2]).map(i => {
                const src=cardArt(assets.imgs[i]);
                return `<div class="mc-deck-sample"><img src="${src}" alt="Mostra de la baralla ${esc(deck.name)}"><span hidden aria-hidden="true">${assets.emojis[i]}</span></div>`;
            }).join('');
            const content = document.getElementById('dd-content');
            document.getElementById('dd-balance').textContent = '◉ ' + fmt(currentUser.coins);
            content.innerHTML = `
                <header class="mc-deck-feature mc-deck-${mcShopArt[deckId]}">
                    <div class="mc-deck-cover"><img src="mc-shop-${mcShopArt[deckId]}.webp" alt=""></div>
                    <div class="mc-deck-feature-copy"><span class="mc-deck-kicker">Baralla</span><h2 id="dd-title">${esc(deck.name)}</h2><span class="mc-deck-state">${state}</span></div>
                </header>
                <div class="mc-deck-chapter">
                    <section class="mc-deck-power"><span class="mc-deck-kicker">${deckId === 'animals' ? 'Clàssica' : 'Poder especial'}</span><h3>${power}</h3><p>${explanation}</p></section>
                    <section class="mc-deck-gallery"><h3>Una ullada a les cartes</h3><div class="mc-deck-samples">${samples}</div></section>
                </div>
                <footer class="mc-deck-actions">
                    ${gift ? '<small>Completa la primera partida i serà teva. No cal gastar monedes.</small>' : ''}
                    <button class="mc-cta green" type="button" ${equipped || gift || (!owned && missing) ? 'disabled' : ''}>${action}</button>
                </footer>`;
            for (const img of content.querySelectorAll('.mc-deck-sample img')) img.addEventListener('error', () => { img.hidden = true; img.nextElementSibling.hidden = false }, {once:true});
            content.querySelector('.mc-deck-actions button').onclick = () => {
                if (owned) equipDeck(deckId); else buyDeck(deckId);
                closeDeckDetails();
            };
            const modal = document.getElementById('deck-details-modal');
            modal.style.display = 'flex';
            modal.querySelector('.mc-deck-back').focus({preventScroll:true});
        }

        function buyDeck(deckId) {
            const deck = DECKS[deckId];
            if (!deck || currentUser.inventory.decks.includes(deckId)) return;if(currentUser.starterProgress&&currentUser.completedGames===0&&deckId==='movies')return;

            if (currentUser.coins >= deck.price) {
                // Success
                currentUser.coins -= deck.price;
                currentUser.inventory.decks.push(deckId);
                // Auto-equip on buy? Maybe not, keep it manual.
                saveUsers();
                soundManager.play('match'); // Cha-ching!
                checkAchievements({ type: 'shop_buy' }); // Big Spender achievement
                renderShop();
                renderShopTab(); // Actualitzar també el tab de la botiga
                updateProfileUI(); // Update coin header
            } else {
                // Fail
                soundManager.play('error');
                const coinsDisplay = document.getElementById('shop-coins-display');
                coinsDisplay.style.color = 'red';
                coinsDisplay.style.transform = 'scale(1.2)';
                setTimeout(() => {
                    coinsDisplay.style.color = 'inherit';
                    coinsDisplay.style.transform = 'scale(1)';
                }, 500);
            }
        }

        function equipDeck(deckId) {
            if (!currentUser.inventory.decks.includes(deckId)) return;
            currentUser.inventory.activeDeck = deckId;
            saveUsers();
            soundManager.play('ui');
            renderShop();
            renderShopTab(); // Actualitzar també el tab de la botiga
            // Optional: visual confetti or sound
        }

        function addCoins(amount) {
            currentUser.coins += amount;
            saveUsers();
            updateProfileUI();
            soundManager.play('match'); // Coin sound
            // Check millionaire achievement
            checkAchievements({ type: 'coins_update' });
        }

        // --- ACHIEVEMENTS SYSTEM ---
        function unlockAchievement(id) {
            if (!currentUser.unlockedAchievements) currentUser.unlockedAchievements = [];
            if (currentUser.unlockedAchievements.includes(id)) return false;

            currentUser.unlockedAchievements.push(id);
            const ach = ACHIEVEMENTS[id];
            if (ach) {
                // Give reward (without triggering checkAchievements again to avoid loop)
                currentUser.coins += ach.reward;
                saveUsers();
                updateProfileUI();
                soundManager.play('win');
                showAchievementPopup(ach);
            }
            saveUsers();
            return true;
        }

        function showAchievementPopup(ach) {
            const toast = document.createElement('div');
            toast.className = 'achievement-toast';
            toast.innerHTML = `<span>${ach.icon}</span> ${ach.name} desbloquedat! +${ach.reward}💰`;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 3000);
        }

        function checkAchievements(context) {
            if (!currentUser) return;
            if (!currentUser.unlockedAchievements) currentUser.unlockedAchievements = [];

            switch (context.type) {
                case 'game_win':
                    unlockAchievement('first_win');
                    break;
                case 'combo':
                    if (context.combo >= 5) unlockAchievement('combo_master');
                    break;
                case 'timer_win':
                    if (context.remainingTime > 20) unlockAchievement('flash');
                    break;
                case 'survival_win':
                    if (context.livesLost === 0) unlockAchievement('immortal');
                    break;
                case 'hard_win':
                    unlockAchievement('elephant');
                    break;
                case 'league_promote':
                    if (context.newRank === 'div1') unlockAchievement('champion');
                    break;
                case 'shop_buy':
                    unlockAchievement('big_spender');
                    break;
                case 'coins_update':
                    if (currentUser.coins >= 1000) unlockAchievement('millionaire');
                    break;
            }
        }

        function renderAchievementsTab() {
            const container=document.getElementById('ranking-list-tab');
            if(!container||!currentUser)return;
            const achievements=Object.values(ACHIEVEMENTS);
            const unlocked=achievements.filter(a=>currentUser.unlockedAchievements?.includes(a.id)).length;
            document.getElementById('mc-challenge-count').textContent=unlocked+' de '+achievements.length+' aconseguits';
            document.getElementById('mc-challenge-bar').style.width=(unlocked/Math.max(1,achievements.length)*100)+'%';
            const meter=document.getElementById('mc-challenge-progressbar');meter.setAttribute('aria-valuemax',String(achievements.length));meter.setAttribute('aria-valuenow',String(unlocked));
            container.innerHTML='<div class="mc-reward-grid">'+achievements.map(ach=>{
                const isUnlocked=currentUser.unlockedAchievements?.includes(ach.id);
                return '<article class="achievement-item mc-reward-tile '+(isUnlocked?'achievement-unlocked':'achievement-locked')+'"><img class="achievement-icon" src="mc-v96-'+ach.id+'.webp" alt=""><div class="achievement-info"><div class="achievement-name">'+esc(ach.name)+'</div><div class="achievement-desc">'+esc(ach.desc)+'.</div>'+(isUnlocked?'<div class="achievement-reward">✓ Aconseguit</div>':'')+'</div>'+(isUnlocked?'':'<span class="mc-reward-coin" aria-label="Premi: '+ach.reward+' monedes"><i aria-hidden="true">◉</i>'+ach.reward+'</span>')+'</article>';
            }).join('')+'</div>';
            container.scrollTop=0;requestAnimationFrame(()=>{document.getElementById('tab-records').scrollTop=0;mcUpdateRewardMore()});
        }

        // --- WINDOW ONLOAD ---
        window.onload = () => {
            loadUsers();
            preloadImages();
            renderNewUserAvatars();

            document.addEventListener('mousemove', e => { if (gameState.specialMode === 'flashlight') { const rect = document.getElementById('flashlight-overlay').getBoundingClientRect(); document.getElementById('flashlight-overlay').style.setProperty('--x', (e.clientX - rect.left) + 'px'); document.getElementById('flashlight-overlay').style.setProperty('--y', (e.clientY - rect.top) + 'px'); } });
            document.addEventListener('touchmove', e => { if (gameState.specialMode === 'flashlight') { const rect = document.getElementById('flashlight-overlay').getBoundingClientRect(); document.getElementById('flashlight-overlay').style.setProperty('--x', (e.touches[0].clientX - rect.left) + 'px'); document.getElementById('flashlight-overlay').style.setProperty('--y', (e.touches[0].clientY - rect.top) + 'px'); } });

            // GLOBAL INTERACTION UNLOCK

            soundManager.startMusic();
        };

        const leagueData = {
            'div5': {
                name: '5a Divisió', icon: '🪵', size: 'small', mem: 3, forget: 0.6, mistake: 0.3,
                rivals: [
                    { n: 'Rata', a: '🐀', rank: 'rank-bronze' },
                    { n: 'Serp', a: '🐍', rank: 'rank-bronze' },
                    { n: 'Aranya', a: '🕷️', rank: 'rank-bronze' },
                    { n: 'Mosquit', a: '🦟', rank: 'rank-bronze' },
                    { n: 'Porc', a: '🐗', rank: 'rank-bronze' } // Dropped from Div 4
                ]
            },
            'div4': {
                name: '4a Divisió', icon: '🥉', size: 'medium', mem: 5, forget: 0.4, mistake: 0.2,
                rivals: [
                    { n: 'Fantasma', a: '👻', rank: 'rank-silver' }, // Dropped from Div 3
                    { n: 'Mòmia', a: '🧟', rank: 'rank-silver' }, // Dropped from Div 3
                    { n: 'Àliga', a: '🦅', rank: 'rank-bronze' },
                    { n: 'Escorpí', a: '🦂', rank: 'rank-bronze' },
                    { n: 'Ratpenat', a: '🦇', rank: 'rank-bronze' } // Promoted from Div 5
                ]
            },
            'div3': {
                name: '3a Divisió', icon: '🥈', size: 'medium', mem: 8, forget: 0.3, mistake: 0.15,
                rivals: [
                    { n: 'Kraken', a: '🐙', rank: 'rank-gold' }, // Dropped from Div 2
                    { n: 'Ogre', a: '👹', rank: 'rank-silver' },
                    { n: 'Tengu', a: '👺', rank: 'rank-silver' },
                    { n: 'Llop', a: '🐺', rank: 'rank-bronze' }, // Rising from Div 4
                    { n: 'Tauró', a: '🦈', rank: 'rank-bronze' } // Rising from Div 4
                ]
            },
            'div2': {
                name: '2a Divisió', icon: '🥇', size: 'large', mem: 11, forget: 0.2, mistake: 0.1,
                rivals: [
                    { n: 'Poseidó', a: '🌊', rank: 'rank-platinum' }, // Relegated from Div 1
                    { n: 'Cronos', a: '⏳', rank: 'rank-platinum' }, // Relegated from Div 1
                    { n: 'Rex', a: '🦖', rank: 'rank-gold' },
                    { n: 'Drac', a: '🐲', rank: 'rank-gold' },
                    { n: 'Alien', a: '👾', rank: 'rank-silver' } // Rising Star from Div 3
                ]
            },
            'div1': {
                name: '1a Divisió', icon: '🏆', size: 'large', mem: 14, forget: 0.1, mistake: 0.08,
                rivals: [
                    { n: 'Zeus', a: '⚡', rank: 'rank-platinum' },
                    { n: 'Atenea', a: '🛡️', rank: 'rank-platinum' },
                    { n: 'Hades', a: '🔥', rank: 'rank-platinum' },
                    { n: 'Godzilla', a: '🦕', rank: 'rank-gold' }, // Promoted from Div 2
                    { n: 'Kong', a: '🦍', rank: 'rank-gold' } // Promoted from Div 2
                ]
            }
        };

        function cardArt(path){return window.MEMORY_CARD_ART?.[path]||path} function preloadImages() { imageList.forEach(src => { const img = new Image(); img.src = cardArt(src); imageCache.push(img); }); }

        // Old duplicate functions removed - using the ones defined earlier in the file

        function toggleMusicFromHud() {
            const enabled = soundManager.toggleSfxState();
            updateSettingsUI();
            soundManager.play('ui');
        }

        function updateSettingsUI(){const hud=document.getElementById('hud-music-toggle');if(hud){hud.textContent=soundManager.sfxEnabled?'🔊':'🔇';hud.setAttribute('aria-pressed',String(soundManager.sfxEnabled));}}
        // --- BUTTONS LOGIC ---
        function openGameSetup(type) {
            soundManager.play('ui');
            pendingSetupType = type;
            document.getElementById('bottom-nav').style.display = 'flex';

            if (type === 'local') {
                // Show tournament selector for 1vs1 local
                document.getElementById('tournament-selector-modal').style.display = 'flex';setDuelChoice(mcDuelChoice);
            } else {
                // Show size selector for quick play
                const titleEl = document.getElementById('setup-title');
                titleEl.innerText = "PARTIDA RÀPIDA";
                titleEl.style.color = "var(--warning)";setQuickChoice(mcQuickChoice);setQuickSize(quickSize);
                document.getElementById('setup-modal').style.display = 'flex';
            }
        }

        function closeSetupModal() { soundManager.play('ui'); document.getElementById('setup-modal').style.display = 'none'; document.getElementById('bottom-nav').style.display = 'flex'; }

        function selectGameSize(size) {
            closeSetupModal();
            if (pendingSetupType === 'local') openP2Setup(size);
            else openQuickRules(size);
        }

        function openP2Setup(size) {
            pendingGameConfig = {
                type: 'local',
                mode: 'local',
                subMode: 'classic',
                size: size,
                title: "1 vs 1 Local",
                desc: "Desafia a un amic!",
                extraText: "Rival",
                extraVal: "👤 Jugador 2"
            };
            renderP2AvatarList();
            renderP2SavedUsers();
            document.getElementById('p2-setup-modal').style.display = 'flex';
        }

        function renderP2AvatarList() {
            const container = document.getElementById('p2-avatar-list');
            if (container) {
                container.innerHTML = avatars.map(av => `<div class="avatar-option ${av === p2TempAvatarSelection ? 'selected' : ''}" onclick="p2TempAvatarSelection='${av}'; renderP2AvatarList()">${av}</div>`).join('');
            }
        }

        function guestProfile(){return {...normalizeUser({name:currentUser.name==='Convidat'?'Jugador 2':'Convidat',avatar:'👤'}),isGuest:true}}
        function renderP2SavedUsers(){
            const cont=document.getElementById('p2-saved-users');cont.replaceChildren();
            const availableUsers=savedUsers.filter(u=>u!==currentUser&&u.name!==currentUser.name);
            if(!tempPlayer2||tempPlayer2===currentUser||(!tempPlayer2.isGuest&&!availableUsers.includes(tempPlayer2)))tempPlayer2=availableUsers[0]||guestProfile();
            function card(u,isGuest){const btn=document.createElement('button');btn.type='button';btn.className='p2-user-card'+((isGuest?tempPlayer2.isGuest:u===tempPlayer2)?' selected':'');btn.setAttribute('aria-pressed',String(isGuest?!!tempPlayer2.isGuest:u===tempPlayer2));btn.onclick=()=>{tempPlayer2=isGuest?guestProfile():u;renderP2SavedUsers()};const rankInfo=getUserRankInfo(u);btn.innerHTML='<div class="p2-user-avatar'+(isGuest?' mc-guest-art':'')+'">'+(isGuest?'<img src="mc-nav-play.webp" alt="">':esc(u.avatar))+'</div><div class="mc-player-info"><div class="p2-user-name">'+esc(u.name)+'</div><small>'+ (isGuest?'Juga sense crear un perfil':esc(rankInfo.name))+'</small></div><i class="mc-player-check" aria-hidden="true">'+((isGuest?tempPlayer2.isGuest:u===tempPlayer2)?'✓':'')+'</i>';return btn}
            cont.append(card(guestProfile(),true));for(const u of availableUsers)cont.append(card(u,false));
            document.getElementById('p2-confirm').disabled=false;
        }

        function getUserRankInfo(user) {
            const advLevel = user.advLevel || 1;
            const leagueDiv = user.leagueRank || 'div5';
            const divNum = parseInt(leagueDiv.replace('div', ''));

            if (advLevel >= 20 && divNum <= 2) return { name: 'PLATÍ', bg: 'linear-gradient(135deg, #00d2ff, #3a7bd5)' };
            if (advLevel >= 12 && divNum <= 3) return { name: 'OR', bg: 'linear-gradient(135deg, #f1c40f, #f39c12)' };
            if (advLevel >= 6 && divNum <= 4) return { name: 'PLATA', bg: 'linear-gradient(135deg, #bdc3c7, #95a5a6)' };
            return { name: 'BRONZE', bg: 'linear-gradient(135deg, #cd7f32, #a05a2c)' };
        }

        function selectP2User(i) {
            tempPlayer2 = savedUsers[i];
            renderP2SavedUsers();
        }

        function confirmP2Setup() {
            soundManager.play('ui');

            // Check if a valid P2 is selected
            if (!tempPlayer2 || tempPlayer2.name === currentUser.name) tempPlayer2=guestProfile();

            document.getElementById('p2-setup-modal').style.display = 'none';

            // If tournament is active, start tournament round
            if (tournamentState.active) {
                startTournamentRound();
            } else {
                initGame(pendingGameConfig);
            }
        }

        // Variable to track if we came from P2 setup
        let returnToP2Setup = false;

        function openUserModalFromP2Setup() {
            soundManager.play('ui');
            returnToP2Setup = true;
            document.getElementById('p2-setup-modal').style.display = 'none';
            openUserModal();
        }

        // --- TOURNAMENT SYSTEM FUNCTIONS ---
        function selectTournamentMode(mode) {
            soundManager.play('ui');
            document.getElementById('tournament-selector-modal').style.display = 'none';

            // Initialize tournament state
            tournamentState = {
                active: true,
                mode: mode,
                winsP1: 0,
                winsP2: 0,
                currentRound: 1
            };

            // Open P2 setup (no size needed, it comes from tournament config)
            renderP2AvatarList();
            renderP2SavedUsers();
            document.getElementById('p2-setup-modal').style.display = 'flex';
        }

        function startTournamentRound() {
            const roundConfig = TOURNAMENT_CONFIGS[tournamentState.mode][tournamentState.currentRound - 1];

            // Build game config from tournament round
            const cfg = {
                type: 'local',
                mode: 'local',
                subMode: 'classic',
                size: roundConfig.size,
                title: `Ronda ${tournamentState.currentRound}: ${roundConfig.name}`,
                desc: roundConfig.desc,
                extraText: null,
                extraVal: null,
                // Apply modifiers
                special: roundConfig.modifiers.flashlight ? 'flashlight' : null,
                items: {}
            };

            // Handle crazy cup modifiers
            if (roundConfig.modifiers.bombs) {
                cfg.items.tournamentBombs = roundConfig.modifiers.bombs;
            }
            if (roundConfig.modifiers.shuffle) {
                cfg.items.tournamentShuffle = true;
            }
            if (roundConfig.modifiers.peekAtStart) {
                cfg.items.peekAtStart = true;
            }

            pendingGameConfig = cfg;
            initGame(cfg);
        }

        function startNextTournamentRound() {
            soundManager.play('ui');
            document.getElementById('round-intermission-modal').style.display = 'none';
            startTournamentRound();
        }

        function endTournamentRound(winnerIsP1) {
            if (winnerIsP1) {
                tournamentState.winsP1++;
            } else {
                tournamentState.winsP2++;
            }

            const p1Wins = tournamentState.winsP1;
            const p2Wins = tournamentState.winsP2;

            // Check if tournament is over (someone has 3 wins)
            if (p1Wins >= 3 || p2Wins >= 3) {
                showTournamentChampion(p1Wins >= 3);
            } else {
                // Show intermission and prepare next round
                tournamentState.currentRound++;
                showRoundIntermission(winnerIsP1);
            }
        }

        function showRoundIntermission(winnerWasP1) {
            mcRoundTrail('mc-tournament-trail',5,tournamentState.currentRound-1);
            const winnerName = winnerWasP1 ? currentUser.name : gameState.rival.name;
            const prevRound = tournamentState.currentRound - 1;
            const nextRoundConfig = TOURNAMENT_CONFIGS[tournamentState.mode][tournamentState.currentRound - 1];

            document.getElementById('intermission-round-num').innerText = prevRound;
            document.getElementById('intermission-winner-text').innerHTML = `Guanyador: ${esc(winnerName)} 🎉`;
            document.getElementById('intermission-p1-wins').innerText = tournamentState.winsP1;
            document.getElementById('intermission-p2-wins').innerText = tournamentState.winsP2;

            document.getElementById('next-round-name').innerText = `RONDA ${tournamentState.currentRound}: ${nextRoundConfig.name}`;
            document.getElementById('next-round-desc').innerText = nextRoundConfig.desc;

            document.getElementById('round-intermission-modal').style.display = 'flex';
        }

        function showTournamentChampion(p1Won) {
            const winner = p1Won ? currentUser : gameState.rival;
            const cupName = tournamentState.mode === 'classic' ? 'COPA CLÀSSICA' : 'COPA BOJA';
            const badgeClass = tournamentState.mode === 'classic' ? 'badge-classic' : 'badge-crazy';

            document.getElementById('champion-cup-badge').innerText = cupName;
            document.getElementById('champion-cup-badge').className = 'tournament-type-badge ' + badgeClass;
            document.getElementById('champion-avatar').innerText = winner.avatar;
            document.getElementById('champion-name').innerText = winner.name;
            document.getElementById('champion-result').innerText = `Resultat: ${tournamentState.winsP1} - ${tournamentState.winsP2}`;

            document.getElementById('tournament-champion-modal').style.display = 'flex';
            startConfetti();
            startFireworks();
            soundManager.play('win');
        }

        function closeTournamentChampion() {
            soundManager.play('ui');
            document.getElementById('tournament-champion-modal').style.display = 'none';
            stopConfetti();
            resetTournament();
            resetToMenu();
        }

        function resetTournament() {
            tournamentState = {
                active: false,
                mode: null,
                winsP1: 0,
                winsP2: 0,
                currentRound: 1
            };
        }

        // A single illustrated trail (724 x 2172), from the river to the summit.
        // Each stop is positioned directly on the painted golden path.
        const advTrailX = [360,376,302,332,425,368,246,192,269,413,617,571,335,111,178,520,325,403,258,280,555,369,405,485,520];
        let advResize=null,advScrollFrame=0,advViewportLevel=1,advSize='',advCelebrationTimers=[],advPendingWin=null,advOpenTimer=0;
        const advReducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('mc-no-motion');
        const advMapY = level => (2080-(level-1)*1900/24)/2172;
        const advCurrentLevel = () => Math.min(adventurePath.length,Math.max(1,currentUser.advLevel||1));
        function updateAdventureViewport(){
            const grid=document.getElementById('adventure-grid'),map=grid.querySelector('.mc-trail-map');
            if(!map||!grid.clientHeight)return;
            // Keep the level closest to the centre when resizing the viewport.
            const centre=grid.scrollTop+grid.clientHeight/2;
            let best=1;
            for(let i=2;i<=adventurePath.length;i++){
                if(Math.abs(advMapY(i)*map.offsetHeight-centre)<Math.abs(advMapY(best)*map.offsetHeight-centre))best=i;
            }
            advViewportLevel=best;

        }
        function focusAdventureLevel(level,smooth=false){
            const grid=document.getElementById('adventure-grid'),map=grid.querySelector('.mc-trail-map');
            if(!map||!grid.clientHeight)return;
            // Deliberately move only the map: the navigation and play button stay still.
            grid.scrollTo({top:advMapY(level)*map.offsetHeight-grid.clientHeight/2,behavior:smooth&&!advReducedMotion()?'smooth':'auto'});
            if(!smooth)updateAdventureViewport();
        }
        function focusAdventureCurrent(){soundManager.play('ui');focusAdventureLevel(advCurrentLevel(),true)}
        function positionAdventureStops(){
            const grid=document.getElementById('adventure-grid'),modal=document.getElementById('adventure-roadmap-modal');
            if(!grid||!modal.getClientRects().length)return;
            const nav=document.getElementById('bottom-nav'),header=document.getElementById('main-header');
            modal.style.setProperty('--adv-nav',nav.getBoundingClientRect().height+'px');
            modal.style.setProperty('--adv-header',Math.max(0,header.getBoundingClientRect().bottom)+'px');
            if(!grid.clientWidth||!grid.clientHeight)return;
            const size=grid.clientWidth+'x'+grid.clientHeight;
            if(size!==advSize){
                advSize=size;focusAdventureLevel(advViewportLevel);
            }
        }
        function renderAdventureTrail(displayLevel=currentUser.advLevel||1){
            const grid=document.getElementById('adventure-grid'),curr=displayLevel;
            const map=document.createElement('div');map.className='mc-trail-map';
            for(let i=1;i<=adventurePath.length;i++){
                const state=i<curr?'completed':i===curr?'current':'locked';
                const b=document.createElement('button');b.type='button';b.className='level-node '+state+(i===adventurePath.length?' final':'');
                b.setAttribute('aria-label','Nivell '+i+(i<curr?', completat':i===curr?', disponible':', bloquejat'));
                b.dataset.level=String(i);
                if(i===curr)b.setAttribute('aria-current','step');
                b.style.setProperty('--px',(advTrailX[i-1]/724*100)+'%');
                b.style.setProperty('--py',(advMapY(i)*100)+'%');
                b.innerHTML='<span>'+i+'</span><small aria-hidden="true">'+(i<curr?'★★★':i===curr?'★':'🔒')+'</small>';
                b.onclick=()=>consultLevel(i);map.appendChild(b);

            }
            grid.replaceChildren(map);
        }
        function openAdventureRoadmap(celebration=null){
            soundManager.play('ui');
            const modal=document.getElementById('adventure-roadmap-modal'),grid=document.getElementById('adventure-grid'),btn=document.getElementById('adventure-continue-btn');
            document.getElementById('bottom-nav').style.display='flex';
            const curr=currentUser.advLevel||1;
            const showCelebration=celebration&&celebration.next===curr&&celebration.level===curr-1;
            cancelAdventureCelebration();
            document.getElementById('adv-map-title').textContent='Camí fins al cim';
            document.getElementById('mc-adventure-level').textContent=Math.min(adventurePath.length,Math.max(0,curr-1))+' de '+adventurePath.length+' nivells superats';
            advViewportLevel=showCelebration?celebration.level:advCurrentLevel();advSize='';
            modal.style.display='flex';
            btn.hidden=curr>adventurePath.length;
            btn.textContent=btn.hidden?'':'▶ Juga ara · Nivell '+curr;
            document.getElementById('adv-complete').hidden=!btn.hidden;
            renderAdventureTrail(showCelebration?celebration.level:curr);positionAdventureStops();
            if(showCelebration)animateAdventureUnlock(celebration);
            if(!advResize){
                grid.addEventListener('scroll',()=>{if(!advScrollFrame)advScrollFrame=requestAnimationFrame(()=>{advScrollFrame=0;updateAdventureViewport()})},{passive:true});
                if('ResizeObserver' in window){advResize=new ResizeObserver(positionAdventureStops);[grid,document.getElementById('bottom-nav'),document.getElementById('main-header')].forEach(e=>advResize.observe(e))}
                else{window.addEventListener('resize',positionAdventureStops);advResize=true}
            }
        }

        function consultLevel(n) {
            const cfg=adventureConfig(n);
            if(cfg)showBriefing(cfg);
        }

        function continueFromRoadmap() { soundManager.play('ui'); document.getElementById('adventure-roadmap-modal').style.display = 'none'; document.getElementById('bottom-nav').style.display = 'flex'; prepAdventure(); }
        function cancelAdventureCelebration(){
            clearTimeout(advOpenTimer);advOpenTimer=0;advPendingWin=null;
            advCelebrationTimers.forEach(clearTimeout);advCelebrationTimers=[];
            const modal=document.getElementById('adventure-roadmap-modal'),btn=document.getElementById('adventure-continue-btn');
            if(modal){modal.classList.remove('mc-trail-celebrating');modal.querySelectorAll('.level-node').forEach(n=>n.disabled=false);modal.querySelectorAll('.mc-unlock-path,.mc-node-burst').forEach(n=>n.remove());}
            if(btn)btn.disabled=false;
        }
        function nextAdventureLevel(){
            const celebration=advPendingWin;resetToMenu();switchTab('jugar');openAdventureRoadmap(celebration);
        }
        function animateAdventureUnlock({level,next,coins}){
            const modal=document.getElementById('adventure-roadmap-modal'),map=modal.querySelector('.mc-trail-map'),btn=document.getElementById('adventure-continue-btn'),title=document.getElementById('adv-map-title'),progress=document.getElementById('mc-adventure-level'),complete=document.getElementById('adv-complete');
            const earned=map.querySelector('[data-level="'+level+'"]'),target=map.querySelector('[data-level="'+next+'"]');
            if(!earned)return;
            const total=adventurePath.length,reduced=advReducedMotion(),visible=()=>modal.style.display==='flex'&&map.isConnected;
            const later=(fn,ms)=>advCelebrationTimers.push(setTimeout(()=>{if(visible())fn();},ms));
            const state=(node,kind,stars)=>{if(!node)return;node.classList.remove('locked','current','completed');node.classList.add(kind);node.querySelector('small').textContent=stars;node.removeAttribute('aria-current');const label=kind==='completed'?', completat':', disponible';node.setAttribute('aria-label','Nivell '+node.dataset.level+label);if(kind==='current')node.setAttribute('aria-current','step')};
            const finish=()=>{state(earned,'completed','★★★');state(target,'current','★');progress.textContent=level+' de '+total+' nivells superats';title.textContent=target?'Nivell '+next+' desbloquejat!':'Cim conquerit!';modal.classList.remove('mc-trail-celebrating');map.querySelectorAll('.level-node').forEach(n=>n.disabled=false);btn.disabled=false;btn.textContent=target?'▶ Juga ara · Nivell '+next:'';if(!target)complete.hidden=false;};
            title.textContent='Nivell '+level+' superat!';
            progress.textContent='+'+coins+' monedes · '+level+' de '+total+' nivells';
            focusAdventureLevel(level,false);
            if(reduced){finish();focusAdventureLevel(Math.min(next,total),false);return;}
            modal.classList.add('mc-trail-celebrating');map.querySelectorAll('.level-node').forEach(n=>n.disabled=true);btn.disabled=true;btn.textContent='Desbloquejant el camí…';if(!target)complete.hidden=true;
            const burst=document.createElement('span');burst.className='mc-node-burst';burst.setAttribute('aria-hidden','true');for(let i=0;i<8;i++){const star=document.createElement('i');star.textContent='✦';star.style.setProperty('--angle',(i*45)+'deg');burst.appendChild(star)}earned.appendChild(burst);
            earned.classList.add('mc-node-earned');state(earned,'completed','★★★');
            if(target){
                const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
                svg.setAttribute('viewBox','0 0 724 2172');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');svg.classList.add('mc-unlock-path');
                const x1=advTrailX[level-1],x2=advTrailX[next-1],y1=advMapY(level)*2172,y2=advMapY(next)*2172;
                path.setAttribute('d','M '+x1+' '+y1+' Q '+x1+' '+y2+' '+x2+' '+y2);path.setAttribute('pathLength','100');svg.appendChild(path);map.prepend(svg);
                later(()=>focusAdventureLevel(next,true),640);
                later(()=>{state(target,'current','★');target.classList.add('mc-node-opened');title.textContent='Nivell '+next+' desbloquejat!';},1120);
            }
            later(()=>{finish();earned.classList.remove('mc-node-earned');burst.remove();map.querySelector('.mc-unlock-path')?.remove();target?.classList.remove('mc-node-opened');},2050);
        }
        function prepAdventure() {
            const cfg=adventureConfig(currentUser.advLevel||1);
            if(!cfg){resetToMenu();openAdventureRoadmap();return;}
            showBriefing(cfg);
        }
        function openLeagueTable() { soundManager.play('ui'); cameFromGame = false; document.getElementById('bottom-nav').style.display = 'flex'; const myRank = currentUser.leagueRank || 'div5'; viewLeagueTab(myRank); document.getElementById('league-table-modal').style.display = 'flex'; }
        function closeLeagueModal() { soundManager.play('ui'); document.getElementById('league-table-modal').style.display = 'none'; document.getElementById('bottom-nav').style.display = 'flex'; if (cameFromGame) { resetToMenu(); cameFromGame = false; } }
        function viewLeagueTab(rank) {
            soundManager.play('ui');
            if (!leagueData[rank]) { rank = 'div5'; if (currentUser) { currentUser.leagueRank = 'div5'; saveUsers(); } }
            mcRoundTrail('mc-league-days',5,currentUser.matchesPlayed||0); currentLeagueView = rank; const tier = leagueData[rank];
            ['div5', 'div4', 'div3', 'div2', 'div1'].forEach(r => { const btn = document.getElementById(`tab-${r}`); btn.setAttribute('aria-pressed',String(r === rank)); btn.className = (r === rank) ? 'league-nav-btn active' : 'league-nav-btn'; });
            document.getElementById('league-table-title').innerText = tier.name;
            const rivals = tier.rivals; let standings = [];
            if (rank === (currentUser.leagueRank || 'div5')) {
                document.getElementById('league-msg').innerText = `Lliga virtual · Jornada ${Math.min(5,(currentUser.matchesPlayed || 0) + 1)} de 5`;
                document.getElementById('league-action-area').style.display = 'block';
                const seasonDone=(currentUser.matchesPlayed||0)>=5;
                document.querySelector('#league-action-area .mc-cta').textContent=seasonDone?'Veure resultat de temporada':'Juga la partida';
                if(seasonDone)document.getElementById('league-msg').textContent='Temporada completada · 5 de 5 jornades';

                standings.push({ n: currentUser.name, a: currentUser.avatar, p: currentUser.leaguePoints || 0, pj: currentUser.matchesPlayed || 0, isUser: true });
                if (!currentUser.leagueRivalsData) initLeagueSeason();
                currentUser.leagueRivalsData.forEach(r => {
                    standings.push({ n: r.name, a: r.avatar, p: r.p, pj: currentUser.matchesPlayed || 0, rank: r.rank });
                });
            } else {
                const day=Math.max(0,Math.min(5,currentUser.matchesPlayed||0));
                document.getElementById('league-msg').innerText = 'Altres divisions · simulació · '+day+'/5 jornades';
                document.getElementById('league-action-area').style.display = 'none';
                const simulated=mcOtherDivisionPoints(rank,day);
                rivals.forEach((r,i)=>standings.push({n:r.n,a:r.a,p:simulated[i],pj:day,rank:r.rank}));
                standings.push({n:"Líder",a:"👑",p:simulated[5],pj:day});
            }
            standings.sort((a, b) => b.p - a.p);
            const tbody = document.getElementById('league-tbody'); tbody.innerHTML = '';
            standings.forEach((s, i) => {
                const row = document.createElement('tr'); if (s.isUser) row.className = 'player-row';
                if (i < 2 && rank !== 'div1') row.classList.add('row-promo');
                if (i >= 4 && rank !== 'div5') row.classList.add('row-relegate');

                const rankClass = s.isUser ? getUserRank(currentUser) : (s.rank || getRivalRank(rank));
                const avatarHTML = `<span class="mc-league-avatar ${rankClass}" aria-hidden="true">${esc(s.a)}</span>`;

                row.innerHTML = `<td>${i + 1}</td><td class="mc-league-player-cell"><button type="button" class="mc-league-player" aria-label="Fitxa de ${esc(s.n)}">${avatarHTML}<span>${esc(s.n)}</span><i aria-hidden="true">›</i></button></td><td>${s.p}</td><td>${s.pj}</td>`;

                // Add click event for details
                row.style.cursor = 'pointer';
                row.onclick = () => openRivalProfile(s.n, s.a, rankClass, rank);

                tbody.appendChild(row);
            });
        }

        function openRivalProfile(name, avatar, rankClass, divRank) {
            soundManager.play('ui');
            document.getElementById('rival-detail-name').innerText = name;
            const rankBadge = document.getElementById('rival-detail-rank');
            rankBadge.innerText = getRankName(rankClass);
            rankBadge.className = 'rank-badge-display ' + getRankBadgeClass(rankClass);

            const avEl = document.getElementById('rival-detail-avatar');
            avEl.innerText = avatar;
            avEl.className = rankClass;
            // Reset inline styles that might be overwritten by class but keep layout
            avEl.style.fontSize = '4.5rem';
            avEl.style.margin = '15px auto';
            avEl.style.width = '100px';
            avEl.style.height = '100px';
            avEl.style.display = 'flex';
            avEl.style.alignItems = 'center';
            avEl.style.justifyContent = 'center';
            avEl.style.borderRadius = '50%';
            avEl.style.borderWidth = '5px';
            avEl.style.borderStyle = 'solid';

            // Generate "Fake" Stats based on rank
            let memTxt = "Normal"; let spdTxt = "Normal";
            if (rankClass === 'rank-bronze') { memTxt = "Bàsica"; spdTxt = "Lenta"; }
            if (rankClass === 'rank-silver') { memTxt = "Normal"; spdTxt = "Normal"; }
            if (rankClass === 'rank-gold') { memTxt = "Avançada"; spdTxt = "Ràpida"; }
            if (rankClass === 'rank-platinum') { memTxt = "Fotogràfica"; spdTxt = "Instantània"; }

            document.getElementById('rival-stat-mem').innerText = memTxt;
            document.getElementById('rival-stat-spd').innerText = spdTxt;
            document.getElementById('rival-stat-div').innerText = leagueData[divRank] ? leagueData[divRank].name : 'Desconeguda';

            document.getElementById('rival-modal').style.display = 'flex';
        }
        function playLeagueMatch() { document.getElementById('league-table-modal').style.display = 'none'; prepLeague(); }
        function prepLeague() {
            soundManager.play('ui');
            const rKey = currentUser.leagueRank || 'div5'; const tier = leagueData[rKey]; let matchIdx = currentUser.matchesPlayed || 0;
            if(matchIdx>=5){resolveSeason();return}if(!currentUser.leagueRivalsData){initLeagueSeason();matchIdx=0}
            const rival = tier.rivals[matchIdx];
            showBriefing({ type: 'league', mode: 'vs', subMode: 'classic', size: tier.size, title: `Partit ${matchIdx + 1}/5`, desc: `Vs ${rival.n}`, aiStats: { mem: tier.mem, forget: tier.forget, mistake: tier.mistake }, extraText: "Rival", extraVal: `${rival.a} ${rival.n}`, rivalData: { name: rival.n, avatar: rival.a, rank: rival.rank } });
        }

        // A 6-player round robin: the current player's actual opponent and
        // two other matches, once each per matchday. Existing season data is retained.
        function mcLeaguePairings(day){
            return [ [ (day+1)%5,(day+4)%5 ], [ (day+2)%5,(day+3)%5 ] ];
        }
        function mcVirtualMatch(a,b,roll){
            if(roll<.22)return [1,1];
            const strength=i=>i===5?5.5:5-i;
            const chance=Math.max(.18,Math.min(.82,.5+(strength(a)-strength(b))*.08));
            return (roll-.22)/.78<chance?[3,0]:[0,3];
        }
        function mcStableRoll(key){
            let h=2166136261;
            for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619)}
            // Mix bits before producing a deterministic fractional draw.
            h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;
            return (h>>>0)/4294967296;
        }
        function mcOtherDivisionPoints(rank,days){
            const points=[0,0,0,0,0,0];
            for(let day=0;day<days;day++)for(const [a,b] of [[5,day],...mcLeaguePairings(day)]){
                const [pa,pb]=mcVirtualMatch(a,b,mcStableRoll(rank+'|'+day+'|'+a+'|'+b));
                points[a]+=pa;points[b]+=pb;
            }
            return points;
        }
        function simulateLeagueDay(userPts){
            const rivals=currentUser.leagueRivalsData;
            if(!Array.isArray(rivals)||rivals.length!==5)return;
            const day=Math.max(0,Math.min(4,(currentUser.matchesPlayed||1)-1));
            const add=(i,p)=>{rivals[i].p=Math.min(15,Math.max(0,(rivals[i].p||0)+p))};
            add(day,userPts===3?0:userPts===1?1:3);
            for(const [a,b] of mcLeaguePairings(day)){
                const [pa,pb]=mcVirtualMatch(a,b,Math.random());add(a,pa);add(b,pb);
            }
        }
        let quickSize='medium';let mcQuickChoice='classic',mcDuelChoice='classic';
function setQuickChoice(m){mcQuickChoice=m;document.getElementById('setup-modal').dataset.quickMode=m;document.querySelectorAll('[data-quick]').forEach(x=>{x.classList.toggle('selected',x.dataset.quick===m);x.setAttribute('aria-pressed',String(x.dataset.quick===m))});updateQuickDetail()}
function setQuickSize(size){quickSize=size;document.querySelectorAll('[data-size]').forEach(x=>{x.classList.toggle('selected',x.dataset.size===size);x.setAttribute('aria-pressed',String(x.dataset.size===size))});updateQuickDetail()}
function updateQuickDetail(){const el=document.getElementById('mc-quick-detail');if(el)el.textContent=mcQuickChoice==='time'?({small:60,medium:100,large:150}[quickSize]+' segons · Troba totes les parelles'):mcQuickChoice==='survival'?({small:8,medium:12,large:18}[quickSize]+' vides · Cada error en resta una'):'Sense pressió · Troba totes les parelles'}
function startQuickSelection(){closeSetupModal();chooseQuickMode(mcQuickChoice);startGameFromBriefing()}
function setDuelChoice(m){mcDuelChoice=m;document.querySelectorAll('[data-duel]').forEach(x=>{x.classList.toggle('selected',x.dataset.duel===m);x.setAttribute('aria-pressed',String(x.dataset.duel===m))});document.getElementById('mc-duel-detail').textContent=m==='classic'?'Millor de 5 rondes · Dificultat progressiva':'Millor de 5 rondes · Foscor, bombes i caos'}
        function openQuickRules(size){quickSize=size;document.getElementById('quick-rules-modal').style.display='flex'}
        function chooseQuickMode(m){document.getElementById('quick-rules-modal').style.display='none';const seconds={small:60,medium:100,large:150}[quickSize],lives={small:8,medium:12,large:18}[quickSize];showBriefing({type:'quick',mode:'solo',subMode:m,size:quickSize,title:'Partida ràpida · '+({classic:'Clàssica',time:'Contrarellotge',survival:'Supervivència'}[m]),desc:m==='classic'?'Sense pressió.':m==='time'?'Troba les parelles abans que s’acabi el temps.':'Cada error costa una vida.',extraText:m==='time'?'Temps':m==='survival'?'Vides':null,extraVal:m==='time'?seconds:m==='survival'?lives:0})}
        function prepQuick(size) { showBriefing({ type: 'quick', mode: 'solo', subMode: 'classic', size: size, title: "Partida Ràpida", desc: "Mode Clàssic sense pressió." }); }

        function prepLocalVs(size) {
            showBriefing({
                type: 'local',
                mode: 'local', // Use 'local' to distinguish from 'vs' (CPU)
                subMode: 'classic',
                size: size,
                title: "1 vs 1 Local",
                desc: "Desafia a un amic!",
                extraText: "Rival",
                extraVal: "👤 Jugador 2"
            });
        }

        function showBriefing(cfg) {const hero=document.getElementById("mc-briefing-art");if(hero)hero.src=cfg.type==="league"?"mem-league-arena.webp":cfg.type==="adventure"?"mc-home-adventure.webp":cfg.mode==="local"?"mc-duel-hero.webp":"mc-home-quick.webp";
            soundManager.play('ui'); pendingGameConfig = cfg;
            document.getElementById('briefing-title').innerText = cfg.title;
            document.getElementById('briefing-subtitle').innerText = cfg.desc;
            const hazardNote=document.getElementById('briefing-adventure-tip');
            hazardNote.hidden=cfg.type!=='adventure'||!cfg.tips;
            hazardNote.textContent=cfg.type==='adventure'?(cfg.tips||''):'';
            const hazardRow=document.getElementById('briefing-adventure-hazards');
            hazardRow.hidden=cfg.type!=='adventure'||(!cfg.bombs&&!cfg.hourglasses);
            document.getElementById('briefing-adventure-hazard-count').textContent=cfg.type==='adventure'?[cfg.bombs?cfg.bombs+' bombes':'',cfg.hourglasses?cfg.hourglasses+' rellotges':''].filter(Boolean).join(' · '):'';
            const sizeMap = { small: 'Petit (3x4)', medium: 'Mitjà (4x5)', large: 'Gran (5x6)' };
            document.getElementById('briefing-size').innerText = sizeMap[cfg.size];

            let goal = "Trobar parelles";
            if (cfg.mode === 'vs') goal = "Guanyar al rival";
            else if (cfg.mode === 'local') goal = "Guanyar a l'amic";
            else if (cfg.subMode === 'time') goal = "Acabar abans del temps";
            else if (cfg.subMode === 'survival') goal = "No perdre totes les vides";
            document.getElementById('mc-briefing-mode').textContent=cfg.type==='adventure'?(cfg.mode==='vs'?'Duel':cfg.subMode==='time'?'Contrarellotge':'Supervivència'):goal;
            document.getElementById('briefing-goal').innerText = cfg.type==='adventure'?(cfg.mode==='vs'?'Més parelles que el rival':'Troba '+cfg.pairs+' parelles'):goal;

            let diff = "Normal";
            if (cfg.type === 'adventure') diff = ['Inicial','Aprenent','Explorador','Avançat','Expert'][Math.floor((cfg.levelNum-1)/5)];
            else if (cfg.type === 'league') diff = "Lliga Pro";
            else if (cfg.mode === 'local') diff = "PvP";
            else if (cfg.size === 'small') diff = "Fàcil";
            else if (cfg.size === 'large') diff = "Difícil";
            document.getElementById('briefing-diff').innerText = diff;

            if (cfg.extraText) { document.getElementById('briefing-extra-row').style.display = 'flex'; document.getElementById('briefing-extra').innerText = cfg.extraText; } else { document.getElementById('briefing-extra-row').style.display = 'none'; }

            const startBtn = document.querySelector('#briefing-modal .btn-action');
            if (cfg.locked) {
                startBtn.innerText = "BLOQUEJAT";
                startBtn.style.background = "#95a5a6";
                startBtn.onclick = null;
                startBtn.style.opacity = "0.7";
                startBtn.style.cursor = "not-allowed";
            } else {
                startBtn.innerText = "COMENÇAR";
                startBtn.style.background = "var(--secondary)";
                startBtn.style.opacity = "1";
                startBtn.style.cursor = "pointer";
                startBtn.onclick = () => {
                    // Update current adventure level ONLY if playing the current one
                    // Though initGame doesn't advance the level, gameOver win does.
                    // We need to ensure that if we play an OLD level, it doesn't advance the global level incorrectly.
                    // Actually, gameOver just increments currentUser.advLevel.
                    // We should modify gameOver to only increment if playing the CURRENT level.
                    gameState.adventureLevelNum = cfg.levelNum;
                    startGameFromBriefing();
                };
            }

            document.getElementById('briefing-modal').style.display = 'flex';
        }
        function closeBriefing() { soundManager.play('ui'); document.getElementById('briefing-modal').style.display = 'none'; }
        function startGameFromBriefing() { closeBriefing(); initGame(pendingGameConfig); }

        function initGame(cfg) {
            mcLastQuickConfig=cfg.type==='quick'?JSON.parse(JSON.stringify(cfg)):null; document.getElementById('mc-game-title').textContent=cfg.title||'Memory Colibrí';
            cancelAdventureCelebration();clearBombEffects();
            memEnd(false);memoryToken=memTelemetry('start','memory',cfg.mode==='local'?'local':'solo');
            soundManager.play('start');
            stopConfetti(); clearAllTimeouts();
            // Hide all potential menus/modals
            document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none');
            gameState.active = true; gameState.paused = false;gameState.locked=false;gameState.adventureLevelNum=cfg.levelNum||null; gameState.type = cfg.type; gameState.mode = cfg.mode; gameState.subMode = cfg.subMode; gameState.boardSize = cfg.size;
            gameState.matches = 0; gameState.attempts=0;gameState.errors={p1:0,p2:0,cpu:0};gameState.playSeconds=0;gameState.flipped = []; gameState.locked = false; gameState.score = 0; gameState.cpuScore = 0; gameState.combo = 1; gameState.maxCombo = 1; gameState.livesLost = 0; gameState.turn = 'p1'; gameState.aiMemory = []; gameState.seconds = 0; gameState.lives = 0;
            gameState.specialMode = cfg.special || null; gameState.activeItems = cfg.items || {}; gameState.bombExploded = {}; gameState.hourglassUsed = {}; gameState.shuffleTriggered = false;gameState.shuffleDone=false;
            if(cfg.type==='adventure'&&gameState.specialMode==='flashlight'){const light=document.getElementById('flashlight-overlay');light.style.removeProperty('--x');light.style.removeProperty('--y');}
            if (gameState.specialMode === 'flashlight') document.getElementById('flashlight-overlay').style.display = 'block'; else document.getElementById('flashlight-overlay').style.display = 'none';
            if (cfg.mode === 'solo') { if (cfg.subMode === 'time') gameState.seconds = cfg.extraVal; if (cfg.subMode === 'survival') gameState.lives = cfg.extraVal; }
            if (cfg.mode === 'vs') { gameState.rival = cfg.rivalData || { name: 'CPU', avatar: '🤖' }; gameState.aiStats = cfg.aiStats || { mem: 5, forget: 0.3, mistake: 0.1 }; }
            if (cfg.mode === 'local') { gameState.rival = tempPlayer2 || { name: 'Jugador 2', avatar: '👤' }; }

            // PHASE 4: PASSIVE POWERS
            const activeDeckId = (currentUser && currentUser.inventory && currentUser.inventory.activeDeck) ? currentUser.inventory.activeDeck : 'animals';
            gameState.activeDeck = activeDeckId;
            gameState.shield = false; // Reset shield

            if (gameState.mode === 'solo') {
                // GOURMET: +1 Life in Survival
                if (activeDeckId === 'univers' && gameState.subMode === 'survival') {
                    gameState.lives += 1;
                    showFloatingText(document.body, "🌌 Poder Univers: +1 Vida", true);
                }
                // RETRO: +15% Time in Time Attack
                if (activeDeckId === 'retro' && gameState.subMode === 'time') {
                    const bonus = Math.ceil(gameState.seconds * 0.15);
                    gameState.seconds += bonus;
                    showFloatingText(document.body, `🕹️ Poder Retro: +${bonus}s`, true);
                }
                // MONUMENTS: initial Shield (one free miss)
                if (activeDeckId === 'monuments') {
                    gameState.shield = true;
                    showFloatingText(document.body, "🗿 Poder Monuments: Escut Activat", true);
                }
            }

            const settings = config.sizes[cfg.size];
            let specialSets = gameState.activeItems.specialSets || 0;
            gameState.totalPairs = settings.pairs - specialSets;
            document.getElementById('start-screen').style.display = 'none'; document.getElementById('main-header').style.display = 'none'; document.getElementById('bottom-nav').style.display = 'none'; document.getElementById('game-interface').style.display = 'flex';
            generateBoard(settings); updateHUD();requestAnimationFrame(fitBoard);
            updateSettingsUI(); // Sync HUD music button

            // --- PEEK AT START MODIFIER ---
            if (gameState.activeItems.peekAtStart) {
                gameState.locked = true;
                setGameTimeout(() => {
                    gameState.cards.forEach(c => c.el.classList.add('flipped'));
                    setGameTimeout(() => {
                        gameState.cards.forEach(c => c.el.classList.remove('flipped'));
                        gameState.locked = false;
                        soundManager.play('ui');
                    }, 1500);
                }, 500);
            }

            // Timer només comença quan el jugador gira la primera carta (per modes de temps)
            if (gameState.timer) clearInterval(gameState.timer);
            gameState.timerStarted = false;
            // Per modes que NO són de temps, el timer comença immediatament
            if (!(gameState.mode === 'solo' && gameState.subMode === 'time')) {
                gameState.timerStarted = true;
                gameState.timer = setInterval(gameLoop, 1000);
            }
        }

        function gameLoop() { if (!gameState.active || gameState.paused) return; gameState.playSeconds=(gameState.playSeconds||0)+1; if (gameState.mode === 'solo' && gameState.subMode === 'time') { gameState.seconds=Math.max(0,gameState.seconds-1); if (gameState.seconds <= 0 && gameState.matches < gameState.totalPairs) gameOver('time'); } else { gameState.seconds++; } updateHUD(); }

        function updateHUD() {
            const pair=document.getElementById('mem-pairs');if(pair)pair.textContent=gameState.matches+'/'+gameState.totalPairs;
            const m = Math.floor(Math.abs(gameState.seconds) / 60).toString().padStart(2, '0'); const s = (Math.abs(gameState.seconds) % 60).toString().padStart(2, '0');
            const timerEl = document.getElementById('hud-timer');
            // Hide timer in survival mode and 1v1 local since time is not relevant
            if ((gameState.mode === 'solo' && gameState.subMode === 'survival') || gameState.mode === 'local') {
                timerEl.style.display = 'none';
            } else {
                timerEl.style.display = 'block';
                timerEl.innerText = (gameState.subMode === 'time') ? `⏱️ ${m}:${s}` : `⏳ ${m}:${s}`;
            }
            const info = document.getElementById('stats-info'); const lives = document.getElementById('stats-lives'); const combo = document.getElementById('stats-combo'); const leagueBadge = document.getElementById('stats-league-badge');
            const playerHud = document.getElementById('player-status-hud');
            const scoreDisplay = document.getElementById('hud-score');
            const statsBar = document.querySelector('.stats-bar');

            // Hide Stats Bar in League (cleaner UI)
            if (gameState.type === 'league') {
                statsBar.style.display = 'none';
            } else {
                statsBar.style.display = 'flex';
            }

            info.style.display = 'none'; lives.style.display = 'none'; combo.style.display = 'none'; leagueBadge.style.display = 'none';
            playerHud.style.display = 'none';
            scoreDisplay.style.display = 'block';

            if (gameState.mode === 'solo') {
                scoreDisplay.innerText = `${gameState.score} pts`; combo.style.display = 'flex'; combo.innerText = `🔥 x${gameState.combo}`; info.style.display = 'flex'; info.innerText = (gameState.type === 'adventure') ? `Nivell ${gameState.adventureLevelNum}` : 'Ràpida'; info.style.color = (gameState.type === 'adventure') ? '#7bed9f' : '#eee'; if (gameState.subMode === 'survival') { lives.style.display = 'flex'; lives.innerText = `❤️ ${gameState.lives}`; }
            } else {
                // VS or LOCAL
                scoreDisplay.style.display = 'none';
                playerHud.style.display = 'flex';

                // Update Player 1
                const p1Av = document.getElementById('p1-avatar-hud');
                p1Av.innerText = currentUser.avatar;
                p1Av.className = 'player-card-avatar ' + getUserRank(currentUser);
                document.getElementById('p1-name-hud').innerText = currentUser.name;
                document.getElementById('p1-score-hud').innerText = gameState.score;

                // Update Player 2
                const p2Av = document.getElementById('p2-avatar-hud');
                p2Av.innerText = gameState.rival.avatar;

                let p2Rank = 'rank-bronze';
                if (gameState.mode === 'local') {
                    p2Rank = getUserRank(tempPlayer2);
                } else {
                    if (gameState.type === 'league') p2Rank = gameState.rival.rank || getRivalRank(currentUser.leagueRank || 'div5');
                    else if (gameState.type === 'adventure') {
                        const lvl = gameState.adventureLevelNum || 1;
                        if (lvl >= 25) p2Rank = 'rank-platinum';
                        else if (lvl >= 15) p2Rank = 'rank-gold';
                        else if (lvl >= 5) p2Rank = 'rank-silver';
                    }
                }
                p2Av.className = 'player-card-avatar ' + p2Rank;

                document.getElementById('p2-name-hud').innerText = gameState.rival.name;
                document.getElementById('p2-score-hud').innerText = gameState.cpuScore;

                // Active Class & Close to Win
                const card1 = document.getElementById('card-p1');
                const card2 = document.getElementById('card-p2');

                if (gameState.turn === 'p1') {
                    card1.classList.add('active');
                    card2.classList.remove('active');
                } else {
                    card1.classList.remove('active');
                    card2.classList.add('active');
                }

                // Close to Win pulses (when 1 pair away from winning more than half)
                const pairsToWin = Math.floor(gameState.totalPairs / 2)+1;
                const p1Close = gameState.score >= pairsToWin - 1 && gameState.score < pairsToWin;
                const p2Close = gameState.cpuScore >= pairsToWin - 1 && gameState.cpuScore < pairsToWin;

                card1.classList.toggle('close-to-win', p1Close);
                card2.classList.toggle('close-to-win', p2Close);
                for(const [card,active] of [[card1,gameState.turn==='p1'],[card2,gameState.turn!=='p1']]){card.querySelector('.turn-badge').textContent=active?'TORN':'';card.setAttribute('aria-current',active?'true':'false')}

                // Show Last Match badge
                const lastMatchEl = document.getElementById('last-match-badge');
                if (lastMatchEl) {
                    lastMatchEl.style.display = 'none';
                }

                if (gameState.mode === 'local') {
                    // Show tournament indicator if active
                    if (tournamentState.active) {
                        info.style.display = 'flex';
                        const p1Dots = `<span class="win-dot ${tournamentState.winsP1 >= 1 ? 'won' : ''}"></span><span class="win-dot ${tournamentState.winsP1 >= 2 ? 'won' : ''}"></span>`;
                        const p2Dots = `<span class="win-dot ${tournamentState.winsP2 >= 1 ? 'won p2' : ''}"></span><span class="win-dot ${tournamentState.winsP2 >= 2 ? 'won p2' : ''}"></span>`;
                        info.innerHTML = `R${tournamentState.currentRound} [${p1Dots}] vs [${p2Dots}]`;
                        info.style.color = '#fff';
                    } else {
                        info.style.display = 'none';
                    }
                } else {
                    info.style.display = 'none';
                    if (gameState.type === 'league') { const rKey = currentUser.leagueRank || 'div5'; leagueBadge.style.display = 'flex'; leagueBadge.innerHTML = leagueData[rKey].icon; }
                }
            }
            updateTurnRibbon();
            // The empty stats strip formerly used space during ordinary duels.
            if (gameState.mode !== 'solo' && info.style.display === 'none' && lives.style.display === 'none' &&
                combo.style.display === 'none' && leagueBadge.style.display === 'none') statsBar.style.display = 'none';
            document.getElementById('progress-bar').style.width = `${(gameState.matches / gameState.totalPairs) * 100}%`;
        }

        function generateBoard(settings) {
            const board = document.getElementById('game-board'); board.innerHTML = ''; board.className = `game-board ${settings.cols === 5 ? 'large-board' : ''}`; board.style.gridTemplateColumns = `repeat(${settings.cols}, 1fr)`;

            // PHASE 3: GET ASSETS BASED ON ACTIVE DECK
            const activeDeckId = (currentUser && currentUser.inventory && currentUser.inventory.activeDeck) ? currentUser.inventory.activeDeck : 'animals';
            // Fallback to 'animals' if the deck id doesn't exist in DECK_ASSETS yet
            const deckData = (typeof DECK_ASSETS !== 'undefined' && DECK_ASSETS[activeDeckId]) ? DECK_ASSETS[activeDeckId] : {
                imgs: imageList,
                back: '#ff4757',
                emojis: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🦆', '🦅', '🦉', '🦇']
            };

            // Set dynamic Card Back Color
            document.documentElement.style.setProperty('--card-back', deckData.back);

            const allImages = [...deckData.imgs]; // Copy
            // Random shuffle entire pool first
            shuffleArray(allImages);

            const gameImages = [];
            // Select N pairs
            const totalNormalPairs = settings.pairs - (gameState.activeItems.specialSets || 0);
            for (let i = 0; i < totalNormalPairs; i++) {
                if (i < allImages.length) gameImages.push(allImages[i]);
                else gameImages.push(allImages[i % allImages.length]); // Wrap if not enough images
            }

            // Create cards (2 of each)
            let deck = [];
            gameImages.forEach((img, index) => {
                // Determine emoji for this image in case of error
                const originalIndex = deckData.imgs.indexOf(img);
                const emoji = (originalIndex >= 0 && originalIndex < deckData.emojis.length) ? deckData.emojis[originalIndex] : '❓';

                deck.push({ id: index, img: img, type: 'normal', matchId: index, emoji: emoji });
                deck.push({ id: index, img: img, type: 'normal', matchId: index, emoji: emoji });
            });

            // Add Special Cards
            if (gameState.activeItems.specialSets) {
                for (let i = 0; i < gameState.activeItems.specialSets; i++) {
                    const spId = 100 + i;
                    if (i % 2 === 0) { deck.push({ id: spId, type: 'bomb', img: 'mem-special-bomba.svg', uniqueId: `b${i}`, emoji: '💣' }); deck.push({ id: spId, type: 'bomb', img: 'mem-special-bomba.svg', uniqueId: `b${i}`, emoji: '💣' }); }
                    else { deck.push({ id: spId, type: 'hourglass', img: 'mem-special-rellotge.svg', uniqueId: `h${i}`, emoji: '⏳' }); deck.push({ id: spId, type: 'hourglass', img: 'mem-special-rellotge.svg', uniqueId: `h${i}`, emoji: '⏳' }); }
                }
            }

            // Tournament bombs (Crazy Cup Camp Minat)
            if (gameState.activeItems.tournamentBombs) {
                for (let i = 0; i < gameState.activeItems.tournamentBombs; i++) {
                    const bId = 200 + i;
                    deck.push({ id: bId, type: 'tournamentBomb', img: 'mem-special-bomba.svg', uniqueId: `tb${i}`, emoji: '💣' });
                }
            }

            shuffleArray(deck, settings.cols);
            gameState.cards = deck; gameState.totalPairs = totalNormalPairs;

            deck.forEach((card, index) => {
                card.boardIdx = index; // Store unique board position
                const el = document.createElement('div'); el.className = 'card'; el.dataset.index = index; el.onclick = () => cardClick(index);el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','Carta '+(index+1));el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();cardClick(index);return}const cols=Number(board.dataset.columns)||settings.cols,d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[e.key];if(d===undefined)return;for(let j=index+d;j>=0&&j<gameState.cards.length;j+=d){if(Math.abs(d)===1&&Math.floor(j/cols)!==Math.floor(index/cols))break;if(!gameState.cards[j].matched){e.preventDefault();gameState.cards[j].el.focus({preventScroll:true});break}}};

                // Simple path logic (Phase 3 requirement: fallback to emoji if fail)
                let src = cardArt(card.img);

                el.innerHTML = `
                        <div class="card-inner">
                            <div class="card-face card-front">
                                <img id="img_${card.id}_${index}" src="${src}" onerror="handleImageError(this, '${card.emoji}')" alt="">
                            </div>
                            <div class="card-face card-back"></div>
                        </div>`;
                gameState.cards[index].el = el; board.appendChild(el);

                // Add property to object just in case we need it
                gameState.cards[index].content = card.img;
            });
            setGameTimeout(() => { document.querySelectorAll('.card').forEach(c => c.classList.add('visible')); }, 100);

            // PHASE 4 HOOK: Terror Power (Reveal on start)
            if (activeDeckId === 'terror' && !gameState.activeItems.peekAtStart) {
                gameState.locked=true; // Reveal all for 1s
                setGameTimeout(() => {
                    document.querySelectorAll('.card').forEach(c => c.classList.add('flipped'));
                    setGameTimeout(() => {
                        if (gameState.active) {
                            document.querySelectorAll('.card').forEach(c => c.classList.remove('flipped'));gameState.locked=false;
                        }
                    }, 1000);
                }, 500);
            }
        }

        function cardClick(idx) {
            // Block clicks if locked, paused, matched, or flipped
            if (!gameState.active || !gameState.cards[idx] || gameState.locked || gameState.paused || gameState.cards[idx].matched || gameState.cards[idx].el.classList.contains('flipped') || gameState.flipped.length >= 2) return;

            // Block CPU input only (Local vs allows clicks for both turns)
            if (gameState.mode === 'vs' && gameState.turn === 'cpu') return;

            // Iniciar el timer quan es gira la primera carta (per modes de temps)
            if (!gameState.timerStarted && gameState.mode === 'solo' && gameState.subMode === 'time') {
                gameState.timerStarted = true;
                gameState.timer = setInterval(gameLoop, 1000);
            }

            const c = gameState.cards[idx];
            if(gameState.type==='adventure'&&gameState.specialMode==='flashlight'){
                const light=document.getElementById('flashlight-overlay'),r=light.getBoundingClientRect(),card=c.el.getBoundingClientRect();
                light.style.setProperty('--x',(card.left+card.width/2-r.left)+'px');
                light.style.setProperty('--y',(card.top+card.height/2-r.top)+'px');
            }
            if (c.type === 'bomb' || c.type === 'hourglass') { handleSpecialCard(c); return; }
            if (c.type === 'tournamentBomb') { handleTournamentBomb(c); return; }

            soundManager.play('flip');
            // Pass current turn (p1 or p2/cpu)
            flipCard(idx, gameState.turn);
        }

        // Tournament bomb handling for Crazy Cup Camp Minat
        function handleTournamentBomb(c) {
            gameState.locked=true;gameState.flipped.forEach(x=>{x.el.classList.remove('flipped');x.el.setAttribute('aria-label','Carta '+(x.boardIdx+1))});gameState.flipped=[];
            soundManager.play('bomb_boom');
            triggerExplosion(true);bombBurst(c,'−1 punt');

            // Mark card as exploded
            c.matched = true;
            c.el.classList.add('matched');c.el.setAttribute('aria-disabled','true');c.el.setAttribute('aria-label','Bomba resolta');c.el.tabIndex=-1;
            c.el.style.opacity = '0.5';

            // Deduct score from current player
            if (gameState.turn === 'p1') {
                gameState.score = Math.max(0, gameState.score - 1);
                showFloatingText(document.body, `💣 ${currentUser.name} -1 punt!`, true);
            } else {
                gameState.cpuScore = Math.max(0, gameState.cpuScore - 1);
                showFloatingText(document.body, `💣 ${gameState.rival.name} -1 punt!`, true);
            }

            // Switch turn
            updateHUD();
            setGameTimeout(() => {
                gameState.turn = (gameState.turn === 'p1') ? 'p2' : 'p1';gameState.locked=false;
                updateHUD();
            }, 500);
        }

        function handleSpecialCard(c) {
            if(c.type==='bomb'&&gameState.mode==='solo'&&gameState.subMode==='time'){handleTimeBomb(c);return;}
            gameState.locked=true;
            const popup = document.getElementById('special-card-popup'); const popupContent = document.getElementById('popup-card-content'); const popupText = document.getElementById('popup-text');
            popupText.className = 'popup-text'; let imgSrc = ""; let textMsg = ""; let emojiBackup = ""; let imgId = `img_${c.id}_${c.boardIdx}`; let playSound = "";
            if (c.type === 'bomb') {
                if (gameState.bombExploded[c.uniqueId]) { imgSrc = "mem-special-bombra_exp.svg"; emojiBackup = "💥"; textMsg = "JA HA EXPLOTAT"; popupText.classList.add('text-neutral'); playSound = "error"; }
                else {
                    if (!c.visited) { c.visited = true; imgSrc = "mem-special-bomba.svg"; emojiBackup = "💣"; textMsg = ""; playSound = "bomb_warn"; }
                    else { gameState.bombExploded[c.uniqueId] = true; imgSrc = "mem-special-bombra_exp.svg"; emojiBackup = "💥"; textMsg = gameState.subMode === 'time' ? "BOOM! -10s" : "BOOM! -1 VIDA"; popupText.classList.add('text-danger'); playSound = "bomb_boom"; triggerExplosion(false);bombBurst(c,"−1 vida"); }
                }
            } else if (c.type === 'hourglass') {
                if (gameState.hourglassUsed[c.uniqueId]) { imgSrc = "mem-special-rellotge_buit.svg"; emojiBackup = "⌛"; textMsg = ""; playSound = "error"; }
                else { gameState.hourglassUsed[c.uniqueId] = true; imgSrc = "mem-special-rellotge.svg"; emojiBackup = "⏳"; textMsg = "+10s EXTRA!"; popupText.classList.add('text-success'); playSound = "time_bonus"; if (gameState.subMode === 'time') {gameState.seconds += 10;updateHUD();} else if (gameState.subMode === 'survival') { gameState.lives++; updateHUD(); } }
            }
            soundManager.play(playSound); if (!textMsg) popupText.innerText = ""; else popupText.innerText = textMsg;
            popupContent.innerHTML = ''; const imgEl = document.createElement('img'); imgEl.src = imgSrc; imgEl.onerror = function () { this.style.display = 'none'; const div = document.createElement('div'); div.className = 'emoji'; div.textContent = emojiBackup; popupContent.appendChild(div); }; popupContent.appendChild(imgEl);
            popup.style.display = 'flex';
            setGameTimeout(() => {
                popup.style.display = 'none';gameState.locked=false;
                if (c.type === 'bomb' && gameState.bombExploded[c.uniqueId]) { const gridImg = document.getElementById(imgId); if (gridImg) { gridImg.src = "mem-special-bombra_exp.svg"; gridImg.onerror = () => handleImageError(gridImg, '💥'); } }
                else if (c.type === 'hourglass' && gameState.hourglassUsed[c.uniqueId]) { const gridImg = document.getElementById(imgId); if (gridImg) { gridImg.src = "mem-special-rellotge_buit.svg"; gridImg.onerror = () => handleImageError(gridImg, '⌛'); } }
            }, 1200);
        }

        function clearBombEffects(){
            document.querySelectorAll('.mc-bomb-visual').forEach(e=>e.remove());
            document.querySelectorAll('.mc-bomb-hit,.mc-timer-loss').forEach(e=>e.classList.remove('mc-bomb-hit','mc-timer-loss'));
        }
        function bombBurst(c,loss){
            clearBombEffects();
            const r=c.el.getBoundingClientRect(),box=document.createElement('div'),centerX=r.left+r.width/2,centerY=r.top+r.height/2;
            box.className='mc-bomb-visual';box.style.left=Math.max(48,Math.min(innerWidth-48,centerX))+'px';box.style.top=Math.max(55,Math.min(innerHeight-48,centerY))+'px';box.setAttribute('role','status');box.setAttribute('aria-live','polite');
            const art=document.createElement('img');art.src='mem-special-bombra_exp.svg';art.alt='';art.className='mc-bomb-art';box.appendChild(art);
            for(let i=0;i<(advReducedMotion()?0:4);i++){const puff=document.createElement('i');puff.className='mc-bomb-smoke';puff.setAttribute('aria-hidden','true');puff.style.setProperty('--dx',((i-1.5)*22)+'px');puff.style.setProperty('--dy',(-30-i%2*13)+'px');box.appendChild(puff);}
            const label=document.createElement('b');label.className='mc-bomb-loss';label.textContent=loss;box.appendChild(label);
            for(let i=0;i<(advReducedMotion()?0:10);i++){const spark=document.createElement('i');spark.className='mc-bomb-spark';spark.setAttribute('aria-hidden','true');const angle=i*Math.PI/5;spark.style.setProperty('--dx',Math.round(Math.cos(angle)*(45+i%3*13))+'px');spark.style.setProperty('--dy',Math.round(Math.sin(angle)*(45+i%3*13))+'px');box.appendChild(spark);}
            document.body.appendChild(box);c.el.classList.add('mc-bomb-hit');
            const timer=document.getElementById('hud-timer');if(loss.endsWith(' s'))timer.classList.add('mc-timer-loss');
            setGameTimeout(()=>{box.remove();c.el.classList.remove('mc-bomb-hit');timer.classList.remove('mc-timer-loss');},730);
        }
        function handleTimeBomb(c){
            gameState.locked=true;
            const loss=Math.min(10,Math.max(0,gameState.seconds));
            gameState.seconds=Math.max(0,gameState.seconds-loss);
            updateHUD();soundManager.play('bomb_boom');
            bombBurst(c,'−'+loss+' s');
            // Keep the bomb live; every new deliberate tap costs time, even if a different bomb card was previously touched.
            // At zero stop the timer immediately, then finish once the brief impact is visible.
            if(gameState.seconds===0)clearInterval(gameState.timer);
            setGameTimeout(()=>{if(!gameState.active)return;if(gameState.seconds===0){gameOver('time');return;}gameState.locked=false;},740);
        }

        function addToAIMemory(card) {
            // AI stores the board index and matchId
            const existing = gameState.aiMemory.find(m => m.boardIdx === card.boardIdx);
            if (!existing) {
                gameState.aiMemory.unshift({ boardIdx: card.boardIdx, matchId: card.matchId });
            } else {
                // Update recency
                gameState.aiMemory = gameState.aiMemory.filter(m => m.boardIdx !== card.boardIdx);
                gameState.aiMemory.unshift({ boardIdx: card.boardIdx, matchId: card.matchId });
            }
        }

        function flipCard(idx, player) {
            const c = gameState.cards[idx]; c.el.classList.add('flipped'); c.el.setAttribute('aria-label','Carta '+(idx+1)+' · Figura '+(c.matchId+1));gameState.flipped.push(c);
            if (gameState.mode === 'vs') addToAIMemory(c);
            if (gameState.flipped.length === 2) { gameState.attempts=(gameState.attempts||0)+1;gameState.locked = true; if (gameState.flipped[0].matchId === gameState.flipped[1].matchId) handleSuccess(player); else handleFail(player); }
        }

        function triggerExplosion(showText = true) {
            document.body.classList.add('shake-screen'); const overlay = document.getElementById('explosion-overlay'); overlay.style.display = 'block'; if (showText) showFloatingText(document.body, "BOOM!", true);
            setTimeout(() => { document.body.classList.remove('shake-screen'); overlay.style.display = 'none'; }, 500);
            if (gameState.subMode === 'time') { gameState.seconds -= 10; if (gameState.seconds < 0) gameState.seconds = 0; } else if (gameState.subMode === 'survival') { gameState.lives -= 1;gameState.livesLost++; updateHUD(); if (gameState.lives <= 0) setGameTimeout(() => gameOver('dead'), 600); }
        }

        function handleSuccess(player) {
            soundManager.play('match'); gameState.matches++; const [c1, c2] = gameState.flipped;
            setGameTimeout(() => { c1.el.classList.add('matched'); c2.el.classList.add('matched'); }, 200); c1.matched = true; c2.matched = true;
            for(const pairCard of [c1,c2]){pairCard.el.setAttribute('aria-label','Parella trobada · Carta '+(pairCard.boardIdx+1));pairCard.el.setAttribute('aria-disabled','true');pairCard.el.tabIndex=-1}
            if (gameState.mode === 'vs') gameState.aiMemory = gameState.aiMemory.filter(m => m.boardIdx !== c1.boardIdx && m.boardIdx !== c2.boardIdx);

            // Scoring
            if (gameState.mode === 'solo') {
                const bonus = 100 * gameState.combo; gameState.score += bonus; showFloatingText(c2.el, `+${bonus}`); gameState.combo++;
                // Track max combo for achievements
                if (gameState.combo > gameState.maxCombo) gameState.maxCombo = gameState.combo;
                // Check combo achievement
                checkAchievements({ type: 'combo', combo: gameState.combo });

                // POWER: MOVIES (Healing)
                if (gameState.activeDeck === 'movies' && gameState.subMode === 'survival') {
                    // Heal 1 life every 4 combo streak
                    if (gameState.combo > 1 && gameState.combo % 4 === 1) {
                        gameState.lives++;
                        updateHUD(); // refresh without advancing clock
                        showFloatingText(document.body, "🎬 Poder Cinema: +1 Vida", true);
                        soundManager.play('level_up');
                    }
                }
            } else {
                // VS or Local
                if (player === 'p1') gameState.score++; else gameState.cpuScore++;
            }

            const r1 = c1.el.getBoundingClientRect(); const r2 = c2.el.getBoundingClientRect(); spawnSparkles(r1.left + r1.width / 2, r1.top + r1.height / 2); spawnSparkles(r2.left + r2.width / 2, r2.top + r2.height / 2);

            // Tournament Earthquake Shuffle at 50% progress
            if (gameState.activeItems.tournamentShuffle && !gameState.shuffleTriggered) {
                const progress = gameState.matches / gameState.totalPairs;
                if (progress >= 0.5) {
                    gameState.shuffleTriggered = true;
                    gameState.locked=true;setGameTimeout(() => shuffleBoardCards(), 500);
                }
            }

            updateHUD();if (gameState.matches === gameState.totalPairs) {gameState.locked=true;setGameTimeout(() => gameOver('win'), 500);} else {resetTurn(true, player);if(gameState.activeItems.tournamentShuffle&&gameState.shuffleTriggered&&!gameState.shuffleDone)gameState.locked=true;if(player==='cpu'&&gameState.mode==='vs'){gameState.locked=true;setGameTimeout(aiMove1,gameState.type==='league'?350:700);} }
        }

        // Earthquake shuffle for Crazy Cup Round 3
        function shuffleBoardCards() {
            soundManager.play('bomb_boom');
            document.body.classList.add('shake-screen');
            showFloatingText(document.body, "🔄 TERRATRÈMOL! 🔄", true);

            // Get unmatched card elements and their current positions
            const unmatchedCards = gameState.cards.filter(c => !c.matched && c.type === 'normal');
            const board = document.getElementById('game-board');

            // Collect the current DOM elements
            const cardElements = unmatchedCards.map(c => c.el);

            // Shuffle the positions
            gameState.locked=true; const shuffledCards = unmatchedCards.map(c=>({img:c.img,matchId:c.matchId,emoji:c.emoji}));
            for (let i = shuffledCards.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffledCards[i], shuffledCards[j]] = [shuffledCards[j], shuffledCards[i]];
            }

            // Animate and swap card contents
            setGameTimeout(() => {
                cardElements.forEach((el, i) => {
                    el.style.transition = 'transform 0.5s ease-in-out';
                    el.style.transform = 'scale(0.5) rotate(180deg)';
                });

                setGameTimeout(() => {
                    // Swap the internal references
                    unmatchedCards.forEach((original, i) => {
                        const newCard = shuffledCards[i];
                        const originalEl = original.el;
                        const newCardImg = originalEl.querySelector('img');
                        if (newCardImg) {
                            newCardImg.src = cardArt(newCard.img);
                        }
                        original.matchId = newCard.matchId;
                        original.img = newCard.img;original.emoji=newCard.emoji;original.content=newCard.img;
                    });

                    // Restore appearance
                    cardElements.forEach(el => {
                        el.style.transform = 'scale(1) rotate(0deg)';
                        el.classList.remove('flipped');
                    });

                    document.body.classList.remove('shake-screen');gameState.locked=false;gameState.shuffleDone=true;
                }, 500);
            }, 300);
        }

        function handleFail(player) {
            gameState.errors=gameState.errors||{p1:0,p2:0,cpu:0};gameState.errors[player]=(gameState.errors[player]||0)+1;soundManager.play('error'); const [c1, c2] = gameState.flipped; setGameTimeout(() => { c1.el.classList.add('shake'); c2.el.classList.add('shake'); }, 200);

            if (gameState.mode === 'solo') {
                // POWER: MONUMENTS (Shield)
                if (gameState.shield) {
                    gameState.shield = false; // Consume shield
                    showFloatingText(document.body, "🗿 ESCUT USAT!", true);
                    soundManager.play('match'); // Positive sound for save
                    // Do NOT reset combo, do NOT lose life
                } else {
                    gameState.combo = 1;
                    if (gameState.subMode === 'survival') {
                        gameState.lives--;
                        gameState.livesLost++; // Track for immortal achievement
                        updateHUD();
                        if (gameState.lives <= 0) { setGameTimeout(() => gameOver('dead'), 800); return; }
                    }
                }
            }
            setGameTimeout(() => { c1.el.classList.remove('flipped', 'shake'); c2.el.classList.remove('flipped', 'shake');for(const c of [c1,c2])c.el.setAttribute('aria-label','Carta '+(c.boardIdx+1)); resetTurn(false, player); }, gameState.type==='league'&&player==='cpu'?850:1000);
        }

        function resetTurn(matched, player) {
            gameState.flipped = [];

            // The ribbon is persistent and never owns the input lock.
            // After a miss, the two cards are already face down here.
            if (gameState.mode === 'vs') {
                if (!matched) {
                    gameState.turn = (player === 'p1') ? 'cpu' : 'p1';
                    gameState.locked = gameState.turn === 'cpu';
                    showTurnNotification();
                    if (gameState.turn === 'cpu') {
                        processAIMemoryDecay();
                        setGameTimeout(aiMove1, gameState.type === 'league' ? 350 : 600);
                    }
                } else {
                    gameState.locked = gameState.turn === 'cpu';
                }
                updateHUD();
            } else if (gameState.mode === 'local') {
                if (!matched) {
                    gameState.turn = (player === 'p1') ? 'p2' : 'p1';
                    gameState.locked = false;
                } else {
                    gameState.locked = false;
                }
                updateHUD();
            } else {
                // Solo mode: always unlock after turn reset
                gameState.locked = false;
            }
        }

        function updateTurnRibbon() {
            const announcer = document.getElementById('turn-announcer');
            if (gameState.mode === 'solo' || !gameState.active) {
                announcer.style.display = 'none';
                return;
            }
            const isP1 = gameState.turn === 'p1';
            const local = gameState.mode === 'local';
            const label = local ? 'Torn de' : isP1 ? 'El teu torn' : 'Torn del rival';
            const name = local ? (isP1 ? currentUser.name : gameState.rival.name)
                : isP1 ? '' : '· ' + gameState.rival.name;
            const labelEl = document.getElementById('announcer-label');
            const nameEl = document.getElementById('announcer-p-name');
            if (labelEl.textContent !== label) labelEl.textContent = label;
            if (nameEl.textContent !== name) nameEl.textContent = name;
            announcer.className = isP1 ? 'announcer-p1' : 'announcer-p2';
            announcer.style.display = 'flex';
        }

        function showTurnNotification() {
            updateTurnRibbon();
            soundManager.play('ui');
        }

        function processAIMemoryDecay() { const maxMem = gameState.aiStats.mem; if (gameState.aiMemory.length > maxMem) gameState.aiMemory = gameState.aiMemory.slice(0, maxMem); gameState.aiMemory = gameState.aiMemory.filter(m => Math.random() > gameState.aiStats.forget); }
        function aiMove1() {
            if (!gameState.active||gameState.turn!=='cpu') return;
            if (gameState.paused) { setGameTimeout(aiMove1, 200); return; }

            const memoryMap = {};
            let pairIndices = null;

            // Identify if we know two different board indices for the same matchId
            // IMPORTANT: Only consider cards that are NOT already matched
            for (const m of gameState.aiMemory) {
                const card = gameState.cards[m.boardIdx];
                if (card && card.matched) continue; // Skip already matched cards
                if (memoryMap[m.matchId] !== undefined) {
                    // Verify both cards are not matched
                    const otherCard = gameState.cards[memoryMap[m.matchId]];
                    if (otherCard && !otherCard.matched) {
                        pairIndices = [memoryMap[m.matchId], m.boardIdx];
                        break;
                    }
                }
                memoryMap[m.matchId] = m.boardIdx;
            }

            if (pairIndices && Math.random() > gameState.aiStats.mistake) {
                flipCard(pairIndices[0], 'cpu');
                gameState.aiTargetId = pairIndices[1];
            } else {
                const unknownCards = gameState.cards.filter(c => !c.matched && !gameState.aiMemory.some(m => m.boardIdx === c.boardIdx));
                const candidates = unknownCards.length > 0 ? unknownCards : gameState.cards.filter(c => !c.matched && !c.el.classList.contains('flipped'));
                if (candidates.length === 0) return;
                const pick = candidates[Math.floor(Math.random() * candidates.length)];
                soundManager.play('flip');
                flipCard(pick.boardIdx, 'cpu');
                gameState.aiTargetId = null;
            }
            setGameTimeout(aiMove2, gameState.type === 'league' ? 650 : 1000);
        }
        function aiMove2() {
            if(!gameState.active||gameState.turn!=='cpu'||!gameState.flipped.length)return;
            if (gameState.paused) { setGameTimeout(aiMove2, 200); return; }
            if (gameState.aiTargetId !== null) {
                soundManager.play('flip');
                flipCard(gameState.aiTargetId, 'cpu');
                gameState.aiTargetId = null;
                return;
            }
            const firstCard = gameState.flipped[0];
            const matchInMemory = gameState.aiMemory.find(m => m.matchId === firstCard.matchId && m.boardIdx !== firstCard.boardIdx && !gameState.cards[m.boardIdx].matched);
            soundManager.play('flip');
            if (matchInMemory && Math.random() > gameState.aiStats.mistake) {
                flipCard(matchInMemory.boardIdx, 'cpu');
            } else {
                const available = gameState.cards.filter(c => !c.matched && !c.el.classList.contains('flipped') && c.boardIdx !== firstCard.boardIdx);
                if (available.length === 0) return;
                const pick = available[Math.floor(Math.random() * available.length)];
                flipCard(pick.boardIdx, 'cpu');
            }
        }

        function gameOver(reason) {
            document.getElementById('mc-replay-quick').hidden=!mcLastQuickConfig;
            document.getElementById('mc-replay-adventure').hidden=true;
            if(!gameState.active)return;clearBombEffects();for(const id of ['special-card-popup','explosion-overlay','turn-announcer'])document.getElementById(id).style.display='none';document.body.classList.remove('shake-screen');let prize=null,quickRecord=null;if(reason!=='forfeit'){currentUser.completedGames=(currentUser.completedGames||0)+1;prize=starterPrize(currentUser);if(reason==='win'&&gameState.type==='quick'&&gameState.subMode==='classic'&&gameState.mode==='solo'){const size=gameState.boardSize,improved=recordQuickTime(currentUser,size,gameState.playSeconds||0);quickRecord={size,improved}}saveUsers()}gameState.active = false; clearInterval(gameState.timer);clearAllTimeouts();document.querySelectorAll('.floating-text').forEach(e=>e.remove());memEnd(reason!=='forfeit');const title = document.getElementById('modal-title'); const msg = document.getElementById('modal-msg'); const btnNext = document.getElementById('btn-next-level'); const btnLeague = document.getElementById('btn-league-return'); document.getElementById('modal-overlay').style.display = 'flex'; btnNext.style.display = 'none'; btnLeague.style.display = 'none'; let confetti = false;

            let coinReward = 0;
            if(reason==='win'&&gameState.type==='adventure'&&gameState.mode==='vs'&&gameState.score<=gameState.cpuScore)reason='loss';
            const playerVictory=reason==='win'&&(gameState.mode==='solo'||gameState.score>gameState.cpuScore);
            const summary=document.getElementById('mem-result-stats');summary.replaceChildren();
            if(reason!=='forfeit'){const elapsed=gameState.playSeconds||0,attempts=gameState.attempts||0;const fields=[['Parelles',gameState.matches+'/'+gameState.totalPairs],['Encerts',attempts?Math.round(gameState.matches/attempts*100)+'%':'—'],['Temps',String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0')]];if(gameState.mode!=='solo')fields[1]=['Marcador',gameState.score+' : '+gameState.cpuScore];for(const [label,value] of fields){const item=document.createElement('div'),lab=document.createElement('span'),val=document.createElement('b');lab.textContent=label;val.textContent=value;item.append(lab,val);summary.append(item)}}
            if (reason === 'win') {
                soundManager.play(playerVictory?'win':gameState.score<gameState.cpuScore?'lose':'match');

                // Calculate Reward
                if (gameState.type === 'league') coinReward = 50;
                else if (gameState.type === 'adventure') coinReward = 20;
                else coinReward = 10; // Quick / Local / Default

                addCoins(coinReward);

                if (gameState.type === 'adventure') {
                    title.innerText = "🎉 NIVELL SUPERAT!"; msg.innerHTML = `Has completat el repte.<br><br><span style="color:gold; font-weight:bold; font-size:1.2rem;">+${coinReward} MONEDES 💰</span>`;
                    // Increment level only if we were playing the current one
                    const curr = currentUser.advLevel || 1;
                    if (gameState.adventureLevelNum === curr) {
                        currentUser.advLevel = curr + 1;
                        saveUsers();
                        advPendingWin={level:curr,next:curr+1,coins:coinReward};
                    }
                    btnNext.textContent=advPendingWin?'★ Veure el desbloqueig':'🗺 Torna al mapa';btnNext.style.display = 'inline-block'; confetti = true;
                    if(advPendingWin)advOpenTimer=setTimeout(()=>{if(advPendingWin&&document.getElementById('modal-overlay').style.display==='flex'&&!gameState.active)nextAdventureLevel();},2200);
                } else if (gameState.type === 'league') {
                    let pts = 0; if (gameState.score > gameState.cpuScore) pts = 3; else if (gameState.score === gameState.cpuScore) pts = 1;
                    currentUser.matchesPlayed = (currentUser.matchesPlayed || 0) + 1;
                    currentUser.leaguePoints = (currentUser.leaguePoints || 0) + pts;
                    simulateLeagueDay(pts);
                    let outcome = pts === 3 ? "VICTÒRIA! (+3)" : (pts === 1 ? "EMPAT (+1)" : "DERROTA (+0)");
                    title.innerText = outcome;
                    if (currentUser.matchesPlayed >= 5) msg.innerHTML = "Final de temporada! Comprova els resultats.";
                    else msg.innerHTML = `Punts: ${currentUser.leaguePoints} / Jornada ${currentUser.matchesPlayed} de 5`;
                    saveUsers(); if (pts > 0) confetti = true; btnLeague.style.display = 'inline-block';
                } else if (gameState.mode === 'local') {
                    // LOCAL PVP RESULT
                    const p1Won = gameState.score > gameState.cpuScore;
                    const tie = gameState.score === gameState.cpuScore;

                    // Handle tournament mode
                    if (tournamentState.active) {
                        if(prize){const toast=document.createElement('div');toast.className='achievement-toast';toast.textContent=prize.deck?'🎁 Baralla Cinema desbloquejada!':'🎁 Premi de progrés: +'+prize.coins+' monedes';document.body.appendChild(toast);setTimeout(()=>toast.remove(),3000)}
                        // Hide the standard modal, tournament will show its own
                        document.getElementById('modal-overlay').style.display = 'none';

                        // In tie, give win to the one with fewer errors or randomly choose
                        const e1=gameState.errors?.p1||0,e2=gameState.errors?.p2||0;const winner=tie?(e1===e2?gameState.turn==='p1':e1<e2):p1Won;
                        if(winner){checkAchievements({type:'game_win'});if(gameState.boardSize==='large')checkAchievements({type:'hard_win'})}endTournamentRound(winner);
                        return;
                    }

                    // Standard local PVP (non-tournament)
                    let outcome = "";
                    if (p1Won) outcome = `Guanya ${currentUser.name}!`;
                    else if (gameState.cpuScore > gameState.score) outcome = `Guanya ${gameState.rival.name}!`;
                    else outcome = "Empat!";
                    title.innerText = outcome;
                    msg.innerHTML = `${esc(currentUser.name)}: ${gameState.score} - ${esc(gameState.rival.name)}: ${gameState.cpuScore}`;
                    confetti = true;
                } else {
                    title.innerText = "PARTIDA COMPLETADA"; msg.innerHTML = `Puntuació Final: <strong>${gameState.score}</strong>`; saveRanking(gameState.score); confetti = true;
                }
            }
            else {
                soundManager.play('lose'); title.innerText = "FI DE PARTIDA"; msg.innerText = reason === 'time' ? "Temps esgotat." : "Has perdut."; if (gameState.type === 'league' || reason === 'forfeit') { currentUser.matchesPlayed = (currentUser.matchesPlayed || 0) + 1; if(gameState.type==='league')simulateLeagueDay(0);saveUsers(); btnLeague.style.display = 'inline-block'; if (reason === 'forfeit') { title.innerText = "ABANDONAMENT"; msg.innerText = "Has perdut el partit (0 punts)."; } }
            }
            if(gameState.type==='adventure'&&reason!=='win'){
                title.innerText='Torna-ho a provar!';
                const why=reason==='time'?'S’ha esgotat el temps.':reason==='dead'?'Has gastat totes les vides.':gameState.score===gameState.cpuScore?'Heu empatat; necessites una parella més que el rival.':'El rival ha trobat més parelles.';
                msg.innerText=why+' El nivell '+gameState.adventureLevelNum+' continua disponible.';
                document.getElementById('mc-replay-adventure').hidden=false;
                btnNext.textContent='🗺 Torna al mapa';btnNext.style.display='inline-block';
            }
            const resultArt=document.querySelector('#modal-overlay .mc-scene-art');if(resultArt)resultArt.src=(confetti?'mc-record-trophy.webp':'mc-logo-home.webp');
            if (confetti&&!advReducedMotion()) { startConfetti(); startFireworks(); showVictoryBanner(reason); mcConfettiFadeStart=setTimeout(() => {mcConfettiFadeStart=null;fadeOutConfetti()},4000); }

            // Check achievements on win
            if (playerVictory) {
                checkAchievements({ type: 'game_win' });
                // Check Flash (timer win with >20s remaining)
                if (gameState.subMode === 'time' && gameState.seconds > 20) {
                    checkAchievements({ type: 'timer_win', remainingTime: gameState.seconds });
                }
                // Check Immortal (survival win without losing lives)
                if (gameState.subMode === 'survival' && gameState.livesLost === 0) {
                    checkAchievements({ type: 'survival_win', livesLost: 0 });
                }
                // Check Elephant (win on large/hard board)
                if (gameState.boardSize === 'large') {
                    checkAchievements({ type: 'hard_win' });
                }
            }
            if(reason==='forfeit'){let p=document.getElementById('mem-result-progress');p.hidden=true;p.replaceChildren()}else showResultProgress(prize,quickRecord);updateProfileUI();
        }

        function showVictoryBanner(reason) {
            const banner = document.getElementById('victory-banner');
            const subtext = document.getElementById('victory-player-name');

            if (gameState.mode === 'local') {
                if (gameState.score > gameState.cpuScore) subtext.innerText = currentUser.name.toUpperCase();
                else if (gameState.cpuScore > gameState.score) subtext.innerText = gameState.rival.name.toUpperCase();
                else subtext.innerText = "EMPAT TÈCNIC";
            } else if (gameState.type === 'league') {
                subtext.innerText = (gameState.score > gameState.cpuScore) ? "3 PUNTS MÉS!" : "MOLT BÉ!";
            } else if (gameState.type === 'adventure') {
                subtext.innerText = `NIVELL ${gameState.adventureLevelNum} SUPERAT`;
            } else {
                subtext.innerText = currentUser.name.toUpperCase();
            }

            if(advReducedMotion())return;banner.classList.add('show');
            clearTimeout(mcVictoryBannerTimer);mcVictoryBannerTimer=setTimeout(() => {
                banner.classList.remove('show');mcVictoryBannerTimer=null;
            }, 1500);
        }

        function returnToLeagueTable() { document.getElementById('modal-overlay').style.display = 'none'; resetToMenu(); cameFromGame = true; if (currentUser.matchesPlayed >= 5) resolveSeason(); else openLeagueTable(); }
        function resolveSeason() {
            const currentRank = currentUser.leagueRank || 'div5';
            let standings = [];
            standings.push({ n: currentUser.name, a: currentUser.avatar, p: currentUser.leaguePoints, isUser: true });
            if (currentUser.leagueRivalsData) {
                currentUser.leagueRivalsData.forEach(r => {
                    standings.push({ n: r.name, a: r.avatar, p: r.p, isUser: false });
                });
            }
            standings.sort((a, b) => b.p - a.p);
            const userPos = standings.findIndex(s => s.isUser);
            let action = 'stay';
            const divisions = ['div5', 'div4', 'div3', 'div2', 'div1'];
            const currentIdx = divisions.indexOf(currentRank);
            if (userPos <= 1 && currentRank !== 'div1') action = 'promote';
            if (userPos >= 4 && currentRank !== 'div5') action = 'relegate';
            let newRank = currentRank;
            let title = 'PERMANÈNCIA';
            let badgeText = "Et mantens a " + leagueData[currentRank].name;
            let badgeClass = "status-stay";
            let isGood = false;
            if (action === 'promote') {
                newRank = divisions[currentIdx + 1];
                currentUser.leagueRank = newRank;
                title = 'ASCENS!';
                badgeText = `Puja a ${leagueData[newRank].name}`;
                badgeClass = "status-up";
                isGood = true;
                soundManager.play('win');
                // Check champion achievement
                checkAchievements({ type: 'league_promote', newRank: newRank });
            } else if (action === 'relegate') {
                newRank = divisions[currentIdx - 1];
                currentUser.leagueRank = newRank;
                title = 'DESCENS';
                badgeText = `Baixa a ${leagueData[newRank].name}`;
                badgeClass = "status-down";
                soundManager.play('lose');
            }
            initLeagueSeason(); // Reset points and rivals for NEW season
            saveUsers();
            const sModal = document.getElementById('season-end-modal');
            sModal.dataset.outcome=action;
            document.getElementById('season-title').innerText = title;
            document.getElementById('season-user-position').textContent=(userPos+1)+' de '+standings.length;
            document.getElementById('season-user-points').textContent=String(standings[userPos].p);
            document.getElementById('season-icon').src=action==='promote'?'mc-record-trophy.webp':'mc-home-league.webp';
            const badge = document.getElementById('season-badge');
            badge.innerText = badgeText; badge.className = `status-badge ${badgeClass}`;
            const tbody = document.getElementById('season-standings-body');
            tbody.innerHTML = '';
            standings.forEach((s, i) => {
                const tr = document.createElement('tr');
                if (s.isUser) tr.className = 'season-row-user';
                tr.innerHTML = `<td class="season-pos"><span class="season-rank rank-place-${i+1}">${i+1}</span></td><td class="season-team"><span class="season-avatar" aria-hidden="true">${esc(s.a)}</span><span class="season-team-name">${esc(s.n)}</span>${s.isUser?'<small class="season-you">TU</small>':''}</td><td class="season-pts">${s.p}</td>`;
                tbody.appendChild(tr);
            });
            sModal.style.display = 'flex';
            sModal.querySelector('.modal-box').scrollTop=0;
            if (isGood) {
                // A short celebration leaves the result readable afterward.
                startConfetti();
                setGameTimeout(()=>{if(sModal.style.display==='flex')stopConfetti()},1500);
            }
        }
        function closeSeasonModal() { document.getElementById('season-end-modal').style.display = 'none'; stopConfetti(); openLeagueTable(); }

        function openRankingModal() { switchTab('records'); }
        function switchHofCat(cat) {
            mcSetRecordView(cat==='achievements'?'challenges':'detail');mcRenderSummary();document.querySelector('.mc-record-detail-tabs').style.display=cat==='achievements'?'none':'flex';document.getElementById('mc-overview-tab').classList.toggle('selected',cat!=='achievements');document.getElementById('mc-challenges-tab').classList.toggle('selected',cat==='achievements');
            const q=document.getElementById('record-quick-modes');if(q)q.style.display=cat==='quick'?'flex':'none';if(cat==='quick'){document.querySelectorAll('[data-record-size]').forEach(b=>{b.classList.toggle('active',b.dataset.recordSize===hofState.sub);b.setAttribute('aria-pressed',String(b.dataset.recordSize===hofState.sub))})}
            soundManager.play('ui');
            hofState.cat = cat;
            // Update buttons in both modal and tab if necessary
            document.querySelectorAll('.rank-tabs .rank-tab').forEach(btn => {
                const txt = btn.innerText.toLowerCase();
                const map = { 'ràpida': 'quick', 'rècords': 'quick', 'aventura': 'adventure', 'lliga': 'league', '🏅 reptes': 'achievements' };
                if (map[txt] === cat) btn.classList.add('active');
                else btn.classList.remove('active');
            });

            // Handle quick subtabs visibility
            const subtabs = document.getElementById('tab-records-subtabs');
            const overlaySubtabs = document.getElementById('hof-subtabs');
            if (cat === 'quick') {
                if (subtabs) subtabs.style.display = 'flex';
                if (overlaySubtabs) overlaySubtabs.style.display = 'flex';
            } else {
                if (subtabs) subtabs.style.display = 'none';
                if (overlaySubtabs) overlaySubtabs.style.display = 'none';
            }

            // Handle achievements tab separately
            if (cat === 'achievements') {
                renderAchievementsTab();
            } else {
                updateRankingList();
            }
        }

        function switchHofSub(sub) {
            soundManager.play('ui');
            hofState.sub = sub;
            // Update active subtab buttons
            document.querySelectorAll('.rank-tabs .rank-tab').forEach(btn => {
                const txt = btn.innerText.toLowerCase();
                const size=btn.dataset.recordSize;if(size){btn.classList.toggle('active',size===sub);btn.setAttribute('aria-pressed',String(size===sub))}
            });
            updateRankingList();
        }
        function updateRankingList() {
            const cont = document.getElementById('ranking-list-tab') || document.getElementById('ranking-list-container');
            if (!cont) return;
            cont.innerHTML = '';
            let data = [];

            if (hofState.cat === 'adventure') {
                data = savedUsers.map(u => ({ name: u.name, avatar: u.avatar, val: u.advLevel || 1 }));
                data.sort((a, b) => b.val - a.val);
            } else if (hofState.cat === 'league') {
                const rankVal = { 'div1': 5, 'div2': 4, 'div3': 3, 'div4': 2, 'div5': 1 };
                data = savedUsers.map(u => ({ name: u.name, avatar: u.avatar, val: rankVal[u.leagueRank] || 1, meta: leagueData[u.leagueRank || 'div5'].name }));
                data.sort((a, b) => b.val - a.val);
            } else if (hofState.cat === 'quick') {
                const key = `mem_rank_${hofState.quickMode||'classic'}_${hofState.sub}`;
                const list = rankRead(key);
                data = list.map(r => ({ name: r.name, avatar: r.avatar, val: r.pts }));
            } else if (hofState.cat === 'achievements') {
                renderAchievementsTab();
                return;
            }

            if(hofState.cat==='quick'&&(hofState.quickMode||'classic')==='classic')renderQuickTimeRecord(cont);
            if (data.length === 0) cont.insertAdjacentHTML('beforeend','<div class="mc-record-empty"><img src="mc-record-trophy.webp" alt=""><div><b>Encara no hi ha puntuacions</b><small>Juga una partida per estrenar el marcador.</small></div></div>');
            else {
                data.slice(0, 10).forEach((r, i) => {
                    let valDisplay = "";
                    if (hofState.cat === 'adventure') valDisplay = `Nivell ${r.val}`;
                    else if (hofState.cat === 'quick') valDisplay = `${r.val} pts`;
                    else valDisplay = r.meta;
                    const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `#${i + 1}`));
                    cont.innerHTML += `<div class="rank-row"><div class="rank-pos">${medal}</div><div class="rank-name">${esc(r.avatar)} ${esc(r.name)}</div><div class="rank-score">${esc(valDisplay)}</div></div>`;
                });
            }
        }
        function saveRanking(pts) { if (gameState.type !== 'quick') return; const key = `mem_rank_${gameState.subMode}_${gameState.boardSize}`; let list = rankRead(key); list.push({ name: currentUser.name, avatar: currentUser.avatar, pts: pts, date: new Date().toISOString() }); list.sort((a, b) => b.pts - a.pts); localStorage.setItem(key, JSON.stringify(list.slice(0, 10))); }
        function showFloatingText(el, text, centered = false) { const r = el.getBoundingClientRect(); const d = document.createElement('div'); d.className = 'floating-text'; d.innerText = text; if (centered) { d.style.left = '50%'; d.style.top = '50%'; d.style.transform = 'translate(-50%, -50%)'; d.style.fontSize = '3rem'; d.style.zIndex = '300'; } else { d.style.left = (r.left + r.width / 2 - 20) + 'px'; d.style.top = (r.top) + 'px'; } document.body.appendChild(d); setGameTimeout(() => d.remove(), 1000); }
        function setGameTimeout(cb, ms) { const id = setTimeout(() => { activeTimeouts=activeTimeouts.filter(t=>t!==id); if(gameState.paused&&gameState.active){setGameTimeout(cb,100);return;} cb(); }, ms); activeTimeouts.push(id); }
        function clearAllTimeouts() { activeTimeouts.forEach(clearTimeout); activeTimeouts = []; }
        function requestExit() {if(!gameState.active)return;soundManager.play('ui');gameState.paused=true;document.getElementById('pause-heading').textContent='Partida en pausa';document.getElementById('exit-msg').textContent='El temps i les jugades estan aturats.';document.getElementById('pause-continue').textContent='Continua jugant';document.getElementById('pause-quit').textContent='Acaba la partida';document.getElementById('pause-quit').onclick=askQuitGame;document.getElementById('exit-modal').style.display='flex'}
        function askQuitGame(){document.getElementById('pause-heading').textContent='Vols acabar la partida?';document.getElementById('exit-msg').textContent=gameState.type==='league'?'Si l’acabes ara, perdràs el partit (0 punts).':'Si l’acabes ara, perdràs el progrés.';document.getElementById('pause-continue').textContent='No, continua';document.getElementById('pause-quit').textContent='Sí, acaba';document.getElementById('pause-quit').onclick=confirmExit}
        function cancelExit() { soundManager.play('ui'); gameState.paused = false; document.getElementById('exit-modal').style.display = 'none'; }
        function confirmExit() { soundManager.play('ui'); document.getElementById('exit-modal').style.display = 'none'; if (gameState.type === 'league') gameOver('forfeit'); else resetToMenu(); }
        function resetToMenu() { cancelAdventureCelebration();clearBombEffects();memEnd(false);resetTournament();document.querySelectorAll('.floating-text').forEach(e=>e.remove());document.getElementById('turn-announcer').style.display='none';soundManager.play('ui'); stopConfetti(); clearAllTimeouts(); clearInterval(gameState.timer); gameState.active = false; document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none'); document.getElementById('victory-banner').classList.remove('show'); document.getElementById('game-interface').style.display = 'none'; document.getElementById('main-header').style.display = 'flex'; document.getElementById('bottom-nav').style.display = 'flex'; document.getElementById('start-screen').style.display = 'flex'; document.getElementById('game-board').innerHTML = ''; updateProfileUI(); document.getElementById('explosion-overlay').style.display = 'none'; document.getElementById('flashlight-overlay').style.display = 'none'; document.getElementById('special-card-popup').style.display = 'none'; }

        // --- PROFILE MODAL FUNCTIONS ---
        function openProfileModal() {
            mcRenderAvatarGrid();
            soundManager.play('ui');

            // Update avatar and name
            document.getElementById('profile-avatar-display').innerText = currentUser.avatar;
            document.getElementById('profile-name-display').innerText = currentUser.name;

            // Update rank badge
            const rankClass = getUserRank(currentUser);
            const rankBadge = document.getElementById('profile-rank-badge');
            rankBadge.innerText = getRankName(rankClass);
            rankBadge.className = 'rank-badge-display ' + getRankBadgeClass(rankClass);

            // Update stats
            document.getElementById('profile-adv-level').innerText = currentUser.advLevel || 1;

            const divMap = { 'div5': '5a', 'div4': '4a', 'div3': '3a', 'div2': '2a', 'div1': '1a' };
            document.getElementById('profile-league-div').innerText = divMap[currentUser.leagueRank] || '5a';

            document.getElementById('profile-matches').innerText = currentUser.matchesPlayed || 0;
            document.getElementById('profile-coins').innerText = currentUser.coins || 0;

            // Render trophies; new visits show the compact player passport.
            document.getElementById('mc-profile-details').open=false;
            renderProfileTrophies();
            document.querySelector('#profile-modal .modal-box').scrollTop=0;

            document.getElementById('profile-modal').style.display = 'flex';
        }

        function closeProfileModal() {
            soundManager.play('ui');
            document.getElementById('profile-modal').style.display = 'none';
        }

        function openUserModalFromProfile() {
            closeProfileModal();
            openUserModal();
        }

        let renameReturnToProfile = false;
        function openRenameUserModal() {
            if(gameState.active)return;
            soundManager.play('ui');
            const profile=document.getElementById('profile-modal');
            renameReturnToProfile=profile.style.display==='flex';
            if(renameReturnToProfile)profile.style.display='none';
            const input=document.getElementById('rename-user-input');
            input.value=currentUser.name;
            document.getElementById('rename-user-error').textContent='';
            document.getElementById('rename-user-modal').style.display='flex';
            input.focus();input.select();
        }
        function closeRenameUserModal() {
            document.getElementById('rename-user-modal').style.display='none';
            if(renameReturnToProfile)openProfileModal();
            renameReturnToProfile=false;
        }
        function saveRenamedUser(event) {
            event.preventDefault();
            const input=document.getElementById('rename-user-input');
            const error=document.getElementById('rename-user-error');
            const value=input.value.replace(/[<>&\u0000-\u001f]/g,'').trim();
            if(!value){error.textContent='Escriu un nom.';input.focus();return}
            const name=cleanName(value), previous=currentUser.name;
            if(savedUsers.some(u=>u!==currentUser&&u.name.toLocaleLowerCase()===name.toLocaleLowerCase())){error.textContent='Ja hi ha un altre jugador amb aquest nom.';input.focus();return}
            if(name!==previous){
                // Old records use the displayed name as their identifier. Keep every
                // record intact apart from the name, without merging ambiguous profiles.
                if(!savedUsers.some(u=>u!==currentUser&&u.name===previous)){
                    for(const mode of ['classic','time','survival'])for(const size of ['small','medium','large']){
                        const key='mem_rank_'+mode+'_'+size,list=safeRead(key,[]);
                        if(Array.isArray(list)&&list.some(r=>r&&r.name===previous)){
                            localStorage.setItem(key,JSON.stringify(list.map(r=>r&&r.name===previous?{...r,name}:r)));
                        }
                    }
                }
                currentUser.name=name;
                saveUsers();
                updateProfileUI();
                renderSettingsTab();
            }
            closeRenameUserModal();
        }

        function renderProfileTrophies() {
            const container = document.getElementById('profile-trophies');
            const advLevel = currentUser.advLevel || 1;
            const leagueRank = currentUser.leagueRank || 'div5';
            const coins = currentUser.coins || 0;
            const decks = (currentUser.inventory && currentUser.inventory.decks) ? currentUser.inventory.decks.length : 1;

            // Trophy definitions
            const trophies = [
                {
                    icon: '🗺️',
                    name: 'Explorador',
                    thresholds: [5, 10, 15, 20, 25],
                    current: advLevel,
                    labels: ['Novell', 'Aventurer', 'Expert', 'Mestre', 'Llegenda']
                },
                {
                    icon: '⚽',
                    name: 'Campió',
                    thresholds: [4, 3, 2, 1, 1],
                    current: 6 - ({ 'div5': 1, 'div4': 2, 'div3': 3, 'div2': 4, 'div1': 5 }[leagueRank] || 1),
                    isLeague: true,
                    labels: ['Amateur', 'Semi-Pro', 'Professional', 'Élite', 'Campió']
                },
                {
                    icon: '💰',
                    name: 'Tresor',
                    thresholds: [500, 2000, 5000, 10000, 20000],
                    current: coins,
                    labels: ['Estalviador', 'Inversor', 'Ric', 'Milionari', 'Magnate']
                },
                {
                    icon: '🎴',
                    name: 'Col·leccionista',
                    thresholds: [2, 3, 4, 5, 6],
                    current: decks,
                    labels: ['Iniciat', 'Aficionat', 'Expert', 'Mestre', 'Complet']
                }
            ];

            let totalStars=0;
            const trophyArt=['mc-home-adventure.webp','mc-record-trophy.webp','mc-nav-shop.webp','mc-home-quick.webp'];
            container.innerHTML = trophies.map((trophy,idx) => {
                let stars = 0;
                let nextThreshold = trophy.thresholds[0];

                if (trophy.isLeague) {
                    // For league, lower threshold is better
                    for (let i = 0; i < trophy.thresholds.length; i++) {
                        if (trophy.current <= trophy.thresholds[i]) {
                            stars = i + 1;
                        }
                    }
                } else {
                    for (let i = 0; i < trophy.thresholds.length; i++) {
                        if (trophy.current >= trophy.thresholds[i]) {
                            stars = i + 1;
                        } else {
                            nextThreshold = trophy.thresholds[i];
                            break;
                        }
                    }
                }

                totalStars+=stars;
                const isUnlocked = stars > 0;
                const labelIdx = Math.max(0, stars - 1);
                const starStr = '★'.repeat(stars) + '☆'.repeat(5 - stars);

                let progressText = '';
                if (trophy.isLeague) {
                    const divNames = { 1: '1a Div', 2: '2a Div', 3: '3a Div', 4: '4a Div', 5: '5a Div' };
                    progressText = divNames[trophy.current] || '5a Div';
                } else if (stars < 5) {
                    progressText = `${trophy.current}/${nextThreshold}`;
                } else {
                    progressText = 'Màxim!';
                }

                return `
                    <div class="trophy-card ${isUnlocked ? 'unlocked' : 'locked'}">
                        <img class="mc-trophy-emblem" src="${trophyArt[idx]}" alt="">
                        <div class="trophy-name">${trophy.name}</div>
                        <div class="trophy-progress">${isUnlocked ? trophy.labels[labelIdx] : progressText}</div>
                        <div class="trophy-stars" aria-label="${stars} de 5 estrelles">${starStr}</div>
                    </div>
                `;
            }).join('');
            document.getElementById('mc-profile-trophy-count').textContent=totalStars+'/20 estrelles';
        }

        function openUserModal() { renderSavedUsersList(); renderNewUserAvatars(); document.getElementById('user-modal').style.display = 'flex'; }

        function closeUserModal() {
            soundManager.play('ui');
            document.getElementById('user-modal').style.display = 'none';

            // If we came from P2 setup, go back there
            if (returnToP2Setup) {
                returnToP2Setup = false;
                renderP2SavedUsers();
                document.getElementById('p2-setup-modal').style.display = 'flex';
            }
        }
        function renderSavedUsersList() {
            const cont = document.getElementById('saved-users-list');
            cont.innerHTML = '';
            savedUsers.forEach((u, i) => {
                const div = document.createElement('div');
                div.className = `user-item ${u === currentUser ? 'active' : ''}`;
                const rankClass = getUserRank(u);
                div.innerHTML = `<button type="button" class="mc-user-pick" onclick="selectUser(${i})">
                    <span class="mc-user-avatar ${rankClass}" aria-hidden="true">${esc(u.avatar)}</span>
                    <span><b>${esc(u.name)}</b><small>${u === currentUser ? 'Jugador actiu' : 'Nivell ' + Math.min(u.advLevel,25) + ' · ' + getRankName(rankClass)}</small></span>
                </button><button type="button" class="delete-user" aria-label="Esborra ${esc(u.name)}" onclick="deleteUser(${i})">×</button>`;
                cont.appendChild(div);
            });
        }
        function selectUser(i){
            soundManager.play('ui');if(!savedUsers[i])return;
            if(returnToP2Setup){if(savedUsers[i]!==currentUser)tempPlayer2=savedUsers[i];returnToP2Setup=false;document.getElementById('user-modal').style.display='none';renderP2SavedUsers();document.getElementById('p2-setup-modal').style.display='flex';return}
            currentUser=savedUsers[i];if(!currentUser.leagueRivalsData)initLeagueSeason();localStorage.setItem('mem_last_idx',i);updateProfileUI();document.getElementById('user-modal').style.display='none';
        }
        function createNewUser() { const raw=document.getElementById('new-user-input').value.trim(); const n=cleanName(raw); if(raw && savedUsers.length<40 && !savedUsers.some(u=>u.name===n)) { savedUsers.push(newUserProfile({name:n,avatar:tempAvatarSelection})); saveUsers(); selectUser(savedUsers.length - 1); } }

        // Delete user with styled confirmation modal
        let pendingDeleteIndex = null;

        function deleteUser(i) {
            soundManager.play('ui');
            pendingDeleteIndex = i;
            const user = savedUsers[i];
            document.getElementById('delete-user-name').innerText = `${user.avatar} ${user.name}`;
            document.getElementById('delete-user-modal').style.display = 'flex';
        }

        function cancelDeleteUser() {
            soundManager.play('ui');
            pendingDeleteIndex = null;
            document.getElementById('delete-user-modal').style.display = 'none';
        }

        function confirmDeleteUser() {
            soundManager.play('ui');
            if (pendingDeleteIndex !== null) {
                const deleted=savedUsers[pendingDeleteIndex];savedUsers.splice(pendingDeleteIndex,1);if(tempPlayer2===deleted)tempPlayer2=null;
                if (!savedUsers.length) savedUsers.push(newUserProfile({name:'Jugador 1',avatar:'🐶'}));
                saveUsers();
                if(deleted===currentUser)currentUser=savedUsers[0];if(!currentUser.leagueRivalsData)initLeagueSeason();localStorage.setItem('mem_last_idx',savedUsers.indexOf(currentUser));updateProfileUI();renderSavedUsersList();
            }
            pendingDeleteIndex = null;
            document.getElementById('delete-user-modal').style.display = 'none';
        }

        function renderNewUserAvatars() { const container = document.getElementById('new-avatar-list'); if (container) { container.innerHTML = avatars.map((av,i) => `<button type="button" class="avatar-option ${av === tempAvatarSelection ? 'selected' : ''}" aria-label="Avatar ${i+1}: ${av}" aria-pressed="${av===tempAvatarSelection}" onclick="tempAvatarSelection='${av}'; renderNewUserAvatars(); document.querySelectorAll('#new-avatar-list button')[${i}]?.focus({preventScroll:true})">${av}</button>`).join(''); } }

        const canvas = document.getElementById('confetti-canvas'); const ctx = canvas.getContext('2d');
        window.addEventListener('resize', () => { canvas.width = innerWidth; canvas.height = innerHeight; }); canvas.width = innerWidth; canvas.height = innerHeight;

        function createConfettiPiece(isExplosion = false, x, y) {
            const colors = ['#f44336', '#e91e63', '#9c27b0', '#673ab7', '#3f51b5', '#2196f3', '#03a9f4', '#00bcd4', '#009688', '#4caf50', '#8bc34a', '#cddc39', '#ffeb3b', '#ffc107', '#ff9800', '#ff5722', '#795548'];
            const emojis = ['🎈', '🎉', '🎊', '✨', '⭐', '🔥', '💎', '🍭'];
            const useEmoji = Math.random() > 0.9;

            return {
                x: x !== undefined ? x : Math.random() * canvas.width,
                y: y !== undefined ? y : (Math.random() * canvas.height - canvas.height),
                color: colors[Math.floor(Math.random() * colors.length)],
                size: useEmoji ? 25 : (Math.random() * 8 + 4),
                vx: isExplosion ? (Math.random() * 10 - 5) : (Math.random() * 2 - 1),
                vy: isExplosion ? (Math.random() * -10 - 5) : (Math.random() * 3 + 2),
                type: 'confetti',
                isEmoji: useEmoji,
                emoji: emojis[Math.floor(Math.random() * emojis.length)],
                rotation: Math.random() * 360,
                rSpeed: Math.random() * 10 - 5,
                gravity: 0.2
            };
        }

        function startConfetti() {if(advReducedMotion())return;
            // burst initial
            for (let i = 0; i < 100; i++) { particles.push(createConfettiPiece(true, canvas.width / 2, canvas.height / 2)); }
            // rain continuous
            for (let i = 0; i < 50; i++) { particles.push(createConfettiPiece()); }
            if (!animationId) animateParticles();
        }

        function startFireworks() {if(advReducedMotion())return;
            if (victoryInterval) clearInterval(victoryInterval);
            launchFirework();
            victoryInterval = setInterval(() => {
                launchFirework();
                // Add regular confetti bursts too
                if (Math.random() > 0.5) {
                    const rx = Math.random() * canvas.width;
                    const ry = Math.random() * canvas.height;
                    for (let i = 0; i < 30; i++) particles.push(createConfettiPiece(true, rx, ry));
                }
            }, 600);
        }

        function launchFirework() { const x = Math.random() * canvas.width; const y = Math.random() * (canvas.height * 0.6); spawnSparkles(x, y); }

        function spawnSparkles(x, y) {if(advReducedMotion())return;
            const colors = ['#FFD700', '#FFA500', '#FFFFFF', '#00FFFF', '#FF00FF', '#00FF00', '#FF4757', '#2ED573'];
            for (let i = 0; i < 60; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = Math.random() * 8 + 3;
                particles.push({
                    x: x, y: y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    color: colors[Math.floor(Math.random() * colors.length)],
                    size: Math.random() * 5 + 2,
                    life: 1.0,
                    decay: Math.random() * 0.02 + 0.015,
                    type: 'sparkle',
                    gravity: 0.2
                });
            }
            if (!animationId) animateParticles();
        }

        function animateParticles() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            for (let i = particles.length - 1; i >= 0; i--) {
                let p = particles[i];
                if (p.type === 'confetti') {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.vy += p.gravity;
                    p.rotation += p.rSpeed;

                    if (p.y > canvas.height && !gameState.active) {
                        particles.splice(i, 1);
                        continue;
                    }
                    if (p.y > canvas.height) p.y = -20;

                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rotation * Math.PI / 180);

                    if (p.isEmoji) {
                        ctx.font = `${p.size}px Arial`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(p.emoji, 0, 0);
                    } else {
                        ctx.fillStyle = p.color;
                        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
                    }
                    ctx.restore();
                } else if (p.type === 'sparkle') {
                    p.x += p.vx; p.y += p.vy; p.vy += p.gravity; p.life -= p.decay;
                    if (p.life <= 0) { particles.splice(i, 1); continue; }
                    ctx.globalAlpha = p.life;
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.globalAlpha = 1.0;
                }
            }
            if (particles.length > 0) { animationId = requestAnimationFrame(animateParticles); } else { animationId = null; }
        }
        let mcConfettiFadeStart=null,mcConfettiFadeInterval=null,mcVictoryBannerTimer=null;
        function stopConfetti() { clearTimeout(mcConfettiFadeStart);mcConfettiFadeStart=null;clearInterval(mcConfettiFadeInterval);mcConfettiFadeInterval=null;clearTimeout(mcVictoryBannerTimer);mcVictoryBannerTimer=null;document.getElementById("victory-banner").classList.remove("show");particles = []; if (animationId) cancelAnimationFrame(animationId); animationId = null; ctx.clearRect(0, 0, canvas.width, canvas.height); if (victoryInterval) { clearInterval(victoryInterval); victoryInterval = null; } canvas.style.opacity = '1'; }
        function fadeOutConfetti() {
            if (victoryInterval) { clearInterval(victoryInterval); victoryInterval = null; }
            let opacity = 1;
            clearInterval(mcConfettiFadeInterval);mcConfettiFadeInterval = setInterval(() => {
                opacity -= 0.05;
                canvas.style.opacity = opacity;
                if (opacity <= 0) {
                    clearInterval(mcConfettiFadeInterval);mcConfettiFadeInterval=null;
                    stopConfetti();
                }
            }, 50);
        }

    
function fitBoard(){
 if(!gameState.active||!gameState.cards.length)return;
 const container=document.getElementById('game-board-container'),board=document.getElementById('game-board'),count=gameState.cards.length;
 const maxW=Math.max(1,container.clientWidth-6),maxH=Math.max(1,container.clientHeight-6),landscape=window.innerWidth>window.innerHeight,gap=maxW<370?4:6,ratio=landscape?1:1.24;board.style.setProperty('--mc-card-ratio',ratio);
 let best=null;for(let cols=2;cols<=Math.min(count,landscape?12:6);cols++){const rows=Math.ceil(count/cols),size=Math.min(124,(maxH-gap*(rows-1))/(rows*ratio),(maxW-gap*(cols-1))/cols);if(size<1)continue;const empty=cols*rows-count;
 const score=size-(empty?Math.min(7,empty*1.6):0)-(landscape?0:Math.abs(cols-config.sizes[gameState.boardSize].cols)*8);
 if(!best||score>best.score)best={cols,rows,size,score}}
 if(!best)return;const sz=Math.floor(best.size*10)/10;
 board.style.gap=gap+'px';board.style.gridTemplateColumns='repeat('+best.cols+','+sz+'px)';board.style.width=(best.cols*sz+gap*(best.cols-1))+'px';board.style.maxWidth='100%';
 board.dataset.columns=best.cols;board.dataset.rows=best.rows;
}
window.addEventListener('resize',()=>requestAnimationFrame(fitBoard));if(window.ResizeObserver)new ResizeObserver(()=>requestAnimationFrame(fitBoard)).observe(document.getElementById('game-board-container'));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&gameState.active&&!gameState.paused)requestExit()});

function switchQuickRecordMode(m,e){hofState.quickMode=m;document.querySelectorAll('#record-quick-modes button').forEach(b=>b.classList.toggle('active',b===e));updateRankingList()}
let helpWasPaused=false;function showGameHelp(){if(!gameState.active)return;helpWasPaused=gameState.paused;gameState.paused=true;document.getElementById('game-help-modal').style.display='flex'}
function closeGameHelp(){document.getElementById('game-help-modal').style.display='none';gameState.paused=helpWasPaused}

window.RemenaExitHooks={pause(){const was=gameState.paused;if(gameState.active)gameState.paused=true;return was},resume(was){gameState.paused=was},cleanup(){memEnd(false);clearAllTimeouts();clearInterval(gameState.timer);gameState.active=false}};

function mcCycleAvatar(step){const idx=avatars.indexOf(currentUser.avatar);currentUser.avatar=avatars[(idx+step+avatars.length)%avatars.length];saveUsers();updateProfileUI();renderSettingsTab()}
function mcRenderSummary(){const e=id=>document.getElementById(id);if(!e('mc-record-level')||!currentUser)return;const lvl=Math.min(25,currentUser.advLevel||1);const done=Math.max(0,Math.min(25,(currentUser.advLevel||1)-1));e('mc-record-level').textContent=done+'/25 nivells superats';e('mc-record-shield-num').textContent=String(lvl);e('mc-record-shield').setAttribute('aria-label','Nivell actual '+lvl);e('mc-record-progress').setAttribute('aria-valuenow',String(done));e('mc-record-bar').style.width=(done/25*100)+'%';e('mc-games-count').textContent=currentUser.completedGames||0;let count=0;for(let m of ['classic','time','survival'])for(let size of ['small','medium','large'])count+=rankRead('mem_rank_'+m+'_'+size).filter(x=>x.name===currentUser.name).length;e('mc-record-count').textContent=count;e('mc-ach-count').textContent=currentUser.unlockedAchievements?.length||0;const times=Object.values(currentUser.bestQuickTimes||{}).filter(x=>x>0);e('mc-best-time').textContent=times.length?formatQuickTime(Math.min(...times)):'—';e('mc-done-levels').textContent=Math.min(25,(currentUser.advLevel||1)-1)}

function mcExit(){try{if(parent!==window&&parent.LaTaula?.requestExit){parent.LaTaula.requestExit();return}}catch{}if(window.LaTaula?.goHome)window.LaTaula.goHome();else location.href='./'}
// Every secondary menu lives in the same illustrated world as the main game.
const mcSceneArt={
 'profile-modal':'mc-record-trophy.webp',
 'modal-overlay':'mc-record-trophy.webp','exit-modal':'mc-home-quick.webp',
 'game-help-modal':'mc-home-quick.webp','ranking-overlay':'mc-records-title.webp',
 'shop-modal':'mc-shop-title.webp',
};
for(const box of document.querySelectorAll('.modal-box')){
 const overlay=box.parentElement;overlay.classList.add('mc-scene');
 const header=document.createElement('div');header.className='mc-scene-nav';
 const b=document.createElement('button');b.type='button';b.className='mem-return mc-modal-return';b.dataset.remenaExit='';b.textContent='‹ Remena!';b.setAttribute('aria-label','Torna a Remena');b.onclick=mcExit;
 const brand=document.createElement('img');brand.src='mc-v95-logo.webp';brand.alt='Memory Colibrí';header.append(b,brand);
 box.prepend(header);
 if(mcSceneArt[overlay.id]){const art=document.createElement('img');art.className='mc-scene-art';art.src=mcSceneArt[overlay.id];art.alt='';header.after(art)}
}


function mcSetRecordView(view){
 const tab=document.getElementById('tab-records'),challenges=view==='challenges';
 tab.dataset.view=view;
 document.getElementById('mc-record-title-text').textContent=challenges?'REPTES':'RÈCORDS';
 for(const id of ['mc-record-title-icon','mc-record-title-icon-end'])document.getElementById(id).src=challenges?'mc-v96-star.svg':'mc-v96-trophy.webp';
 document.getElementById('mc-challenge-progress').hidden=!challenges;
 const more=document.getElementById('mc-reward-more');more.hidden=!challenges;more.disabled=true;
 document.getElementById('mc-overview-tab').setAttribute('aria-pressed',String(!challenges));
 document.getElementById('mc-challenges-tab').setAttribute('aria-pressed',String(challenges));
 document.getElementById('mc-records-nav')?.classList.toggle('active',!challenges);
 document.querySelector('.mc-reward-nav')?.classList.toggle('active',challenges);
 tab.scrollTop=0;
}
function mcUpdateRewardMore(){
 const tab=document.getElementById('tab-records'),list=document.getElementById('ranking-list-tab'),more=document.getElementById('mc-reward-more');
 if(tab.dataset.view!=='challenges')return;
 if(tab.scrollTop)tab.scrollTop=0;
 const remaining=list.scrollHeight-list.clientHeight-list.scrollTop;
 more.disabled=remaining<=3;
 more.classList.toggle('mc-reward-all-visible',list.scrollHeight-list.clientHeight<=3);
}
document.getElementById('ranking-list-tab').addEventListener('scroll',mcUpdateRewardMore,{passive:true});
document.getElementById('mc-reward-more').onclick=()=>{const list=document.getElementById('ranking-list-tab');list.scrollBy({top:Math.max(80,list.clientHeight*.8),behavior:advReducedMotion()?'auto':'smooth'})};
if(window.ResizeObserver)new ResizeObserver(mcUpdateRewardMore).observe(document.getElementById('ranking-list-tab'));
function mcShowOverview(){
 mcSetRecordView('overview');mcRenderSummary();document.getElementById('mc-overview-tab').classList.add('selected');document.getElementById('mc-challenges-tab').classList.remove('selected');document.querySelector('.mc-record-detail-tabs').style.display='none';document.getElementById('record-quick-modes').style.display='none';document.getElementById('tab-records-subtabs').style.display='none';
 const times=Object.entries(QUICK_SIZE_LABELS).map(([k,n])=>n+': '+formatQuickTime(currentUser.bestQuickTimes[k])).join(' · ');
 const best=currentUser.advLevel>1?'Nivell '+Math.min(25,currentUser.advLevel-1):'Cap nivell superat';
 const league=esc(leagueData[currentUser.leagueRank||'div5'].name)+' · '+(currentUser.leaguePoints||0)+' pts';
 const row=(cat,art,title,detail)=>'<button type="button" class="mc-record-row" onclick="switchHofCat(&quot;'+cat+'&quot;)"><img src="'+art+'" alt=""><span><b>'+title+'</b><small>'+detail+'</small></span><i class="mc-record-chevron" aria-hidden="true">›</i></button>';
 document.getElementById('ranking-list-tab').innerHTML=row('quick','mc-v96-classic.webp','Partida ràpida',times)+row('league','mc-v96-champion.webp','Lliga',league)+row('adventure','mc-v96-clock.webp','Aventura',best);
 document.getElementById('ranking-list-tab').scrollTop=0;
}
function mcShowChallenges(){switchHofCat('achievements')}

let mcLastQuickConfig=null,mcDuelDevice='local',mcDuelUI='classic';
function mcReplayQuick(){if(!mcLastQuickConfig)return;const cfg=mcLastQuickConfig;resetToMenu();initGame(cfg)}
function mcOpenDuelUI(){mcSelectDuelDevice('local');mcSelectDuelUI('classic');document.getElementById('online-mode-choice').showModal()}
function mcSelectDuelDevice(device){mcDuelDevice=device;document.querySelectorAll('[data-duel-device]').forEach(x=>{x.classList.toggle('selected',x.dataset.duelDevice===device);x.setAttribute('aria-pressed',String(x.dataset.duelDevice===device))});const crazy=document.querySelector('[data-duel-ui="crazy"]');crazy.disabled=device==='online';if(crazy.disabled)mcSelectDuelUI('classic');document.getElementById('mc-duel-device-note').textContent=device==='online'?'Duel clàssic amb un amic, cadascú des del seu mòbil.':'Tria el format del torneig local.'}
function mcSelectDuelUI(mode){if(mcDuelDevice==='online'&&mode==='crazy')return;mcDuelUI=mode;document.querySelectorAll('[data-duel-ui]').forEach(x=>{x.classList.toggle('selected',x.dataset.duelUi===mode);x.setAttribute('aria-pressed',String(x.dataset.duelUi===mode))})}
function mcStartDuelUI(){document.getElementById('online-mode-choice').close();if(mcDuelDevice==='online'){document.getElementById('mo-link').click();return}selectTournamentMode(mcDuelUI)}
function mcRoundTrail(id,total,completed){const el=document.getElementById(id);if(!el)return;el.replaceChildren();for(let i=1;i<=total;i++){const node=document.createElement('span');node.className=i<=completed?'done':i===completed+1?'current':'locked';node.textContent=i<=completed?'★':String(i);node.setAttribute('aria-label','Jornada '+i+(i<=completed?', acabada':''));el.append(node)}}
function mcRenderAvatarGrid(){const el=document.getElementById('mc-avatar-grid');if(!el||!currentUser)return;el.replaceChildren();for(const av of avatars){const b=document.createElement('button');b.type='button';b.textContent=av;b.setAttribute('aria-label','Avatar '+av);b.setAttribute('aria-pressed',String(currentUser.avatar===av));b.classList.toggle('selected',currentUser.avatar===av);b.onclick=()=>{currentUser.avatar=av;saveUsers();updateProfileUI();document.getElementById('profile-avatar-display').textContent=av;mcRenderAvatarGrid()};el.append(b)}}
function mcOpenChallenges(btn){switchTab('records',btn);mcShowChallenges()}
function mcToggleMotion(){const cls='mc-no-motion';const off=document.body.classList.toggle(cls);try{localStorage.setItem('mc-v95-motion',off?'off':'on')}catch{}renderSettingsTab()}
try{document.body.classList.toggle('mc-no-motion',localStorage.getItem('mc-v95-motion')==='off')}catch{}
function mcFullScreen(){try{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{});}catch{}}
/* The existing ten profile avatar values keep the same storage and identity.
   Only their display is decorated with the original portrait atlas. Other
   rival symbols retain the original emoji. */
const mcAvatarSelectors='#display-avatar,#profile-avatar-display,#p1-avatar-hud,#p2-avatar-hud,#rival-detail-avatar,#champion-avatar,.mc-league-avatar,.mc-user-avatar,.p2-user-avatar,.mc-avatar-big,.avatar-option,#mc-avatar-grid button';
let mcAvatarFrame=0;
function mcRefreshAvatars(){
 mcAvatarFrame=0;
 for(const el of document.querySelectorAll(mcAvatarSelectors)){
  const av=Array.from(el.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim();
  const i=avatars.indexOf(av);
  if(i>=0){if(el.dataset.mcPortrait!==String(i))el.dataset.mcPortrait=String(i)}
  else if(el.hasAttribute('data-mc-portrait'))el.removeAttribute('data-mc-portrait');
 }
}
function mcQueueAvatars(){if(!mcAvatarFrame)mcAvatarFrame=requestAnimationFrame(mcRefreshAvatars)}
new MutationObserver(records=>{if(records.some(r=>{const el=r.target.nodeType===1?r.target:r.target.parentElement;if(el?.closest(mcAvatarSelectors))return true;return Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches(mcAvatarSelectors)||n.querySelector(mcAvatarSelectors)))}))mcQueueAvatars()}).observe(document.body,{subtree:true,childList:true,characterData:true});
mcQueueAvatars();
