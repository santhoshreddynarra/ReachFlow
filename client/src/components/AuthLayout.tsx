import type { PropsWithChildren } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

type AuthLayoutProps = PropsWithChildren<{
  title: string
  description: string
  footer: ReactNode
  notice?: string | null
}>

function AuthLayout({ title, description, footer, notice, children }: AuthLayoutProps) {
  return (
    <main className="min-h-screen bg-[#f5f7f4] p-4 text-[#18201d] sm:p-8">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-6xl flex-col sm:min-h-[calc(100vh-4rem)]">
        <header className="flex items-center justify-between px-1 pb-5 sm:px-2">
          <Link to="/" className="flex items-center gap-3 font-semibold tracking-tight">
            <span className="grid size-9 place-items-center rounded-xl bg-[#244d3b] text-sm text-white">
              RF
            </span>
            <span className="text-lg">ReachFlow</span>
          </Link>
          <Link
            to="/"
            className="text-sm font-medium text-[#607066] transition hover:text-[#244d3b]"
          >
            Back to home
          </Link>
        </header>

        <div className="grid flex-1 overflow-hidden rounded-[2rem] border border-[#e4e9e3] bg-white shadow-[0_24px_80px_-40px_rgba(29,55,39,0.28)] lg:grid-cols-[1.03fr_0.97fr]">
          <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#1d4432] p-12 text-white lg:flex">
            <div
              aria-hidden="true"
              className="absolute -right-32 -top-32 size-96 rounded-full border border-white/10"
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-40 -left-36 size-[28rem] rounded-full border border-white/10"
            />
            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c6d9c9]">
                Thoughtful outreach starts here
              </p>
              <h2 className="mt-8 max-w-md text-5xl font-semibold leading-[1.06] tracking-[-0.055em]">
                Make every introduction count.
              </h2>
              <p className="mt-6 max-w-sm text-base leading-7 text-[#d3e0d5]">
                A calmer, more considered workspace for building meaningful business
                conversations.
              </p>
            </div>
            <div className="relative rounded-2xl border border-white/15 bg-white/[0.08] p-5">
              <p className="text-sm leading-6 text-[#e2ece3]">
                “Better outreach begins with a little more intention.”
              </p>
              <p className="mt-4 text-xs font-medium uppercase tracking-[0.16em] text-[#bfd3c2]">
                The ReachFlow approach
              </p>
            </div>
          </aside>

          <section className="flex items-center justify-center px-6 py-12 sm:px-12 lg:px-14">
            <div className="w-full max-w-md">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#66806e]">
                Your ReachFlow workspace
              </p>
              <h1 className="mt-4 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                {title}
              </h1>
              <p className="mt-3 text-sm leading-6 text-[#6d7971]">{description}</p>

              {notice && (
                <div
                  role="status"
                  className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                >
                  {notice}
                </div>
              )}

              {children}
              <div className="mt-8 border-t border-[#edf0ec] pt-6 text-sm text-[#68736b]">
                {footer}
              </div>
            </div>
          </section>
        </div>

        <footer className="px-2 pt-5 text-xs text-[#7b867e]">
          ReachFlow <span aria-hidden="true">·</span> Built for better conversations
        </footer>
      </div>
    </main>
  )
}

export default AuthLayout
