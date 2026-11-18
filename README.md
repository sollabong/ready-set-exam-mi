# ready-set-exam-mi

Beadandó projekt – NJE GAMF mérnökinformatikus képzés.

A ReadySetExam egy vizsgákra való felkészülést segítő webalkalmazás. A felhasználó kiválaszt egy tantárgyat, véletlenszerű gyakorló feladatokat kap, és megjelölheti, melyiket tanulta meg, illetve melyiket kell még ismételnie. A dashboardon követheti a haladását.

A **ready-set-exam-mi** változatban a feladatokat mesterséges intelligencia (MI) is tudja generálni: az adatbázisból kért feladatok mellett egy gombnyomással új, MI által írt feladatot is kérhetsz.

## Funkciók

- Regisztráció, belépés (JWT token), jelszócsere, fióktörlés
- Tantárgyak félévek szerint csoportosítva
- Véletlenszerű feladat a kiválasztott tantárgyból (132 feladat, tantárgyanként 11)
- **MI-feladat:** új feladat generálása a kiválasztott tantárgyhoz (Google Gemini)
- Haladás követése: megtanult / ismétlendő feladatok
- Statisztika a dashboardon

## Tech stack

- **Frontend:** React (Vite), React Router, Axios
- **Backend:** Node.js, Express
- **Adatbázis:** SQLite (better-sqlite3)
- **Hitelesítés:** JWT (jsonwebtoken), bcryptjs
- **MI:** Google Gemini API (OpenAI-kompatibilis végponton keresztül)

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

Az MI-s feladatgeneráláshoz kell egy Gemini API kulcs, amit ingyen, bankkártya nélkül kérhetsz a https://aistudio.google.com/apikey oldalon. Írd be a `.env` fájlba az `AI_API_KEY` mögé. Kulcs nélkül az alkalmazás működik, csak az MI-s gomb ad hibaüzenetet.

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

| Változó                   | Hol             | Alapértelmezés                                | Leírás                                                                              |
| ------------------------- | --------------- | --------------------------------------------- | ----------------------------------------------------------------------------------- |
| `PORT`                    | `backend/.env`  | `5000`                                        | A backend portja                                                                    |
| `CORS_ORIGIN`             | `backend/.env`  | `http://localhost:5173`                       | A frontend címe                                                                     |
| `DB_PATH`                 | `backend/.env`  | `./data/ready-set-exam.db`                    | Az SQLite adatbázis helye                                                           |
| `JWT_SECRET`              | `backend/.env`  | – (kötelező)                                  | A tokenek aláírásához használt titkos kulcs                                         |
| `AI_API_KEY`              | `backend/.env`  | –                                             | Gemini API kulcs                                                                    |
| `AI_BASE_URL`             | `backend/.env`  | Gemini OpenAI-kompatibilis címe               | Az MI szolgáltató API címe                                                          |
| `AI_MODEL`                | `backend/.env`  | `gemini-3.5-flash-lite,gemini-3.1-flash-lite` | Modellek vesszővel elválasztva; ha az első nem elérhető, a következővel próbálkozik |
| `AI_DAILY_LIMIT_PER_USER` | `backend/.env`  | `10`                                          | Napi MI-feladat limit felhasználónként                                              |
| `AI_DAILY_LIMIT_GLOBAL`   | `backend/.env`  | `200`                                         | Napi MI-feladat limit az egész alkalmazásra                                         |
| `VITE_API_URL`            | `frontend/.env` | `http://localhost:5000/api`                   | A backend API címe                                                                  |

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
| GET     | `/api/ai/limit`         | ✔            | Mai MI-keret                        |
| POST    | `/api/ai/tasks`         | ✔            | Új MI-feladat generálása            |

## MI-feladatgenerálás és költségvédelem

A backend a kiválasztott tantárgy nevét, 3 véletlenszerű meglévő feladatot (példának) és a tantárgy már létező kérdéseit küldi el a modellnek, hogy hasonló stílusú, de új feladatot kapjunk. A generált feladat bekerül a közös feladatbankba (`source = 'ai'`), így később az adatbázisból kért feladatok között is megjelenhet, és a haladás-követés is működik rá.

Hogy egy bot vagy egy túl lelkes felhasználó ne merítse ki a keretet:

- MI-feladatot csak bejelentkezett felhasználó kérhet.
- Napi limit van felhasználónként és az egész alkalmazásra.
- IP-alapú rate limit: percenként legfeljebb 5 MI-kérés, 15 percenként legfeljebb 20 belépési/regisztrációs próbálkozás.
- Az ingyenes Gemini keret bankkártya nélkül nem tud számlát generálni, a limit elérésekor egyszerűen hibát ad.
