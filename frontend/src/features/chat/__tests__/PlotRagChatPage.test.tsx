import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../../shared/api/client';
import { PlotRagChatPage } from '../PlotRagChatPage';

function renderPlotRagChat() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/chat']}>
        <Routes>
          <Route path="/chat" element={<PlotRagChatPage />} />
          <Route path="/recommendations/:movieId" element={<div>Movie Focus Destination</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PlotRagChatPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders two-column RAG layout, submits query with Top-K, and displays retrieved chunks with similarity scores', async () => {
    const chatSpy = vi.spyOn(apiClient, 'sendChatMessage').mockResolvedValue({
      reply: 'Cobb leaves the spinning top on the table and greets his children.',
      provider: 'stub',
      recommendedMovieIds: [27205],
      retrievedChunks: [
        {
          chunkId: 'cmu-27205-act3',
          tmdbId: 27205,
          movieTitle: 'Inception',
          sectionLabel: 'Act III • Limbo & Totem Ending',
          excerpt: 'Cobb spins Mal’s pewter top and immediately walks away to greet his children.',
          similarityScore: 0.92,
          tokenCount: 196,
          sourceCorpus: 'CMU Movie Summary Corpus',
        },
      ],
      retrieval: {
        vectorStore: 'pgvector (cosine • preview)',
        topK: 5,
        latencyMs: 34,
        joinKey: 'tmdb_id',
      },
    });

    const user = userEvent.setup();
    renderPlotRagChat();

    expect(screen.getByRole('heading', { name: 'Plot RAG Chat', level: 1 })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Retrieved Plot Chunks', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Didactic RAG Transparency')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Top-5' }));
    const input = screen.getByLabelText(/Ask a plot, twist, ending/i);
    await user.type(input, 'What happens to the totem at the end of Inception?');
    await user.click(screen.getByRole('button', { name: /Send/i }));

    expect(chatSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        topK: 5,
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'user',
            content: 'What happens to the totem at the end of Inception?',
          }),
        ]),
      }),
    );

    expect(
      await screen.findByText(/Cobb leaves the spinning top on the table/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inception' })).toHaveAttribute(
      'href',
      '/recommendations/27205',
    );
    expect(screen.getByText(/0\.92 \(92%\)/i)).toBeInTheDocument();
    expect(screen.getByText(/tmdb_id: 27205/i)).toBeInTheDocument();
  });
});
