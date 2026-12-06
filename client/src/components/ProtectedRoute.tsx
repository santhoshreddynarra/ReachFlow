import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

function ProtectedRoute() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f8f8f5]">
        <div role="status" className="flex items-center gap-3 text-sm text-[#53645a]">
          <span className="size-4 animate-spin rounded-full border-2 border-[#d6e0d8] border-t-[#315e45]" />
          Checking your session…
        </div>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f8f8f5]">
        <div role="status" className="flex items-center gap-3 text-sm text-[#53645a]">
          <span className="size-4 animate-spin rounded-full border-2 border-[#d6e0d8] border-t-[#315e45]" />
          Checking your session…
        </div>
      </main>
    )
  }

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}

export default ProtectedRoute
