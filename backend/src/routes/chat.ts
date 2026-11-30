import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ChatRequestSchema, ChatResponseSchema } from '@ml-movie/contracts';
import { createStubChatAdapter } from '../adapters/stub-chat-adapter.js';
import type { ChatProvider } from '../ports/chat-provider.js';
import type { AppEnv } from '../types/env.js';

export interface ChatRouteDeps {
  chatProvider?: ChatProvider;
}

export function createChatRoutes(deps: ChatRouteDeps = {}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.post('/', async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      throw new HTTPException(400, {
        message: 'Invalid JSON request body.',
      });
    }

    const input = ChatRequestSchema.parse(rawBody);
    const provider = deps.chatProvider ?? createStubChatAdapter();
    const reply = await provider.reply(input);
    const payload = ChatResponseSchema.parse(reply);

    return c.json(payload, 200);
  });

  return routes;
}
