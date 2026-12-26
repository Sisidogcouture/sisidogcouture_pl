# Sisi Dog Couture PL — wersja 13 – test REST API (PL / EN)

Projekt dla istniejącego Workera `sisidogcouture-pl` i repozytorium `Sisidogcouture/sisidogcouture_pl`.
Wizualna warstwa strony odrębna od sklepu; zakupy odbywają się na sisidogcouture.com.

## Etap diagnostyczny REST API
To wersja testowa, zachowująca wygląd V12. Pełna synchronizacja REST nie jest jeszcze aktywna: najpierw sprawdzamy autoryzację i strukturę odpowiedzi Shopera.
W Workerze, w Settings → Variables and Secrets, dodaj trzy sekrety: SHOPER_API_USERNAME (login nowego konta webapi), SHOPER_API_PASSWORD (jego hasło), SHOPER_TEST_KEY (osobny losowy klucz o długości minimum 24 znaków). Nie zapisuj sekretów w GitHubie.
Endpoint GET /api/shop-test z nagłówkiem X-Sisi-Test-Key zawierającym osobny klucz testowy sprawdza uwierzytelnienie i odczyt jednego aktywnego produktu. Zwraca tylko status i nazwy/typy pól, bez wartości, tokenów i haseł. Usuń SHOPER_TEST_KEY po testach. Przed produkcyjnym wdrożeniem zostanie dodany właściwy adapter REST po potwierdzeniu semantyki cen, dostępności, wariantów i walut. Obecny endpoint katalogu nadal obsługuje opcjonalny feed XML, ale bez konfiguracji świadomie nie pokazuje fikcyjnych danych.

## Wdrożenie (po akceptacji projektu)
1. Zapisz kopię dotychczasowej zawartości repo. Rozpakuj ZIP, wgraj zawartość katalogu (nie sam ZIP) do głównego katalogu repozytorium. Zachowaj dokładną nazwę i strukturę `public/` i `src/`. Główny plik konfiguracji to `wrangler.jsonc`; nie pozostawiaj drugiego, sprzecznego pliku wrangler.toml.
2. W Cloudflare Workers & Pages wybierz istniejący projekt. Pole Build command może być puste, Deploy command: `npx wrangler deploy`. Cloudflare musi zainstalować zależności npm z package.json (jeśli nie robi tego automatycznie, Build command: `npm install --no-audit --no-fund`).
3. Dopiero po zweryfikowaniu rzeczywistego pliku produktowego XML (Google RSS) z Shopera dodaj w Workerze zmienną typu Secret o nazwie `SHOPER_FEED_URL` z adresem XML. Można to zrobić w Settings > Variables and Secrets. Nie zapisuj sekretów w GitHubie. Akceptowane są adresy HTTPS sklepu na .com lub jego domeny shoparena.pl.
4. Sprawdź endpoint `/api/catalog` i UI. Parser obsługuje RSS Google (g:price w PLN, g:availability, link, tytuł, zdjęcie). Ceny i dostępność na stronie wynikają z danych źródłowych; pamięć podręczna maksymalnie 5 minut na węzeł, ale eksport Shopera może być odświeżany rzadziej. Gdy źródło nie działa — strona nie pokazuje wymyślonych cen ani stanów, podaje link do sklepu. Warianty o identycznym adresie produktu są grupowane; najniższa znana cena jest oznaczona jako „od”, jeśli warianty różnią się ceną. Ostateczny wybór rozmiaru, dostępność oraz cena są w Shoperze.
5. Plik produktowy może nie obejmować wszystkich produktów, jeśli nie są oznaczone do eksportu. Jeśli obecny plan nie udostępnia odpowiedniego pliku albo potrzeba szczegółowych stanów wariantów, zastąp parser integracją z oficjalnym REST API, z uprawnieniami tylko do odczytu. Nie kupuj płatnej aplikacji bez wcześniejszego sprawdzenia.
6. Zostawiono `noindex,follow` w wersji roboczej. Przed produkcyjną publikacją dopracuj canonical, metadane społecznościowe, sitemap, politykę prywatności i indeksowanie. Nie publikuj kopii opisów produktów na dwóch domenach.

## Testy
`npm install`, `npm test`. Testy sprawdzają parser na danych przykładowych, walutę, stany, grupowanie wariantów, odrzucanie nieautoryzowanych URL i odpowiedź przy braku konfiguracji. Nie sprawdzono rzeczywistego feedu ani wdrożenia na koncie Cloudflare; wymagają konfiguracji przez właściciela.

## Formularz kontaktowy
Zastosowano ten sam mechanizm EmailJS co na sisidogcouture.eu (adresat i szablon bez zmiany). Przed uruchomieniem sprawdź, czy nowa domena i ewentualny adres testowy Workers są dozwolone w ustawieniach EmailJS. Plik samodzielnego podglądu nie wysyła prawdziwych maili. Po wdrożeniu przeprowadź test wysyłki.

## Wersja angielska
Strona polska: /, angielska: /en/. Osobny feed Google RSS w języku angielskim i w EUR należy skonfigurować jako sekret SHOPER_FEED_URL_EN. Worker oddziela cache językowe i nie zastępuje brakującego angielskiego feedu polskim. Linki do sklepu prowadzą do rzeczywistej wersji angielskiej na /en_GB/index. Przed produkcyjną publikacją sprawdź oba źródła, zgodność walut i hreflang, a dopiero później usuń noindex.
