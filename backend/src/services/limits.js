import db from '../db/index.js';

function countToday(table, userId) {
  if (userId === undefined) {
    return db
      .prepare(
        `SELECT COUNT(*) AS count FROM ${table} WHERE date(created_at) = date('now')`
      )
      .get().count;
  }

  return db
    .prepare(
      `SELECT COUNT(*) AS count FROM ${table} WHERE user_id = ? AND date(created_at) = date('now')`
    )
    .get(userId).count;
}

function isGlobalFull() {
  const globalLimit = Number(process.env.AI_DAILY_LIMIT_GLOBAL ?? 200);
  const used =
    countToday('ai_generations') +
    countToday('ai_checks') +
    countToday('ai_agent_messages');
  return used >= globalLimit;
}

function makeUsage(table, userId, userLimit) {
  const used = countToday(table, userId);
  return {
    used,
    limit: userLimit,
    remaining: Math.max(0, userLimit - used),
    globalFull: isGlobalFull(),
  };
}

export function getGenerationUsage(userId) {
  return makeUsage(
    'ai_generations',
    userId,
    Number(process.env.AI_DAILY_LIMIT_PER_USER ?? 10)
  );
}

export function getCheckUsage(userId) {
  return makeUsage(
    'ai_checks',
    userId,
    Number(process.env.AI_DAILY_CHECK_LIMIT_PER_USER ?? 30)
  );
}

export function getAgentUsage(userId) {
  return makeUsage(
    'ai_agent_messages',
    userId,
    Number(process.env.AI_DAILY_AGENT_LIMIT_PER_USER ?? 20)
  );
}
