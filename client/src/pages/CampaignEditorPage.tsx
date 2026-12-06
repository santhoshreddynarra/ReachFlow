import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import CampaignForm from '../components/CampaignForm'
import WorkspaceLayout from '../components/WorkspaceLayout'
import {
  CampaignApiError,
  createCampaign,
  fetchCampaign,
  updateCampaign,
  type Campaign,
  type CampaignInput,
} from '../campaigns/campaignApi'

function CampaignEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loadedCampaign, setLoadedCampaign] = useState<{
    id: string
    campaign: Campaign
  } | null>(null)
  const [loadFailure, setLoadFailure] = useState<{
    id: string
    message: string
  } | null>(null)
  const [retry, setRetry] = useState(0)
  const isEditing = Boolean(id)
  const campaign = id && loadedCampaign?.id === id ? loadedCampaign.campaign : null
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
          setLoadedCampaign({ id, campaign: result })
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

  async function handleSave(input: CampaignInput) {
    const saved = campaign
      ? await updateCampaign(campaign.id, input)
      : await createCampaign(input)
    navigate(`/campaigns/${saved.id}`)
  }

  const cancelPath = campaign ? `/campaigns/${campaign.id}` : '/campaigns'

  return (
    <WorkspaceLayout>
      <main className="mx-auto max-w-4xl px-5 py-9 sm:px-8 sm:py-12">
        <Link
          to={cancelPath}
          className="text-sm font-semibold text-[#537461] hover:text-[#244d3b]"
        >
          ← {campaign ? 'Back to campaign' : 'All campaigns'}
        </Link>
        <div className="mb-7 mt-6">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#537461]">
            Campaign workspace
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-[-0.05em]">
            {isEditing ? 'Edit campaign' : 'Create a campaign'}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#68736b]">
            Prepare the campaign details and save a draft before choosing recipients.
          </p>
        </div>

        {loading && (
          <div role="status" className="rounded-2xl border border-[#e1e6df] bg-white px-6 py-16 text-center text-sm text-[#53645a]">
            Loading campaign…
          </div>
        )}

        {loadError && (
          <div className="rounded-2xl border border-red-100 bg-white p-6">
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

        {!loading && !loadError && (!id || campaign) && (
          <CampaignForm
            key={campaign?.id ?? 'new'}
            campaign={campaign}
            onCancel={() => navigate(cancelPath)}
            onSave={handleSave}
          />
        )}
      </main>
    </WorkspaceLayout>
  )
}

export default CampaignEditorPage
