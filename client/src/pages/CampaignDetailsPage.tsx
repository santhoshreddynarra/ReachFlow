import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import CampaignRecipientsPanel from '../components/CampaignRecipientsPanel'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  CampaignApiError,
  deleteCampaign,
  fetchCampaign,
  type Campaign,
  type CampaignStatus,
} from '../campaigns/campaignApi'

const STATUS_STYLES: Record<CampaignStatus, string> = {
  draft: 'bg-[#eef3ee] text-[#315e45]',
  scheduled: 'bg-[#eff2fb] text-[#475b91]',
  active: 'bg-[#eaf5ee] text-[#28704a]',
  paused: 'bg-[#fff4e5] text-[#93601b]',
  completed: 'bg-[#edf0f2] text-[#56636d]',
  archived: 'bg-[#f1efed] text-[#756b63]',
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date)
}

function CampaignDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [campaignState, setCampaignState] = useState<{
    id: string
    campaign: Campaign
  } | null>(null)
  const [loadFailure, setLoadFailure] = useState<{
    id: string
    message: string
  } | null>(null)
  const [retry, setRetry] = useState(0)
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const campaign =
    id && campaignState?.id === id ? campaignState.campaign : null
  const loadError = id && loadFailure?.id === id ? loadFailure.message : null
  const loading = Boolean(id && !campaign && !loadError)

  useEffect(() => {
    if (!id) {
      return
    }

    let active = true
    fetchCampaign(id)
      .then((result) => {
        if (active) {
          setCampaignState({ id, campaign: result })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadFailure({
            id,
            message:
              error instanceof CampaignApiError
                ? error.message
                : 'We could not load this campaign.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [id, retry])

  async function handleDelete() {
    if (!campaign) {
      return
    }

    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteCampaign(campaign.id)
      navigate('/campaigns', { replace: true })
    } catch (error) {
      setDeleteError(
        error instanceof CampaignApiError
          ? error.message
          : 'We could not delete this campaign. Please try again.',
      )
    } finally {
      setDeleting(false)
    }
  }

  function updateRecipientCount(count: number) {
    if (!id) {
      return
    }

    setCampaignState((current) => {
      if (!current || current.id !== id) {
        return current
      }

      return {
        id,
        campaign: { ...current.campaign, recipientCount: count },
      }
    })
  }

  return (
    <WorkspaceLayout>
      <main className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12">
        <Link
          to="/campaigns"
          className="text-sm font-semibold text-[#537461] hover:text-[#244d3b]"
        >
          ← All campaigns
        </Link>

        {loading && (
          <div role="status" className="mt-7 rounded-2xl border border-[#e1e6df] bg-white px-6 py-16 text-center text-sm text-[#53645a]">
            Loading campaign…
          </div>
        )}

        {loadError && (
          <div className="mt-7 rounded-2xl border border-red-100 bg-white p-6">
            <p role="alert" className="text-sm text-red-800">{loadError}</p>
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="mt-4 text-sm font-semibold text-[#315e45] underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !loadError && campaign && (
          <>
            <section className="mt-7 rounded-2xl border border-[#e1e6df] bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#537461]">
                    Campaign details
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <h1 className="break-words text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                      {campaign.name}
                    </h1>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${STATUS_STYLES[campaign.status]}`}>
                      {campaign.status}
                    </span>
                  </div>
                  <p className="mt-3 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-[#68736b]">
                    {campaign.description || 'No description has been added.'}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Link
                    to={`/campaigns/${campaign.id}/edit`}
                    className="rounded-lg border border-[#dfe5df] px-4 py-2.5 text-sm font-semibold text-[#435148] transition hover:bg-[#f5f7f4]"
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteConfirmation(true)
                      setDeleteError(null)
                    }}
                    className="rounded-lg border border-[#f0d7d2] px-4 py-2.5 text-sm font-semibold text-[#9b483d] transition hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div className="mt-7 grid gap-4 border-t border-[#edf0ec] pt-6 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#88938c]">
                    Recipients
                  </p>
                  <p className="mt-1 text-lg font-semibold text-[#26352c]">
                    {campaign.recipientCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#88938c]">
                    Subject
                  </p>
                  <p className="mt-1 break-words text-sm font-medium text-[#435148]">
                    {campaign.subject || 'Not set'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#88938c]">
                    Created
                  </p>
                  <p className="mt-1 text-sm text-[#435148]">{formatDate(campaign.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#88938c]">
                    Last updated
                  </p>
                  <p className="mt-1 text-sm text-[#435148]">{formatDate(campaign.updatedAt)}</p>
                </div>
              </div>

              <div className="mt-6 rounded-xl border border-[#e5ebe5] bg-[#fafbf9] p-5">
                <div>
                  <h2 className="text-sm font-semibold text-[#34443a]">Draft email body</h2>
                  <p className="mt-1 text-xs text-[#88938c]">
                    Content is stored for this campaign only; it is not sent.
                  </p>
                </div>
                <div className="mt-4 max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-white p-4 text-sm leading-6 text-[#53645a]">
                  {campaign.body || 'No email body has been added.'}
                </div>
              </div>
            </section>

            <div className="mt-8">
              <CampaignRecipientsPanel
                campaignId={campaign.id}
                recipientCount={campaign.recipientCount}
                onRecipientCountChange={updateRecipientCount}
              />
            </div>
          </>
        )}

        {showDeleteConfirmation && campaign && (
          <div className="fixed inset-0 z-40 grid place-items-center bg-[#16231d]/45 p-4">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-detail-campaign-title"
              className="w-full max-w-md rounded-2xl border border-[#e1e6df] bg-white p-6 shadow-2xl"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#a54c3f]">
                Confirm deletion
              </p>
              <h2 id="delete-detail-campaign-title" className="mt-2 text-xl font-semibold">
                Delete {campaign.name}?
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
                  onClick={() => setShowDeleteConfirmation(false)}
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

export default CampaignDetailsPage
