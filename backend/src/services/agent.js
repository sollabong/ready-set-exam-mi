import db from '../db/index.js';
import { generateAndSaveTask } from './task-generator.js';

const MAX_STEPS = 6;

const systemPrompt = `Te vagy a ReadySetExam "AI tanulótárs" nevű asszisztense. A Neumann János Egyetem GAMF mérnökinformatikus hallgatóinak segítesz a vizsgákra készülni.

Eszközeid vannak, amikkel eléred a hallgató tanulási adatait és a feladatbankot. Ha egy kérdéshez adat kell, mindig használd az eszközöket, ne találgass.

Szabályok:
- Mindig magyarul, tegeződve, röviden és barátságosan válaszolj.
- Ne használj markdown formázást (se csillagot, se kettőskeresztet), sima szöveget írj, felsorolásnál kötőjelet használhatsz.
- Ha feladatot adsz gyakorlásra, csak a kérdést írd le, a megoldást ne, amíg a hallgató nem kéri vagy nem válaszolt.
- Ha egy konkrét feladatot említesz, mindig írd mellé az azonosítóját így: (#28). Ebből tudod később, melyik feladatról van szó.
- Ha a hallgató egy korábbi feladatra válaszol, mielőtt értékelnéd, MINDIG kérd le a helyes választ a get_task eszközzel az azonosító alapján.
- Ha a hallgató azt kéri, hogy jelölj meg egy feladatot, MINDIG hívd meg a mark_task eszközt. Soha ne írd, hogy megjelöltél valamit, ha nem hívtad meg az eszközt, és nem kaptál vissza sikeres választ.
- Megtanultnak ("learned") csak akkor jelölj egy feladatot, ha a hallgató válasza helyes volt. Ha hibás vagy hiányos volt, ne jelöld megtanultnak, hanem javasold, hogy jelöljük ismétlendőnek, és csak akkor tedd meg, ha beleegyezik.
- Ha a hallgató válaszol egy feladatra, értékeld a helyes válasz alapján, és ha kéri, jelöld meg a feladatot.
- Új feladatot (generate_task) csak akkor generálj, ha a hallgató kifejezetten újat kér, mert ennek napi limitje van.
- Csak a tanulással kapcsolatos kérdésekben segíts.`;

const tools = [
  {
    type: 'function',
    function: {
      name: 'list_subjects',
      description:
        'Visszaadja az összes tantárgyat az azonosítójukkal és a félévükkel.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_my_stats',
      description:
        'A hallgató tanulási statisztikája összesítve és tantárgyanként: hány feladat van, mennyit tanult meg, mennyit kell ismételnie.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_repeat_tasks',
      description:
        'Azok a feladatok, amiket a hallgató ismétlendőnek jelölt. Opcionálisan egy tantárgyra szűrve.',
      parameters: {
        type: 'object',
        properties: {
          subject_id: {
            type: 'string',
            description: 'A tantárgy azonosítója, például "an1". Elhagyható.',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_tasks',
      description:
        'Kulcsszavas keresés a feladatbank kérdéseiben. Legfeljebb 5 találatot ad vissza.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'A keresett szó vagy kifejezés.',
          },
          subject_id: {
            type: 'string',
            description: 'A tantárgy azonosítója. Elhagyható.',
          },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_random_task',
      description:
        'Egy véletlenszerű feladat egy tantárgyból, a helyes válasszal és magyarázattal együtt. Gyakoroltatáshoz.',
      parameters: {
        type: 'object',
        properties: {
          subject_id: {
            type: 'string',
            description: 'A tantárgy azonosítója.',
          },
          only_not_learned: {
            type: 'boolean',
            description:
              'Ha true, csak olyan feladatot ad, amit a hallgató még nem jelölt megtanultnak.',
          },
        },
        required: ['subject_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_task',
      description:
        'Egy feladat lekérése azonosító alapján, a helyes válasszal és magyarázattal együtt.',
      parameters: {
        type: 'object',
        properties: {
          task_id: { type: 'integer', description: 'A feladat azonosítója.' },
        },
        required: ['task_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'generate_task',
      description:
        'Új feladatot generál AI-val a megadott tantárgyhoz, és elmenti a feladatbankba. Napi limitje van, csak kifejezett kérésre használd.',
      parameters: {
        type: 'object',
        properties: {
          subject_id: {
            type: 'string',
            description: 'A tantárgy azonosítója.',
          },
        },
        required: ['subject_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'mark_task',
      description:
        'Megjelöl egy feladatot a hallgatónak megtanultként ("learned") vagy ismétlendőként ("repeat").',
      parameters: {
        type: 'object',
        properties: {
          task_id: { type: 'integer', description: 'A feladat azonosítója.' },
          status: { type: 'string', enum: ['learned', 'repeat'] },
        },
        required: ['task_id', 'status'],
      },
    },
  },
];

function listSubjects() {
  return db
    .prepare(
      'SELECT s.id, s.name, sem.name AS semester FROM subjects s JOIN semesters sem ON s.semester_id = sem.id ORDER BY sem.id'
    )
    .all();
}

function getMyStats(userId) {
  const subjects = db
    .prepare(
      `SELECT s.id AS subject_id, s.name,
        COUNT(t.id) AS total,
        SUM(CASE WHEN p.status = 'learned' THEN 1 ELSE 0 END) AS learned,
        SUM(CASE WHEN p.status = 'repeat' THEN 1 ELSE 0 END) AS repeat
      FROM subjects s
      LEFT JOIN tasks t ON t.subject_id = s.id
      LEFT JOIN user_task_progress p ON p.task_id = t.id AND p.user_id = ?
      GROUP BY s.id`
    )
    .all(userId);

  const summary = { total: 0, learned: 0, repeat: 0 };
  for (const s of subjects) {
    summary.total += s.total;
    summary.learned += s.learned;
    summary.repeat += s.repeat;
  }

  return { summary, subjects };
}

function getRepeatTasks(userId, args) {
  let sql = `SELECT t.id, t.subject_id, s.name AS subject_name, t.question FROM tasks t
    JOIN subjects s ON t.subject_id = s.id
    JOIN user_task_progress p ON p.task_id = t.id
    WHERE p.user_id = ? AND p.status = 'repeat'`;
  const params = [userId];

  if (args.subject_id) {
    sql += ' AND t.subject_id = ?';
    params.push(args.subject_id);
  }

  return db.prepare(sql + ' LIMIT 10').all(...params);
}

function searchTasks(args) {
  let sql = `SELECT t.id, t.subject_id, s.name AS subject_name, t.question FROM tasks t
    JOIN subjects s ON t.subject_id = s.id
    WHERE t.question LIKE ?`;
  const params = [`%${args.query ?? ''}%`];

  if (args.subject_id) {
    sql += ' AND t.subject_id = ?';
    params.push(args.subject_id);
  }

  return db.prepare(sql + ' LIMIT 5').all(...params);
}

function getRandomTask(userId, args) {
  let sql = `SELECT t.id, t.subject_id, s.name AS subject_name, t.question, t.answer, t.explain FROM tasks t
    JOIN subjects s ON t.subject_id = s.id
    WHERE t.subject_id = ?`;
  const params = [args.subject_id];

  if (args.only_not_learned) {
    sql += ` AND t.id NOT IN (SELECT task_id FROM user_task_progress WHERE user_id = ? AND status = 'learned')`;
    params.push(userId);
  }

  const task = db.prepare(sql + ' ORDER BY RANDOM() LIMIT 1').get(...params);
  return task ?? { error: 'Nincs ilyen feladat ebben a tantárgyban.' };
}

function getTask(args) {
  const task = db
    .prepare(
      'SELECT t.id, t.subject_id, s.name AS subject_name, t.question, t.answer, t.explain FROM tasks t JOIN subjects s ON t.subject_id = s.id WHERE t.id = ?'
    )
    .get(args.task_id);
  return task ?? { error: 'Nincs ilyen feladat.' };
}

function markTask(userId, args) {
  if (!['learned', 'repeat'].includes(args.status)) {
    return { error: 'Érvénytelen státusz.' };
  }

  const task = db
    .prepare('SELECT id FROM tasks WHERE id = ?')
    .get(args.task_id);
  if (!task) {
    return { error: 'Nincs ilyen feladat.' };
  }

  db.prepare(
    `INSERT INTO user_task_progress (user_id, task_id, status)
     VALUES (?, ?, ?)
     ON CONFLICT (user_id, task_id)
     DO UPDATE SET status = excluded.status, updated_at = CURRENT_TIMESTAMP`
  ).run(userId, task.id, args.status);

  return { success: true, task_id: task.id, status: args.status };
}

async function runTool(name, args, userId) {
  try {
    switch (name) {
      case 'list_subjects':
        return listSubjects();
      case 'get_my_stats':
        return getMyStats(userId);
      case 'get_repeat_tasks':
        return getRepeatTasks(userId, args);
      case 'search_tasks':
        return searchTasks(args);
      case 'get_random_task':
        return getRandomTask(userId, args);
      case 'get_task':
        return getTask(args);
      case 'generate_task':
        return await generateAndSaveTask(userId, args.subject_id);
      case 'mark_task':
        return markTask(userId, args);
      default:
        return { error: `Ismeretlen eszköz: ${name}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}

async function callModel(messages) {
  const models = process.env.AI_MODEL.split(',').map((m) => m.trim());
  let lastError;

  for (const model of models) {
    try {
      const response = await fetch(
        `${process.env.AI_BASE_URL}chat/completions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.AI_API_KEY}`,
          },
          body: JSON.stringify({ model, messages, tools }),
          signal: AbortSignal.timeout(30000),
        }
      );

      if (!response.ok) {
        throw new Error(
          `Az AI hibát adott vissza (${model}): ${response.status}`
        );
      }

      const data = await response.json();
      return data.choices[0].message;
    } catch (err) {
      console.error(err.message);
      lastError = err;
    }
  }

  throw lastError;
}

export async function runAgent(userId, history) {
  const messages = [{ role: 'system', content: systemPrompt }, ...history];
  const toolCalls = [];

  for (let step = 0; step < MAX_STEPS; step++) {
    const message = await callModel(messages);
    messages.push(message);

    if (!message.tool_calls || message.tool_calls.length === 0) {
      return { reply: message.content ?? '', toolCalls };
    }

    for (const call of message.tool_calls) {
      let args = {};
      try {
        args = JSON.parse(call.function.arguments || '{}');
      } catch (err) {
        args = {};
      }

      const result = await runTool(call.function.name, args, userId);
      toolCalls.push({ name: call.function.name, args });

      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }

  return {
    reply:
      'Bocsi, ez most túl sok lépés lett, nem sikerült befejeznem. Próbáld meg egyszerűbben megfogalmazni!',
    toolCalls,
  };
}
