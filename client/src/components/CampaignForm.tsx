import { useState, type FormEvent } from 'react'
import {
  CampaignApiError,
  type Campaign,
  type CampaignInput,
  type CampaignStatus,
} from '../campaigns/campaignApi'

const EMPTY_INPUT: CampaignInput = {
  name: '',
  description: '',
  subject: '',
  body: '',
  status: 'draft',
}

const STATUS_OPTIONS: Array<{ value: CampaignStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
]

function inputFromCampaign(campaign: Campaign | null): CampaignInput {
  if (!campaign) {
    return { ...EMPTY_INPUT }
  }

  return {
    name: campaign.name,
    description: campaign.description ?? '',
    subject: campaign.subject ?? '',
    body: campaign.body ?? '',
    status: campaign.status,
  }
}

function CampaignForm({
  campaign,
  onCancel,
  onSave,
}: {
  campaign: Campaign | null
  onCancel: () => void
  onSave: (input: CampaignInput) => Promise<void>
}) {
  const [values, setValues] = useState<CampaignInput>(() => inputFromCampaign(campaign))
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const statusOptions: Array<{ value: CampaignStatus; label: string }> =
    campaign?.status === 'archived'
      ? [...STATUS_OPTIONS, { value: 'archived', label: 'Archived (legacy)' }]
      : STATUS_OPTIONS

  async function save(input: CampaignInput) {
    setFieldErrors({})
    setError(null)
    setSaving(true)
    try {
      await onSave(input)
    } catch (saveError) {
      if (saveError instanceof CampaignApiError) {
        setError(saveError.message)
        setFieldErrors(saveError.fields)
      } else {
        setError('We could not save this campaign. Please try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await save(values)
  }

  function updateField<K extends keyof CampaignInput>(
    field: K,
    value: CampaignInput[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: '' }))
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#e1e6df] bg-white shadow-sm"
    >
      <div className="border-b border-[#e8ece7] px-6 py-5 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#66816f]">
          Campaign details
        </p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">
          {campaign ? 'Edit campaign' : 'New campaign'}
        </h2>
      </div>

      <div className="space-y-5 px-6 py-6 sm:px-8">
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        )}

        <label htmlFor="campaign-name" className="block">
          <span className="text-sm font-medium text-[#34443a]">Campaign name *</span>
          <input
            id="campaign-name"
            name="name"
            required
            maxLength={160}
            value={values.name}
            onChange={(event) => updateField('name', event.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? 'campaign-name-error' : undefined}
            placeholder="e.g. Spring product introduction"
            className="mt-2 w-full rounded-lg border border-[#dce3dc] px-3.5 py-2.5 text-sm outline-none transition placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15 aria-invalid:border-red-400"
          />
          {fieldErrors.name && (
            <span id="campaign-name-error" className="mt-1 block text-xs text-red-700">
              {fieldErrors.name}
            </span>
          )}
        </label>

        <label htmlFor="campaign-description" className="block">
          <span className="text-sm font-medium text-[#34443a]">Description</span>
          <textarea
            id="campaign-description"
            name="description"
            rows={2}
            maxLength={2000}
            value={values.description}
            onChange={(event) => updateField('description', event.target.value)}
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={
              fieldErrors.description ? 'campaign-description-error' : undefined
            }
            placeholder="A short note about this outreach campaign"
            className="mt-2 w-full resize-y rounded-lg border border-[#dce3dc] px-3.5 py-2.5 text-sm outline-none transition placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15 aria-invalid:border-red-400"
          />
          {fieldErrors.description && (
            <span
              id="campaign-description-error"
              className="mt-1 block text-xs text-red-700"
            >
              {fieldErrors.description}
            </span>
          )}
        </label>

        <label htmlFor="campaign-subject" className="block">
          <span className="text-sm font-medium text-[#34443a]">Email subject *</span>
          <input
            id="campaign-subject"
            name="subject"
            required
            maxLength={200}
            value={values.subject}
            onChange={(event) => updateField('subject', event.target.value)}
            aria-invalid={Boolean(fieldErrors.subject)}
            aria-describedby={fieldErrors.subject ? 'campaign-subject-error' : undefined}
            placeholder="A thoughtful subject line"
            className="mt-2 w-full rounded-lg border border-[#dce3dc] px-3.5 py-2.5 text-sm outline-none transition placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15 aria-invalid:border-red-400"
          />
          {fieldErrors.subject && (
            <span id="campaign-subject-error" className="mt-1 block text-xs text-red-700">
              {fieldErrors.subject}
            </span>
          )}
        </label>

        <label htmlFor="campaign-body" className="block">
          <span className="text-sm font-medium text-[#34443a]">Email body *</span>
          <textarea
            id="campaign-body"
            name="body"
            required
            rows={10}
            maxLength={50000}
            value={values.body}
            onChange={(event) => updateField('body', event.target.value)}
            aria-invalid={Boolean(fieldErrors.body)}
            aria-describedby={fieldErrors.body ? 'campaign-body-error' : undefined}
            placeholder="Write the draft email body here."
            className="mt-2 w-full resize-y rounded-lg border border-[#dce3dc] px-3.5 py-3 font-mono text-sm leading-6 outline-none transition placeholder:font-sans placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15 aria-invalid:border-red-400"
          />
          {fieldErrors.body && (
            <span id="campaign-body-error" className="mt-1 block text-xs text-red-700">
              {fieldErrors.body}
            </span>
          )}
          <span className="mt-1 block text-right text-xs text-[#8a958e]">
            {values.body.length.toLocaleString()} / 50,000
          </span>
        </label>

        <label htmlFor="campaign-status" className="block max-w-xs">
          <span className="text-sm font-medium text-[#34443a]">Status</span>
          <select
            id="campaign-status"
            name="status"
            value={values.status}
            onChange={(event) => {
              const option = statusOptions.find(
                (item) => item.value === event.target.value,
              )
              if (option) {
                updateField('status', option.value)
              }
            }}
            aria-invalid={Boolean(fieldErrors.status)}
            className="mt-2 w-full rounded-lg border border-[#dce3dc] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15 aria-invalid:border-red-400"
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {fieldErrors.status && (
            <span className="mt-1 block text-xs text-red-700">{fieldErrors.status}</span>
          )}
        </label>

        <p className="rounded-lg bg-[#f7f8f5] px-4 py-3 text-sm leading-6 text-[#68736b]">
          Saving a status is only a planning choice. This app does not send emails or run a scheduler.
        </p>
      </div>

      <div className="flex flex-col-reverse justify-between gap-3 border-t border-[#e8ece7] px-6 py-5 sm:flex-row sm:px-8">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-lg border border-[#dfe5df] px-4 py-2.5 text-sm font-semibold text-[#435148] transition hover:bg-[#f5f7f4] disabled:opacity-60"
        >
          Cancel
        </button>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => save({ ...values, status: 'draft' })}
            disabled={saving}
            className="rounded-lg border border-[#dfe5df] px-4 py-2.5 text-sm font-semibold text-[#435148] transition hover:bg-[#f5f7f4] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save as draft'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#244d3b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#193d2d] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving…' : campaign ? 'Save changes' : 'Create campaign'}
          </button>
        </div>
      </div>
    </form>
  )
}

export default CampaignForm
