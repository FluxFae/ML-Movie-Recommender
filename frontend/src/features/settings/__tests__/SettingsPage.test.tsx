import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserSettingsSummary } from '@ml-movie/contracts';
import * as apiClient from '../../../shared/api/client';
import { SettingsPage } from '../SettingsPage';

function makeSummary(): UserSettingsSummary {
  return {
    profile: {
      email: 'alex@ml-movie.dev',
      displayName: 'Alex Rivers',
      preferredLanguage: 'en-US',
      bio: 'Sci-fi and neo-noir fan.',
      createdAt: '2026-11-30T16:00:00.000Z',
      updatedAt: '2026-11-30T16:00:00.000Z',
    },
    watchlist: [
      {
        id: 1,
        movieId: 693134,
        movieTitle: 'Dune: Part Two',
        posterPath: '/dune.jpg',
        releaseYear: '2024',
        listType: 'watchlist',
        createdAt: '2026-11-30T16:00:00.000Z',
      },
    ],
    favorites: [
      {
        id: 2,
        movieId: 335984,
        movieTitle: 'Blade Runner 2049',
        posterPath: '/br2049.jpg',
        releaseYear: '2017',
        listType: 'favorite',
        createdAt: '2026-11-30T16:00:00.000Z',
      },
    ],
    reviews: [
      {
        id: 3,
        movieId: 693134,
        movieTitle: 'Dune: Part Two',
        posterPath: '/dune.jpg',
        rating: 9.5,
        reviewText: 'Monumental audiovisual scale.',
        sentimentLabel: null,
        sentimentScore: null,
        sentimentModel: null,
        createdAt: '2026-11-30T16:00:00.000Z',
        updatedAt: '2026-11-30T16:00:00.000Z',
      },
    ],
  };
}

function renderSettingsPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SettingsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads profile, updates display name, and manages watchlist, favorites, and reviews tabs', async () => {
    vi.spyOn(apiClient, 'fetchUserSettings').mockResolvedValue(makeSummary());

    const updateSpy = vi.spyOn(apiClient, 'updateUserProfile').mockResolvedValue({
      email: 'alex@ml-movie.dev',
      displayName: 'Alex Vance',
      preferredLanguage: 'en-US',
      bio: 'Sci-fi and neo-noir fan.',
      createdAt: '2026-11-30T16:00:00.000Z',
      updatedAt: '2026-11-30T16:05:00.000Z',
    });

    const removeListSpy = vi
      .spyOn(apiClient, 'removeUserMovieListItem')
      .mockResolvedValue({ deleted: true });

    const deleteReviewSpy = vi
      .spyOn(apiClient, 'deleteUserReview')
      .mockResolvedValue({ deleted: true });

    const user = userEvent.setup();
    renderSettingsPage();

    expect(await screen.findByText('alex@ml-movie.dev')).toBeInTheDocument();
    const displayNameInput = screen.getByLabelText(/Display Name/i);
    await user.clear(displayNameInput);
    await user.type(displayNameInput, 'Alex Vance');
    await user.click(screen.getByRole('button', { name: /Save Profile/i }));

    expect(updateSpy).toHaveBeenCalledWith({
      displayName: 'Alex Vance',
      preferredLanguage: 'en-US',
      bio: 'Sci-fi and neo-noir fan.',
    });
    expect(await screen.findByText(/Profile saved to D1 database/i)).toBeInTheDocument();

    expect(screen.getByText('Dune: Part Two')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Remove Dune: Part Two from watchlist/i }));
    expect(removeListSpy).toHaveBeenCalledWith('watchlist', 693134);

    await user.click(screen.getByRole('tab', { name: /Favorites \(1\)/i }));
    expect(screen.getByText('Blade Runner 2049')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /My Reviews \(1\)/i }));
    expect(screen.getByText('Monumental audiovisual scale.')).toBeInTheDocument();
    expect(screen.getByText('Pending SLM Analysis')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Delete review for Dune: Part Two/i }));
    expect(deleteReviewSpy).toHaveBeenCalledWith(693134);
  });
});
