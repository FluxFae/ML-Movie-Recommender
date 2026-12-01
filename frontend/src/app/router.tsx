import { Navigate, Route, Routes } from 'react-router-dom';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { PlotRagChatPage } from '../features/chat/PlotRagChatPage';
import { RecommendationsPage } from '../features/recommendations/RecommendationsPage';
import { ReviewSentimentPage } from '../features/reviews/ReviewSentimentPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { AppShell } from './layout/AppShell';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<CatalogPage />} />
        <Route path="/recommendations" element={<RecommendationsPage />} />
        <Route path="/recommendations/:movieId" element={<RecommendationsPage />} />
        <Route path="/chat" element={<PlotRagChatPage />} />
        <Route path="/reviews/:movieId" element={<ReviewSentimentPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
