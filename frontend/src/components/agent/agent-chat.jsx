import { useState, useEffect, useRef } from 'react';
import { Endpoints } from '../../api/endpoints';
import './agent-chat.css';

const suggestions = [
  'Hogy állok a tanulással?',
  'Mit kellene ismételnem?',
  'Kérdezz ki webprogramozásból!',
];

function toolLabel(call) {
  switch (call.name) {
    case 'list_subjects':
      return '📚 Tantárgyak lekérése';
    case 'get_my_stats':
      return '📊 Statisztika lekérése';
    case 'get_repeat_tasks':
      return '🔁 Ismétlendő feladatok';
    case 'search_tasks':
      return `🔍 Keresés: "${call.args.query ?? ''}"`;
    case 'get_random_task':
      return `🎲 Véletlen feladat (${call.args.subject_id ?? ''})`;
    case 'get_task':
      return `📄 Feladat #${call.args.task_id}`;
    case 'generate_task':
      return `✨ Új AI-feladat (${call.args.subject_id ?? ''})`;
    case 'mark_task':
      return call.args.status === 'learned'
        ? `✅ #${call.args.task_id} megtanultnak jelölve`
        : `🔁 #${call.args.task_id} ismétlendőnek jelölve`;
    default:
      return `🔧 ${call.name}`;
  }
}

const AgentChat = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      Endpoints.getAgentLimit()
        .then((res) => setRemaining(res.data.remaining))
        .catch(() => setRemaining(null));
    }
  }, [isOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (text) => {
    if (!text.trim() || loading) return;

    const newMessages = [...messages, { role: 'user', content: text.trim() }];
    setMessages(newMessages);
    setInput('');
    setError('');
    setLoading(true);

    try {
      const res = await Endpoints.sendAgentMessage(
        newMessages.map((m) => ({ role: m.role, content: m.content }))
      );
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: res.data.reply,
          toolCalls: res.data.toolCalls,
        },
      ]);
      setRemaining(res.data.remaining);
    } catch (err) {
      setError(
        err.response?.data?.error || 'Nem sikerült elküldeni az üzenetet.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  if (!isOpen) {
    return (
      <button className="agent-open-btn" onClick={() => setIsOpen(true)}>
        🤖 AI tanulótárs
      </button>
    );
  }

  return (
    <div className="agent-panel">
      <div className="agent-header">
        <div>
          <h3>🤖 AI tanulótárs</h3>
          {remaining !== null && <small>Ma még {remaining} üzenet</small>}
        </div>
        <div className="agent-header-buttons">
          <button
            className="agent-icon-btn"
            title="Új beszélgetés"
            onClick={() => {
              setMessages([]);
              setError('');
            }}
          >
            🗑️
          </button>
          <button
            className="agent-icon-btn"
            title="Bezárás"
            onClick={() => setIsOpen(false)}
          >
            ✖
          </button>
        </div>
      </div>

      <div className="agent-messages">
        {messages.length === 0 && (
          <div className="agent-welcome">
            <p>
              Szia! Segítek a vizsgafelkészülésben: megnézem, hogy állsz,
              kikérdezlek, és megjelölöm a feladataidat. Miben segíthetek?
            </p>
            <div className="agent-suggestions">
              {suggestions.map((s) => (
                <button key={s} onClick={() => sendMessage(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, index) => (
          <div key={index} className={`agent-message ${m.role}`}>
            {m.toolCalls && m.toolCalls.length > 0 && (
              <div className="agent-tools">
                {m.toolCalls.map((call, i) => (
                  <span key={i} className="agent-tool">
                    {toolLabel(call)}
                  </span>
                ))}
              </div>
            )}
            <div className="agent-bubble">{m.content}</div>
          </div>
        ))}

        {loading && (
          <div className="agent-message assistant">
            <div className="agent-bubble agent-thinking">
              ⏳ Gondolkodom és dolgozom...
            </div>
          </div>
        )}

        {error && <p className="agent-error">{error}</p>}
        <div ref={bottomRef} />
      </div>

      <form className="agent-input" onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Írj egy üzenetet..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={2000}
          disabled={loading}
        />
        <button type="submit" disabled={loading || !input.trim()}>
          Küldés
        </button>
      </form>
    </div>
  );
};

export default AgentChat;
