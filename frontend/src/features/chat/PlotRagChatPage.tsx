import {
  AlertCircle,
  Bot,
  Database,
  Eye,
  MessageSquare,
  Send,
  ShieldAlert,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  ChatMessage,
  ChatResponse,
  RagRetrievalMetadata,
  RetrievedPlotChunk,
} from '@ml-movie/contracts';
import { useMovieChat } from '../recommendations/hooks/useMovieDetails';
import { RetrievedChunksPanel } from './components/RetrievedChunksPanel';

const TOP_K_CHOICES = [3, 5] as const;

const QUICK_PROMPTS = [
  'Explain the ending twist of Inception and the spinning top',
  'How does Paul Atreides transform at the end of Dune: Part Two?',
  'How do the timelines and Teddy revelation connect in Memento?',
] as const;

interface ConversationTurn {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  provider?: ChatResponse['provider'];
  retrievedChunks?: RetrievedPlotChunk[];
  retrieval?: RagRetrievalMetadata;
}

export function PlotRagChatPage() {
  const [topK, setTopK] = useState<(typeof TOP_K_CHOICES)[number]>(3);
  const [turns, setTurns] = useState<ConversationTurn[]>([
    {
      id: 1,
      role: 'assistant',
      content:
        'Ask deep plot questions about endings, twists, or character arcs. Every response surfaces the retrieved CMU Movie Summary Corpus chunks and pgvector similarity scores on the right.',
    },
  ]);
  const [draft, setDraft] = useState('');
  const [inspectedTurnId, setInspectedTurnId] = useState<number | null>(null);

  const chatMutation = useMovieChat();

  const inspectedTurn =
    turns.find((turn) => turn.id === inspectedTurnId && turn.role === 'assistant') ??
    [...turns].reverse().find((turn) => turn.role === 'assistant' && turn.retrievedChunks?.length);

  async function submitPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || chatMutation.isPending) {
      return;
    }

    const userTurnId = Date.now();
    const nextTurns: ConversationTurn[] = [
      ...turns,
      { id: userTurnId, role: 'user', content: trimmed },
    ];
    setTurns(nextTurns);
    setDraft('');

    const messageHistory: ChatMessage[] = nextTurns
      .slice(-20)
      .map(({ role, content }) => ({ role, content }));

    try {
      const response = await chatMutation.mutateAsync({
        topK,
        messages: messageHistory,
      });

      const assistantTurnId = userTurnId + 1;
      setTurns((prev) => [
        ...prev,
        {
          id: assistantTurnId,
          role: 'assistant',
          content: response.reply,
          provider: response.provider,
          retrievedChunks: response.retrievedChunks,
          retrieval: response.retrieval,
        },
      ]);
      setInspectedTurnId(assistantTurnId);
    } catch {
      // Handled via chatMutation.isError below.
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitPrompt(draft);
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-flux-border bg-flux-surface p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-flux-magenta/40 bg-flux-wine/40 px-3 py-1 font-mono text-xs uppercase tracking-wider text-flux-magenta">
              <Database className="h-3.5 w-3.5" />
              Vector RAG • CMU Corpus + TMDB Join
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-flux-white">Plot RAG Chat</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-flux-muted">
              Grounded Q&amp;A over full multi-paragraph plot summaries (twists, endings, and
              character relationships) with full transparency into the retrieved vector chunks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-flux-warning/40 bg-flux-warning/10 px-3 py-1 font-mono text-xs text-flux-warning">
              <ShieldAlert className="h-3.5 w-3.5" />
              Full-Plot Context • Spoilers
            </span>

            <div
              role="group"
              aria-label="Select retrieval Top-K"
              className="inline-flex items-center gap-1 rounded-lg border border-flux-border bg-flux-charcoal p-1"
            >
              {TOP_K_CHOICES.map((option) => {
                const isActive = option === topK;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setTopK(option)}
                    className={`rounded-md px-3 py-1 font-mono text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-flux-wine text-flux-white'
                        : 'text-flux-muted hover:text-flux-white'
                    }`}
                  >
                    Top-{option}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-start">
        <section className="rounded-xl border border-flux-border bg-flux-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-flux-border pb-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-flux-white">
              <MessageSquare className="h-4 w-4 text-flux-magenta" />
              Cinephile Plot Q&amp;A
            </h2>
            <span className="font-mono text-xs text-flux-muted">
              POST /api/chat • Retrieval Top-{topK}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={chatMutation.isPending}
                onClick={() => void submitPrompt(prompt)}
                className="rounded-full border border-flux-border bg-flux-charcoal px-3 py-1.5 text-left text-xs font-medium text-flux-muted transition-colors hover:border-flux-magenta/70 hover:text-flux-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div
            aria-label="Plot RAG chat messages"
            className="mt-4 max-h-[420px] space-y-4 overflow-y-auto rounded-lg border border-flux-border bg-flux-charcoal/70 p-4"
          >
            {turns.map((turn, idx) => {
              const isUser = turn.role === 'user';
              const hasChunks = Boolean(turn.retrievedChunks && turn.retrievedChunks.length > 0);
              const isInspected = inspectedTurn?.id === turn.id;

              return (
                <div
                  key={turn.id}
                  className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-flux-magenta/40 bg-flux-wine/50 text-flux-magenta">
                      <Bot className="h-3.5 w-3.5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] space-y-2.5 rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-flux-wine text-flux-white'
                        : 'border border-flux-border bg-flux-surface text-flux-off-white'
                    }`}
                  >
                    <p>{turn.content}</p>

                    {!isUser && hasChunks && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-flux-border/70 pt-2">
                        <button
                          type="button"
                          onClick={() => setInspectedTurnId(turn.id)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                            isInspected
                              ? 'border-flux-magenta bg-flux-wine/40 text-flux-white'
                              : 'border-flux-border bg-flux-charcoal text-flux-muted hover:border-flux-magenta/70 hover:text-flux-white'
                          }`}
                        >
                          <Eye className="h-3 w-3 text-flux-magenta" />
                          <span>
                            {isInspected ? 'Inspecting' : 'Inspect'} {turn.retrievedChunks!.length}{' '}
                            retrieved chunks
                          </span>
                        </button>

                        <span className="font-mono text-[10px] text-flux-muted">Turn #{idx}</span>
                      </div>
                    )}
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
                <span>Retrieving plot chunks &amp; generating answer...</span>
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
            <label htmlFor="plot-rag-chat-input" className="sr-only">
              Ask a plot, twist, ending, or character question
            </label>
            <input
              id="plot-rag-chat-input"
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about a plot twist, ending, or character relationship..."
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

        <RetrievedChunksPanel
          chunks={inspectedTurn?.retrievedChunks ?? []}
          retrieval={inspectedTurn?.retrieval}
          provider={inspectedTurn?.provider}
          activeTurnNumber={
            inspectedTurn ? turns.findIndex((item) => item.id === inspectedTurn.id) : undefined
          }
          isLoading={chatMutation.isPending}
        />
      </div>
    </div>
  );
}
