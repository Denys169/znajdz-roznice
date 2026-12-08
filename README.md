# Znajdź różnice

Aplikacja internetowa do automatycznego wykrywania różnic między obrazami oraz generowania gry „Znajdź różnice” na podstawie dowolnego zdjęcia.

Projekt wykonany w ramach przedmiotu **Przetwarzanie obrazu**.

🔗 **Demo:** https://denys169.github.io/znajdz-roznice/

## Funkcjonalności

### Wykrywanie różnic
- wczytywanie dwóch obrazów (przeciągnij i upuść lub wybór pliku),
- automatyczne wyznaczanie i zaznaczanie obszarów, które się różnią,
- podgląd wszystkich etapów przetwarzania obrazu,
- regulacja parametrów algorytmu na żywo (filtr Gaussa, próg, otwarcie, zamknięcie, minimalne pole),
- automatyczny dobór progu metodą Otsu,
- zapis wyniku do pliku PNG.

### Gra „Znajdź różnice”
- automatyczne ukrywanie różnic w dowolnym zdjęciu (zmiany na poziomie obiektów: kolor, usunięcie, odbicie, przesunięcie, rozmiar, kopia),
- trzy poziomy trudności i wybór liczby różnic (3–10),
- licznik czasu, błędów i znalezionych różnic,
- podpowiedź oraz pokazanie rozwiązania,
- weryfikacja algorytmu wykrywania na wygenerowanej parze obrazów,
- zapis obu obrazów do pliku PNG.

## Zastosowane metody przetwarzania obrazu

| Metoda | Zastosowanie |
|---|---|
| Konwersja do skali szarości | uproszczenie porównania do jednego kanału |
| Filtr Gaussa (splot, maska separowalna) | redukcja szumu i artefaktów kompresji |
| Odejmowanie obrazów | wyznaczenie obrazu różnicowego |
| Porównanie kanałów RGB | wykrywanie zmian barwy o tej samej jasności |
| Progowanie, metoda Otsu | binaryzacja obrazu różnicowego |
| Erozja, dylatacja, otwarcie, zamknięcie | usuwanie zakłóceń i łączenie fragmentów |
| Etykietowanie spójnych obszarów (8-sąsiedztwo) | wyodrębnienie pojedynczych różnic |
| Segmentacja obiektów (progowanie odległości koloru od tła) | wyszukiwanie obiektów w generatorze gry |
| Operator Sobela | mapa szczegółów w generatorze gry |
| Obraz całkowy | szybkie liczenie średniej w prostokątach |
| Przestrzeń barw HSV | zmiana odcienia fragmentu obrazu |
| Dopasowanie wzorca | odtwarzanie tła po usuniętym obiekcie |
| Interpolacja dwuliniowa | zmiana rozmiaru obiektu |
| Mieszanie z kanałem alfa | wklejanie obiektów bez widocznych krawędzi |

Wszystkie algorytmy zostały zaimplementowane samodzielnie, z operacjami bezpośrednio na pikselach obrazu, bez zewnętrznych bibliotek do przetwarzania obrazu.

## Struktura projektu

```
znajdz-roznice/
├── index.html              – strona główna
├── css/
│   └── style.css           – wygląd aplikacji
├── js/
│   ├── przetwarzanie.js    – podstawowe operacje przetwarzania obrazu
│   ├── wykrywanie.js       – algorytm wykrywania różnic
│   ├── generator.js        – generator gry
│   ├── przyklad.js         – przykładowa para obrazów
│   └── main.js             – obsługa interfejsu i logika gry
└── README.md
```

## Technologie

HTML, CSS, JavaScript (Canvas API). Aplikacja działa w całości w przeglądarce – nie wymaga serwera ani instalacji.

## Uruchomienie

Wystarczy otworzyć plik `index.html` w przeglądarce lub skorzystać z wersji online (link powyżej).

## Autor

[Denys169](https://github.com/Denys169)
