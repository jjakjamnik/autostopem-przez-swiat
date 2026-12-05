# Autostopem przez świat

Przeglądarkowy symulator podróży i przetrwania, rozwijany w czystym HTML, CSS i JavaScript. Projekt pozostaje bezpłatny w utrzymaniu: GitHub Pages + statyczne pliki JSON.

## Uruchomienie
Gra działa przez GitHub Pages lub inny hosting statyczny. Dane są pobierane przez `fetch()`, więc nie należy uruchamiać jej przez bezpośrednie otwarcie pliku `index.html` jako `file://`.

## Aktualny prototyp
- start wyprawy w Szczecinie: 1 lipca 2026, godz. 08:00;
- Polska: 160 miast, po 10 na województwo;
- trzy zagraniczne punkty demonstracyjne: Berlin, Ystad i Kopenhaga;
- potrzeby podróżnika, ekwipunek, dziennik, statystyki i lokalny zapis gry;
- podstawowe środki podróży: pieszo, autostop, autobus i pociąg.

## Architektura danych
- `data/world/` — indeks świata i waluty;
- `data/countries/<kod kraju>/` — dane poszczególnych krajów;
- `cities.json` — lokalizacje i współrzędne;
- `infrastructure.json` — dworce, lotniska i porty;
- `routes.json` — odcinki i połączenia;
- `timetables.json` — kursy, dni, godziny, czasy i ceny;
- `data/systems/` — wspólne zasady czasu, transportu i ekonomii.

Polska jest pakietem podstawowym. Niemcy, Szwecja i Dania są obecnie punktami demonstracyjnymi przygotowanymi pod przyszłe rozszerzenia. Samo dodanie kraju do indeksu nie oznacza jeszcze, że jego transport jest grywalny.

## Czas i waluta — założenia prototypu
- 1 minuta rzeczywista = 1 godzina w grze;
- bazowa waluta: PLN;
- stały kurs testowy: 1 EUR = 1 USD = 4 PLN.

## Testowanie rozkładu jazdy
Wybierz połączenie obsługiwane w prototypie (np. Szczecin → Stargard, Wałcz → Poznań albo Poznań → Wrocław), następnie wybierz autobus lub pociąg. Z listy kursów wybierz godzinę i kup bilet. Gra najpierw odlicza oczekiwanie do odjazdu, a potem czas przejazdu. Przykładowy kurs Poznań → Wrocław autobusem o 19:00 pozwala sprawdzić mechanikę oczekiwania.

Walutę wyświetlania można zmienić w górnym pasku. Saldo i ceny są wewnętrznie przechowywane w PLN; EUR i USD są tylko przeliczeniem prezentacyjnym.

## Ograniczenia
Rozkład w `data/countries/pl/timetables.json` jest przykładową symulacją do testowania mechaniki, a nie rzeczywistym rozkładem przewoźników. Dystanse na obecnej mapie są orientacyjne, a sieć transportowa obejmuje na razie tylko wybrane przykładowe odcinki. Nie wszystkie 160 miast ma jeszcze rozkłady. Docelowo połączenia i czasy przejazdów będą wynikały z pełniejszej sieci dróg, kolei, lotnisk i portów.

Zapis gry jest lokalny dla przeglądarki i urządzenia; nie synchronizuje się między urządzeniami.
