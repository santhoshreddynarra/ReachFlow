import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute, { PublicOnlyRoute } from './components/ProtectedRoute'
import DashboardPage from './pages/DashboardPage'
import CampaignDetailsPage from './pages/CampaignDetailsPage'
import CampaignEditorPage from './pages/CampaignEditorPage'
import CampaignsPage from './pages/CampaignsPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import LeadsPage from './pages/LeadsPage'
import RegisterPage from './pages/RegisterPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/leads" element={<LeadsPage />} />
        <Route path="/campaigns" element={<CampaignsPage />} />
        <Route path="/campaigns/new" element={<CampaignEditorPage />} />
        <Route path="/campaigns/:id/edit" element={<CampaignEditorPage />} />
        <Route path="/campaigns/:id" element={<CampaignDetailsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
