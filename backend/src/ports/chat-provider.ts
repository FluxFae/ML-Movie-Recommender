import type { ChatRequest, ChatResponse } from '@ml-movie/contracts';

/**
 * Hexagonal port for conversational movie discovery.
 * Stubbed initially and replaced by an SLM/LLM adapter in later phases.
 */
export interface ChatProvider {
  reply(input: ChatRequest): Promise<ChatResponse>;
}
