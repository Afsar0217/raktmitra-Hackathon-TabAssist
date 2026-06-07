import { useState, useRef, useEffect } from 'react';
import { Bot, Send, Table2 } from 'lucide-react';
import Header from '../components/Header';
import DonorTable from '../components/DonorTable';
import PatientQueryTable from '../components/PatientQueryTable';
import AgentMessageText from '../components/AgentMessageText';
import { sendChatMessage } from '../services/api';

const SUGGESTIONS = [
  'Which patients need blood in the next 7 days?',
  'Show me all broken bridge pairs',
  'How many O Positive eligible donors?',
  'Show me the top high-risk donors',
  'Which bridge donors have high churn risk?',
];

const WELCOME_MESSAGE = {
  role: 'agent',
  text: "Hi! I'm RaktMitra. How can I help you today?",
  isWelcome: true,
};

export default function Agent() {
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(() => crypto.randomUUID());
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  async function send(text) {
    if (!text.trim() || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text }]);
    setLoading(true);
    try {
      const lastWithData = [...messages].reverse().find((m) => m.data?.length);
      const contextDonorIds = lastWithData?.data?.map((d) => d.user_id) || [];
      const res = await sendChatMessage(text, sessionId, contextDonorIds);
      setMessages((m) => [
        ...m,
        {
          role: 'agent',
          text: res.reply,
          data: res.data ?? null,
          patient_data: res.patient_data ?? null,
          table_kind: res.table_kind ?? null,
          response_type: res.response_type,
          tools: res.tool_calls,
          sms_sent: res.sms_sent,
        },
      ]);
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'The assistant could not respond. Please try again in a moment.';
      setMessages((m) => [
        ...m,
        {
          role: 'agent',
          text: `Sorry, I could not respond: ${msg}`,
          data: null,
          patient_data: null,
          table_kind: null,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const lastAgentReply = [...messages]
    .reverse()
    .find((m) => m.role === 'agent' && m.response_type === 'table');
  const tableKind = lastAgentReply?.table_kind;
  const queryDonors = tableKind === 'donors' ? lastAgentReply?.data || [] : [];
  const queryPatients = tableKind === 'patients' ? lastAgentReply?.patient_data || [] : [];
  const resultCount = tableKind === 'patients' ? queryPatients.length : queryDonors.length;
  const hasQueryResults = resultCount > 0;

  return (
    <div className="flex flex-col min-h-0">
      <Header
        badge="AI Coordinator"
        title="RaktMitra Agent"
        subtitle="Ask about donors, patients, or bridge pairs"
      />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 lg:gap-6 lg:items-stretch h-[calc(100vh-10rem)] min-h-[520px]">
        {/* Chat */}
        <div className="lg:col-span-3 flex flex-col card-surface overflow-hidden min-h-[420px]">
          <div className="shrink-0 px-4 py-2.5 border-b border-outline-variant/40 flex items-center gap-2 bg-surface-low">
            <Bot className="w-4 h-4 text-primary-container" />
            <span className="text-label-caps text-on-surface-variant">Chat</span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${
                    msg.role === 'user'
                      ? 'bg-primary-container text-white rounded-br-md text-sm leading-relaxed'
                      : 'bg-surface-low text-text-heading border border-outline-variant/40 rounded-bl-md'
                  }`}
                >
                  {msg.role === 'agent' && (
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wide text-primary-container block mb-1">
                      RaktMitra
                    </span>
                  )}
                  {msg.role === 'agent' ? (
                    msg.isWelcome ? (
                      <p className="text-sm leading-relaxed">{msg.text}</p>
                    ) : (
                      <AgentMessageText text={msg.text} />
                    )
                  ) : (
                    msg.text
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-surface-low border border-outline-variant/40 rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm text-text-body font-mono">
                  Thinking…
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="shrink-0 p-3 border-t border-outline-variant/40 bg-surface-container/50">
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="shrink-0 text-xs px-3 py-1.5 rounded-full border border-outline-variant bg-surface text-text-body hover:border-primary-container hover:text-primary-container transition-colors whitespace-nowrap"
                >
                  {s}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex gap-2"
            >
              <input
                className="input-field flex-1 min-w-0"
                placeholder="Type your question…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="btn-primary px-4 shrink-0 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Query results */}
        <div className="lg:col-span-2 flex flex-col card-surface overflow-hidden min-h-[420px]">
          <div className="shrink-0 px-4 py-3 border-b border-outline-variant/30 bg-surface flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary-fixed flex items-center justify-center shrink-0">
              <Table2 className="w-4 h-4 text-primary-container" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-text-heading leading-tight">
                Query Results
              </h2>
              {hasQueryResults && (
                <p className="text-xs text-text-body mt-0.5">
                  {resultCount} {tableKind === 'patients' ? 'patient' : 'donor'}
                  {resultCount !== 1 ? 's' : ''}
                </p>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
            {hasQueryResults ? (
              tableKind === 'patients' ? (
                <PatientQueryTable patients={queryPatients} />
              ) : (
                <DonorTable donors={queryDonors} variant="agent" />
              )
            ) : (
              <div className="h-full flex items-center justify-center rounded-lg border border-dashed border-outline-variant/60 bg-surface-low/30 px-4">
                <p className="text-text-body text-xs text-center leading-relaxed">
                  Results from data queries appear here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
