# Autostopem przez świat

Pierwszy prototyp przeglądarkowej gry podróżniczej. Projekt działa w czystym HTML, CSS i JavaScript — bez frameworków i bez płatnych usług.

## Uruchomienie
Otwórz `index.html` przez hosting statyczny (np. GitHub Pages). Dane miast i zdarzeń są ładowane z katalogu `data/`, więc uruchamianie bezpośrednio jako `file://` może blokować pobieranie JSON.

## Co zawiera wersja 0.1
- start wyprawy w Szczecinie: 1 lipca 2026;
- 18 miast wojewódzkich;
- podróż pieszo, autostopem, autobusem i pociągiem;
- podstawowe potrzeby podróżnika;
- dziennik, statystyki i zapis w pamięci przeglądarki.

## Ważne
Odległości są obecnie szacunkami obliczanymi na podstawie współrzędnych miast, a czasy i ceny są symulacyjne. Nie są to dane z rozkładów jazdy ani dokładna mapa dróg. W kolejnych wersjach należy zastąpić je zweryfikowanymi trasami i rozbudować system wydarzeń.

Zapis gry jest lokalny dla przeglądarki i urządzenia. Nie synchronizuje się między urządzeniami.
