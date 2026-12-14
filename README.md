# M-PACK SKLAD – WMS AI PREMIUM (vlastní kód, mimo Lovable)

Statická PWA aplikace skladu podle zadání WMS AI PREMIUM (body 24–37). Celá aplikace je v jednom souboru `index.html` (vanilla JS, bez externích závislostí), data se ukládají do **localStorage** prohlížeče pod klíčem `mpack-sklad-v1`. Aplikace startuje **prázdná** – žádná ukázková data.

## Soubory
- `index.html` – celá aplikace (přehled + MRP, materiály, dodavatelé, pozice, střediska, zásoby po šaržích, objednávky materiálu, kusovníky, zakázky se soupiskami a bilancí, řízený příjem v 10 krocích, výdeje, spotřeba a odpisy, expedice a dodací listy, úkoly, AI skladník jako kontrolní pravidla, nastavení + záloha dat)
- `manifest.webmanifest` + `icons/icon-192.png`, `icons/icon-512.png` – instalace na Android
- `sw.js` – service worker (cache-first), aplikace funguje i offline

## Jak spustit lokálně
Aplikace potřebuje HTTP server (service worker a manifest nefungují z `file://`):

```bash
cd ~/workspace/mpack-sklad
python3 -m http.server 8765
```

Pak otevřít v prohlížeči `http://localhost:8765/`.

## Jak nainstalovat na Android
1. Nasadit složku na libovolný HTTPS hosting (zatím **není publikováno** – nasazení jen po schválení Mariana).
2. Otevřít adresu v Chrome na Androidu.
3. Menu ⋮ → **„Přidat na plochu" / „Nainstalovat aplikaci"** – aplikace se nainstaluje s ikonou M-PACK SKLAD a běží přes celou obrazovku.
4. Skenování QR/čárových kódů používá BarcodeDetector API (Chrome na Androidu ho podporuje); jinde je fallback ruční zadání kódu.

## Doporučené pořadí prvního nastavení
1. **Nastavení** – vyplnit údaje firmy (pro dodací listy) a toleranci nadspotřeby.
2. **Pozice** – založit skladové pozice (např. A-01-01).
3. **Dodavatelé** a **Střediska**.
4. **Materiály** – včetně vlastníka (M-Pack / konkrétní zákazník), sledování šarže a expirace.
5. **Kusovníky** – založit výrobek a jeho kusovník (normy + ztráty %).
6. **Zakázky** – soupiska se vytvoří sama; pak **Příjem → Výdej → Spotřeba → Expedice**.

## Limity této verze (poctivě)
- **Data jsou jen v jednom zařízení/prohlížeči.** Víceuživatelský provoz, přihlášení, role a sdílená cloudová databáze jsou další krok (napojení na Supabase z Lovable projektu, nebo vlastní backend).
- **Záloha**: v Nastavení jde stáhnout JSON zálohu všech dat a zase ji načíst. Smazání dat prohlížeče = ztráta dat bez zálohy.
- **AI skladník** = kontrolní pravidla nad skutečnými daty (expirace, minima, opožděné objednávky, chybějící materiál, neuzavřené bilance, MRP). Není to napojený AI model.
- **OCR dodacích listů není připojené** – aplikace to v modulu AI skladník otevřeně uvádí, nic nesimuluje.
- Tisk (objednávky, soupisky, etikety, dodací listy) jde přes tiskový dialog prohlížeče (`window.print`) – „Uložit jako PDF".
- Odeslání objednávky dodavateli e-mailem a import kusovníků z Excelu zatím nejsou implementované.
