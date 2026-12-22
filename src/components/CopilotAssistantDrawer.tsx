import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, 
  Send, 
  Sparkles, 
  X, 
  RotateCcw, 
  HelpCircle, 
  ShieldCheck, 
  Building, 
  DollarSign, 
  ChevronRight,
  Maximize2,
  Minimize2
} from 'lucide-react';

function renderText(text: string) {
  return text.replace(/^#{1,6}\s*/gm, '').split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-bold">{part}</strong> : <span key={i}>{part}</span>
  );
}

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export const CopilotAssistantDrawer: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome-1',
      sender: 'assistant',
      text: `Marhaba Mark 👋 I am Vampiee. Ask me anything — DLD, RERA, Golden Visa, off-plan or closing tips.\nShort answers, broker-ready. Tap a topic or type below.`,
      timestamp: 'Just now',
    },
  ]);

  const quickPrompts = [
    'Golden Visa AED 2M — off-plan?',
    'Off-plan mortgage rules?',
    'DLD fees to buy?',
    'Eviction notice rule?',
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = async (userText?: string) => {
    const textToSend = userText || input;
    if (!textToSend.trim()) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/copilot-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          chatHistory: messages.map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `AI unavailable (${res.status}). Try again.`);

      const assistantMsg: Message = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        text: data.reply || 'Apologies, could not process that real estate query.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [...prev, {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        text: err instanceof Error ? err.message : 'AI unavailable. Try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Vampiee AI assistant"
          className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex h-14 w-14 items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 font-bold text-slate-950 shadow-2xl shadow-amber-500/40 transition-transform hover:scale-105 hover:from-amber-400 cursor-pointer md:bottom-6 md:right-6 md:z-50 md:h-auto md:w-auto md:justify-start md:p-3.5"
        >
          <div className="w-8 h-8 rounded-xl bg-slate-950 flex items-center justify-center text-amber-400">
            <Bot className="w-5 h-5" />
          </div>
          <div className="text-left hidden sm:block">
            <span className="block text-xs font-black uppercase tracking-wider text-slate-950">Vampiee AI</span>
            <span className="block text-[10px] text-slate-900 font-medium">Ask DLD · Golden Visa · off-plan</span>
          </div>
        </button>
      )}

      {/* Slide-over / Modal Chat Window */}
      {isOpen && (
        <div
          className={`fixed inset-x-2 sm:inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[60] flex max-h-[calc(100dvh-6rem-env(safe-area-inset-bottom))] flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 shadow-2xl transition-all duration-200 md:inset-x-auto md:bottom-6 md:right-6 md:max-h-[calc(100dvh-3rem)] ${
            isExpanded
              ? 'h-[85dvh] md:w-[720px]'
              : 'h-[min(620px,calc(100dvh-6.5rem))] sm:left-auto sm:w-[420px]'
          }`}
        >
          {/* Header */}
          <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  Vampiee — EstatePulse AI assistant
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                </h4>
                <p className="text-[11px] text-slate-400">Gemini AI · short broker answers</p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-slate-400">
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className="flex h-11 w-11 items-center justify-center hover:text-white rounded-xl hover:bg-slate-800"
                title={isExpanded ? 'Minimize' : 'Maximize'}
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex h-11 w-11 items-center justify-center hover:text-white rounded-xl hover:bg-slate-800"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-3.5 text-sm sm:p-4">
            {messages.map((m) => {
              const isAssistant = m.sender === 'assistant';
              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 ${isAssistant ? 'justify-start' : 'justify-end'}`}
                >
                  {isAssistant && (
                    <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl p-3.5 shadow-sm leading-relaxed whitespace-pre-wrap font-sans ${
                      isAssistant
                        ? 'bg-slate-900 border border-slate-800 text-slate-200'
                        : 'bg-amber-500 text-slate-950 font-medium'
                    }`}
                  >
                    {renderText(m.text)}
                    <span
                      className={`block text-[9px] mt-1 text-right ${
                        isAssistant ? 'text-slate-500' : 'text-slate-800'
                      }`}
                    >
                      {m.timestamp}
                    </span>
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-2 text-slate-400 text-xs py-2">
                <RotateCcw className="w-3.5 h-3.5 animate-spin text-amber-400" />
                <span>AI is thinking…</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompt Chips */}
          <div className="ep-scroll flex items-center gap-1.5 overflow-x-auto whitespace-nowrap border-t border-slate-800/80 bg-slate-900/60 px-3 py-2 text-[12px]">
            {quickPrompts.map((qp, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSend(qp)}
                className="min-h-11 shrink-0 rounded-full border border-slate-700/60 bg-slate-800/90 px-3.5 py-2 text-slate-300 transition-all hover:bg-slate-800 hover:text-amber-300"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <div className="flex items-center gap-2 border-t border-slate-800 bg-slate-900 p-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] md:pb-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask DLD, Golden Visa, off-plan…"
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={() => handleSend()}
              disabled={isLoading || !input.trim()}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 transition-all hover:bg-amber-400 disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
