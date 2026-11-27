# Dyktator – aplikacja mistrza gry

Aplikacja do prowadzenia gry towarzyskiej „Dyktator” na żywo. Jeden serwer na laptopie hosta, dwa widoki:

- **Host** (laptop): role, głosy, strzały, agendy, dziennik. Wszystkie tajne dane.
- **Zegar** (tablet): czas fazy, lider i zastępca, agendy, kto żyje. Tylko informacje publiczne.

Działa **bez internetu**. Wystarczy, że laptop i tablet są w tej samej sieci Wi-Fi albo tablet jest podłączony do hotspotu laptopa.

---

## Na wyjazd: jak uruchomić

### Przed wyjazdem (raz, z internetem)

1. Zainstaluj **Node.js 20 lub nowszy** z <https://nodejs.org>.
2. W folderze aplikacji uruchom:
   ```
   npm install
   npm start
   ```
   `npm install` pobiera biblioteki i fonty. Bez internetu nie zadziała, więc trzeba to zrobić przed wyjazdem.
3. Gdy Windows zapyta o **zaporę (Firewall) dla Node.js**, zaznacz **sieci prywatne** i kliknij „Zezwól”. Bez tego tablet się nie połączy.
4. Otwórz na tablecie adres wypisany w konsoli i sprawdź, czy działa. Potem zamknij serwer (Ctrl+C).

### Na miejscu (offline)

1. **Sieć.** Połącz laptop i tablet z tym samym Wi-Fi. Jeśli Wi-Fi nie ma, włącz na laptopie hotspot (Windows: *Ustawienia → Sieć i Internet → Hotspot mobilny*) i podłącz do niego tablet. Hotspot działa także bez internetu.
2. **Serwer.** Na laptopie kliknij dwukrotnie `Dyktator.bat` albo w terminalu w folderze aplikacji uruchom `npm start`. Konsola wypisze adresy:
   ```
     DYKTATOR – serwer gry działa

     Ten laptop (Host):   http://localhost:3000/host
     Tablet (Zegar) – wpisz w przeglądarce:
         http://192.168.137.1:3000/zegar
   ```
3. **Laptop.** Otwórz w przeglądarce `http://localhost:3000` i wybierz **Host**. Pojawi się 4-cyfrowy kod gry i adres dla tabletu.
4. **Tablet.** W przeglądarce (Chrome / Safari) wpisz adres **z konsoli albo z ekranu kodu na laptopie**, np. `http://192.168.137.1:3000/zegar`. Pamiętaj o `http://` i `:3000`. Wpisz kod gry i kliknij „Połącz z grą”.
5. Na laptopie kliknij „Dalej”, ustaw graczy, pulę ról i PIN hosta, potem rozlosuj role.

Adres zależy od sieci. Przy hotspocie Windows to zwykle `192.168.137.1`, w domowym Wi-Fi coś w stylu `192.168.0.x`. Zawsze bierz adres z konsoli albo z ekranu kodu gry.

### Wskazówki

- **Tablet poziomo**, ustaw wyłączanie ekranu na „nigdy” (albo jak najdłużej). Przeglądarka po zwykłym `http://` nie może sama blokować wygaszania.
- **Pełny ekran:** Zegar przechodzi na pełny ekran sam po dotknięciu „Połącz z grą” (albo kafelka „Zegar” na starcie). W nagłówku, obok numeru rundy, jest przełącznik: ⛶ włącza pełny ekran, a na pełnym ekranie w tym samym miejscu jest ikona „zmniejsz”, która wraca do zwykłego widoku.
- **Na iPadzie** (i dla pewności na każdym tablecie) dodaj stronę do ekranu głównego: Safari → Udostępnij → „Do ekranu początkowego”, Chrome → ⋮ → „Dodaj do ekranu głównego”. Ikona otwiera wtedy Zegar od razu, bez paska przeglądarki.
- **Odświeżenie strony nic nie psuje.** Zegar pamięta kod i sam się połączy, host wraca do swojej gry.
- **Odłączenie Zegara na tablecie:** przytrzymaj logo „DYKTATOR” w lewym górnym rogu przez 2 sekundy i potwierdź „Odłącz”. Tablet wróci do ekranu wpisywania kodu. Z laptopa to samo zrobi „Wygeneruj nowy kod”.
- **Restart serwera nic nie psuje.** Każde zdarzenie jest od razu zapisywane do `data/games/<id>.json`. Po ponownym `npm start` gra jest dalej tam, gdzie była.
- **Laptop padł albo trzeba zmienić urządzenie hosta?** Na innym urządzeniu można przejąć grę kodem gry i PIN-em hosta.
- Inny port: `set PORT=8080 && npm start` (Windows) albo `PORT=8080 npm start` (Mac/Linux).

### Gdy tablet się nie łączy

1. Czy oba urządzenia są w tej samej sieci? Tablet nie może być w danych komórkowych.
2. Czy adres zaczyna się od `http://` (nie `https://`) i kończy na `:3000/zegar`?
3. Zapora Windows: *Zabezpieczenia Windows → Zapora → Zezwalaj aplikacji przez zaporę* → zaznacz **Node.js** dla sieci prywatnych. Jeśli sieć jest oznaczona jako *publiczna*, przełącz ją na *prywatną* albo zaznacz też publiczne.
4. Jeśli konsola pokazuje kilka adresów, spróbuj kolejnych. Karty wirtualne (VirtualBox, WSL) są wypisane na końcu.

---

## Uruchomienie w Dockerze

Zamiast `npm start` można uruchomić gotowy kontener. Node.js nie jest wtedy potrzebny, wystarczy Docker Desktop.

1. Sprawdź adres laptopa w Wi-Fi: w terminalu `ipconfig` → „Adres IPv4” karty Wi-Fi, np. `192.168.0.56`.
2. W folderze aplikacji uruchom (PowerShell):
   ```powershell
   $env:PUBLIC_URL="http://192.168.0.56:3000"; docker compose up -d --build
   ```
   W bashu: `PUBLIC_URL=http://192.168.0.56:3000 docker compose up -d --build`.
   Możesz też wpisać `PUBLIC_URL=http://192.168.0.56:3000` do pliku `.env` obok `docker-compose.yml` i uruchamiać samo `docker compose up -d`.
3. Laptop: `http://localhost:3000/host`. Tablet: `http://192.168.0.56:3000/zegar`. Ten sam adres pokaże ekran kodu gry.

- `PUBLIC_URL` jest potrzebne, bo w kontenerze serwer nie zna adresu laptopa w sieci i bez tego pokazałby tabletowi wewnętrzny adres Dockera.
- Zapisy gier są w wolumenie `dyktator-data`, więc przetrwają restart i przebudowę kontenera.
- Zatrzymanie: `docker compose down`. Gry zostają w wolumenie; `docker compose down -v` usuwa je też.
- Logi: `docker logs -f dyktator`. Stan: `docker ps` (kolumna STATUS pokazuje `healthy`).
- **Nie uruchamiaj jednocześnie `npm start`.** Oba chcą port 3000, a wtedy tablet trafia na ten drugi serwer. Inny port: `$env:HOST_PORT="3001"` i `PUBLIC_URL` z `:3001`.
- Jeśli tablet się nie łączy, zezwól w zaporze Windows na **Docker Desktop Backend** w sieciach prywatnych.
- Obraz zbudowany z internetem działa potem offline. Przed wyjazdem zrób raz `docker compose build`.

---

## Jak grać w aplikacji (skrót dla hosta)

| Faza | Co robi host |
|---|---|
| Wybór zastępcy | Klik w gracza w tabeli = zastępca. Wyszarzeni są niedozwoleni (kadencja, martwi). Po czasie pojawi się monit „przekazać rolę lidera?”. |
| Głosowanie | Za / Przeciw / Brak przy każdym graczu. Strzały, ochronę Doktora i sprawdzenie Detektywa zgłasza się w panelu „Strzały i umiejętności” (wynik Detektywa jest widoczny od razu). Na koniec „Zakończ głosowanie”. |
| Agenda | „Uchwalono demokratyczną / komunistyczną” po fizycznym wyborze kart (albo wierzchnia karta przy losowej agendzie). |
| Ostatnia szansa | Wpisz, kogo wskazuje każdy żyjący gracz, potem „Rozstrzygnij”. |

- **Cofnij** usuwa ostatnie zdarzenie: głos, strzał, koniec głosowania, agendę…
- **Ukryj tajne dane** zasłania role, akcje i tajne wpisy dziennika, np. gdy ktoś podejdzie do laptopa.
- **☰ Menu** zawiera: Sprawdź rolę (gracz wpisuje swój PIN), kod gry i nowy kod (rozłącza Zegar), porzucenie gry.

Interpretacje zasad, które przyjęliśmy tam, gdzie specyfikacja ich nie rozstrzygała:

- Umiejętności „co rundę” liczą się **do uchwalenia agendy**, także przez kilka głosowań po odrzuceniach. Ochrona Doktora obowiązuje przez całą rundę, dopóki Doktor żyje.
- Ograniczenie kadencji: przy **5 lub mniej żyjących** zablokowany jest tylko ostatni zastępca. Gdy nie zostaje nikt dozwolony, ograniczenie przestaje działać.
- Doktor może chronić siebie i tę samą osobę wiele razy.
- Strzał zablokowany przez Doktora jest zużyty. Strzał wycofany przed końcem głosowania nie jest zużyty.
- Po losowej agendzie lider nie przesuwa się drugi raz, bo przesunął się już przy odrzuceniu.
- Role są przypisywane w chwili startu losowania (zapisane w zdarzeniu). Wybór karty tylko odkrywa rolę, dzięki czemu Komunista losujący jako pierwszy od razu widzi sojusznika i Dyktatora.

---

## Dla programisty

```
npm run dev        # serwer (port 3000, auto-restart) + Vite z HMR na :5173
npm test           # testy Vitest: zasady gry, widok publiczny, serwer + WebSocket
npm run typecheck  # TypeScript
npm run build      # zbudowanie frontendu do dist/
npm run serve      # sam serwer, bez budowania
```

W trybie `dev` otwieraj `http://localhost:5173`, a na tablecie `http://<ip>:5173/zegar`.

### Struktura

```
game/       czysta logika gry (bez I/O) + testy
  types.ts        stan, zdarzenia, komendy
  rules.ts        rotacja lidera, kadencje, głosy, strzały, zwycięstwo, Ostatnia szansa
  commands.ts     decide(stan, komenda) → zdarzenie | błąd (cała walidacja)
  reducer.ts      apply(stan, zdarzenie), replay(zdarzenia) + wpisy dziennika
  publicView.ts   toPublicState(): biała lista pól dla Zegara
shared/     protokół WebSocket
server/     HTTP (serwuje dist/) + WebSocket, pokoje, zapis do data/games/*.json
web/        React + Vite: Start, Host (host/), Zegar (zegar/)
```

### Architektura w skrócie

- **Event sourcing.** Host wysyła komendę → `decide()` waliduje ją wobec zasad → zdarzenie trafia do logu → `stan = replay(log)`. Cofnij usuwa ostatnie zdarzenie. Losowość (tasowanie ról) jest zapisana w zdarzeniu, więc odtworzenie z pliku daje identyczny stan.
- **Serwer jest jedynym źródłem prawdy.** Klienci nic nie liczą sami. Host dostaje pełny stan, Zegar tylko `toPublicState()`: bez ról, PIN-ów, głosów, akcji i wyników Detektywa. Role trafiają do Zegara dopiero w fazie końca gry. Testy sprawdzają to zarówno na poziomie funkcji, jak i na prawdziwym połączeniu WebSocket.
- **Uprawnienia hosta.** Przy tworzeniu gry serwer wydaje token, który laptop trzyma w `localStorage`. Bez tokenu (albo kodu i PIN-u hosta) nie da się wysyłać komend ani zobaczyć ról.
- **Timer.** Serwer trzyma `limitMs / elapsedMs / runningSince`. Klienci liczą odliczanie lokalnie z poprawką na różnicę zegarów (`serverNow` w każdej wiadomości).
