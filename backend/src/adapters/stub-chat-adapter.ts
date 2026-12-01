import type { ChatRequest, ChatResponse, RetrievedPlotChunk } from '@ml-movie/contracts';
import type { ChatProvider } from '../ports/chat-provider.js';

interface PlotChunkSeed extends Omit<RetrievedPlotChunk, 'similarityScore'> {
  keywords: string[];
  baseScore: number;
}

const PLOT_CORPUS_CHUNKS: PlotChunkSeed[] = [
  {
    chunkId: 'cmu-27205-act3',
    tmdbId: 27205,
    movieTitle: 'Inception',
    sectionLabel: 'Act III • Limbo & Totem Ending',
    excerpt:
      'After rescuing Saito from Limbo, Cobb wakes aboard the Los Angeles flight where the Fischer inception succeeded. Passing through immigration with Miles waiting outside, Cobb spins Mal’s pewter top on the table—then immediately turns away to embrace his children without checking whether the totem topples.',
    tokenCount: 196,
    sourceCorpus: 'CMU Movie Summary Corpus',
    keywords: ['inception', 'cobb', 'ending', 'totem', 'limbo', 'twist', 'dream', 'saito'],
    baseScore: 0.81,
  },
  {
    chunkId: 'cmu-693134-act3',
    tmdbId: 693134,
    movieTitle: 'Dune: Part Two',
    sectionLabel: 'Act III • Fremen Ascension & Chani Rift',
    excerpt:
      'Drinking the Water of Life unlocks Paul Atreides’ full prescient vision across space and time. Choosing the Golden Path of holy war, Paul defeats Feyd-Rautha in single combat and forces Emperor Shaddam IV to abdicate, prompting a disillusioned Chani to ride alone into the deep desert.',
    tokenCount: 210,
    sourceCorpus: 'CMU Movie Summary Corpus',
    keywords: ['dune', 'paul', 'atreides', 'chani', 'fremen', 'ending', 'emperor', 'holy war'],
    baseScore: 0.79,
  },
  {
    chunkId: 'cmu-77-act3',
    tmdbId: 77,
    movieTitle: 'Memento',
    sectionLabel: 'Resolution • Teddy’s Revelation & Polaroid Loop',
    excerpt:
      'In the chronological convergence point, Teddy reveals that Leonard already avenged his wife over a year ago and that Sammy Jankis’s insulin story actually mirrors Leonard’s own tragic denial. Furious at losing his purpose, Leonard writes down Teddy’s license plate as his next John G. target.',
    tokenCount: 204,
    sourceCorpus: 'CMU Movie Summary Corpus',
    keywords: ['memento', 'leonard', 'teddy', 'timeline', 'twist', 'memory', 'polaroid', 'sammy'],
    baseScore: 0.78,
  },
  {
    chunkId: 'cmu-335984-act3',
    tmdbId: 335984,
    movieTitle: 'Blade Runner 2049',
    sectionLabel: 'Act III • Memory Implants & Deckard Reunion',
    excerpt:
      'Discovering that the wooden horse memory belongs to Ana Stelline rather than himself, K accepts that he is not the biological miracle child. Mortally wounded after rescuing Rick Deckard from Luv, K brings Deckard to Ana’s glass laboratory and lies back quietly on the snow-covered steps.',
    tokenCount: 188,
    sourceCorpus: 'CMU Movie Summary Corpus',
    keywords: ['blade runner', 'deckard', 'memory', 'replicant', 'ending', 'ana', 'relationship'],
    baseScore: 0.76,
  },
  {
    chunkId: 'cmu-329865-act3',
    tmdbId: 329865,
    movieTitle: 'Arrival',
    sectionLabel: 'Act III • Non-Linear Time & General Shang Call',
    excerpt:
      'Mastering the heptapod logograms rewires Louise Banks’s perception of time, allowing her to experience future memories as present reality. Using knowledge from a future gala conversation with General Shang—specifically his dying wife’s final words—she averts global escalation in the present.',
    tokenCount: 192,
    sourceCorpus: 'CMU Movie Summary Corpus',
    keywords: ['arrival', 'louise', 'time', 'heptapod', 'twist', 'ending', 'shang', 'language'],
    baseScore: 0.75,
  },
];

function scoreChunk(seed: PlotChunkSeed, promptLower: string, focusedMovieId?: number): number {
  let score = seed.baseScore;
  if (focusedMovieId !== undefined && seed.tmdbId === focusedMovieId) {
    score += 0.14;
  }
  for (const keyword of seed.keywords) {
    if (promptLower.includes(keyword)) {
      score += 0.06;
    }
  }
  return Number(Math.min(0.96, score).toFixed(2));
}

export function createStubChatAdapter(): ChatProvider {
  return {
    async reply(input: ChatRequest): Promise<ChatResponse> {
      const lastUserMessage = [...input.messages]
        .reverse()
        .find((message) => message.role === 'user');
      const prompt = lastUserMessage?.content.trim() ?? 'plot summary question';
      const promptLower = prompt.toLowerCase();
      const topK = Math.min(input.topK ?? 3, PLOT_CORPUS_CHUNKS.length);

      const rankedChunks: RetrievedPlotChunk[] = PLOT_CORPUS_CHUNKS.map((seed) => ({
        chunkId: seed.chunkId,
        tmdbId: seed.tmdbId,
        movieTitle: seed.movieTitle,
        sectionLabel: seed.sectionLabel,
        excerpt: seed.excerpt,
        similarityScore: scoreChunk(seed, promptLower, input.movieId),
        tokenCount: seed.tokenCount,
        sourceCorpus: seed.sourceCorpus,
      }))
        .sort((a, b) => b.similarityScore - a.similarityScore)
        .slice(0, topK);

      const lead = rankedChunks[0];
      const recommendedMovieIds = Array.from(new Set(rankedChunks.map((chunk) => chunk.tmdbId)));

      const reply = lead
        ? `Based on the top retrieved plot passage from "${lead.movieTitle}" (${lead.sectionLabel}, cosine ${lead.similarityScore.toFixed(2)}), ${lead.excerpt} [Preview RAG response over ${topK} CMU Movie Summary Corpus chunks joined via tmdb_id—connect your pgvector + SLM pipeline to generate live synthesis.]`
        : `Received "${prompt}". Connect your pgvector + SLM adapter behind ChatProvider to retrieve plot summaries.`;

      return {
        reply,
        provider: 'stub',
        recommendedMovieIds,
        retrievedChunks: rankedChunks,
        retrieval: {
          vectorStore: 'pgvector (cosine • preview)',
          topK,
          latencyMs: 34,
          joinKey: 'tmdb_id',
        },
      };
    },
  };
}
