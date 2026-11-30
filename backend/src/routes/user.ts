import { Hono, type Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import {
  AddUserMovieListItemRequestSchema,
  MovieListTypeSchema,
  UpdateUserProfileRequestSchema,
  UpsertUserReviewRequestSchema,
  UserMovieListItemSchema,
  UserProfileSchema,
  UserReviewSchema,
  UserSettingsSummarySchema,
} from '@ml-movie/contracts';
import { createD1UserRepository } from '../adapters/d1-user-repository.js';
import { resolveUserEmail } from '../middleware/user-context.js';
import type { UserRepository } from '../ports/user-repository.js';
import type { AppEnv } from '../types/env.js';

const MovieIdParamSchema = z.coerce.number().int().positive();

export interface UserRouteDeps {
  userRepository?: UserRepository;
  userRepositoryFactory?: (db: D1Database) => UserRepository;
}

async function parseJsonBody(c: Context<AppEnv>): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw new HTTPException(400, {
      message: 'Invalid JSON request body.',
    });
  }
}

export function createUserRoutes(deps: UserRouteDeps = {}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  function getRepository(c: Context<AppEnv>): UserRepository {
    if (deps.userRepository) {
      return deps.userRepository;
    }
    if (!c.env.DB) {
      throw new HTTPException(503, {
        message: 'User database (D1) binding is not configured.',
      });
    }
    return deps.userRepositoryFactory
      ? deps.userRepositoryFactory(c.env.DB)
      : createD1UserRepository(c.env.DB);
  }

  routes.get('/settings', async (c) => {
    const email = resolveUserEmail(c);
    const repo = getRepository(c);
    const summary = await repo.getSettingsSummary(email);
    return c.json(UserSettingsSummarySchema.parse(summary), 200);
  });

  routes.put('/profile', async (c) => {
    const email = resolveUserEmail(c);
    const input = UpdateUserProfileRequestSchema.parse(await parseJsonBody(c));
    const repo = getRepository(c);
    const profile = await repo.updateProfile(email, input);
    return c.json(UserProfileSchema.parse(profile), 200);
  });

  routes.post('/lists', async (c) => {
    const email = resolveUserEmail(c);
    const input = AddUserMovieListItemRequestSchema.parse(await parseJsonBody(c));
    const repo = getRepository(c);
    const item = await repo.addMovieListItem(email, input);
    return c.json(UserMovieListItemSchema.parse(item), 201);
  });

  routes.delete('/lists/:listType/:movieId', async (c) => {
    const email = resolveUserEmail(c);
    const listType = MovieListTypeSchema.parse(c.req.param('listType'));
    const movieId = MovieIdParamSchema.parse(c.req.param('movieId'));
    const repo = getRepository(c);
    const deleted = await repo.removeMovieListItem(email, listType, movieId);
    return c.json({ deleted }, 200);
  });

  routes.put('/reviews', async (c) => {
    const email = resolveUserEmail(c);
    const input = UpsertUserReviewRequestSchema.parse(await parseJsonBody(c));
    const repo = getRepository(c);
    const review = await repo.upsertReview(email, input);
    return c.json(UserReviewSchema.parse(review), 200);
  });

  routes.delete('/reviews/:movieId', async (c) => {
    const email = resolveUserEmail(c);
    const movieId = MovieIdParamSchema.parse(c.req.param('movieId'));
    const repo = getRepository(c);
    const deleted = await repo.deleteReview(email, movieId);
    return c.json({ deleted }, 200);
  });

  return routes;
}
