# Autostopem przez świat

Komputerowy symulator podróży i przetrwania. Projekt przebudowywany od podstaw, z priorytetem dla komputerów PC. Obecny etap to szkielet menu głównego i pierwszego ekranu gry — bez wdrożonych jeszcze mechanik podróży.

## Uruchomienie
Gra działa przez GitHub Pages lub inny hosting statyczny. Nie uruchamiaj przez bezpośrednie otwarcie pliku `index.html` jako `file://`.

## Aktualny etap: interfejs 0.3 – HUD i mapa interaktywna
- leśna stylistyka: ciemna zieleń, brąz, drewno, papier i miedziane akcenty;
- menu główne z oknami ustawień, informacjami o projekcie i wyjściem do menu;
- desktopowy szkielet gry z nawigacją: Świat, Podróż, Postać, Plecak, Telefon, Dziennik, Statystyki i Ustawienia;
- stały pasek HUD na górze: data, godzina, lokalizacja, gotówka, zdrowie, głód, pragnienie, energia i morale;
- interaktywna mapa OpenStreetMap z przybliżaniem, oddalaniem i znacznikami miast;
- pierwsza działająca forma planowania i rozpoczęcia podróży między kilkoma miastami regionu; podróż trwa w czasie rzeczywistym zgodnie ze skalą 1 minuta = 30 minut gry;
- ekran świata łączy mapę okolicy, dziennik oraz podstawowe informacje o podróżniku;
- makieta telefonu z baterią i opisem przyszłych funkcji;
- ustawienia mają zakładki: Dźwięk, Obraz, Rozgrywka, Sterowanie.

## Ustalenia projektowe
### Czas
- 1 minuta rzeczywista = 30 minut w grze (założenie do testów);
- brak ręcznego przyspieszania czasu;
- czas płynie wyłącznie, gdy gra jest uruchomiona; po zamknięciu gry zatrzymuje się;
- oczekiwanie, postoje, przesiadki i jazda zużywają czas w świecie gry.

### Świat i początek
- start gry: Goleniów, Polska;
- data rozpoczęcia: 1 lipca 2026;
- Szczecin pełni rolę domu rodzinnego;
- Polska docelowo obejmie 160 miast (10 na województwo);
- kraje mają być przechowywane w oddzielnych pakietach danych.

### Podróż
- środki transportu: pieszo, autostop, autobus, pociąg, samolot, statek/prom;
- podróż jest planowana jako trasa z odcinkami, a nie teleportacja;
- transport publiczny opiera się na połączeniach, rozkładach, przesiadkach, postojach, czasie i cenie;
- dłuższe i bardziej złożone podróże mogą nieść większe ryzyko komplikacji; szczegółowy system zdarzeń losowych powstanie osobno;
- autostop polega na oczekiwaniu przy drodze i negocjowaniu przejazdu z kierowcą; kierowca może zaoferować tylko fragment trasy, inny kierunek lub zakończyć przejazd wcześniej.

### Prezentacja podróży
- połączenie mapy i dziennika;
- szczegółowość średnia: godziny, postoje, mijane miasta, przesiadki i istotne zdarzenia;
- mapa pokazuje trasę i aktualną pozycję, dziennik zapisuje przebieg etapów.

### Postać i przetrwanie
- potrzeby: zdrowie, głód, pragnienie, energia, higiena i morale;
- śmierć ma być trudna do osiągnięcia i zależeć od krytycznego stanu wszystkich kluczowych potrzeb;
- powrót do domu rodzinnego w Szczecinie pozwala odnowić podstawowe potrzeby.

### Ekwipunek, aktywności i telefon
- przedmioty można kupować, znajdować, otrzymywać lub zdobywać podczas zadań i aktywności na postoju;
- przykład aktywności: podczas kilku godzin oczekiwania na pociąg gracz może zarabiać, np. puszczając bańki na rynku; aktywność może też przynieść przedmiot, np. ładowarkę;
- przedmioty mają opis efektów, masę, zajętość, trwałość/liczbę użyć, cenę i zastosowania;
- telefon ma własny interfejs, stan baterii i aplikacje;
- telefon umożliwia sprawdzanie rozkładów i informacji transportowych również w miejscowościach bez stacji lub dworca;
- rozładowany telefon nie udostępnia swoich funkcji;
- powerbank może doładować telefon;
- możliwość ładowania zależy od środka transportu: np. pociąg i samolot mogą udostępniać zasilanie, podstawowy autobus może go nie mieć;
- ładowarka i kabel mogą być osobnymi przedmiotami.

## Struktura danych i kodu
Docelowo oddzielamy warstwę interfejsu, mechaniki i danych. Każdy kraj ma osobny pakiet danych. Systemy czasu, ekonomii, transportu, przetrwania, ekwipunku, wydarzeń i rozwoju postaci mają być niezależnymi modułami.

## Ważne
Obecny interfejs jest szkieletem i makietą. Nie oznacza, że działają już podróże, bateria telefonu, aktywności, zapis gry, potrzeby, ekonomia czy rozkłady. Mechaniki będą projektowane i wdrażane osobno, etapami.
