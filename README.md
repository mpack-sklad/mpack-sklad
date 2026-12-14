# M-PACK SKLAD – WMS AI PREMIUM (vlastní kód, mimo Lovable)

## Rozcestník modulů
Po přihlášení a schválení přístupu se nejdřív ukáže **rozcestník modulů M-PACK** (logo, jméno a role přihlášeného): aktivní je karta **📦 M-PACK SKLAD** (tato aplikace), karty **🏭 M-PACK VÝROBA / Plán výroby** a **🗂️ M-PACK OFFICE** jsou označené „Připravujeme" a nemají žádné falešné funkce. Uvnitř skladu vede zpět tlačítko **🏠 Moduly** v hlavičce. Architektura: rozcestník je nadřazená vrstva (`currentModule`), sklad je jeden modul – další moduly se přidají jako nové karty a vlastní sekce bez zásahu do skladu. Neschválený uživatel rozcestník neuvidí (zůstává na čekací obrazovce).

Statická PWA aplikace skladu podle zadání WMS AI PREMIUM (body 24–37). Celá aplikace je v jednom souboru `index.html` (vanilla JS, bez externích závislostí). Od této verze běží v **cloudovém režimu**: data se ukládají do sdílené databáze **Supabase** a vidí je všichni přihlášení zaměstnanci. Aplikace startuje **prázdná** – žádná ukázková data (kromě seznamu zákazníků z Raynetu, viz níže).

## Cloud režim a přihlášení
- Backend: Supabase projekt `https://wmbmulimbanqdxeemxut.supabase.co`. Celý stav aplikace se ukládá jako jeden JSON dokument do tabulky `public.app_state` (řádek `id = 1`); v prohlížeči je jen veřejný publishable klíč, přístup řídí RLS – data čtou a zapisují **pouze přihlášení uživatelé** (role `authenticated`), anonymní přístup je zakázán.
- **Bez přihlášení se aplikace neotevře.** Přihlašovací obrazovka nabízí přihlášení e-mailem a heslem (Supabase Auth) a registraci nového účtu – nový zaměstnanec si účet založí sám tlačítkem „Registrovat nový účet" (pokud projekt vyžaduje potvrzení e-mailu, musí ho nejdřív potvrdit). V hlavičce je vidět přihlášený e-mail a tlačítko Odhlásit.
- Ukládání probíhá automaticky po každé změně (prodleva cca 800 ms); v hlavičce je indikátor „☁️ Ukládám… / ☁️ Uloženo + čas". Když mezitím data uložil jiný uživatel, aplikace před přepsáním varuje a nabídne načtení aktuálních dat z cloudu.
- **Offline**: localStorage slouží jako mezipaměť. Bez připojení (nebo bez platné relace) lze data z mezipaměti zobrazit **jen pro čtení** – formuláře jsou zablokované a viditelně je zobrazen pruh „Offline režim – změny se neukládají".

## Nasazení databáze (jednorázově, před prvním přihlášením)
1. Otevřít Supabase Dashboard projektu → **SQL Editor** → New query.
2. Vložit celý obsah souboru **`supabase-setup.sql`** a spustit (Run). Vytvoří tabulku `public.app_state`, zapne RLS, nastaví politiky jen pro přihlášené a vloží výchozí prázdný řádek `id = 1`.
3. Pak teprve nasadit webové soubory a aplikaci otevřít – bez tabulky se přihlášení povede, ale aplikace nahlásí, že cloudová databáze není nastavená.

## Zákazníci a kmenová data z Raynet CRM
- **Přednostně se vše tahá z Raynetu:** po přihlášení aplikace načte tabulky `raynet_companies` a `raynet_products` (plní je synchronizační funkce, viz níže). Zákazníci = firmy s rolí odběratel (`A_SUBSCRIBER`) a partner (`B_PARTNER`); dodavatelé s rolí `C_SUPPLIER` se nabízejí ve výběrech dodavatele u objednávek a příjmu (označení „z Raynetu", jen ke čtení) a v sekci Dodavatelé mají vlastní přehlednou tabulku; produkty z Raynetu slouží jako katalog (datalist) u zakázek a výrobků. V sekci Objednávky z Raynetu je přehled posledních synchronizací (počty firem/produktů/případů a časy).
- Když Raynet tabulky v databázi nejsou nebo jsou prázdné, aplikace poctivě použije dosavadní lokální data (import `customers.json` do `state.customers` při prvním spuštění + lokálně založení dodavatelé/výrobky) a v sekci Zákazníci malou poznámkou uvede zdroj dat a čas poslední synchronizace.
- Sekce **Zákazníci** je přehledná: tabulka má sloupce Firma | IČO | DIČ | Město | E-mail firmy | Telefon firmy | Kontakty (jen počet, např. „👥 19") | Detail. Kontaktní osoby se do tabulky nerozepisují – **Detail zákazníka** ukáže hlavičku firmy (adresa, IČO, DIČ, klikací e-mail/telefon) a pod ní každou kontaktní osobu jako vlastní řádek (jméno, odkaz mailto:, odkaz tel:). Stejně strukturovaně se kontakty vybírají i v editoru dodacího listu (tlačítko „Použít" u osoby) a zobrazují u zakázky. Hledání funguje i podle jmen a e-mailů kontaktních osob.

## Objednávky z Raynetu (obchodní případy)
- Když obchodník založí objednávku (obchodní případ) v Raynet CRM, sklad ji uvidí v sekci **Objednávky z Raynetu**: číslo OP, navázaná zakázka ZAK, produkt, zákazník, fáze, obchodník, termín a částka. Z případu lze jedním tlačítkem **Převzít do zakázky** – založí se zakázka skladu předvyplněná z případu (zákazník se spáruje ze seznamu zákazníků, uloží se `opCode` = číslo OP a `zakCode` = číslo ZAK). Na dodacím listu se pak jako obchodní případ tiskne přednostně číslo OP.
- Data tečou přes tabulku `public.raynet_cases` (vytvoří ji aktualizovaný `supabase-setup.sql` – sekce 4; aplikace ji jen čte a jen pro schválené uživatele) a synchronizační Edge Function `raynet-sync` (`supabase-functions/raynet-sync/index.ts`). Aplikace ji volá tlačítkem **Aktualizovat**; čas poslední synchronizace se ukazuje v záhlaví sekce.
- **Stejná funkce synchronizuje i kmenová data:** `company/` (všechny role) → `public.raynet_companies` včetně kontaktů z `person/` (přiřazení přes `primaryRelationship.company.id` do jsonb `contacts`), a `product/` → `public.raynet_products` (tabulky vytváří `supabase-setup.sql` sekce 7; RLS jen pro schválené). Synchronizace je ruční – tlačítkem **Aktualizovat** v sekci Objednávky z Raynetu (jen je-li funkce nasazená); jinak aplikace čte poslední synchronizovaná data.

### Nasazení synchronizace Raynetu (jednorázově)
1. V Supabase Dashboardu spusťte aktualizovaný **`supabase-setup.sql`** (SQL Editor → Run) – přidá tabulku `raynet_cases` s RLS.
2. Nainstalujte si [Supabase CLI](https://supabase.com/docs/guides/cli) a přihlaste se (`supabase login`).
3. Propojte projekt: `supabase link --project-ref wmbmulimbanqdxeemxut`.
4. Zkopírujte funkci do projektu: složku `supabase-functions/raynet-sync/` umístěte jako `supabase/functions/raynet-sync/` (nebo nasazujte přímo z této složky příkazem níže s cestou).
5. Nastavte secrety (API klíč **nikdy** nepatří do kódu aplikace ani do repozitáře):
   ```bash
   supabase secrets set RAYNET_EMAIL="ucet@firma.cz" RAYNET_KEY="crm-..." RAYNET_INSTANCE="nazev-instance"
   ```
   (`RAYNET_INSTANCE` je část adresy Raynetu za `app.raynet.cz/`; klíč se vytváří v Raynetu: Nastavení → API klíče, pro uživatele s e-mailem `RAYNET_EMAIL`.)
6. Nasaďte funkci tak, aby ji aplikace mohla volat s publishable klíčem v hlavičce `apikey`:
   ```bash
   supabase functions deploy raynet-sync --no-verify-jwt
   ```
   (`SUPABASE_URL` a `SUPABASE_SERVICE_ROLE_KEY` jsou v prostředí Edge Functions dostupné automaticky.)
7. Ověření: v aplikaci otevřete **Objednávky z Raynetu** a klikněte **Aktualizovat** – případy, firmy i produkty se načtou a ukáže se čas synchronizace. Funkce stahuje jen aktivní případy (status `B_ACTIVE`); záznamy, které v Raynetu zmizí nebo přestanou být aktivní, z tabulek maže.

## QR kódy – štítky a čtečka
- **Formáty QR hodnot na štítcích:** pozice `POZ:<kód pozice>`, materiál `MAT:<skladové číslo>`, šarže `SAR:<id šarže>` (štítek šarže se tiskne v Zásobách u každé šarže). Starší etikety z příjmu ve formátu `MPACK|skladové číslo|šarže|číslo příjemky` čtečka dál rozpozná. Tisk jde přes tiskový arch aplikace (černobíle).
- **Čtečka:** tlačítko **📷 Skenovat** v horní liště otevře kameru (getUserMedia + BarcodeDetector – QR i běžné čárové kódy). Po naskenování se **ihned** otevře detailní karta naskenované věci: u materiálu název, kód, celková zásoba, šarže s expiracemi a pozicemi, minimum, vlastník a rychlé akce (Výdej, Příjem, Štítek); u pozice její obsah; u šarže příslušný materiál, množství, pozice a expirace. Z karty jde skenovat dál nebo přejít do Zásob. Když se nic nenajde, aplikace ukáže naskenovanou hodnotu. Skenování je i v Příjmu a Výdeji (vyplní pole kódu). Bez kamery nebo BarcodeDetectoru (a při odmítnutí oprávnění) se nabídne ruční zadání kódu.
- Generátor QR kódů je součástí `index.html` (žádné CDN, funguje offline; byte mód, ECC úroveň M, verze 1–6 – pro delší texty než 106 znaků QR nevytvoří a poctivě to ohlásí). Správnost generátoru je ověřená dekódováním (ZXing) napříč verzemi 1–6.

## Úpravy, mazání a Historie změn (audit)
- Každý záznam a doklad jde **upravit i smazat**: příjemky, výdejky, spotřeba/odpisy, expedice/dodací listy, objednávky materiálu, zakázky, materiály, dodavatelé, pozice, střediska, kusovníky (nová verze) i výrobky. Mazání vždy vyžaduje potvrzení s uvedením důsledku.
- Smazání/úprava skladového dokladu **přepočítá zásoby (storno)**: příjemka odebere své šarže a vrátí dodané množství objednávce, výdejka vrátí množství na šarži a do rezervace, expedice přestane počítat kusy jako expedované, vratka odebere vrácené množství ze šarže. Když by akce rozbila návaznost (např. část šarže už byla vydána, materiál z výdeje už byl spotřebován), aplikace ji **zablokuje s vysvětlením**.
- **Historie změn:** každé vytvoření/úprava/smazání zapíše do `state.audit` záznam {čas, uživatel (e-mail), modul, akce, identifikace záznamu, shrnutí před → po}. Sekce **Historie změn** (jen s právem „Historie změn") ukazuje záznamy od nejnovějších s filtry (text, uživatel, modul, typ akce). U dokladů v seznamech se zobrazuje „vytvořil … · upravil …". Historie se ukládá do cloudu spolu se stavem a z aplikace ji nelze mazat.
- **Rotace:** kvůli velikosti jednoho JSON stavu se drží nejvýše **2 000** auditních záznamů – při překročení se nejstarší oříznou.

## Role a oprávnění uživatelů
- Ředitel v sekci **Přístupy** každému uživateli nastaví **roli** (předvolba: ředitel / vedoucí / skladník / obchodník / účetní) a pak **jednotlivá práva** zaškrtávacími políčky: Příjem, Výdej, Spotřeba a odpisy, Expedice a dodací listy, Objednávky materiálu, Zakázky, Převzetí objednávek z Raynetu, Kmenová data, Mazání dokladů, Historie změn, Správa přístupů. Uložení je v `access_list.perms` (jsonb) + `access_list.role` (viz `supabase-setup.sql` sekce 5). Práva ředitele (`stycha@mpack.cz`) nelze snížit – ochrana proti zamčení se venku. Čtení (prohlížení) mají všichni schválení uživatelé.
- Předvolby: ředitel = vše; vedoucí = vše kromě Správy přístupů; skladník = příjem/výdej/spotřeba/expedice/zakázky (bez mazání a kmenových dat); obchodník = jen převzetí z Raynetu + čtení; účetní = jen čtení.
- **Poctivě:** práva vynucuje **aplikace** (funkce akci odmítnou, ne jen skryjí tlačítko). Databázová vrstva u sdíleného JSON stavu rozlišuje jen schválené uživatele a ředitele (přístupy, mazání souborů v archivu) – jemné role jsou aplikační, protože u jednoho sdíleného JSON dokumentu to na úrovni databáze rozlišit nejde. Každá akce je ale v auditu podepsaná konkrétním uživatelem.

## Přehled – grafy a bilance
Dashboard kreslí čistým SVG jen z reálných dat (bez dat prázdný stav): hodnota zásob podle vlastníků (M-Pack vs. jednotliví zákazníci), pohyby za posledních 30 dní (příjmy vs. výdeje podle dat dokladů), bilance aktivních zakázek (vydáno vs. spotřebováno) a zvýrazněné karty materiálů pod minimem a šarží před expirací.

## AI skladník – akční karty
Panel AI skladníka je prioritizovaný seznam akčních karet z reálných dat (žádné simulace): každá karta má závažnost (kritické / varování / info), konkrétní čísla a akci na jeden klik – objednat chybějící materiál (předvyplněná objednávka z MRP), opožděná objednávka (otevře objednávku ke kontaktu s dodavatelem), šarže před expirací (otevře výdej s předvybranou šarží FEFO), ohrožená zakázka, nevyúčtovaná bilance, nové případy z Raynetu čekající na převzetí, pozice na hraně kapacity.

## Ceny materiálu a hodnota zásob
- Materiál má **nepovinnou** nákupní cenu (Kč/m.j.). Na řádku příjemky jde zadat skutečnou cenu dodávky (předvyplní se z objednávky nebo karty materiálu) a uloží se k šarži.
- Hodnota zásob (Zásoby, Přehled, graf vlastníků) se počítá přednostně z ceny konkrétní šarže, jinak z karty materiálu. Materiál bez ceny se do hodnoty nepočítá a je označený „bez ceny" – součet je „hodnota oceněných zásob" (žádné vymyšlené nuly).
- Na řádcích objednávky materiálu se zobrazuje cena a součet řádku i celkem, když jsou ceny vyplněné. **Dodací list ceny nikdy nezobrazuje** (zůstává dle firemního vzoru).

## Načtení dodacího listu dodavatele při příjmu (OCR) a archivace originálu
- V řízeném příjmu (krok 1, nebo tlačítko „📄 Nový příjem z dodacího listu (OCR)") nahrajete PDF či fotografii dodacího listu. Digitální PDF se čte z textové vrstvy přes **pdf.js** (CDN jsdelivr), fotografie a skeny přes **Tesseract.js** (CDN jsdelivr, jazyky ces+eng) s průběhem v češtině. Zpracování běží v zařízení uživatele. Když je zařízení offline nebo se CDN nenačte, aplikace to poctivě ohlásí a pokračuje se ručním příjmem – nic se nesimuluje.
- Heuristický parser z textu vytáhne řádky (kód + název + množství + jednotka ks/kg/l/m/bal), šarži a expiraci a zkusí spárovat dodavatele (název/IČO) a materiály (kód nebo podobnost názvu). Výsledek je **jen návrh**: na potvrzovací obrazovce je vše upravitelné (materiál, množství, jednotka, šarže, expirace, pozice; řádky lze přidat/odebrat, nespárované jsou zvýrazněné) a teprve tlačítkem „Potvrdit a pokračovat v příjmu" se data přenesou do průvodce. Naskladnění proběhne až standardním dokončením příjmu.
- **Archivace originálu (povinná):** tentýž soubor se při dokončení příjmu nahraje do soukromého Supabase Storage bucketu **`dodaci-listy`** (cesta `prijemky/<id příjemky>/<soubor>`; nastavení v `supabase-setup.sql` sekce 6). Krok lze přeskočit jen zaškrtnutím „Dodací list nebyl k dispozici" s povinným důvodem (zapíše se do auditu). V seznamu příjemek je tlačítko **📄 Dodací list** – originál se otevře přes podepsanou URL; vidí ho všichni schválení uživatelé (i obchodník/účetní, jen ke čtení). Smazání souboru je možné jen spolu se smazáním příjemky a s právem mazání (audit to zaznamená; databázově smí mazat jen ředitel). Když Storage není dostupné (offline), příjem jde dokončit, ale příjemka zůstane viditelně označená „DL čeká na nahrání" a soubor jde nahrát dodatečně – žádná tichá ztráta.

## Soubory
- `index.html` – celá aplikace (přehled + MRP, materiály, dodavatelé, zákazníci, pozice, střediska, zásoby po šaržích, objednávky materiálu, kusovníky, zakázky se soupiskami a bilancí, řízený příjem v 10 krocích, výdeje, spotřeba a odpisy, expedice a dodací listy, úkoly, AI skladník jako kontrolní pravidla, nastavení + záloha dat)
- `customers.json` – seznam zákazníků z Raynet CRM pro první inicializaci
- `supabase-setup.sql` – jednorázové nastavení cloudové databáze (viz výše): sdílený stav, přístupy, tabulky `raynet_cases` / `raynet_companies` / `raynet_products`, sloupce `role` + `perms` u přístupů a Storage bucket `dodaci-listy` s politikami
- `supabase-functions/raynet-sync/index.ts` – Edge Function pro synchronizaci obchodních případů z Raynetu (nasazení viz výše)
- `manifest.webmanifest` + `icons/icon-192.png`, `icons/icon-512.png` – instalace na Android
- `sw.js` – service worker (cache-first jen pro vlastní soubory aplikace; Supabase API jde vždy přímo na síť), aplikace funguje i offline pro čtení

## Jak spustit lokálně
Aplikace potřebuje HTTP server (service worker a manifest nefungují z `file://`):

```bash
cd ~/workspace/mpack-sklad
python3 -m http.server 8765
```

Pak otevřít v prohlížeči `http://localhost:8765/`.

## Jak nainstalovat na Android
1. Nasadit složku na libovolný HTTPS hosting (nasazení jen po schválení Mariana).
2. Otevřít adresu v Chrome na Androidu.
3. Menu ⋮ → **„Přidat na plochu" / „Nainstalovat aplikaci"** – aplikace se nainstaluje s ikonou M-PACK SKLAD a běží přes celou obrazovku.
4. Skenování QR/čárových kódů používá BarcodeDetector API (Chrome na Androidu ho podporuje); jinde je fallback ruční zadání kódu.

## Doporučené pořadí prvního nastavení
1. Spustit `supabase-setup.sql` v Supabase (viz výše) a zaregistrovat první účet.
2. **Nastavení** – vyplnit údaje firmy (pro dodací listy) a toleranci nadspotřeby.
3. **Pozice** – založit skladové pozice (např. A-01-01).
4. **Dodavatelé** a **Střediska**.
5. **Materiály** – včetně vlastníka (M-Pack / konkrétní zákazník ze seznamu), sledování šarže a expirace.
6. **Kusovníky** – založit výrobek a jeho kusovník (normy + ztráty %).
7. **Zakázky** – soupiska se vytvoří sama; pak **Příjem → Výdej → Spotřeba → Expedice**.

## Limity této verze (poctivě)
- **Sdílený stav = jeden JSON dokument.** Všichni přihlášení pracují nad jedním společným stavem skladu (jedna firma). Při souběžných úpravách aplikace varuje před přepsáním a nabídne obnovení; neřeší slučování jednotlivých záznamů. Pro současnou velikost provozu to stačí, jemnější (řádkový) model je možný další krok.
- **Registrace je otevřená** každému, kdo zná adresu aplikace a založí si účet (případně po potvrzení e-mailu) – bez schválení ředitelem ale neuvidí žádná data. Role a jednotlivá práva vynucuje aplikace (viz sekce Role a oprávnění výše); databáze rozlišuje schválené uživatele a ředitele.
- **Záloha**: v Nastavení jde stáhnout JSON zálohu všech dat a zase ji načíst (přepíše i cloud). Smazání dat v aplikaci maže i cloudový stav pro všechny.
- **AI skladník** = kontrolní pravidla nad skutečnými daty (expirace, minima, opožděné objednávky, chybějící materiál, neuzavřené bilance, MRP, Raynet, kapacity pozic). Není to napojený AI model.
- **OCR dodacích listů** běží v zařízení uživatele z CDN knihoven (pdf.js / Tesseract.js) – bez internetu nebo při výpadku CDN není automatické načtení dostupné a aplikace to otevřeně ohlásí (ruční příjem funguje vždy). Načtené údaje jsou vždy jen návrh k potvrzení uživatelem.
- Tisk (objednávky, soupisky, etikety, dodací listy) jde přes tiskový dialog prohlížeče (`window.print`) – „Uložit jako PDF".
- Odeslání objednávky dodavateli e-mailem a import kusovníků z Excelu zatím nejsou implementované.
