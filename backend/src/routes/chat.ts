import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ChatRequestSchema, ChatResponseSchema } from '@ml-movie/contracts';
import { createMlopsChatAdapter } from '../adapters/mlops-chat-adapter.js';
import { createStubChatAdapter } from '../adapters/stub-chat-adapter.js';
import type { ChatProvider } from '../ports/chat-provider.js';
import { createMlopsClient } from '../services/mlops-client.js';
import { readMlopsConfig } from '../services/mlops-config.js';
import type { AppEnv, WorkerBindings } from '../types/env.js';

export interface ChatRouteDeps {
  fetchFn?: typeof fetch;
  chatProvider?: ChatProvider;
}

function resolveChatProvider(env: WorkerBindings, fetchFn?: typeof fetch): ChatProvider {
  const config = readMlopsConfig(env);
  if (config) {
    return createMlopsChatAdapter(createMlopsClient(config, fetchFn));
  }
  return createStubChatAdapter();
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
    const provider = deps.chatProvider ?? resolveChatProvider(c.env, deps.fetchFn);
    const reply = await provider.reply(input);
    const payload = ChatResponseSchema.parse(reply);

    return c.json(payload, 200);
  });

  return routes;
}
