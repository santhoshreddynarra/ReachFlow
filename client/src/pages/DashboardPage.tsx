import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import WorkspaceLayout from '../components/WorkspaceLayout'

function DashboardPage() {
  const { user } = useAuth()

  return (
    <WorkspaceLayout>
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

        <div className="mt-12 rounded-2xl border border-[#e1e6df] bg-white p-7 shadow-sm sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#718078]">
            Account
          </p>
          <p className="mt-3 text-lg font-medium text-[#27352c]">{user?.email}</p>
          <p className="mt-2 text-sm text-[#758078]">Signed in securely to ReachFlow.</p>
        </div>

        <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-[#e1e6df] bg-white p-7 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-9">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#718078]">
              Get started
            </p>
            <h2 className="mt-3 text-xl font-semibold tracking-tight">Build your lead list</h2>
            <p className="mt-2 text-sm text-[#758078]">
              Organize your contacts in one place and import a CSV when you are ready.
            </p>
          </div>
          <Link
            to="/leads"
            className="shrink-0 rounded-lg bg-[#244d3b] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#193d2d]"
          >
            Open leads
          </Link>
        </div>
      </section>
    </WorkspaceLayout>
  )
}

export default DashboardPage
