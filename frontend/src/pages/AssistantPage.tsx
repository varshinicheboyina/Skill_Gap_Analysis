import React, { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, Trash2, User } from 'lucide-react';
import { api } from '../lib/api';
import type { ChatMessage } from '../types';
import { Badge, PageHeader } from '../components/ui/Primitives';

const STARTER_PROMPTS = [
  'What should I learn next?',
  'Am I ready for this job?',
  'How do I improve my resume?',
  'Explain my skill gaps.',
  'Create a learning plan.',
];

function renderSimpleMarkdown(text: string): React.ReactNode {
  return text.split('\n').map((line, i) => {
    if (line.startsWith('### ')) {
      return (
        <h4 key={i} className="mb-1 mt-2 text-sm font-semibold text-[#F4F7FB]">
          {line.slice(4)}
        </h4>
      );
    }
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    const rendered = parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-[#F4F7FB]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={idx} className="rounded bg-[#0B1120] px-1.5 py-0.5 font-mono text-[11px] text-[#3AE0D1]">
            {part.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
    if (line.trim() === '') return <div key={i} className="h-2" />;
    if (line.startsWith('- ')) {
      return (
        <li key={i} className="ml-4 list-disc text-sm leading-relaxed text-[#CBD5E1]">
          {rendered}
        </li>
      );
    }
    return (
      <p key={i} className="text-sm leading-relaxed text-[#CBD5E1]">
        {rendered}
      </p>
    );
  });
}

export const AssistantPage: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .get<ChatMessage[]>('/assistant/history')
      .then(setMessages)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load chat history.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError('');
    setInput('');
    const tempId = Date.now();
    const tempUser: ChatMessage = {
      id: tempId,
      role: 'user',
      content: trimmed,
      engine: 'user',
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUser]);
    try {
      const reply = await api.post<ChatMessage>('/assistant/chat', { message: trimmed });
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(trimmed);
      setError(err instanceof Error ? err.message : 'Failed to get response from Career Assistant.');
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    setError('');
    try {
      await api.del('/assistant/history');
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear chat history.');
    }
  };

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[520px] flex-col">
      <PageHeader
        title="AI Career Assistant"
        description="Grounded strictly in your verified skills, gap scores, and target role—with privacy safeguards (no emails or raw PII sent to LLMs)."
        action={
          messages.length > 0 && (
            <button onClick={clearHistory} className="sb-btn-secondary text-xs">
              <Trash2 className="h-3.5 w-3.5" /> Clear Chat
            </button>
          )
        }
      />

      {error && (
        <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="sb-surface flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading ? (
            <p className="text-sm text-[#94A3B8]">Loading conversation history...</p>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B7CFF]/15 text-[#AFA4FF]">
                <Bot className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#F4F7FB]">
                Ask anything about your career readiness
              </h3>
              <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
                I read your logged skills, latest gap breakdown, and roadmap progress to give specific, honest guidance.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    onClick={() => sendMessage(p)}
                    className="rounded-xl border border-slate-400/18 bg-[#0B1120] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#16C7B7]/45 hover:text-[#3AE0D1]"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#8B7CFF]/15 text-[#AFA4FF]">
                    <Bot className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 ${
                    m.role === 'user'
                      ? 'bg-[#16C7B7] text-[#06201E]'
                      : 'border border-slate-400/14 bg-[#0B1120]/85 text-[#CBD5E1]'
                  }`}
                >
                  {m.role === 'user' ? (
                    <p className="text-sm font-medium">{m.content}</p>
                  ) : (
                    <>
                      <div className="space-y-1">{renderSimpleMarkdown(m.content)}</div>
                      <div className="mt-2.5 flex items-center gap-2">
                        <Badge variant={m.engine === 'groq_ai' ? 'teal' : 'neutral'}>
                          {m.engine === 'groq_ai' ? 'Groq AI' : 'Context Fallback Engine'}
                        </Badge>
                      </div>
                    </>
                  )}
                </div>
                {m.role === 'user' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#16C7B7]/15 text-[#16C7B7]">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))
          )}
          {sending && (
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <Loader2 className="h-4 w-4 animate-spin text-[#16C7B7]" /> Analyzing your profile context...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2.5 border-t border-slate-400/12 bg-[#111B2E] p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask what to learn next, how to improve your resume, or explain a gap..."
            className="sb-input flex-1"
          />
          <button type="submit" disabled={sending || !input.trim()} className="sb-btn-primary px-4 py-2.5">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
