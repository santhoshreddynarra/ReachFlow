import { useState, type FormEvent } from 'react'
import { LeadApiError, type Lead, type LeadInput } from '../leads/leadApi'

const EMPTY_INPUT: LeadInput = {
  firstName: '',
  lastName: '',
  email: '',
  company: '',
  jobTitle: '',
  website: '',
  industry: '',
  location: '',
  notes: '',
}

const FIELD_LABELS: Record<keyof LeadInput, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  company: 'Company',
  jobTitle: 'Job title',
  website: 'Website',
  industry: 'Industry',
  location: 'Location',
  notes: 'Notes',
}

function inputFromLead(lead: Lead | null): LeadInput {
  if (!lead) {
    return { ...EMPTY_INPUT }
  }

  return {
    firstName: lead.firstName ?? '',
    lastName: lead.lastName ?? '',
    email: lead.email,
    company: lead.company ?? '',
    jobTitle: lead.jobTitle ?? '',
    website: lead.website ?? '',
    industry: lead.industry ?? '',
    location: lead.location ?? '',
    notes: lead.notes ?? '',
  }
}

function LeadForm({
  lead,
  onClose,
  onSave,
}: {
  lead: Lead | null
  onClose: () => void
  onSave: (input: LeadInput) => Promise<void>
}) {
  const [values, setValues] = useState<LeadInput>(() => inputFromLead(lead))
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldErrors({})
    setError(null)
    setSaving(true)

    try {
      await onSave(values)
    } catch (saveError) {
      if (saveError instanceof LeadApiError) {
        setError(saveError.message)
        setFieldErrors(saveError.fields)
      } else {
        setError('We could not save this lead. Please try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  function updateField(field: keyof LeadInput, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: '' }))
  }

  function textField(
    field: keyof LeadInput,
    options: { required?: boolean; type?: string; maxLength?: number } = {},
  ) {
    const id = `lead-${field}`
    return (
      <label key={field} htmlFor={id} className="block">
        <span className="text-sm font-medium text-[#34443a]">
          {FIELD_LABELS[field]}
          {options.required && <span className="ml-1 text-[#a54c3f]">*</span>}
        </span>
        <input
          id={id}
          name={field}
          type={options.type ?? 'text'}
          required={options.required}
          maxLength={options.maxLength}
          value={values[field]}
          onChange={(event) => updateField(field, event.target.value)}
          aria-invalid={Boolean(fieldErrors[field])}
          aria-describedby={fieldErrors[field] ? `${id}-error` : undefined}
          className="mt-2 w-full rounded-lg border border-[#dce3dc] bg-white px-3.5 py-2.5 text-sm text-[#18201d] outline-none transition placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15 aria-invalid:border-red-400"
        />
        {fieldErrors[field] && (
          <span id={`${id}-error`} className="mt-1 block text-xs text-red-700">
            {fieldErrors[field]}
          </span>
        )}
      </label>
    )
  }

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-[#16231d]/45 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-form-title"
        className="max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#e1e6df] bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-[#e8ece7] px-6 py-5 sm:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#66816f]">
              Lead details
            </p>
            <h2 id="lead-form-title" className="mt-1 text-xl font-semibold tracking-tight">
              {lead ? 'Edit lead' : 'Add a lead'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm font-medium text-[#68736b] transition hover:bg-[#f5f7f4]"
          >
            Close
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-6 sm:px-8">
          {error && (
            <p role="alert" className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            {textField('firstName', { required: true, maxLength: 100 })}
            {textField('lastName', { required: true, maxLength: 100 })}
            {textField('email', { required: true, type: 'email', maxLength: 254 })}
            {textField('company', { maxLength: 200 })}
            {textField('jobTitle', { maxLength: 200 })}
            {textField('website', { maxLength: 500 })}
            {textField('industry', { maxLength: 120 })}
            {textField('location', { maxLength: 120 })}
            <label htmlFor="lead-notes" className="block sm:col-span-2">
              <span className="text-sm font-medium text-[#34443a]">Notes</span>
              <textarea
                id="lead-notes"
                name="notes"
                rows={4}
                maxLength={5000}
                value={values.notes}
                onChange={(event) => updateField('notes', event.target.value)}
                aria-invalid={Boolean(fieldErrors.notes)}
                aria-describedby={fieldErrors.notes ? 'lead-notes-error' : undefined}
                className="mt-2 w-full resize-y rounded-lg border border-[#dce3dc] bg-white px-3.5 py-2.5 text-sm text-[#18201d] outline-none transition placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15 aria-invalid:border-red-400"
              />
              {fieldErrors.notes && (
                <span id="lead-notes-error" className="mt-1 block text-xs text-red-700">
                  {fieldErrors.notes}
                </span>
              )}
            </label>
          </div>
          <div className="mt-7 flex flex-col-reverse justify-end gap-3 border-t border-[#e8ece7] pt-5 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-[#dfe5df] px-4 py-2.5 text-sm font-semibold text-[#435148] transition hover:bg-[#f5f7f4] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#244d3b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#193d2d] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving…' : lead ? 'Save changes' : 'Add lead'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default LeadForm
