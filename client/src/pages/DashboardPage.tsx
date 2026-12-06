import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthApiError } from '../auth/authApi'
import { useAuth } from '../auth/useAuth'

function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleLogout() {
    setSubmitting(true)
    setError(null)

    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (logoutError) {
      setError(
        logoutError instanceof AuthApiError
          ? logoutError.message
          : 'We could not end your session. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f8f5] text-[#18201d]">
      <header className="flex items-center justify-between border-b border-[#e5e8e2] bg-white px-6 py-5 sm:px-12">
        <div className="flex items-center gap-3 font-semibold tracking-tight">
          <span className="grid size-9 place-items-center rounded-xl bg-[#244d3b] text-sm text-white">
            RF
          </span>
          <span className="text-lg">ReachFlow</span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={submitting}
          className="rounded-lg border border-[#dfe5df] px-4 py-2.5 text-sm font-semibold text-[#435148] transition hover:bg-[#f5f7f4] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Signing out…' : 'Sign out'}
        </button>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-14 sm:px-12 sm:py-20">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#537461]">
          Your workspace
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-[-0.05em] sm:text-6xl">
          Welcome, {user?.name ?? 'there'}.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-[#68736b]">
          Your ReachFlow account is ready. Your outreach workspace will grow here.
        </p>

        {error && (
          <p role="alert" className="mt-8 max-w-xl rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        )}

        <div className="mt-12 rounded-2xl border border-[#e1e6df] bg-white p-7 shadow-sm sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#718078]">
            Account
          </p>
          <p className="mt-3 text-lg font-medium text-[#27352c]">{user?.email}</p>
          <p className="mt-2 text-sm text-[#758078]">Signed in securely to ReachFlow.</p>
        </div>
      </section>
    </main>
  )
}

export default DashboardPage
