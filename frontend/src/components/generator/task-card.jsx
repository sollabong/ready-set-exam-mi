import { useState } from 'react';
import './task-card.css';
import { Endpoints } from '../../api/endpoints';

const verdictLabels = {
  correct: '✅ Helyes!',
  partial: '🟡 Részben helyes',
  wrong: '❌ Nem egészen',
};

const TaskCard = ({
  task,
  status,
  onStatusChange,
  onNext,
  onAiNext,
  aiLoading,
  aiDisabled,
}) => {
  const [showSolution, setShowSolution] = useState(false);
  const [answer, setAnswer] = useState('');
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState(null);
  const [checkError, setCheckError] = useState('');

  const handleCheck = async () => {
    setChecking(true);
    setCheckError('');
    try {
      const res = await Endpoints.checkAnswer(task.id, answer);
      setCheck(res.data);
    } catch (err) {
      setCheckError(
        err.response?.data?.error || 'Nem sikerült ellenőrizni a válaszodat.'
      );
    } finally {
      setChecking(false);
    }
  };

  let suggestion = null;
  if (check) {
    suggestion = check.verdict === 'correct' ? 'learned' : 'repeat';
  }

  return (
    <div className="task-card">
      <div className="task-badges">
        {task.source === 'ai' && (
          <div className="ai-badge">✨ AI által generált</div>
        )}
        {status && (
          <div className={`status-badge ${status}`}>
            {status === 'learned' ? 'MEGTANULT' : 'ISMÉTLENDŐ'}
          </div>
        )}
      </div>
      <h2 className="task-question">{task.question}</h2>

      <div className="answer-form">
        <textarea
          className="answer-input"
          placeholder="Írd ide a saját válaszodat, mielőtt megnézed a megoldást..."
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          maxLength={1000}
          rows={3}
        />
      </div>

      {!showSolution ? (
        <button className="reveal-btn" onClick={() => setShowSolution(true)}>
          Megoldás mutatása
        </button>
      ) : (
        <div className="solution-section">
          <div className="solution-content">
            <div className="answer-box">
              <h3>Helyes válasz:</h3>
              <p>{task.answer}</p>
            </div>

            <div className="explain-box">
              <h4>Magyarázat:</h4>
              <p>{task.explain}</p>
            </div>
          </div>

          <div className="check-section">
            <button
              className="btn-check"
              onClick={handleCheck}
              disabled={checking || !answer.trim()}
            >
              {checking ? '⏳ Az AI értékel...' : '🤖 ÉRTÉKELÉS AI-VAL'}
            </button>
            {!answer.trim() && (
              <small className="check-hint">
                Az értékeléshez írd be fent a saját válaszodat.
              </small>
            )}
          </div>

          {checkError && <p className="check-error">{checkError}</p>}

          {check && (
            <div className={`check-result ${check.verdict}`}>
              <h4>
                {verdictLabels[check.verdict]} ({check.score}%)
              </h4>
              <p>{check.feedback}</p>
              <p className="check-suggestion">
                💡 Javaslat: kattints a{' '}
                <strong>
                  {suggestion === 'learned' ? 'MEGTANULTAM' : 'MÉG ISMÉTELNÉM'}
                </strong>{' '}
                gombra!
              </p>
              <small>Ma még {check.remaining} AI-értékelést kérhetsz</small>
            </div>
          )}

          <div className="action-buttons">
            <button
              className={`btn-review ${suggestion === 'repeat' ? 'suggested' : ''}`}
              onClick={() => onStatusChange('repeat')}
            >
              MÉG ISMÉTELNÉM
            </button>
            <button
              className={`btn-learned ${suggestion === 'learned' ? 'suggested' : ''}`}
              onClick={() => onStatusChange('learned')}
            >
              MEGTANULTAM
            </button>
            <button className="btn-next" onClick={onNext}>
              KÖVETKEZŐ FELADAT
            </button>
            <button className="btn-ai" onClick={onAiNext} disabled={aiDisabled}>
              {aiLoading ? '⏳ Az AI gondolkodik...' : '✨ ÚJ AI FELADAT'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskCard;
