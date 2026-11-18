# ready-set-exam-mi

Beadandó projekt – NJE GAMF mérnökinformatikus képzés.

A ReadySetExam egy vizsgákra való felkészülést segítő webalkalmazás. A felhasználó kiválaszt egy tantárgyat, véletlenszerű gyakorló feladatokat kap, és megjelölheti, melyiket tanulta meg, illetve melyiket kell még ismételnie. A dashboardon követheti a haladását.

A **ready-set-exam-mi** változat célja, hogy a feladatokat mesterséges intelligencia is tudja generálni. Ez a funkció még fejlesztés alatt áll.

## Funkciók

- Regisztráció, belépés (JWT token), jelszócsere, fióktörlés
- Tantárgyak félévek szerint csoportosítva
- Véletlenszerű feladat a kiválasztott tantárgyból (132 feladat, tantárgyanként 11)
- Haladás követése: megtanult / ismétlendő feladatok
- Statisztika a dashboardon

## Tech stack

- **Frontend:** React (Vite), React Router, Axios
- **Backend:** Node.js, Express
- **Adatbázis:** SQLite (better-sqlite3)
- **Hitelesítés:** JWT (jsonwebtoken), bcryptjs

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

| Változó        | Hol             | Alapértelmezés              | Leírás                                      |
| -------------- | --------------- | --------------------------- | ------------------------------------------- |
| `PORT`         | `backend/.env`  | `5000`                      | A backend portja                            |
| `CORS_ORIGIN`  | `backend/.env`  | `http://localhost:5173`     | A frontend címe                             |
| `DB_PATH`      | `backend/.env`  | `./data/ready-set-exam.db`  | Az SQLite adatbázis helye                   |
| `JWT_SECRET`   | `backend/.env`  | – (kötelező)                | A tokenek aláírásához használt titkos kulcs |
| `VITE_API_URL` | `frontend/.env` | `http://localhost:5000/api` | A backend API címe                          |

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
