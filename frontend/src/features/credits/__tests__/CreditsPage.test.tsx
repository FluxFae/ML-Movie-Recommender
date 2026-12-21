import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CreditsPage } from '../CreditsPage';

function renderCredits() {
  return render(
    <MemoryRouter initialEntries={['/credits']}>
      <CreditsPage />
    </MemoryRouter>,
  );
}

describe('CreditsPage', () => {
  it('shows the TMDB logo and required attribution notice', () => {
    renderCredits();

    expect(screen.getByRole('heading', { name: 'Credits & Attribution' })).toBeInTheDocument();
    expect(
      screen.getByText('This product uses the TMDb API but is not endorsed or certified by TMDb.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'TMDB logo' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /themoviedb\.org/i })).toHaveAttribute(
      'href',
      'https://www.themoviedb.org/',
    );
  });

  it('credits the plot summary sources used by the Plot RAG chat', () => {
    renderCredits();

    expect(screen.getByRole('heading', { name: 'Plot RAG Chat' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /CMU Movie Summary Corpus/i })).toHaveAttribute(
      'href',
      'http://www.cs.cmu.edu/~ark/personas/',
    );
    expect(screen.getByRole('link', { name: /CC-BY-SA-3\.0/ })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by-sa/3.0/',
    );
    expect(screen.getByRole('link', { name: /Wikipedia/i })).toHaveAttribute(
      'href',
      'https://www.wikipedia.org/',
    );
    expect(screen.getByRole('link', { name: /CC-BY-SA-4\.0/ })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by-sa/4.0/',
    );
    expect(screen.getByRole('link', { name: /ML Movie Catalog dataset/i })).toHaveAttribute(
      'href',
      'https://huggingface.co/datasets/FluxFae/ml-movie-catalog-2026',
    );
  });
});
