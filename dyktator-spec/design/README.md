# Projekty ekranów

Pliki `*.dc.html` to projekty z kanwy Claude Design. **Traktuj je jako wzór wyglądu i układu, nie jako kod do uruchomienia**: wymagają środowiska edytora (`support.js`), którego tu nie ma.

Jak je czytać:
- cały wygląd jest w stylach inline (kolory, odstępy, rozmiary fontów); przenieś go do komponentów React (np. CSS Modules lub Tailwind),
- `{{nazwa}}` to miejsce na dane wyliczane w bloku `<script type="text/x-dc">` na dole pliku (`renderVals()`), który zawiera też przykładowe dane,
- `<sc-for list="{{x}}" as="y">` to pętla, `<sc-if value="{{x}}">` to warunek.

| Plik | Ekran | Rozmiar |
|---|---|---|
| `Start.dc.html` | Wybór urządzenia | 1280×800 |
| `HostKod.dc.html` | Host: kod gry, czekanie na Zegar | 1280×800 |
| `ZegarKod.dc.html` | Zegar: wpisanie kodu | 1280×800 |
| `Main.dc.html` | Zegar: ekran fazy (głosowanie) | 1280×800 (tablet) |
| `ZegarAgenda.dc.html` | Zegar: ogłoszenie uchwalonej agendy | 1280×800 |
| `Host.dc.html` | Host: panel rundy (głosowanie) | responsywny, projekt 1440 px |
| `HostRole.dc.html` | Host: losowanie ról (tryb gracza) | 1440×900 |

`canvas.json` to układ kanwy, do kodu się nie przyda.
