import type { ChatRequest, ChatResponse } from '@ml-movie/contracts';
import type { ChatProvider } from '../ports/chat-provider.js';

export function createStubChatAdapter(): ChatProvider {
  return {
    async reply(input: ChatRequest): Promise<ChatResponse> {
      const lastUserMessage = [...input.messages]
        .reverse()
        .find((message) => message.role === 'user');
      const promptPreview = lastUserMessage?.content.trim() ?? 'your request';

      const contextNote = input.movieId
        ? `Focused on Movie #${input.movieId}.`
        : 'Using general catalog discovery context.';

      return {
        reply: `${contextNote} Received: "${promptPreview}". This endpoint is running on the deterministic stub adapter behind the ChatProvider port—connect an SLM or LLM adapter in the backend to stream live reasoning and semantic picks.`,
        provider: 'stub',
        recommendedMovieIds: [],
      };
    },
  };
}
