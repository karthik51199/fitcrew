import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ProfileProvider } from './contexts/ProfileContext'
import { RealtimeProvider } from './contexts/RealtimeContext'
import { initTheme } from './pages/Settings'
import Login from './pages/Login'
import Home from './pages/Home'
import Feed from './pages/Feed'
import Leaderboard from './pages/Leaderboard'
import Charts from './pages/Charts'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import AdminPanel from './pages/AdminPanel'
import Achievements from './pages/Achievements'
import Challenges from './pages/Challenges'
import CreateChallenge from './pages/CreateChallenge'
import ChallengeDetail from './pages/ChallengeDetail'
import UserProfile from './pages/UserProfile'

// Initialize theme from localStorage before first render
initTheme()

function ProtectedRoutes() {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-primary text-2xl font-bold animate-pulse">FitCrew</div>
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  return (
    <ProfileProvider>
      <RealtimeProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/feed" element={<Feed />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/charts" element={<Charts />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/achievements" element={<Achievements />} />
        <Route path="/challenges" element={<Challenges />} />
        <Route path="/create-challenge" element={<CreateChallenge />} />
        <Route path="/challenge/:id" element={<ChallengeDetail />} />
        <Route path="/user/:id" element={<UserProfile />} />
        <Route path="/admin" element={<AdminPanel />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </RealtimeProvider>
    </ProfileProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginGuard />} />
        <Route path="/*" element={<ProtectedRoutes />} />
      </Routes>
    </AuthProvider>
  )
}

function LoginGuard() {
  const { session, loading } = useAuth()

  if (loading) return null

  if (session) {
    return <Navigate to="/" replace />
  }

  return <Login />
}
