import { useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { AuthApiError } from '../auth/authApi'
import { useAuth } from '../auth/useAuth'

function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  async function handleLogout() {
    setSigningOut(true)
    setLogoutError(null)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      setLogoutError(
        error instanceof AuthApiError
          ? error.message
          : 'We could not end your session. Please try again.',
      )
    } finally {
      setSigningOut(false)
    }
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-[#eaf0eb] text-[#244d3b]'
        : 'text-[#68736b] hover:bg-[#f5f7f4] hover:text-[#244d3b]'
    }`

  return (
    <div className="min-h-screen bg-[#f7f8f5] text-[#18201d]">
      <header className="border-b border-[#e5e8e2] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-8">
            <Link
              to="/dashboard"
              className="flex items-center gap-3 font-semibold tracking-tight"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-[#244d3b] text-sm text-white">
                RF
              </span>
              <span className="text-lg">ReachFlow</span>
            </Link>
            <nav aria-label="Workspace" className="flex items-center gap-1">
              <NavLink to="/dashboard" className={navClass}>
                Overview
              </NavLink>
              <NavLink to="/leads" className={navClass}>
                Leads
              </NavLink>
              <NavLink to="/campaigns" className={navClass}>
                Campaigns
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-40 truncate text-sm text-[#68736b] sm:block">
              {user?.name}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="rounded-lg border border-[#dfe5df] px-4 py-2.5 text-sm font-semibold text-[#435148] transition hover:bg-[#f5f7f4] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
        {logoutError && (
          <p
            role="alert"
            className="mx-auto max-w-7xl px-5 pb-4 text-sm text-red-700 sm:px-8"
          >
            {logoutError}
          </p>
        )}
      </header>
      {children}
    </div>
  )
}

export default WorkspaceLayout
