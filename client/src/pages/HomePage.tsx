import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

type HealthResponse = {
  status: 'ok'
  message: string
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    value.status === 'ok' &&
    'message' in value &&
    typeof value.message === 'string'
  )
}

function HomePage() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function checkApiHealth() {
      try {
        const response = await fetch('/api/health', { signal: controller.signal })

        if (!response.ok) {
          throw new Error(`Health check failed (${response.status})`)
        }

        const result: unknown = await response.json()
        if (!isHealthResponse(result)) {
          throw new Error('The API returned an unexpected health response.')
        }

        setHealth(result)
      } catch (requestError) {
        if (requestError instanceof Error && requestError.name === 'AbortError') {
          return
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Could not connect to the ReachFlow API.',
        )
      }
    }

    void checkApiHealth()
    return () => controller.abort()
  }, [])

  return (
    <main className="flex min-h-screen flex-col bg-[#f8f8f5] text-[#18201d]">
      <header className="flex items-center justify-between border-b border-[#e5e8e2] px-6 py-5 sm:px-12">
        <Link
          aria-label="ReachFlow home"
          className="flex items-center gap-3 font-semibold tracking-tight"
          to="/"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-[#244d3b] text-sm text-white">
            RF
          </span>
          <span className="text-lg">ReachFlow</span>
        </Link>
        <nav aria-label="Account" className="flex items-center gap-3">
          <Link
            to="/login"
            className="rounded-lg px-3 py-2 text-sm font-medium text-[#435148] transition hover:bg-[#edf1ec]"
          >
            Sign in
          </Link>
          <Link
            to="/register"
            className="rounded-lg bg-[#244d3b] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#183d2b]"
          >
            Get started
          </Link>
        </nav>
      </header>

      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-20 sm:px-12">
        <p className="mb-6 text-sm font-semibold uppercase tracking-[0.2em] text-[#537461]">
          Thoughtful outreach starts here
        </p>
        <h1 className="max-w-3xl text-5xl font-semibold leading-[1.05] tracking-[-0.055em] sm:text-7xl">
          Make every introduction
          <span className="text-[#63846e]"> count.</span>
        </h1>
        <p className="mt-7 max-w-xl text-lg leading-8 text-[#68736b]">
          ReachFlow is a new home for more thoughtful cold email outreach.
        </p>

        <div
          aria-live="polite"
          className="mt-14 flex w-fit items-center gap-3 rounded-full border border-[#e1e6df] bg-white px-4 py-3 text-sm shadow-sm"
        >
          <span
            className={`size-2.5 rounded-full ${
              error ? 'bg-red-500' : health ? 'bg-emerald-500' : 'bg-amber-400'
            }`}
          />
          <span className={error ? 'text-red-700' : 'text-[#435148]'}>
            {error
              ? `API unavailable: ${error}`
              : health
                ? health.message
                : 'Connecting to the ReachFlow API…'}
          </span>
        </div>
      </section>

      <footer className="border-t border-[#e5e8e2] px-6 py-5 text-sm text-[#68736b] sm:px-12">
        ReachFlow <span aria-hidden="true">·</span> Built for better conversations
      </footer>
    </main>
  )
}

export default HomePage
