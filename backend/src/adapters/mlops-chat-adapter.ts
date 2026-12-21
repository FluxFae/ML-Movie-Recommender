import { z } from 'zod';
import type {
  ChatRequest,
  ChatResponse,
  RagRetrievalMetadata,
  RetrievedPlotChunk,
} from '@ml-movie/contracts';
import type { ChatProvider } from '../ports/chat-provider.js';
import { MlopsError, type MlopsClient } from '../services/mlops-client.js';

const TRANSIENT_503_CODES = new Set([
  'generation_unavailable',
  'embedding_unavailable',
  'database_unavailable',
]);
const MAX_ATTEMPTS = 2;

const ChatChunkWireSchema = z.object({
  chunk_id: z.string().min(1),
  tmdb_id: z.number().int().positive(),
  movie_title: z.string().min(1),
  section_label: z.string().min(1),
  excerpt: z.string().min(1),
  similarity_score: z.number().min(0).max(1),
  token_count: z.number().int().positive(),
  source_corpus: z.string().min(1),
});

const ChatRetrievalWireSchema = z.object({
  vector_store: z.string().min(1),
  top_k: z.number().int().positive(),
  latency_ms: z.number().nonnegative(),
  join_key: z.string().min(1),
});

const ChatWireSchema = z.object({
  reply: z.string().min(1),
  provider: z.enum(['slm', 'llm']),
  recommended_movie_ids: z.array(z.number().int().positive()),
  retrieved_chunks: z.array(ChatChunkWireSchema),
  retrieval: ChatRetrievalWireSchema.nullable().optional(),
});

export type ChatWirePayload = z.infer<typeof ChatWireSchema>;

function invalidUpstream(detail: string): MlopsError {
  return new MlopsError('mlops_invalid_response', `MLOps chat payload is invalid: ${detail}`, 200);
}

export function projectChunk(
  chunk: ChatWirePayload['retrieved_chunks'][number],
): RetrievedPlotChunk {
  return {
    chunkId: chunk.chunk_id,
    tmdbId: chunk.tmdb_id,
    movieTitle: chunk.movie_title,
    sectionLabel: chunk.section_label,
    excerpt: chunk.excerpt,
    similarityScore: chunk.similarity_score,
    tokenCount: chunk.token_count,
    sourceCorpus: chunk.source_corpus,
  };
}

export function projectRetrieval(
  metadata: NonNullable<ChatWirePayload['retrieval']>,
): RagRetrievalMetadata {
  return {
    vectorStore: metadata.vector_store,
    topK: metadata.top_k,
    latencyMs: metadata.latency_ms,
    joinKey: metadata.join_key,
  };
}

function isTransient503(error: unknown): boolean {
  return error instanceof MlopsError && error.status === 503 && TRANSIENT_503_CODES.has(error.code);
}

export function createMlopsChatAdapter(client: MlopsClient): ChatProvider {
  return {
    async reply(input: ChatRequest): Promise<ChatResponse> {
      const body: Record<string, unknown> = {
        top_k: input.topK,
        messages: input.messages,
      };
      if (input.movieId !== undefined) {
        body.movie_id = input.movieId;
      }

      let raw: unknown;
      let attempt = 1;
      for (;;) {
        try {
          raw = await client.request('POST', '/v1/chat', body);
          break;
        } catch (error) {
          if (attempt < MAX_ATTEMPTS && isTransient503(error)) {
            attempt += 1;
            continue;
          }
          throw error;
        }
      }

      const parsed = ChatWireSchema.safeParse(raw);
      if (!parsed.success) {
        throw invalidUpstream('response does not match the pinned wire shape');
      }
      const payload = parsed.data;

      const response: ChatResponse = {
        reply: payload.reply,
        provider: payload.provider,
        recommendedMovieIds: payload.recommended_movie_ids,
        retrievedChunks: payload.retrieved_chunks.map(projectChunk),
      };
      if (payload.retrieval) {
        response.retrieval = projectRetrieval(payload.retrieval);
      }
      return response;
    },
  };
}
