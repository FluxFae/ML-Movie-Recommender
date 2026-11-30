import { AlertCircle, Bot, MessageSquare, Send, Sparkles, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ChatMessage, ChatResponse } from '@ml-movie/contracts';
import { useMovieChat } from '../hooks/useMovieDetails';

interface ChatPanelProps {
  movieId: number | null;
  movieTitle?: string;
}

const QUICK_PROMPTS = [
  'Explain the key themes of this film',
  'Suggest darker sci-fi alternatives',
  'Summarize what audiences praise most',
] as const;

function formatProviderBadge(provider: ChatResponse['provider']): string {
  switch (provider) {
    case 'slm':
      return 'SLM Connected';
    case 'llm':
      return 'LLM Connected';
    default:
      return 'Stub Mode • SLM Port Ready';
  }
}

export function ChatPanel({ movieId, movieTitle }: ChatPanelProps) {
  const initialGreeting = movieTitle
    ? `Ask anything about "${movieTitle}"—themes, mood, or what to watch next.`
    : 'Ask for movie recommendations by mood, pacing, or visual atmosphere.';

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: initialGreeting,
    },
  ]);
  const [draft, setDraft] = useState('');
  const [provider, setProvider] = useState<ChatResponse['provider']>('stub');

  const chatMutation = useMovieChat();

  async function submitMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed || chatMutation.isPending) {
      return;
    }

    const nextHistory: ChatMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextHistory);
    setDraft('');

    try {
      const response = await chatMutation.mutateAsync({
        movieId: movieId ?? undefined,
        messages: nextHistory.slice(-20),
      });
      setProvider(response.provider);
      setMessages((prev) => [...prev, { role: 'assistant', content: response.reply }]);
    } catch {
      // Error UI is handled via chatMutation.isError below.
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitMessage(draft);
  }

  return (
    <section className="rounded-xl border border-flux-border bg-flux-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-flux-border pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-flux-white">
            <MessageSquare className="h-4 w-4 text-flux-magenta" />
            AI Discovery Chat
          </h2>
          <p className="text-xs text-flux-muted">
            Conversational interface connected to POST /api/chat (ChatProvider port).
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-flux-magenta/40 bg-flux-wine/30 px-3 py-1 font-mono text-xs text-flux-magenta">
          <Sparkles className="h-3.5 w-3.5" />
          {formatProviderBadge(provider)}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={chatMutation.isPending}
            onClick={() => void submitMessage(prompt)}
            className="rounded-full border border-flux-border bg-flux-charcoal px-3 py-1.5 text-xs font-medium text-flux-muted transition-colors hover:border-flux-magenta/70 hover:text-flux-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div
        aria-label="Chat messages"
        className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-lg border border-flux-border bg-flux-charcoal/70 p-4"
      >
        {messages.map((message, index) => {
          const isUser = message.role === 'user';
          return (
            <div
              key={`${message.role}-${index}`}
              className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-flux-magenta/40 bg-flux-wine/50 text-flux-magenta">
                  <Bot className="h-3.5 w-3.5" />
                </div>
              )}

              <div
                className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                  isUser
                    ? 'bg-flux-wine text-flux-white'
                    : 'border border-flux-border bg-flux-surface text-flux-off-white'
                }`}
              >
                {message.content}
              </div>

              {isUser && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-flux-border bg-flux-surface text-flux-muted">
                  <User className="h-3.5 w-3.5" />
                </div>
              )}
            </div>
          );
        })}

        {chatMutation.isPending && (
          <div className="flex items-center gap-2 font-mono text-xs text-flux-muted">
            <Bot className="h-3.5 w-3.5 text-flux-magenta" />
            <span>Thinking...</span>
          </div>
        )}
      </div>

      {chatMutation.isError && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-lg border border-flux-error/40 bg-flux-charcoal px-3 py-2 text-xs text-flux-error"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Failed to reach /api/chat. Please try again.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 flex gap-3">
        <label htmlFor="movie-chat-input" className="sr-only">
          Ask about this movie or request recommendations
        </label>
        <input
          id="movie-chat-input"
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={
            movieTitle
              ? `Ask something about ${movieTitle}...`
              : 'Describe the mood or kind of movie you want...'
          }
          disabled={chatMutation.isPending}
          className="min-w-0 flex-1 rounded-lg border border-flux-border bg-flux-charcoal px-4 py-2.5 text-sm text-flux-white placeholder:text-flux-muted focus:border-flux-magenta focus:outline-none focus:ring-2 focus:ring-flux-magenta/20 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!draft.trim() || chatMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-flux-wine px-4 py-2.5 text-sm font-semibold text-flux-white transition-colors hover:bg-flux-hover disabled:cursor-not-allowed disabled:bg-flux-disabled disabled:text-flux-muted"
        >
          <Send className="h-4 w-4" />
          <span>Send</span>
        </button>
      </form>
    </section>
  );
}
