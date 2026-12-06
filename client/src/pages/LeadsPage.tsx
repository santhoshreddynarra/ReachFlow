import { useEffect, useState, type ChangeEvent } from 'react'
import LeadForm from '../components/LeadForm'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  createLead,
  deleteLead,
  fetchLeads,
  importLeads,
  LeadApiError,
  updateLead,
  type Lead,
  type LeadImportResult,
  type LeadInput,
  type LeadList,
} from '../leads/leadApi'

function errorMessage(error: unknown) {
  return error instanceof LeadApiError
    ? error.message
    : 'We could not load your leads. Please try again.'
}

function displayName(lead: Lead) {
  return [lead.firstName, lead.lastName].filter(Boolean).join(' ') || 'Unnamed lead'
}

function displayDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

function LeadsPage() {
  const [loadedLeads, setLoadedLeads] = useState<{
    requestKey: string
    data: LeadList
  } | null>(null)
  const [loadFailure, setLoadFailure] = useState<{
    requestKey: string
    message: string
  } | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editingLead, setEditingLead] = useState<Lead | null>(null)
  const [deletingLead, setDeletingLead] = useState<Lead | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<LeadImportResult | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const requestKey = `${page}:${search}:${refresh}`
  const leadList =
    loadedLeads?.requestKey === requestKey ? loadedLeads.data : null
  const loadError =
    loadFailure?.requestKey === requestKey ? loadFailure.message : null
  const loading = leadList === null && loadError === null

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchText.trim())
      setPage(1)
    }, 250)

    return () => window.clearTimeout(timeout)
  }, [searchText])

  useEffect(() => {
    const controller = new AbortController()

    fetchLeads(page, search, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setLoadedLeads({ requestKey, data })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadFailure({ requestKey, message: errorMessage(error) })
        }
      })

    return () => controller.abort()
  }, [page, refresh, requestKey, search])

  async function handleSave(input: LeadInput) {
    if (editingLead) {
      await updateLead(editingLead.id, input)
      setFeedback('Lead changes saved.')
    } else {
      await createLead(input)
      setFeedback('Lead added to your list.')
    }
    setFormOpen(false)
    setEditingLead(null)
    setPage(1)
    setRefresh((value) => value + 1)
  }

  async function handleDelete() {
    if (!deletingLead) {
      return
    }

    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteLead(deletingLead.id)
      setFeedback(`${displayName(deletingLead)} was deleted.`)
      setDeletingLead(null)
      if (leadList?.leads.length === 1 && page > 1) {
        setPage((value) => value - 1)
      } else {
        setRefresh((value) => value + 1)
      }
    } catch (error) {
      setDeleteError(errorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) {
      return
    }

    setImportError(null)
    setImportResult(null)
    setImporting(true)
    try {
      const result = await importLeads(file)
      setImportResult(result)
      setFeedback(
        `Import complete: ${result.summary.imported} imported, ${result.summary.skipped} skipped, ${result.summary.failed} failed.`,
      )
      setPage(1)
      setRefresh((value) => value + 1)
    } catch (error) {
      setImportError(errorMessage(error))
    } finally {
      setImporting(false)
      input.value = ''
    }
  }

  const totalPages = Math.max(leadList?.pagination.totalPages ?? 0, 1)

  return (
    <WorkspaceLayout>
      <main className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#537461]">
              Your workspace
            </p>
            <h1 className="mt-2 text-4xl font-semibold tracking-[-0.05em]">Leads</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#68736b]">
              Keep your contacts organized and ready for your next outreach.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[#dfe5df] bg-white px-4 py-2.5 text-sm font-semibold text-[#435148] transition hover:bg-[#f5f7f4] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
              {importing ? 'Importing…' : 'Import CSV'}
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                disabled={importing}
                className="sr-only"
                aria-label="Choose a CSV file to import leads"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setEditingLead(null)
                setFormOpen(true)
              }}
              className="rounded-lg bg-[#244d3b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#193d2d]"
            >
              Add lead
            </button>
          </div>
        </div>

        {feedback && (
          <p
            role="status"
            className="mt-6 rounded-xl border border-[#d7e5d9] bg-[#eef5ef] px-4 py-3 text-sm text-[#315e45]"
          >
            {feedback}
          </p>
        )}
        {importError && (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {importError}
          </p>
        )}
        {importResult && (
          <section
            aria-label="CSV import results"
            className="mt-6 rounded-xl border border-[#e1e6df] bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Import results</h2>
                <p className="mt-1 text-sm text-[#68736b]">
                  {importResult.summary.totalRows} rows processed
                </p>
              </div>
              <div className="flex gap-4 text-sm">
                <span className="text-[#315e45]">{importResult.summary.imported} imported</span>
                <span className="text-[#68736b]">{importResult.summary.skipped} skipped</span>
                <span className="text-[#a54c3f]">{importResult.summary.failed} failed</span>
              </div>
            </div>
            {importResult.rows.length > 0 && (
              <details className="mt-4 border-t border-[#e8ece7] pt-3">
                <summary className="cursor-pointer text-sm font-medium text-[#435148]">
                  View row-by-row results
                </summary>
                <ol className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-2">
                  {importResult.rows.map((row) => (
                    <li
                      key={row.row}
                      className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm"
                    >
                      <span className="w-16 shrink-0 text-[#758078]">Row {row.row}</span>
                      <span
                        className={
                          row.status === 'failed'
                            ? 'font-medium text-red-700'
                            : row.status === 'imported'
                              ? 'font-medium text-[#315e45]'
                              : 'font-medium text-[#68736b]'
                        }
                      >
                        {row.status}
                      </span>
                      <span className="min-w-0 break-words text-[#68736b]">
                        {row.email ? `${row.email} — ` : ''}
                        {row.message ??
                          Object.entries(row.errors ?? {})
                            .map(([field, message]) => `${field}: ${message}`)
                            .join('; ')}
                      </span>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </section>
        )}

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e1e6df] bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-[#e8ece7] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="text-lg font-semibold">All leads</h2>
              <p className="mt-1 text-sm text-[#758078]">
                {leadList ? `${leadList.pagination.total} contacts` : 'Your contact list'}
              </p>
            </div>
            <label className="relative block w-full sm:max-w-sm">
              <span className="sr-only">Search leads</span>
              <input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Search name, email, or company"
                maxLength={200}
                className="w-full rounded-lg border border-[#dce3dc] bg-[#fcfdfb] px-4 py-2.5 text-sm outline-none transition placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15"
              />
            </label>
          </div>

          {loadError && (
            <div className="m-5 rounded-xl bg-red-50 p-5 text-sm text-red-800 sm:m-6">
              <p role="alert">{loadError}</p>
              <button
                type="button"
                onClick={() => setRefresh((value) => value + 1)}
                className="mt-3 font-semibold underline underline-offset-2"
              >
                Try again
              </button>
            </div>
          )}

          {loading && (
            <div role="status" className="flex items-center justify-center gap-3 px-6 py-16 text-sm text-[#53645a]">
              <span className="size-4 animate-spin rounded-full border-2 border-[#d6e0d8] border-t-[#315e45]" />
              Loading leads…
            </div>
          )}

          {!loading && !loadError && leadList && leadList.leads.length === 0 && (
            <div className="px-6 py-16 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#eef3ee] text-lg font-semibold text-[#315e45]">
                {search ? '⌕' : '+'}
              </span>
              <h3 className="mt-4 text-lg font-semibold">
                {search ? 'No matching leads' : 'Your list is ready to grow'}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#758078]">
                {search
                  ? 'Try another name, email, or company, or clear your search.'
                  : 'Add a contact manually or import a CSV to start organizing your outreach.'}
              </p>
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  className="mt-5 text-sm font-semibold text-[#315e45] underline underline-offset-4"
                >
                  Clear search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setFormOpen(true)}
                  className="mt-5 rounded-lg bg-[#244d3b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#193d2d]"
                >
                  Add your first lead
                </button>
              )}
            </div>
          )}

          {!loading && !loadError && leadList && leadList.leads.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead>
                    <tr className="bg-[#fafbf9] text-xs font-semibold uppercase tracking-[0.08em] text-[#758078]">
                      <th scope="col" className="px-6 py-3.5">Name</th>
                      <th scope="col" className="px-6 py-3.5">Email</th>
                      <th scope="col" className="px-6 py-3.5">Company</th>
                      <th scope="col" className="px-6 py-3.5">Job title</th>
                      <th scope="col" className="px-6 py-3.5">Status</th>
                      <th scope="col" className="px-6 py-3.5"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf0ec]">
                    {leadList.leads.map((lead) => (
                      <tr key={lead.id} className="transition hover:bg-[#fcfdfb]">
                        <td className="px-6 py-4">
                          <p className="font-medium text-[#26352c]">{displayName(lead)}</p>
                          <time
                            dateTime={lead.createdAt}
                            className="mt-1 block text-xs text-[#8a958e]"
                          >
                            Added {displayDate(lead.createdAt)}
                          </time>
                        </td>
                        <td className="px-6 py-4 text-sm text-[#53645a]">{lead.email}</td>
                        <td className="px-6 py-4 text-sm text-[#53645a]">{lead.company || '—'}</td>
                        <td className="px-6 py-4 text-sm text-[#53645a]">{lead.jobTitle || '—'}</td>
                        <td className="px-6 py-4">
                          <span className="rounded-full bg-[#eef3ee] px-2.5 py-1 text-xs font-medium capitalize text-[#315e45]">
                            {lead.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLead(lead)
                                setFormOpen(true)
                              }}
                              className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#315e45] hover:bg-[#eef3ee]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingLead(lead)
                                setDeleteError(null)
                              }}
                              className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#9b483d] hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-col gap-3 border-t border-[#e8ece7] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-sm text-[#758078]">
                  Page {page} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    disabled={page <= 1}
                    className="rounded-lg border border-[#dfe5df] px-3.5 py-2 text-sm font-medium text-[#435148] hover:bg-[#f5f7f4] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((value) => value + 1)}
                    disabled={page >= totalPages}
                    className="rounded-lg border border-[#dfe5df] px-3.5 py-2 text-sm font-medium text-[#435148] hover:bg-[#f5f7f4] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {formOpen && (
          <LeadForm
            key={editingLead?.id ?? 'new'}
            lead={editingLead}
            onClose={() => {
              setFormOpen(false)
              setEditingLead(null)
            }}
            onSave={handleSave}
          />
        )}

        {deletingLead && (
          <div className="fixed inset-0 z-40 grid place-items-center bg-[#16231d]/45 p-4">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-lead-title"
              className="w-full max-w-md rounded-2xl border border-[#e1e6df] bg-white p-6 shadow-2xl"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#a54c3f]">
                Confirm deletion
              </p>
              <h2 id="delete-lead-title" className="mt-2 text-xl font-semibold">
                Delete {displayName(deletingLead)}?
              </h2>
              <p className="mt-3 text-sm leading-6 text-[#68736b]">
                This removes the lead from your list. This action cannot be undone.
              </p>
              {deleteError && (
                <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
                  {deleteError}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeletingLead(null)}
                  disabled={deleting}
                  className="rounded-lg border border-[#dfe5df] px-4 py-2.5 text-sm font-semibold text-[#435148] hover:bg-[#f5f7f4] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="rounded-lg bg-[#9b483d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#80382f] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {deleting ? 'Deleting…' : 'Delete lead'}
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </WorkspaceLayout>
  )
}

export default LeadsPage
