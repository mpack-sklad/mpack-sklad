# M-PACK SKLAD – WMS AI PREMIUM (vlastní kód, mimo Lovable)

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

## Zákazníci z Raynet CRM
- Soubor `customers.json` obsahuje štíhlý export firem z Raynetu (název, IČO, DIČ, adresa, e-mail, telefon + kontaktní osoby). Při **prvním** spuštění s prázdným cloudovým stavem se jeho obsah vloží do stavu aplikace (`state.customers`) – jen jednou.
- V aplikaci je nová sekce **Zákazníci** (jen prohlížení: hledání podle názvu/IČO/města, kontakty). Hledatelný výběr ze zákazníků (datalist, povolený i volný text) se nabízí u vlastníka materiálu („Který zákazník"), u zákazníka zakázky (= příjemce expedice) a u zákazníka objednávky.
- Produkty z Raynetu (16) se do materiálů **neimportují** – zatím zůstávají jen v exportu.

## Soubory
- `index.html` – celá aplikace (přehled + MRP, materiály, dodavatelé, zákazníci, pozice, střediska, zásoby po šaržích, objednávky materiálu, kusovníky, zakázky se soupiskami a bilancí, řízený příjem v 10 krocích, výdeje, spotřeba a odpisy, expedice a dodací listy, úkoly, AI skladník jako kontrolní pravidla, nastavení + záloha dat)
- `customers.json` – seznam zákazníků z Raynet CRM pro první inicializaci
- `supabase-setup.sql` – jednorázové nastavení cloudové databáze (viz výše)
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
- **Registrace je otevřená** každému, kdo zná adresu aplikace a založí si účet (případně po potvrzení e-mailu) – RLS rozlišuje jen přihlášený/nepřihlášený, ne role. Pozvánky a role (admin/skladník) jsou další krok.
- **Záloha**: v Nastavení jde stáhnout JSON zálohu všech dat a zase ji načíst (přepíše i cloud). Smazání dat v aplikaci maže i cloudový stav pro všechny.
- **AI skladník** = kontrolní pravidla nad skutečnými daty (expirace, minima, opožděné objednávky, chybějící materiál, neuzavřené bilance, MRP). Není to napojený AI model.
- **OCR dodacích listů není připojené** – aplikace to v modulu AI skladník otevřeně uvádí, nic nesimuluje.
- Tisk (objednávky, soupisky, etikety, dodací listy) jde přes tiskový dialog prohlížeče (`window.print`) – „Uložit jako PDF".
- Odeslání objednávky dodavateli e-mailem a import kusovníků z Excelu zatím nejsou implementované.
