async function askModel(model, messages) {
  const response = await fetch(`${process.env.AI_BASE_URL}chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.AI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages,
      response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(`Az AI hibát adott vissza (${model}): ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

function parseTask(content) {
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  const task = JSON.parse(content.slice(start, end + 1));

  for (const field of ['question', 'answer', 'explain']) {
    if (typeof task[field] !== 'string' || task[field].trim() === '') {
      throw new Error(`Hiányzó mező az AI válaszában: ${field}`);
    }
  }

  return {
    question: task.question.trim().slice(0, 1000),
    answer: task.answer.trim().slice(0, 1000),
    explain: task.explain.trim().slice(0, 2000),
  };
}

export async function generateTask(subjectName, examples, existingQuestions) {
  const messages = [
    {
      role: 'system',
      content:
        'Egyetemi oktató vagy, aki vizsgafelkészítő gyakorló feladatokat ír mérnökinformatikus hallgatóknak. Mindig magyarul válaszolsz.',
    },
    {
      role: 'user',
      content: `Írj egy új gyakorló feladatot a(z) "${subjectName}" tantárgyhoz.

Példák a tantárgy meglévő feladataiból:
${JSON.stringify(examples, null, 2)}

Ezek a kérdések már szerepelnek, ne ismételd őket:
${existingQuestions.map((q) => `- ${q}`).join('\n')}

Szabályok:
- A kérdés legyen rövid és egyértelmű, a válasz tömör.
- A magyarázat 1-3 mondat legyen.
- Csak egy JSON objektummal válaszolj, más szöveg nélkül, ebben a formában:
{"question": "...", "answer": "...", "explain": "..."}`,
    },
  ];

  const models = process.env.AI_MODEL.split(',').map((m) => m.trim());
  let lastError;

  for (const model of models) {
    try {
      const content = await askModel(model, messages);
      return parseTask(content);
    } catch (err) {
      console.error(err.message);
      lastError = err;
    }
  }

  throw lastError;
}
