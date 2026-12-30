/* M-PACK SKLAD – service worker: cache-first pro offline provoz (jen vlastní soubory aplikace)
   v63: navíc Web Push pro CONNECT 360° – handler `push` zobrazí notifikaci
   (název odesílatele / důvod přivolání; text soukromých zpráv se do notifikace
   nikdy nepřenáší – payload skládá aplikace a funkce connect-push) a handler
   `notificationclick` otevře aplikaci na správný pohled Connectu. */
// v64: grafická modernizace (CSS vrstva + SVG ikony) žije v index.html; zde se mění jen název cache.
// v64.1: oprava mobilní spodní navigace (jen CSS v index.html); zde se mění jen název cache.
// v65: HUNTER BUSINESS INTELLIGENCE žije v index.html; zde se mění jen název cache.
// v65.3: E4 oblast 1 – datová vrstva dvojího zápisu aktivní pro zápisy kolekcí oblasti 1; čtení dál z JSON.
// v65.4: E4 oblast 1 – oprava dvojího zápisu (boot dorovnání + persistence chyb zrcadlení); jen index.html.
// v65.5: E4 oblast 1 – zpracování odstranění jako deaktivace (vyžaduje schéma v65.5: sloupce is_active/deactivated_*).
// v65.8: oprava pozic – sjednocení regálových pozic do skladových pozic, deaktivace místo mazání, založení pozice přímo v průvodci příjmem, právo „pozice“; jen index.html + zde název cache.
// v65.9: spolehlivost cloudového ukládání – timeout (30 s) + omezené opakování uložení stavu, perzistentní diagnostika chyb uložení (DB.saveLastError), _rev až po potvrzení serverem, periodické přeuložení při neuloženém stavu, rozhodnutí o offline změnách při startu vlastním dialogem (nikdy tiché zahození); jen index.html + zde název cache.
// v65.10: E4 oblast 3 – dvojí zápis DW3 pro výrobu a kvalitu (20 kolekcí + položky + wh_confirmations; boot reconcile s ukládaným průběhem; vyžaduje produkční schéma oblasti 3 vč. delty nasazené PŘED aplikací); jen index.html + zde název cache.
// v65.12: E4 DW dorovnání stínu – deaktivace pozice (JSON active=false) se přenáší do storage_positions (builder + dwMirror/dwReconcile); šarže odstraněná stornem příjemky se deaktivuje i s kladnou zásobou, když mateřská příjemka v JSON chybí; klíč serverOps šarží zůstává ve stínu k přehodnocení; jen index.html + zde název cache.
// v65.11: oprava CSS specificity – tlačítko Akce ▾ na mobilu (akce řádků byly na šířkách ≤1023 px nedostupné); jen index.html (1 CSS pravidlo v media query) + zde název cache.
// v65.7: E4 oblast 2 – dvojí zápis rozšířen o skladové jádro (vyžaduje produkční schéma oblasti 2 nasazené před aplikací); navigace v65.6 zůstává.
// v65.6: navigace – pevná lišta „← Zpět / ⌂ Rozcestník" v hlavičce + interní historie pohledů (jen index.html).
// v65.22: SLOUČENÍ obou balíčků v65.21 na jednom základě – ETAPA A katalogu pozic a životního cyklu zaměstnance (balíček deploy-v6521-pozice-etapa-a, nasazuje se jako první) + opravy kalkulačního jádra (balíček deploy-v6521-jadro-opravy, přenesené na vrchol pozic beze změny obsahu); ověřeno harnessy pozic 7/7 i jádra 47/0 proti sloučenému souboru a diff kontrolou obou sad změn; jen index.html + zde název cache.
// v65.21: opravy kalkulačního jádra dle ověření proti Excelu (protokol kalkulace-favea-overeni-jadra-2026-12-29.md): GZ – režijní přirážka jen na materiál (pole v sadě sazeb i v kalkulaci, migrace sad, snapshot, samostatný řádek rozpisu), hlídání pasti efektivních minut (označení výkonu „za efektivní čas" + neblokující upozornění s přepočtem v editoru i v kontrolách), vedlejší časy operace zvlášť pro personál (auxPersMin) a stroje (auxMachMin) – nevyplněné = dosavadní společný součet, seřizovací odpad materiálu (setupWaste), volitelný farma mechanismus (farmaMode, výchozí vypnuto), minimální hodnota zakázky a skonto/dispo (výchozí 0 = bez vlivu); metodika schválených sazeb se nemění; bloky DW–DW6 beze změny; jen index.html + zde název cache.
// v65.23: divfix – oprava divergence dat mezi relacemi (diagnóza diag-office-divergence-2026-12-29.md, přeneseno z balíčku deploy-divfix na linii v65.22): REVIZNÍ KOTVA v bootu – lokální snímek vycházející z jiné než aktuální serverové revize se nikdy sám neodešle, místo odeslání se otevře konfliktní dialog (záloha / načíst novou verzi / ředitelský přepis s důvodem) a lokální data zůstávají v zařízení; příznak neuložených změn vzniká hned při změně v cloud režimu (save), ne až při chybě; timeout všech Supabase požadavků přes AbortController (45 s, sbFetch) + retry načtení stavu (sbRetry v cloudLoadRow); zápisy dál opakuje smyčka cloudSave z v65.9 (sbSaveReq, 30 s) a hlídač přeuložení; checkRemoteRev hlídá i revizi _rev (s fallbackem na původní dotaz) a automatické přenačtení neproběhne ani při příznaku neuložených změn; dosave při návratu aplikace do popředí a při události online; conflictLoadNew maže příznak neuložených změn; zde navíc dokument aplikace (navigace + index.html) NETWORK-FIRST – nová verze se na zařízení dostane při prvním online spuštění po nasazení, cache je pro dokument jen offline záloha, ostatní assety dál cache-first. E4 dvojí zápis (DW hook v save), pozice (etapa A) ani kalkulační jádro se nemění; jen index.html + zde název cache.
// v65.24: automatické sloučení při konfliktu uložení (mezikrok z testu souběhu 19 relací) – v sw.js se mění jen název cache; veškerá logika je v index.html (blok v65.24 u onSaveConflict).
// v65.26: ředitelská sekce – Přístupy do skladu přesunuty z modulu Sklad do nové karty „Ředitel" na rozcestníku (viditelná jen řediteli, isAdminUser); ve Skladu položka „Přístupy" zcela odstraněna (navigace, skupiny i mapa pohledů); logika schvalování (vPristupy) beze změny; jen index.html + zde název cache.
// v65.25: KROK G – dokumenty (realizační balíček krok-g-oblast-dokumenty-realizacni-balicek): relační čtení/zápis registru dokumentů za příznakem settings.docsRelational (po nasazení VYPNUTÝ – přepnutí je samostatný krok ředitele po ověření parity v den přepnutí); čtení z tabulek documents/document_versions mapováním DW5 bez filtru active + pracovní zámek docRv (do stavu se nikdy neukládá), zápisy per-záznam přes dwInsertRow/dwUpdateRow (konflikt verze = dialog jen nad tím dokumentem), DW5 pro kolekci documents se při zapnutém příznaku přeskočí, docDelete v relačním režimu jen deaktivuje (rozhodnutí G-D3); při vypnutém příznaku je chování totožné s v65.24; jen index.html + zde název cache.
// v65.27: port AI Control Tower (v66) na linii v65.26 – novy modul tower (jen reditel): vrstva ct* (20 AI manazeru, Health Score, rizika, akce, boardroom, dvojce, simulace), blok v66style, migrace settings.modules.tower/moduleDirectorOnly.tower + kolekce ctActions/ctSessions; krok G (docsRelational) zustava VYPNUTY; jen index.html + zde nazev cache.
// v65.28: ETAPA B (dávka 1) provázání pozic a zaměstnanců (na linii v66 portu) – výrobní záznamy: jmenovitá obsluha výběrem (empIds + snímek empNames, počet se z osob počítá; terminál sjednocen), QMS neshody: odpovědná osoba i CAPA výběrem zaměstnance (respEmpId + snímek, text jen pro externí osoby), převody: odeslal/převzal výběrem (sentByEmpId/receivedByEmpId + snímky), expedice: nový údaj expedient (clerkEmpId + snímek clerkName) v obou cestách vystavení DL; sdílené pomocníky empPick* u empSelectable; staré textové záznamy se dál zobrazují jako snímky; bloky DW–DW6 beze změny; jen index.html + zde název cache.
// v65.29: port MIGRATION CONTROL CENTER (v67) na linii v65.28 – novy modul migrace (jen reditel): ridici a evidencni vrstva prechodu na jeden system (audit systemu, polozky prechodu, paralelni provoz a porovnani rozdilu, evidence zaloh a plan navratu, kontrolni seznam, prinosy); blok v67style; migrace settings.modules.migrace/moduleDirectorOnly.migrace + kolekce mcItems/mcDiffNotes/mcBackups/mcRollback/mcRollbackHistory/mcCheckState; etapa nic NEVYPINA, neprepina, nemigruje ani nemaze – zadne tlacitko ani funkce vypnuti dvojiho zapisu v kodu neexistuje; krok G (docsRelational) zustava VYPNUTY; jen index.html + zde nazev cache.
// v65.30: port DIGITALIZACE VÝROBNÍCH DOKUMENTŮ (v68, DOK-008 / QSK-041) na linii v65.29 – nový pohled Výrobní dokumenty v modulu Výroba (zadání VP, výrobní záznam, QC úkoly QSK-041, soupiska z výdejů, tisk dle originálů); podpisy a QC ověřují PIN serverovým RPC linie (empPinVerifyRpc, v65.17); migrace settings.prodDocsV68 + kolekce prodDocs/vdQcTasks a čítače seq.prodDoc/vdQc; blok v68style; krok G (docsRelational) zůstává VYPNUTÝ; jen index.html + zde název cache.
// v65.32: M-PACK MAIL 360° – nový modul pošty (klient vlastní schránky, mock/gateway režimy, brána odeslání jen po schválení vlastníka, propojení na úkoly/případy/entity); jen index.html + zde název cache.
// v65.31: validace výpočetních jader – jednotná validační vrstva v jádře (kapacitní kalkulačka: efektivita (0; 100] %, záporné časy odmítnuty s konkrétní hláškou; CALC CORE: calcValidate odmítne záporné sazby/časy/počty/spotřeby a efektivní čas mimo (0; 60]; validace karty stroje, sady sazeb a výrobních záznamů; oříznutí efektivity stroje v plánovači na 100 %); vzorce a schválené sazby se nemění (zlatý test ONNYA dál na haléř); jen index.html + zde název cache.
// v65.32 (sloučení nočního programu): DATA QUALITY CENTER v modulu Sklad (postaveno jako samostatná větev nad v65.30, sloučeno za validaci jader) – deterministický motor pravidel kvality dat, nálezy se závažností/odpovědnou osobou/termínem/historií, řízené opravy jen přes běžnou editaci s důvodem; zásob se DQC nikdy nedotýká; jen index.html + zde název cache.
// v65.32: odolnost DW + evidence chyb + pravdivý stav uložení (audit datové architektury P1-1/P0-3/P1-2/P1-3/P2-3) – dwFetchAll přes sbRetry, strukturovaná evidence dwErrors + monitoring dwHealth, indikátor „Uloženo" až po potvrzení dokumentu i zrcadlení, CAS bez tiché zálohy přes updated_at, ředitelský přehled Zdraví DW; jen index.html + zde název cache.
// v65.32: VÝKON – memoizované odvozené výpočty (computeAlerts, stockRaw/stockOf přes jedno-průchodové mapy zásob), indexované hledání (materiály/zákazníci/historie), memoizace matViewList, líné plnění našeptávačů, stránkování OFFICE + tvrdý strop 500 řádků, odložené vykreslení těžkých pohledů za skeletonem, panel Výkon a paměť v Test Center; strategie SW beze změny (dokument network-first, statika cache-first); jen index.html + zde název cache.
// v65.32: připravenost VÝROBY na ostrý provoz – oprava českého/ISO týdne (weekStartOf přes toISOString posouval pondělí na neděli; + isoWeekOf/isoWeekLabel, datePlus a Hunter BI týden), průvodce zavedením reálných dat výroby (13 oblastí + evidenční brána připravenosti), testovací záznamy (isTest) mimo provozní statistiky, prázdná evidence ve výrobních přehledech = „chybí data“ místo nul; jen index.html + zde název cache.
// v65.32: REDESIGN – implementace schváleného M-PACK DESIGN SYSTEMU jako prezentační obálky: tokeny palety z loga (magenta #C2187A, navy, tyrkysová), Premium Light / Executive Dark, sbalitelná levá navigace, notifikační centrum nad reálnými signály, oblíbené per uživatel, personalizovaný úvod rozcestníku, rozšířené globální hledání (zaměstnanci/dokumenty/stroje, debounce, oprávnění), dlouhé návody do kontextové nápovědy. Jen CSS vrstva + obálkové komponenty; funkce, data ani handlery modulů se nemění (bajtová reverzibilita párů, regrese linie beze změny výsledků).
// v65.31: TEST CENTER – skutečná automatická testovací infrastruktura (úkol ředitele 30. 12. 2026, nález FE-2): klasifikace 63 scénářů (automatické/manuální/hardwarové), běžec „Spustit automatické testy“ jen pro testovací prostředí (pojistka tcAutoGuard odmítne produkční projekt), prohlížečové testy jader nad izolovaným syntetickým fixture stavem, výsledky běhů s očekávaným/skutečným výsledkem, trváním, verzí, logem a reprodukcí, import výsledků externího runneru qa-test-center; manuální a hardwarové scénáře se evidují odděleně; čtyřoký princip kritických scénářů beze změny; jen index.html + zde název cache.
// v65.40: SLOUČENÝ NOČNÍ PROGRAM – jedna linie v65.30 → validace jader → Data Quality Center → odolnost DW → výkon → Raynet Integration Center → připravenost výroby → MAIL 360° klient → Hunter 360 → redesign → Test Center infrastruktura; protokol hidden_files/e4/protokol-v6539-slouceni.md (kroky přečíslovány, finální verze v65.40 po doplnění kroku 10).
// v65.44: SLOUČENÝ BALÍČEK tří samostatných oprav nad v65.40 – (1) v65.41 opravy Test Center: akvComputeScore vrací i číselný součet score (test HUN-02 prochází), popisek karty TEST CENTER „katalog 63 scénářů“; (2) v65.42 idempotence zápisů: razítko clientOpId při vzniku příjemek/výdejek/spotřeb/převodů/pohybů regálů, dw2MirrorMove zapisuje stock_movements.client_op_id, kontrola existence před insertem a závod o UNIQUE (409) uzavřen jako noop, duplicita = serverOps evidence; bez DB změny; (3) v65.43 pozice etapa B: provázání katalogu pozic do kalkulací (salespersonEmpId), školení (targetPositionIds), směn (obsazení dle pozic, zákaz plánování neaktivním), terminálových činností (sloupec Pozice dle historie) a Connect/MOJE PRÁCE. Jen index.html + zde název cache.
const CACHE = 'mpack-sklad-v6544';
// v65.18: E4 oblast 6 – dvojí zápis DW6 (audit append-only, app_settings JSON->DB, integration_states, Test Center, Connect, expedice, backup_log zapisovatel přes secLog); nasazení je samostatná brána ředitele (R-O6-6) a patří AŽ PO v65.17 – sestaveno jako kumulativní balíček nad ověřenou v65.17 (sloučení provedeno a ověřeno harnessy); jen index.html + zde název cache.
// v65.19: deaktivace zaměstnance – karta nese příznak active (chybějící pole = aktivní), přepínač Aktivní ve formuláři + akce Deaktivovat/Znovu aktivovat v seznamu (vzor pozic), zápis do auditu aplikace; terminál deaktivovaného nenabízí (seznam kvalifikovaných, QR identifikace i pojistka ve výběru); DW4 promítá aktivitu do relačního employees.active (appActive jako u školení, zobecněné dw4ApplyAppActive, marker DW4_BOOT_SCHEMA 2), serverový PIN se deaktivací nemaže; empDelete beze změny; jen index.html + zde název cache.
// v65.20: TEST CENTER – katalog scénářů rozšířen cestou přes aplikaci o 25 scénářů (Finance FIN, Lidé LID, Connect CON, OFFICE OFF, Hunter HUN; nález FE-1, návrh test-center-katalog-navrh-2026-12-29.md, cesta A): TC_SCENARIOS 38 → 63, ids doplněny do TC_MODULES (kalkulant/lide/office/hunter) a přidán chybějící klíč modulu connect; seed tcSeedCatalog je idempotentní (doplní jen chybějící, ředitelské úpravy nepřepíše) a DW6 z něj generuje řádky totožné s ověřeným SQL balíčkem test-center-katalog-v1 (dwUuid('ts:'+id), dw6PyJson); bloky DW–DW6 beze změny; jen index.html + zde název cache.
// v65.17: E4 oblast 4 krok D.2 – terminálové přihlášení ověřuje PIN výhradně serverově (RPC verify_terminal_pin), nastavení/rušení PINu přes RPC, pinHash se ze stavu odstraňuje a do stavu nezapisuje (ve stavu jen příznak pinSet); jen index.html + zde název cache.
// v65.16: oprava hrany opt-outu v Sales Hunteru – opt-out se nastavuje vždy přes společné jádro akvOptOutApply (v jedné změně záznamu čistí offerAt/approvedAt/sentAt a vrací fázi mimo odeslané stavy; dřív DB pojistka trg_prospects_optout_guard odmítla chybou 23514 i samotný zápis opt-outu); u firmy s evidovaným odesláním vyžaduje UI výslovné potvrzení zrušení evidence odeslání; jen index.html + zde název cache.
// v65.15: E4 oblast 5 – dvojí zápis DW5 pro obchod, Hunter, kalkulace a dokumenty (21 kolekcí + děti; jemnější práva R-O5-2, opt-out pojistka R-O5-3, boot reconcile ve vzoru v65.14; vyžaduje produkční schéma oblasti 5 nasazené PŘED aplikací – je od 29. 12. 2026); jen index.html + zde název cache.
// v65.14: hotfix boot reconcile DW3/DW4 – průběh v localStorage místo save() po každé kolekci (konec save burstu při startu), dokončený reconcile se při dalších startech úplně přeskakuje (marker verze schématu DW3_BOOT_SCHEMA/DW4_BOOT_SCHEMA), chyba uložení se zapisuje i do audit_log (přesný HTTP status přežije pozdější úspěšné uložení); jen index.html + zde název cache.
// v65.13: E4 oblast 4 – dvojí zápis DW4 pro lidi (10 kolekcí + kvalifikace + náklady zaměstnanců; PINy se nezrcadlí nikdy – employee_pins plní jen serverové RPC; vyžaduje produkční schéma oblasti 4 vč. delty nasazené PŘED aplikací); jen index.html + zde název cache.
// v65.21: ETAPA A katalogu pozic a životního cyklu zaměstnance (schválený návrh files/pozice-zamestnanci-provazani-navrh.md) – JEN aplikace, žádná DB změna. KATALOG POZIC: nová editovatelná evidence settings.positionCatalog (karta pozice: název, úsek, nadřízená pozice, činnosti a odpovědnosti, pravomoci, vztahy, požadavky dovednosti/vzdělání/praxe, účel, rizika, zdrojový dokument, poznámka, aktivní) v pohledu Výroba → Zaměstnanci a kvalifikace; seed = 17 popisů pozic z dokumentů PRACOVNÍ NÁPLŇ (ZIP ředitele 29. 12. 2026) sloučených se stávajícími 16 názvy číselníku empPositions dle ověřeného mapování (7 nových + 7 odlišných variant + 3 shody, které popis převzaly do existující pozice) = 30 pozic bez duplicit; migrace fixSettings posCatalogV6521 je jednorázová a DOPLŇUJÍCÍ (obsah z dokumentu se doplní jen pozici bez zdrojového dokumentu – ředitelovy úpravy se nepřepisují); empPositions je nově z katalogu odvozený seznam názvů (posSyncNames); pozici lze přidat/upravit/deaktivovat, NIKDY smazat; ruční úprava číselníku v Nastavení se do katalogu promítá přes posReconcileNames (nový název = prázdná karta, chybějící = deaktivace). KARTA ZAMĚSTNANCE: hlavní pozice i zastupitelnost se vybírají z katalogu (vazba positionId/altPositionId + snímek názvu v position/altPositions – snímky dál živí předvolby práv People 360°, Přístupy a tisky); původní text mimo katalog lze při úpravě jen ponechat (volba __legacy__), přesná shoda i aliasy z dokumentů (Kontrola kvality→Kontrolor kvality aj.) se namapují automaticky; nadřízený se vybírá jen z aktivních zaměstnanců bez ukončeného PP. ŽIVOTNÍ CYKLUS: ukončení pracovního poměru jako SAMOSTATNÝ stav vedle deaktivace (pole endedAt/endedReason/endedNote/endedBy/endedAtTs; datum + důvod z číselníku POS_TERM_REASONS povinné; dialog varuje před budoucími směnami a čekajícími žádostmi; řediteli se nabídne zrušení PINu terminálu přes RPC clear_terminal_pin s potvrzením – volání jen v ředitelské relaci; přístup do aplikace application access_list NEMĚNÍ, řeší se v Přístupech); ukončený zaměstnanec se nenabízí v žádných výběrech (nadřízený, přiřazení zakázky, záznam práce) a terminál ho odmítne (termQualifiedEmps + pojistka v termEmpPick, vč. QR cesty); oprava historické docházky a formulář dovolené ukončené dál nabízejí (vědomě – etapa B). HISTORIE OBSAZENÍ POZIC: nová kolekce DB.empPositionHistory – záznam se zakládá automaticky při nástupu (empSave), změně pozice (uzavření + nový) a ukončení PP (uzavření + záznam ukončení), vždy se snímkem názvu pozice; zobrazuje se u zaměstnance (tlačítko Historie pozic) i u pozice (Detail pozice vč. aktuálních držitelů). KVALIFIKACE: chybějící požadavky pozice jen UPOZORŇUJÍ (stávající chování qualCheck se nemění; tvrdý blok zůstává jen u chybějící kvalifikace na stroj). DW4: dw4Records jobPositions nese příznak active z katalogu; dw4MirrorPosition a větev jobPositions v dw4Reconcile aktivitu respektují – pozice deaktivovaná v katalogu se založí rovnou neaktivní / deaktivuje vč. metadat a dorovnání ji NEREAKTIVUJE (opačná hrana opravy v65.12); opětovná aktivace v katalogu pozici znovu aktivuje; dw4RowEmployee řeší position_id přednostně z vazby na katalog (dw4Ctx employees nově nese posNameById); obsahová pole pozic (činnosti, pravomoci, …) job_positions ve schématu nemá – drží je JSON a DB delta je popsaná v protokolu nasazení; ukončení PP se do employees v etapě A nepromítá (sloupce neexistují, pravda = JSON); DW4_BOOT_SCHEMA 2→3 (po nasazení se boot reconcile jednou zopakuje). empDelete, PEOPLE_POSITIONS i bloky DW/DW2/DW3/DW5/DW6 beze změny; regrese harnessu: zpětná aplikace párů = v65.20 bajtově, DW/DW2/DW3/DW5/DW6 regiony identické, seed 30 pozic bez duplicit, nástup/změna/ukončení historie, DW4 builder + fake-PostgREST chování pozic.
const ASSETS = ['./', './index.html', './manifest.webmanifest', './logo-mpack.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  /* Cizí zdroje (hlavně Supabase API – přihlášení a cloudová data) jdou vždy přímo na síť, nikdy z cache. */
  if (new URL(e.request.url).origin !== self.location.origin) return;
  const url = new URL(e.request.url);
  const isAppDocument = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (isAppDocument) {
    /* divfix: NETWORK-FIRST pro dokument aplikace – čerstvý kód má přednost, cache jen při výpadku sítě. */
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
          return res;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});

/* ---------- v63: Web Push (CONNECT 360°) ---------- */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {}; }
  const title = d.title || 'M-PACK Connect';
  const opts = {
    body: d.body || '',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    /* Zvuk a vibrace řídí systém podle nastavení zařízení a naléhavosti:
       naléhavé (kritické přivolání / hovor / eskalace) vibruje výrazněji. */
    vibrate: d.urgent ? [220, 110, 220, 110, 220] : [130, 60, 130],
    data: { view: d.view || 'czpravy', threadId: d.threadId || '', url: './' },
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const d = (e.notification && e.notification.data) || {};
  const view = d.view || 'czpravy';
  const threadId = d.threadId || '';
  const target = './#connect/' + view + (threadId ? '/' + threadId : '');
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) {
          /* Aplikace už běží – jen ji přepneme na správný pohled Connectu. */
          try { c.postMessage({ type: 'mpack-connect-open', view: view, threadId: threadId }); } catch (err) {}
          return c.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
      return undefined;
    })
  );
});
