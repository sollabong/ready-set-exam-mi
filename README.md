# ready-set-exam-mi

Beadandó projekt – NJE GAMF mérnökinformatikus képzés.

A ReadySetExam egy vizsgákra való felkészülést segítő webalkalmazás. A **ready-set-exam-mi** változatban a gyakorló feladatokat nem egy előre feltöltött adatbázisból olvassuk be, hanem mesterséges intelligencia (LLM) generálja őket a kiválasztott tantárgyhoz.

## Tech stack

- **Frontend:** React (Vite), React Router, Axios
- **Backend:** Node.js, Express
- **Adatbázis:** SQLite
- **MI:** OpenAI-kompatibilis API (alapértelmezés: Google Gemini ingyenes keret)

## Költségvédelem

- Feladatot csak bejelentkezett felhasználó generálhat.
- A generált feladatok mentésre kerülnek és újrahasznosulnak.
- Napi limit felhasználónként és globálisan, valamint IP-alapú rate limit.
