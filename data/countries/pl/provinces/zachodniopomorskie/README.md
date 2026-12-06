# Województwo zachodniopomorskie

Dane regionu są rozdzielone według rodzaju informacji. Nie łączymy wszystkich miejscowości i infrastruktury w jeden duży plik.

## Pliki

- `province.json` — metadane regionu i liczby kontrolne.
- `cities.json` — 66 miast.
- `villages.json` — wybrane wsie i miejscowości wiejskie, które są użyteczne jako cele podróży lub punkty na trasach.
- `facilities.json` — porty, przystanie, terminale i lotnisko przypisane do identyfikatorów miejscowości. Używa pola `settlementId`, więc może wskazywać zarówno miasto, jak i wieś.
- `roads.json` — główne korytarze drogowe na poziomie orientacyjnym. Nie zawiera geometrii dróg ani pełnej sieci ulic; przebieg tras wyznacza obecnie OSRM.
- `city.schema.json`, `village.schema.json` — schematy walidacji rekordów.

## Standard rekordu miejscowości

Każdy rekord ma stabilne `id`, nazwę, województwo, powiat, współrzędne, typ oraz tablicę `features`. Wsie mają dodatkowo nazwę gminy i — jeśli udało się ją potwierdzić — identyfikator SIMC.

Współrzędne z PRNG są oznaczone jako `coordinateSource: "PRNG"`. Wartości przybliżone, użyte jako środek miejscowości na mapie, mają `coordinateSource: "approximate-map-centre"` i powinny być stopniowo weryfikowane przed dokładnym planowaniem tras.

## Zasady uzupełniania

1. Nie dodawać fikcyjnych obiektów ani rozkładów jazdy.
2. Nie wpisywać do `facilities.json` obiektu, jeśli nie ma potwierdzenia jego istnienia.
3. Nie utożsamiać przystani jachtowej z lotniskiem ani portu morskiego z terminalem promowym — typy pozostają rozdzielone.
4. Rozkłady, częstotliwości i dokładne przebiegi linii transportowych będą uzupełniane osobno po weryfikacji źródeł.
5. Przy dodawaniu kolejnego województwa zachować ten sam podział plików i nazewnictwo pól.
