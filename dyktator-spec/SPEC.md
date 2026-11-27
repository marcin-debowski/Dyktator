# Dyktator – specyfikacja aplikacji (v1)

Aplikacja webowa wspierająca grę towarzyską „Dyktator” rozgrywaną **na żywo** (gracze fizycznie chodzą do Pokoju Gry, karty agend są fizyczne). Aplikacja nie rozgrywa gry za graczy – jest narzędziem mistrza gry (hosta) i publiczną tablicą z czasem i wynikami.

Język interfejsu: **polski**. Nazwy frakcji: **Demokraci**, **Komuniści**, **Neutralni**.

---

## 1. Urządzenia i role ekranów

| Urządzenie | Widok | Kto widzi | Co zawiera |
|---|---|---|---|
| Laptop hosta | **Host** | tylko mistrz gry (+ gracze podczas losowania ról) | wszystkie tajne dane i sterowanie grą |
| Tablet | **Zegar** | wszyscy | wyłącznie informacje publiczne |

Oba widoki to ta sama aplikacja; wybór na ekranie startowym.

### Parowanie (kod gry)
1. Start → „Host” → serwer tworzy grę i 4-cyfrowy **kod gry**, host widzi go dużym krojem + status „Czekam na połączenie Zegara…”.
2. Start → „Zegar” → pole na 4 cyfry (klawiatura numeryczna) → „Połącz z grą” aktywne po wpisaniu 4 cyfr; zły kod = komunikat „Nie ma gry o tym kodzie. Sprawdź kod na laptopie hosta.”
3. Po połączeniu host widzi „Zegar połączony” i przycisk „Dalej”. Host może „Wygenerować nowy kod” (rozłącza dotychczasowy Zegar).
4. Zegar po odświeżeniu strony ma się sam połączyć ponownie (kod w localStorage).

---

## 2. Zasady gry (wersja zaimplementowana)

### Gracze i role (domyślnie 12 graczy)
- **Demokraci**: zwykli Demokraci, **Doktor**, **Detektyw**
- **Komuniści**: **Dyktator** + 2 zwykłych Komunistów
- **Neutralni**: **Agent Specjalny**, **Szaleniec**
- Domyślna pula dla 12: 5× Demokrata, Doktor, Detektyw, 2× Komunista, Dyktator, Agent Specjalny, Szaleniec. Host może edytować pulę w ustawieniach (liczba ról = liczba graczy).
- **Ranking** = stała kolejność graczy ustalona przy tworzeniu gry (host wpisuje imiona i ustawia kolejność drag&drop). Wyznacza kolejność losowania ról i kolejność liderów.

### Wiedza na start
- Zwykli Komuniści widzą siebie nawzajem i wiedzą, kto jest Dyktatorem.
- Dyktator **nie** wie, kto jest Komunistą.
- Pozostali znają tylko własną rolę.

### Talia agend
- 10 demokratycznych + 20 komunistycznych, **fizyczne karty**. Aplikacja nie losuje kart – host klika tylko wynik. Talia nie może się wyczerpać (max 9 rund × 3 karty < 30), więc nie śledzimy talii.

### Przebieg rundy
1. **Wybór zastępcy** (limit 15 min): lider wskazuje zastępcę w Pokoju Gry, host klika gracza.
   - Ograniczenie kadencji (jak Secret Hitler): zastępcą nie może zostać **lider ani zastępca ostatniego zatwierdzonego rządu**. Takie osoby są wyszarzone. Lider nie może wskazać siebie ani martwego gracza.
   - Upłynięcie czasu → host dostaje monit „Czas minął – przekazać rolę lidera?”; po potwierdzeniu lider przechodzi na następnego żyjącego gracza (to **nie** liczy się jako odrzucone głosowanie).
2. **Głosowanie** (limit 15 min): każdy żyjący gracz oddaje u hosta głos **Za / Przeciw**; brak głosu = nieważny. W tej fazie gracze zgłaszają też hostowi **akcje specjalne** (patrz niżej).
   - Na koniec głosowania (host klika „Zakończ głosowanie”) aplikacja w tej kolejności:
     1. rozstrzyga akcje specjalne (ochrona Doktora → strzały),
     2. unieważnia głosy graczy zabitych w tej rundzie,
     3. liczy: **Za > Przeciw → przyjęte**, w przeciwnym razie (także remis) **odrzucone**,
     4. publikuje na Zegarze wynik i listę zabitych (bez ich ról).
   - Jeśli zginął **lider** → głosowanie unieważnione, lider przechodzi na następnego żyjącego, nowa faza wyboru zastępcy (bez zwiększania licznika odrzuceń).
   - Jeśli zginął **zastępca** → głosowanie unieważnione, ten sam lider wybiera nowego zastępcę (bez zwiększania licznika).
3. **Odrzucone** → licznik odrzuconych +1, lider przechodzi na następnego żyjącego gracza, wracamy do kroku 1.
   - **Drugie odrzucenie z rzędu** → **losowa agenda**: host odkrywa wierzchnią kartę i klika wynik (oznaczony jako „losowa”). Licznik odrzuceń wraca do 0, ograniczenia kadencji zostają wyczyszczone.
4. **Przyjęte** → faza **Agenda**: lider dostaje 3 fizyczne karty, odrzuca 1, zastępca wybiera 1 z 2. Host klika „Uchwalono demokratyczną” / „Uchwalono komunistyczną”. W tej fazie **nie wolno** zgłaszać akcji specjalnych (UI je blokuje). Licznik odrzuceń → 0.
5. **Koniec rundy**: Zegar pokazuje pełnoekranowe ogłoszenie agendy, sprawdzenie warunków zwycięstwa, następny lider = kolejny żyjący gracz po bieżącym liderze, nowa runda.

### Akcje specjalne (zgłaszane hostowi tylko w fazie Głosowania)
- **Zwykły Komunista**: 1 strzał na **całą grę** (każdy z dwóch osobno). Dyktator nie strzela.
- **Agent Specjalny**: 1 strzał na **rundę**.
- **Doktor**: co rundę chroni 1 gracza; strzał w chronionego nie zabija.
- **Detektyw**: co rundę sprawdza frakcję 1 gracza; host od razu widzi wynik i przekazuje go ustnie. **Dyktator wychodzi jako Demokrata.** Neutralni wychodzą jako „Neutralny”.
- Martwi gracze nie wykonują akcji. Strzał zablokowany przez Doktora **nie** jest ogłaszany na Zegarze (widzi go tylko host w dzienniku) – zrób z tego przełącznik w ustawieniach.
- Zabicie **Szaleńca** odnotuj w dzienniku jako jego cel osiągnięty (punktacji nie liczymy).
- Wyeliminowany gracz natychmiast opuszcza grę w milczeniu (to zasada fizyczna – aplikacja tylko oznacza go jako martwego).

### Warunki końca gry
- **5 agend demokratycznych** → wygrywają Demokraci.
- **5 agend komunistycznych i Dyktator nie żyje** → wygrywają Demokraci (nie ma komu przejąć władzy).
- **5 agend komunistycznych i Dyktator żyje** → faza **Ostatnia szansa** (limit 5 min): wszyscy żyjący gracze wspólnie wskazują, kto jest Dyktatorem; host wpisuje głosy (kto na kogo). Głos Dyktatora się nie liczy. Wygrywa kandydat z największą liczbą głosów; remis = przegrana Demokratów. Trafienie → wygrywają Demokraci, pudło → Komuniści.
- Śmierć Dyktatora **nie** kończy gry ani nie jest ujawniana (Zegar pokazuje tylko „Gracz X został wyeliminowany”).
- Punktacji końcowej **nie** liczymy.

---

## 3. Ekrany

Gotowe projekty są w folderze `design/` (patrz `design/README.md`). Ekrany oznaczone „do zaprojektowania” zrób w tym samym stylu.

### Wspólne
- **Start** (`design/Start.dc.html`): logo, pytanie „Czym jest to urządzenie?”, dwa duże kafelki: Zegar (złoty akcent), Host (czerwona ramka).

### Zegar (tablet 1280×800, poziomo)
- **Wpisanie kodu** (`ZegarKod.dc.html`).
- **Poczekalnia** (do zaprojektowania): „Połączono z grą, czekamy na hosta” + logo.
- **Ekran fazy** (`Main.dc.html`) – główny widok przez całą grę:
  - nagłówek: logo, numer rundy,
  - środek: nazwa fazy (Wybór zastępcy / Głosowanie / Wybór agendy / Ostatnia szansa), **duży timer mm:ss**, podpowiedź co robić, karty „Lider → Zastępca” (zastępca „—” dopóki nie wybrany),
  - dwa paski agend: Demokraci x/5 (niebieskie sloty), Komuniści x/5 (czerwone sloty),
  - licznik odrzuconych głosowań (kropki) + ostrzeżenie „Kolejne odrzucenie = losowa agenda” gdy licznik = 1,
  - prawa kolumna: lista graczy w kolejności rankingu (martwi przekreśleni), znaczniki Lider/Zastępca, „x / y żyje”, „Kolejni liderzy” (3 następni żyjący).
  - Timer w ostatniej minucie zmienia kolor na czerwony; po zerze pokazuje „Czas minął” (pauza, dopóki host nie zdecyduje).
- **Ogłoszenie** (`ZegarAgenda.dc.html`): pełnoekranowe, pokazywane ~10 s albo do kolejnej akcji hosta. Warianty:
  - Uchwalono agendę demokratyczną / komunistyczną (kolor frakcji; nowy slot podświetlony); dopisek „(losowa)” przy losowej; ostrzeżenie przy 4/5,
  - wynik głosowania (Przyjęte / Odrzucone, liczby Za/Przeciw) – do zaprojektowania,
  - eliminacje po głosowaniu („Wyeliminowano: Gracz X”, bez ról) – pasek na dole ogłoszenia,
  - **Ostatnia szansa** – do zaprojektowania: „Komuniści uchwalili 5 agend. Demokraci, wskażcie Dyktatora!” + timer,
  - **Koniec gry** – do zaprojektowania: zwycięska frakcja na pełnym ekranie; dopiero tu Zegar ujawnia wszystkie role.

### Host (laptop, strona responsywna, projekt 1440 px)
- **Kod gry** (`HostKod.dc.html`).
- **Ustawienia gry** (do zaprojektowania): lista graczy (dodaj/usuń/zmień nazwę, kolejność drag&drop = ranking), pula ról (liczniki per rola, walidacja: suma = liczba graczy, dokładnie 1 Dyktator), czasy faz (domyślnie 15 / 15 / 5 min), PIN hosta (4 cyfry), przełącznik „ogłaszaj uratowanie przez Doktora”.
- **Losowanie ról** (`HostRole.dc.html`) – tryb gracza na laptopie hosta:
  - lewa kolumna: kolejka wg rankingu (wylosował / teraz / czeka),
  - środek: „Teraz losuje: Gracz X”, zakryte karty (tyle, ile ról zostało w puli, potasowane). Klik → karta się odwraca: frakcja, nazwa roli, opis umiejętności; Komunista widzi „Twój sojusznik: … · Dyktator: …”,
  - pole na PIN gracza (4 cyfry, opcjonalny) do późniejszego podglądu roli + przycisk „Zapamiętałem, zakryj” → kolejny gracz,
  - wyjście do panelu hosta tylko po PIN-ie hosta,
  - po ostatnim graczu → panel rundy.
  - Opisy ról na karcie:
    - Demokrata: „Nie dopuść do uchwalenia 5 agend komunistycznych. Uchwalcie 5 demokratycznych.”
    - Doktor: „Co rundę chronisz jednego gracza przed strzałem. Zgłoś to hostowi w trakcie głosowania.”
    - Detektyw: „Co rundę sprawdzasz u hosta frakcję jednego gracza. Dyktator wyjdzie Ci jako Demokrata.”
    - Komunista: „Przejmijcie władzę: 5 agend komunistycznych. Masz 1 strzał na całą grę.”
    - Dyktator: „Doprowadź komunistów do władzy i przeżyj. Nie wiesz, kto jest komunistą.”
    - Agent Specjalny: „Co rundę możesz oddać 1 strzał. Twój cel: dwaj komuniści, którzy nie są Dyktatorem.”
    - Szaleniec: „Wygrywasz, jeśli zostaniesz wyeliminowany.”
- **Sprawdź rolę** (do zaprojektowania): gracz wybiera siebie z listy, wpisuje swój PIN, widzi swoją kartę; dostępne z panelu hosta przyciskiem.
- **Panel rundy** (`Host.dc.html`) – główny widok hosta:
  - pasek górny: logo, numer rundy, kroki fazy (Wybór zastępcy → Głosowanie → Agenda → Koniec rundy), timer + **Pauza**, **+1 min**, **Cofnij**, **Ukryj tajne dane** (zasłania role i akcje, np. gdy ktoś podejdzie),
  - **tabela graczy**: imię, rola (kolor frakcji), status (Żyje / Lider / Zastępca / Cel strzału / Wyeliminowany), w fazie Głosowania przyciski Za / Przeciw / Brak per gracz; w fazie Wyboru zastępcy klik w wiersz = wybór zastępcy (niedozwoleni wyszarzeni),
  - **Wynik głosowania**: liczniki Za / Przeciw / Nieważne na żywo, informacja o głosach do unieważnienia, prognoza wyniku, „Zakończ głosowanie”,
  - **Strzały i umiejętności** (aktywne tylko w Głosowaniu): wybór strzelca (tylko ci, którym zostały strzały, z informacją ile), wybór celu, „Zgłoś strzał”; analogicznie „Doktor chroni” i „Detektyw sprawdza” (wynik od razu). Lista zgłoszeń z możliwością usunięcia przed zakończeniem głosowania,
  - **Agenda** (aktywne tylko w fazie Agenda / losowej agendy): dwa duże przyciski frakcji + skrót stanu (agendy, odrzucone x/2, Dyktator żyje/nie żyje),
  - **Dziennik**: wszystkie zdarzenia z godziną.
- **Ostatnia szansa – host** (do zaprojektowania): lista żyjących z licznikiem wskazań, „Rozstrzygnij”.
- **Koniec gry – host** (do zaprojektowania): zwycięzca, pełne role, „Nowa gra (ci sami gracze)”.

---

## 4. Architektura (propozycja)

- **Frontend**: React + TypeScript + Vite, jeden build z trasami `/`, `/host`, `/zegar`.
- **Backend**: Node + TypeScript + WebSocket (`ws` lub Socket.IO) jako **jedyne źródło prawdy**. Serwer serwuje też zbudowany frontend.
- **Uruchamianie**: gra jest na wyjeździe – musi działać **bez internetu**. Serwer startuje na laptopie hosta (`npm start`), tablet łączy się po Wi-Fi/hotspocie pod `http://<ip-laptopa>:3000`. Wyświetl ten adres na ekranie kodu gry. (Opcjonalnie później: deploy w chmurze.)
- **Model stanu: event sourcing**. Host wysyła akcje (`NOMINATE_DEPUTY`, `CAST_VOTE`, `REPORT_SHOT`, `END_VOTING`, `ENACT_AGENDA`, …); serwer waliduje je wobec zasad, dopisuje do logu zdarzeń, a stan = `reduce(events)`. Dzięki temu **Cofnij** = usunięcie ostatniego zdarzenia, a dziennik jest za darmo.
- **Bezpieczeństwo danych**: serwer wysyła Zegarowi wyłącznie **przefiltrowany stan publiczny** (bez ról, bez akcji specjalnych, bez wyników Detektywa). Role nigdy nie trafiają do przeglądarki Zegara (aż do końca gry).
- **Timer**: serwer przechowuje `endsAt` (timestamp) lub `pausedRemainingMs`; klienci liczą odliczanie lokalnie.
- **Trwałość**: po każdym zdarzeniu zapis logu do pliku JSON – restart serwera lub odświeżenie strony nie gubi gry.
- **Logika gry jako czyste funkcje** w osobnym module (`game/`), pokryta testami jednostkowymi (Vitest): rotacja lidera z pomijaniem martwych, kadencje, liczenie głosów (remis = odrzucenie, unieważnienie głosów zabitych), 2 odrzucenia → losowa agenda, rozstrzyganie strzałów z ochroną Doktora, limity strzałów, warunki zwycięstwa (wszystkie trzy warianty 5 agend komunistycznych), Ostatnia szansa (remis = wygrana komunistów, głos Dyktatora ignorowany).

---

## 5. Styl wizualny

- Ciemny, „plakatowy”: tło `#141417`, powierzchnie `#1E1E23`, `#2A2A31`, obramowania `#3A3A42`, tekst `#F2EDE4`, tekst drugorzędny `#C9C3B8` / `#A8A29A`.
- Akcent / aktywna faza: złoty `#E9B949` (tekst na nim `#2B2414`).
- Demokraci: `#4A86E0` (sloty), jasny `#7FB0F5`, tło `#15233A`.
- Komuniści: `#D6453B` (sloty), jasny `#F07A6E`, tło `#3A1513`.
- Neutralni: `#A97BC9`, jasny `#D8B4F0`, tło `#2A1C33`.
- Sukces `#2F7A4A` / `#9FD8B0`.
- Fonty: **Oswald** (nagłówki, timer, wielkie litery, rozstrzelone) + **Inter** (tekst). Dołącz je lokalnie (gra ma działać offline) – np. przez `@fontsource`.
- Duże cele dotykowe (min. 44 px), timer czytelny z kilku metrów.

---

## 6. Poza zakresem v1
- Punktacja i ranking między grami.
- Telefony graczy (role są losowane na laptopie hosta).
- Zgłaszanie strzałów poza fazą głosowania.
