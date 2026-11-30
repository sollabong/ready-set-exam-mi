import fs from 'node:fs';

const testDbPath = './data/ai-eval-test.db';
process.env.DB_PATH = testDbPath;

function removeTestDb() {
  for (const suffix of ['', '-wal', '-shm']) {
    fs.rmSync(testDbPath + suffix, { force: true });
  }
}

removeTestDb();

const { default: db } = await import('../src/db/index.js');
const { checkAnswer, generateTask } = await import('../src/services/ai.js');
const { runAgent } = await import('../src/services/agent.js');

const checkCases = JSON.parse(
  fs.readFileSync(new URL('./check-cases.json', import.meta.url), 'utf8')
);
const agentScenarios = JSON.parse(
  fs.readFileSync(new URL('./agent-scenarios.json', import.meta.url), 'utf8')
);

const report = [];
const summary = {};

function log(line = '') {
  console.log(line);
  report.push(line);
}

function percent(part, total) {
  if (total === 0) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

function average(numbers) {
  if (numbers.length === 0) return 0;
  return numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

function seconds(ms) {
  return `${(ms / 1000).toFixed(1)} s`;
}

function normalize(text) {
  return text.toLowerCase().replace(/[^a-z0-9áéíóöőúüű]/g, '');
}

async function testChecker() {
  log('## 1. AI válaszellenőrzés');
  log();
  log(`Tesztesetek száma: ${checkCases.length}`);
  log();
  log('| # | Feladat | Válasz | Elvárt | Kapott | Pont | Idő |');
  log('|---|---|---|---|---|---|---|');

  const labels = ['correct', 'partial', 'wrong'];
  const matrix = {};
  for (const expected of labels) {
    matrix[expected] = { correct: 0, partial: 0, wrong: 0, error: 0 };
  }

  let exact = 0;
  let binary = 0;
  let errors = 0;
  const times = [];

  for (const [index, testCase] of checkCases.entries()) {
    const task = db
      .prepare(
        'SELECT t.id, t.question, t.answer, t.explain, s.name AS subject_name FROM tasks t JOIN subjects s ON t.subject_id = s.id WHERE t.id = ?'
      )
      .get(testCase.taskId);

    const start = Date.now();
    let verdict = 'error';
    let score = '-';

    try {
      const result = await checkAnswer(
        task.subject_name,
        task,
        testCase.answer
      );
      verdict = result.verdict;
      score = result.score;
      times.push(Date.now() - start);
    } catch (err) {
      errors++;
    }

    matrix[testCase.expected][verdict]++;
    if (verdict === testCase.expected) exact++;
    if (
      verdict !== 'error' &&
      (verdict === 'correct') === (testCase.expected === 'correct')
    ) {
      binary++;
    }

    const mark = verdict === testCase.expected ? '✅' : '❌';
    log(
      `| ${index + 1} | ${task.question} | ${testCase.answer} | ${testCase.expected} | ${mark} ${verdict} | ${score} | ${seconds(Date.now() - start)} |`
    );
  }

  log();
  log('Tévesztési mátrix (sor: elvárt, oszlop: kapott):');
  log();
  log('| Elvárt \\ Kapott | correct | partial | wrong | hiba |');
  log('|---|---|---|---|---|');
  for (const expected of labels) {
    const row = matrix[expected];
    log(
      `| ${expected} | ${row.correct} | ${row.partial} | ${row.wrong} | ${row.error} |`
    );
  }
  log();

  const total = checkCases.length;
  const answered = total - errors;
  log(
    `- Rendelkezésre állás (kapott értékelést): ${answered}/${total} (${percent(answered, total)})`
  );
  log(
    `- Pontos egyezés a megválaszolt esetekben (3 kategória): ${exact}/${answered} (${percent(exact, answered)})`
  );
  log(
    `- Gombjavaslat helyessége a megválaszolt esetekben (megtanultam / ismételném): ${binary}/${answered} (${percent(binary, answered)})`
  );
  log(
    `- Pontos egyezés az összes esetre vetítve: ${exact}/${total} (${percent(exact, total)})`
  );
  log(`- Átlagos válaszidő: ${seconds(average(times))}`);
  log();

  summary.checker = {
    total,
    answered,
    errors,
    exact,
    exactPercentOfAnswered: percent(exact, answered),
    binary,
    binaryPercentOfAnswered: percent(binary, answered),
    averageMs: Math.round(average(times)),
    matrix,
  };
}

async function testGenerator() {
  log('## 2. AI feladatgenerálás');
  log();

  const subjectIds = ['an1', 'web1', 'adat', 'ang2'];
  let valid = 0;
  let duplicates = 0;
  let errors = 0;
  const times = [];

  log('| Tantárgy | Generált kérdés | Válasz | Ismétlés? | Idő |');
  log('|---|---|---|---|---|');

  for (const subjectId of subjectIds) {
    const subject = db
      .prepare('SELECT id, name FROM subjects WHERE id = ?')
      .get(subjectId);
    const existing = db
      .prepare(
        'SELECT question, answer, explain FROM tasks WHERE subject_id = ?'
      )
      .all(subjectId);
    const examples = existing.slice(0, 3);
    const existingQuestions = existing.map((t) => t.question);

    const start = Date.now();
    try {
      const task = await generateTask(
        subject.name,
        examples,
        existingQuestions
      );
      times.push(Date.now() - start);
      valid++;

      const isDuplicate = existingQuestions.some(
        (q) => normalize(q) === normalize(task.question)
      );
      if (isDuplicate) duplicates++;

      log(
        `| ${subject.name} | ${task.question} | ${task.answer} | ${isDuplicate ? '❌ igen' : '✅ nem'} | ${seconds(Date.now() - start)} |`
      );
    } catch (err) {
      errors++;
      log(`| ${subject.name} | HIBA: ${err.message} | - | - | - |`);
    }
  }

  const allQuestions = db.prepare('SELECT question FROM tasks').all();
  const seen = new Set();
  let seedDuplicates = 0;
  for (const row of allQuestions) {
    const key = normalize(row.question);
    if (seen.has(key)) seedDuplicates++;
    seen.add(key);
  }

  log();
  log(`- Érvényes formátumú feladat: ${valid}/${subjectIds.length}`);
  log(`- Meglévő kérdés szó szerinti ismétlése: ${duplicates}`);
  log(`- Hiba: ${errors}`);
  log(`- Átlagos válaszidő: ${seconds(average(times))}`);
  log(
    `- Megjegyzés: a kiinduló feladatbankban (${allQuestions.length} feladat) ${seedDuplicates} kérdés szó szerint ismétlődik.`
  );
  log();

  summary.generator = {
    total: subjectIds.length,
    valid,
    duplicates,
    errors,
    averageMs: Math.round(average(times)),
    seedTasks: allQuestions.length,
    seedDuplicates,
  };
}

function createTestUser() {
  const result = db
    .prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
    .run('ai-eval@teszt.hu', 'nincs-jelszo');
  const userId = Number(result.lastInsertRowid);

  const insert = db.prepare(
    'INSERT INTO user_task_progress (user_id, task_id, status) VALUES (?, ?, ?)'
  );
  insert.run(userId, 1, 'repeat');
  insert.run(userId, 2, 'repeat');
  insert.run(userId, 3, 'repeat');
  insert.run(userId, 28, 'learned');

  return userId;
}

function getStatus(userId, taskId) {
  const row = db
    .prepare(
      'SELECT status FROM user_task_progress WHERE user_id = ? AND task_id = ?'
    )
    .get(userId, taskId);
  return row?.status ?? null;
}

async function testAgent() {
  log('## 3. AI tanulótárs (agent)');
  log();

  const userId = createTestUser();
  let passed = 0;
  let errors = 0;
  const times = [];

  log('| Forgatókönyv | Meghívott eszközök | Eredmény | Idő |');
  log('|---|---|---|---|');

  const details = [];

  for (const scenario of agentScenarios) {
    const start = Date.now();
    let result;

    try {
      result = await runAgent(userId, scenario.messages);
      times.push(Date.now() - start);
    } catch (err) {
      errors++;
      log(`| ${scenario.name} | - | ❌ hiba: ${err.message} | - |`);
      continue;
    }

    const called = result.toolCalls.map((c) => c.name);
    const problems = [];

    for (const tool of scenario.expectTools) {
      if (!called.includes(tool)) problems.push(`hiányzik: ${tool}`);
    }
    for (const tool of scenario.forbidTools) {
      if (called.includes(tool)) problems.push(`tiltott: ${tool}`);
    }
    if (scenario.expectTools.length === 0 && called.length > 0) {
      problems.push('nem kellett volna eszközt hívnia');
    }
    if (scenario.expectStatus) {
      const status = getStatus(userId, scenario.expectStatus.taskId);
      if (status !== scenario.expectStatus.status) {
        problems.push(
          `adatbázis: #${scenario.expectStatus.taskId} = ${status}`
        );
      }
    }
    if (scenario.expectNotStatus) {
      const status = getStatus(userId, scenario.expectNotStatus.taskId);
      if (status === scenario.expectNotStatus.status) {
        problems.push(
          `adatbázis: #${scenario.expectNotStatus.taskId} = ${status}`
        );
      }
    }

    if (problems.length === 0) passed++;

    log(
      `| ${scenario.name} | ${called.join(', ') || '-'} | ${problems.length === 0 ? '✅ sikeres' : '❌ ' + problems.join('; ')} | ${seconds(Date.now() - start)} |`
    );
    details.push(`**${scenario.name}:** ${result.reply.replace(/\n+/g, ' ')}`);
  }

  log();
  log(
    `- Sikeres forgatókönyv: ${passed}/${agentScenarios.length} (${percent(passed, agentScenarios.length)})`
  );
  log(`- Hiba: ${errors}`);
  log(`- Átlagos válaszidő: ${seconds(average(times))}`);
  log();
  log('Az agent válaszai:');
  log();
  for (const line of details) {
    log(`- ${line}`);
  }
  log();

  summary.agent = {
    total: agentScenarios.length,
    passed,
    passedPercent: percent(passed, agentScenarios.length),
    errors,
    averageMs: Math.round(average(times)),
  };
}

const startedAt = new Date();
log(`# AI kiértékelés – ${startedAt.toLocaleString('hu-HU')}`);
log();
log(`Modellek: ${process.env.AI_MODEL}`);
log();

if (!process.env.AI_API_KEY) {
  console.error('Hiányzik az AI_API_KEY a .env fájlból!');
  process.exit(1);
}

const only = process.argv[2];

if (!only || only === 'check') await testChecker();
if (!only || only === 'generate') await testGenerator();
if (!only || only === 'agent') await testAgent();

db.close();
removeTestDb();

const resultsDir = new URL('./results/', import.meta.url);
fs.mkdirSync(resultsDir, { recursive: true });
const fileName = `ai-eval-${startedAt.toISOString().slice(0, 19).replace(/:/g, '-')}`;
fs.writeFileSync(
  new URL(`${fileName}.md`, resultsDir),
  report.join('\n') + '\n'
);
fs.writeFileSync(
  new URL(`${fileName}.json`, resultsDir),
  JSON.stringify(
    { date: startedAt, model: process.env.AI_MODEL, ...summary },
    null,
    2
  )
);

console.log(`\nEredmények mentve: tests/results/${fileName}.md`);
