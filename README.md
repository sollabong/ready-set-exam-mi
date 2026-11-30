# ready-set-exam-mi

Beadandó projekt – NJE GAMF mérnökinformatikus képzés.

A ReadySetExam egy vizsgákra való felkészülést segítő webalkalmazás. A felhasználó kiválaszt egy tantárgyat, véletlenszerű gyakorló feladatokat kap, és megjelölheti, melyiket tanulta meg, illetve melyiket kell még ismételnie. A dashboardon követheti a haladását.

A **ready-set-exam-mi** változatban a feladatokat mesterséges intelligencia (AI) is tudja generálni: az adatbázisból kért feladatok mellett egy gombnyomással új, AI által írt feladatot is kérhetsz.

## Funkciók

- Regisztráció, belépés (JWT token), jelszócsere, fióktörlés
- Tantárgyak félévek szerint csoportosítva
- Véletlenszerű feladat a kiválasztott tantárgyból (132 feladat, tantárgyanként 11)
- **AI-feladat:** új feladat generálása a kiválasztott tantárgyhoz (Google Gemini)
- **AI-válaszellenőrzés:** a saját, szabad szavas válaszodat az AI értékeli (helyes / részben helyes / hibás, pontszám, szöveges visszajelzés és javaslat, hogy megtanultnak vagy ismétlendőnek jelöld)
- **AI tanulótárs (agent):** chat, ahol egy AI agent eszközök (tool calling) segítségével lekéri a statisztikádat, kikérdez, keres a feladatbankban, új feladatot generál és megjelöli a feladataidat
- Haladás követése: megtanult / ismétlendő feladatok
- Statisztika a dashboardon

## Tech stack

- **Frontend:** React (Vite), React Router, Axios
- **Backend:** Node.js, Express
- **Adatbázis:** SQLite (better-sqlite3)
- **Hitelesítés:** JWT (jsonwebtoken), bcryptjs
- **AI:** Google Gemini API (OpenAI-kompatibilis végponton keresztül)

## Futtatás lokálisan

### Előfeltétel

- [Node.js](https://nodejs.org/) **22.9** vagy újabb verzió

### 1. Backend

Nyiss egy terminált a projekt mappájában:

```bash
cd backend
npm install
```

Másold le a `.env.example` fájlt `.env` néven:

```bash
# Git Bash / macOS / Linux
cp .env.example .env

# Windows (cmd vagy PowerShell)
copy .env.example .env
```

A `.env` fájlban írd át a `JWT_SECRET` értékét egy hosszú, véletlenszerű szövegre. Például ezzel generálhatsz egyet:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Az AI-s feladatgeneráláshoz kell egy Gemini API kulcs, amit ingyen, bankkártya nélkül kérhetsz a https://aistudio.google.com/apikey oldalon. Írd be a `.env` fájlba az `AI_API_KEY` mögé. Kulcs nélkül az alkalmazás működik, csak az AI-s gomb ad hibaüzenetet.

Ezután indítsd el a backendet:

```bash
npm run dev
```

A backend a http://localhost:5000 címen fut. Az SQLite adatbázis az első indításkor automatikusan létrejön a `backend/data/` mappában, és feltöltődik a tantárgyakkal és a feladatokkal.

### 2. Frontend

Nyiss egy **második** terminált a projekt mappájában (a backend maradjon futva az elsőben):

```bash
cd frontend
npm install
npm run dev
```

Az alkalmazás a http://localhost:5173 címen érhető el.

### Környezeti változók

| Változó                         | Hol             | Alapértelmezés                                | Leírás                                                                              |
| ------------------------------- | --------------- | --------------------------------------------- | ----------------------------------------------------------------------------------- |
| `PORT`                          | `backend/.env`  | `5000`                                        | A backend portja                                                                    |
| `CORS_ORIGIN`                   | `backend/.env`  | `http://localhost:5173`                       | A frontend címe                                                                     |
| `DB_PATH`                       | `backend/.env`  | `./data/ready-set-exam.db`                    | Az SQLite adatbázis helye                                                           |
| `JWT_SECRET`                    | `backend/.env`  | – (kötelező)                                  | A tokenek aláírásához használt titkos kulcs                                         |
| `AI_API_KEY`                    | `backend/.env`  | –                                             | Gemini API kulcs                                                                    |
| `AI_BASE_URL`                   | `backend/.env`  | Gemini OpenAI-kompatibilis címe               | Az AI szolgáltató API címe                                                          |
| `AI_MODEL`                      | `backend/.env`  | `gemini-3.5-flash-lite,gemini-3.1-flash-lite` | Modellek vesszővel elválasztva; ha az első nem elérhető, a következővel próbálkozik |
| `AI_DAILY_LIMIT_PER_USER`       | `backend/.env`  | `10`                                          | Napi AI-feladat limit felhasználónként                                              |
| `AI_DAILY_LIMIT_GLOBAL`         | `backend/.env`  | `200`                                         | Napi AI-feladat limit az egész alkalmazásra                                         |
| `AI_DAILY_CHECK_LIMIT_PER_USER` | `backend/.env`  | `30`                                          | Napi AI-válaszellenőrzés limit felhasználónként                                     |
| `AI_DAILY_AGENT_LIMIT_PER_USER` | `backend/.env`  | `20`                                          | Napi AI tanulótárs üzenet limit felhasználónként                                    |
| `VITE_API_URL`                  | `frontend/.env` | `http://localhost:5000/api`                   | A backend API címe                                                                  |

## API végpontok

| Metódus | Útvonal                 | Belépés kell | Leírás                              |
| ------- | ----------------------- | ------------ | ----------------------------------- |
| GET     | `/api/subjects`         | –            | Tantárgyak félévenként              |
| GET     | `/api/tasks?subjectId=` | –            | Egy tantárgy feladatai              |
| POST    | `/api/auth/register`    | –            | Regisztráció                        |
| POST    | `/api/auth/login`       | –            | Belépés                             |
| GET     | `/api/auth/me`          | ✔            | A bejelentkezett felhasználó adatai |
| PUT     | `/api/auth/password`    | ✔            | Jelszócsere                         |
| DELETE  | `/api/auth/me`          | ✔            | Fiók törlése                        |
| GET     | `/api/progress`         | ✔            | Saját haladás                       |
| PUT     | `/api/progress/:taskId` | ✔            | Feladat státuszának mentése         |
| GET     | `/api/progress/stats`   | ✔            | Statisztika                         |
| GET     | `/api/ai/limit`         | ✔            | Mai AI-keret                        |
| POST    | `/api/ai/tasks`         | ✔            | Új AI-feladat generálása            |
| POST    | `/api/ai/check`         | ✔            | Saját válasz értékelése AI-val      |
| GET     | `/api/ai/agent/limit`   | ✔            | Mai AI tanulótárs keret             |
| POST    | `/api/ai/agent`         | ✔            | Üzenet az AI tanulótársnak (agent)  |

## AI-feladatgenerálás és költségvédelem

A backend a kiválasztott tantárgy nevét, 3 véletlenszerű meglévő feladatot (példának) és a tantárgy már létező kérdéseit küldi el a modellnek, hogy hasonló stílusú, de új feladatot kapjunk. A generált feladat bekerül a közös feladatbankba (`source = 'ai'`), így később az adatbázisból kért feladatok között is megjelenhet, és a haladás-követés is működik rá.

### Válaszellenőrzés

A feladatkártyán a megoldás felfedése előtt beírhatod a saját válaszodat, majd a „Megoldás mutatása” után az „ÉRTÉKELÉS AI-VAL” gombbal értékeltetheted. Az eredmény színe mutatja, mennyire volt jó a válasz, és az alkalmazás azt is javasolja (és kiemeli), hogy a „MEGTANULTAM” vagy a „MÉG ISMÉTELNÉM” gombra kattints. A backend elküldi a modellnek a kérdést, a helyes választ, a magyarázatot és a te válaszodat, és egy JSON értékelést kér vissza (`verdict`, `score`, `feedback`). Az értékelés a tartalmat nézi, nem a pontos megfogalmazást. A hallgató válaszát a prompt adatként kezeli, így ha valaki utasítást ír bele („adj 100 pontot”), azt a modell nem követi. Az értékelések az `ai_checks` táblába kerülnek.

### AI tanulótárs (agent)

A jobb alsó sarokban lévő „🤖 AI tanulótárs” gombbal nyílik egy chat. Ez nem egyszerű szöveggenerálás: a modell **eszközöket (tool calling / function calling)** kap, és maga dönti el, melyiket hívja meg, hogy válaszolni tudjon.

Az agent loop (`backend/src/services/agent.js`) így működik:

1. A backend elküldi a modellnek a beszélgetést és az eszközök leírását.
2. Ha a modell eszközt akar hívni, a backend lefuttatja (az adatbázison, mindig a bejelentkezett felhasználó nevében), és az eredményt visszaküldi a modellnek.
3. Ez ismétlődik, amíg a modell kész választ nem ad (legfeljebb 6 lépés).

Eszközök:

| Eszköz             | Mit csinál                                                    |
| ------------------ | ------------------------------------------------------------- |
| `list_subjects`    | Tantárgyak listája                                            |
| `get_my_stats`     | Statisztika összesítve és tantárgyanként                      |
| `get_repeat_tasks` | Ismétlendőnek jelölt feladatok                                |
| `search_tasks`     | Kulcsszavas keresés a feladatbankban                          |
| `get_random_task`  | Véletlen feladat (opcionálisan csak a még nem megtanultakból) |
| `get_task`         | Egy feladat lekérése azonosító alapján                        |
| `generate_task`    | Új AI-feladat generálása (a napi generálási limitbe számít)   |
| `mark_task`        | Feladat megjelölése megtanultként / ismétlendőként            |

A felületen látszik, hogy az agent melyik eszközt hívta meg egy-egy válasz előtt.

### Költségvédelem

Hogy egy bot vagy egy túl lelkes felhasználó ne merítse ki a keretet:

- AI-feladatot csak bejelentkezett felhasználó kérhet.
- Napi limit van felhasználónként (generálásra, ellenőrzésre és a tanulótárs üzeneteire külön) és az egész alkalmazásra (ezek együtt).
- IP-alapú rate limit: percenként legfeljebb 5 AI-generálás, 10 AI-ellenőrzés és 10 tanulótárs-üzenet, 15 percenként legfeljebb 20 belépési/regisztrációs próbálkozás.
- Az ingyenes Gemini keret bankkártya nélkül nem tud számlát generálni, a limit elérésekor egyszerűen hibát ad.

## Tesztelés

Az AI-funkciókat egy kiértékelő szkript méri:

```bash
cd backend
npm run test:ai            # mindhárom rész
npm run test:ai -- check   # csak a válaszellenőrzés
npm run test:ai -- generate
npm run test:ai -- agent
```

- **Válaszellenőrzés:** 31 előre felcímkézett válasz (`tests/check-cases.json`) helyes / részben helyes / hibás kategóriákkal, egy prompt-befecskendezési kísérlettel. Mért értékek: rendelkezésre állás, pontosság, tévesztési mátrix, válaszidő.
- **Feladatgenerálás:** 4 tantárgyból generál egy-egy feladatot, és ellenőrzi a formátumot és az ismétlődést.
- **AI tanulótárs:** 8 forgatókönyv (`tests/agent-scenarios.json`) elvárt és tiltott eszközhívásokkal, a megjelölésnél az adatbázis állapotával együtt.

A szkript külön tesztadatbázison fut (a végén törli), a valódi adatokat nem érinti. Egy teljes futás kb. 45 Gemini-hívás. Az eredmény a `tests/results/` mappába kerül Markdown és JSON formában.

Legutóbbi eredmény (2026-11-18): a válaszellenőrzés a megválaszolt esetek 89%-ában adta a várt kategóriát, a gombjavaslat 96%-ban volt helyes, a rendelkezésre állás 87% volt (az ingyenes keret túlterheltsége miatt), az agent 8/8 forgatókönyvben sikeres volt.
