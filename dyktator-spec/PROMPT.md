Zbuduj aplikację webową do prowadzenia gry towarzyskiej „Dyktator” według specyfikacji w `SPEC.md`. Projekty ekranów są w folderze `design/` (przeczytaj najpierw `design/README.md`).

Najważniejsze wymagania:
- Dwa widoki jednej aplikacji: **Host** (laptop mistrza gry, wszystkie tajne dane i sterowanie) i **Zegar** (tablet, tylko informacje publiczne), łączone 4-cyfrowym kodem gry.
- Serwer Node + WebSocket jest jedynym źródłem prawdy. Uruchamiamy go na laptopie hosta i musi działać **offline w sieci lokalnej**, bo gramy na wyjeździe.
- Stan gry trzymaj jako log zdarzeń (event sourcing): umożliwia to Cofnij, dziennik i odtworzenie gry po restarcie (zapis do pliku JSON).
- Zegar nigdy nie dostaje ról ani akcji specjalnych: serwer wysyła mu przefiltrowany stan publiczny.
- Logikę zasad napisz jako czyste funkcje i pokryj testami (Vitest), zwłaszcza przypadki brzegowe wypisane w SPEC.md, sekcja 4.
- Wygląd odwzoruj z plików `design/`, a ekrany oznaczone „do zaprojektowania” zrób w tym samym stylu (sekcja 5).

Zanim zaczniesz pisać kod:
1. Przeczytaj całą specyfikację i wszystkie pliki z `design/`.
2. Wypisz mi plan: strukturę folderów, model stanu i listę zdarzeń, kolejność pracy.
3. Zadaj pytania tylko o to, czego specyfikacja naprawdę nie rozstrzyga.

Potem buduj etapami i po każdym etapie daj znać, jak go uruchomić i sprawdzić:
1. Logika gry i testy.
2. Serwer, parowanie kodem i synchronizacja Host ↔ Zegar.
3. Ekrany Zegara.
4. Ekrany Hosta: ustawienia, losowanie ról, panel rundy, Ostatnia szansa, koniec gry.
5. Instrukcja uruchomienia na wyjeździe w README: jak odpalić serwer na laptopie i jaki adres wpisać na tablecie.
