import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Animals from './pages/Animals'
import AnimalDetail from './pages/AnimalDetail'
import MilkPage from './pages/Milk'
import HealthPage from './pages/Health'
import BreedingPage from './pages/Breeding'
import WeightsPage from './pages/Weights'
import FeedPage from './pages/Feed'
import Reports from './pages/Reports'
import SettingsPage from './pages/Settings'

function NotFound() {
  return (
    <div className="empty-state">
      <h3>Page not found</h3>
      <p>The page you are looking for does not exist.</p>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="animals" element={<Animals />} />
        <Route path="animals/:id" element={<AnimalDetail />} />
        <Route path="milk" element={<MilkPage />} />
        <Route path="health" element={<HealthPage />} />
        <Route path="breeding" element={<BreedingPage />} />
        <Route path="weights" element={<WeightsPage />} />
        <Route path="feed" element={<FeedPage />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
