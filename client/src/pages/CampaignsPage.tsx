import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  CampaignApiError,
  deleteCampaign,
  fetchCampaigns,
  type Campaign,
  type CampaignList,
  type CampaignStatus,
} from '../campaigns/campaignApi'

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived (legacy)' },
]

const STATUS_STYLES: Record<CampaignStatus, string> = {
  draft: 'bg-[#eef3ee] text-[#315e45]',
  scheduled: 'bg-[#eff2fb] text-[#475b91]',
  active: 'bg-[#eaf5ee] text-[#28704a]',
  paused: 'bg-[#fff4e5] text-[#93601b]',
  completed: 'bg-[#edf0f2] text-[#56636d]',
  archived: 'bg-[#f1efed] text-[#756b63]',
}

function statusLabel(status: CampaignStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function updatedLabel(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

function errorMessage(error: unknown) {
  return error instanceof CampaignApiError
    ? error.message
    : 'We could not load your campaigns. Please try again.'
}

function CampaignsPage() {
  const [loadedCampaigns, setLoadedCampaigns] = useState<{
    requestKey: string
    data: CampaignList
  } | null>(null)
  const [loadFailure, setLoadFailure] = useState<{
    requestKey: string
    message: string
  } | null>(null)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [deletingCampaign, setDeletingCampaign] = useState<Campaign | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const requestKey = `${page}:${search}:${status}:${refresh}`
  const campaignList =
    loadedCampaigns?.requestKey === requestKey ? loadedCampaigns.data : null
  const loadError =
    loadFailure?.requestKey === requestKey ? loadFailure.message : null
  const loading = campaignList === null && loadError === null

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchText.trim())
      setPage(1)
    }, 250)

    return () => window.clearTimeout(timeout)
  }, [searchText])

  useEffect(() => {
    const controller = new AbortController()
    fetchCampaigns(page, search, status, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setLoadedCampaigns({ requestKey, data })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadFailure({ requestKey, message: errorMessage(error) })
        }
      })

    return () => controller.abort()
  }, [page, refresh, requestKey, search, status])

  async function handleDelete() {
    if (!deletingCampaign) {
      return
    }

    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteCampaign(deletingCampaign.id)
      setFeedback(`${deletingCampaign.name} was deleted.`)
      setDeletingCampaign(null)
      if (campaignList?.campaigns.length === 1 && page > 1) {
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

  const totalPages = Math.max(campaignList?.pagination.totalPages ?? 0, 1)

  return (
    <WorkspaceLayout>
      <main className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#537461]">
              Your workspace
            </p>
            <h1 className="mt-2 text-4xl font-semibold tracking-[-0.05em]">Campaigns</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#68736b]">
              Draft and organize outreach campaigns with the leads you choose.
            </p>
          </div>
          <Link
            to="/campaigns/new"
            className="rounded-lg bg-[#244d3b] px-5 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-[#193d2d]"
          >
            Create campaign
          </Link>
        </div>

        <p className="mt-6 rounded-xl border border-[#dfe8df] bg-white px-4 py-3 text-sm text-[#68736b]">
          Campaign statuses are organizational only. Emails are not sent or scheduled automatically.
        </p>

        {feedback && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-[#d7e5d9] bg-[#eef5ef] px-4 py-3 text-sm text-[#315e45]"
          >
            {feedback}
          </p>
        )}

        <section className="mt-7 overflow-hidden rounded-2xl border border-[#e1e6df] bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-[#e8ece7] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="text-lg font-semibold">All campaigns</h2>
              <p className="mt-1 text-sm text-[#758078]">
                {campaignList ? `${campaignList.pagination.total} campaigns` : 'Your campaign workspace'}
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label>
                <span className="sr-only">Filter campaigns by status</span>
                <select
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value)
                    setPage(1)
                  }}
                  className="w-full rounded-lg border border-[#dce3dc] bg-white px-3.5 py-2.5 text-sm text-[#435148] outline-none focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15 sm:w-44"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block w-full sm:max-w-xs">
                <span className="sr-only">Search campaigns by name</span>
                <input
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Search campaign name"
                  maxLength={200}
                  className="w-full rounded-lg border border-[#dce3dc] bg-[#fcfdfb] px-4 py-2.5 text-sm outline-none transition placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15"
                />
              </label>
            </div>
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
              Loading campaigns…
            </div>
          )}

          {!loading && !loadError && campaignList?.campaigns.length === 0 && (
            <div className="px-6 py-16 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#eef3ee] text-lg font-semibold text-[#315e45]">
                {search || status ? '⌕' : '+'}
              </span>
              <h3 className="mt-4 text-lg font-semibold">
                {search || status ? 'No matching campaigns' : 'Start with a campaign draft'}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#758078]">
                {search || status
                  ? 'Try another campaign name or status filter.'
                  : 'Add a name, subject, and draft body, then choose the leads you want to include.'}
              </p>
              {!search && !status && (
                <Link
                  to="/campaigns/new"
                  className="mt-5 inline-flex rounded-lg bg-[#244d3b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#193d2d]"
                >
                  Create your first campaign
                </Link>
              )}
            </div>
          )}

          {!loading && !loadError && campaignList && campaignList.campaigns.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left">
                  <thead>
                    <tr className="bg-[#fafbf9] text-xs font-semibold uppercase tracking-[0.08em] text-[#758078]">
                      <th scope="col" className="px-6 py-3.5">Campaign</th>
                      <th scope="col" className="px-6 py-3.5">Status</th>
                      <th scope="col" className="px-6 py-3.5">Recipients</th>
                      <th scope="col" className="px-6 py-3.5">Last updated</th>
                      <th scope="col" className="px-6 py-3.5"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf0ec]">
                    {campaignList.campaigns.map((campaign) => (
                      <tr key={campaign.id} className="transition hover:bg-[#fcfdfb]">
                        <td className="px-6 py-4">
                          <Link
                            to={`/campaigns/${campaign.id}`}
                            className="font-medium text-[#26352c] hover:text-[#315e45]"
                          >
                            {campaign.name}
                          </Link>
                          <p className="mt-1 max-w-md truncate text-sm text-[#758078]">
                            {campaign.subject || 'No subject added'}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[campaign.status]}`}>
                            {statusLabel(campaign.status)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-[#53645a]">
                          {campaign.recipientCount}
                        </td>
                        <td className="px-6 py-4 text-sm text-[#53645a]">
                          {updatedLabel(campaign.updatedAt)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex justify-end gap-2">
                            <Link
                              to={`/campaigns/${campaign.id}`}
                              className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#315e45] hover:bg-[#eef3ee]"
                            >
                              View
                            </Link>
                            <Link
                              to={`/campaigns/${campaign.id}/edit`}
                              className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#315e45] hover:bg-[#eef3ee]"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingCampaign(campaign)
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

        {deletingCampaign && (
          <div className="fixed inset-0 z-40 grid place-items-center bg-[#16231d]/45 p-4">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-campaign-title"
              className="w-full max-w-md rounded-2xl border border-[#e1e6df] bg-white p-6 shadow-2xl"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#a54c3f]">
                Confirm deletion
              </p>
              <h2 id="delete-campaign-title" className="mt-2 text-xl font-semibold">
                Delete {deletingCampaign.name}?
              </h2>
              <p className="mt-3 text-sm leading-6 text-[#68736b]">
                This removes the campaign and its recipient selections. No emails will be sent.
              </p>
              {deleteError && (
                <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
                  {deleteError}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeletingCampaign(null)}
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
                  {deleting ? 'Deleting…' : 'Delete campaign'}
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </WorkspaceLayout>
  )
}

export default CampaignsPage
