import { useState, useEffect } from 'react';
import './generator-view.css';
import TaskCard from './task-card';
import { Endpoints } from '../../api/endpoints';

const GeneratorView = ({ subject, user }) => {
  const [tasks, setTasks] = useState([]);
  const [task, setTask] = useState(null);
  const [progressMap, setProgressMap] = useState({});
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRemaining, setAiRemaining] = useState(null);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    Endpoints.getTasks(subject.id).then((res) => setTasks(res.data));
    Endpoints.getProgress().then((res) => {
      const map = {};
      res.data.forEach((item) => (map[item.task_id] = item.status));
      setProgressMap(map);
    });
    Endpoints.getAiLimit()
      .then((res) => setAiRemaining(res.data.remaining))
      .catch(() => setAiRemaining(null));
  }, [subject.id, user.id]);

  const handleStatusUpdate = async (taskId, newStatus) => {
    await Endpoints.updateProgress(taskId, newStatus);
    setProgressMap((prev) => ({ ...prev, [taskId]: newStatus }));
  };

  const handleGenerate = () => {
    setAiError('');
    const randomIndex = Math.floor(Math.random() * tasks.length);
    setTask(tasks[randomIndex]);
  };

  const handleAiGenerate = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await Endpoints.generateAiTask(subject.id);
      setTask(res.data.task);
      setTasks((prev) => [...prev, res.data.task]);
      setAiRemaining(res.data.remaining);
    } catch (err) {
      setAiError(
        err.response?.data?.error || 'Nem sikerült feladatot kérni az MI-től.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const aiDisabled = aiLoading || aiRemaining === 0;

  return (
    <div className="generator-view">
      {!task ? (
        <div className="generator-prompt">
          <h2>{subject.name}</h2>
          <div className="generate-buttons">
            <button className="generate-btn" onClick={handleGenerate}>
              FELADAT GENERÁLÁSA
            </button>
            <button
              className="generate-btn ai-btn"
              onClick={handleAiGenerate}
              disabled={aiDisabled}
            >
              {aiLoading ? '⏳ Az MI gondolkodik...' : '✨ MI FELADAT'}
            </button>
          </div>
          {aiRemaining !== null && (
            <p className="ai-limit">
              Ma még {aiRemaining} MI-feladatot kérhetsz
            </p>
          )}
          {aiError && <p className="ai-error">{aiError}</p>}
        </div>
      ) : (
        <div className="task-container">
          <h2 className="task-subject-title">{subject.name}</h2>
          {aiError && <p className="ai-error">{aiError}</p>}
          <TaskCard
            task={task}
            key={task.id}
            status={progressMap[task.id]}
            onStatusChange={(status) => handleStatusUpdate(task.id, status)}
            onNext={handleGenerate}
            onAiNext={handleAiGenerate}
            aiLoading={aiLoading}
            aiDisabled={aiDisabled}
          />
          {aiRemaining !== null && (
            <p className="ai-limit">
              Ma még {aiRemaining} MI-feladatot kérhetsz
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default GeneratorView;
