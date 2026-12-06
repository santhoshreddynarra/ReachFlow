import { useEffect, useState } from 'react'
import {
  CampaignApiError,
  addCampaignRecipients,
  fetchCampaignRecipients,
  removeCampaignRecipient,
} from '../campaigns/campaignApi'
import { LeadApiError, fetchLeads, type Lead, type LeadList } from '../leads/leadApi'

function contactName(lead: Pick<Lead, 'firstName' | 'lastName'> & { name?: string }) {
  return [lead.firstName, lead.lastName].filter(Boolean).join(' ') || lead.name || 'Unnamed lead'
}

function CampaignRecipientsPanel({
  campaignId,
  recipientCount,
  onRecipientCountChange,
}: {
  campaignId: string
  recipientCount: number
  onRecipientCountChange: (count: number) => void
}) {
  const [recipientState, setRecipientState] = useState<{
    requestKey: string
    data: Awaited<ReturnType<typeof fetchCampaignRecipients>>
  } | null>(null)
  const [recipientFailure, setRecipientFailure] = useState<{
    requestKey: string
    message: string
  } | null>(null)
  const [recipientSearchText, setRecipientSearchText] = useState('')
  const [recipientSearch, setRecipientSearch] = useState('')
  const [recipientPage, setRecipientPage] = useState(1)
  const [recipientRefresh, setRecipientRefresh] = useState(0)

  const [leadState, setLeadState] = useState<{
    requestKey: string
    data: LeadList
  } | null>(null)
  const [leadFailure, setLeadFailure] = useState<{
    requestKey: string
    message: string
  } | null>(null)
  const [leadSearchText, setLeadSearchText] = useState('')
  const [leadSearch, setLeadSearch] = useState('')
  const [leadPage, setLeadPage] = useState(1)
  const [leadRefresh, setLeadRefresh] = useState(0)

  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(
    () => new Set(),
  )
  const [adding, setAdding] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const recipientRequestKey =
    `${campaignId}:${recipientPage}:${recipientSearch}:${recipientRefresh}`
  const recipients =
    recipientState?.requestKey === recipientRequestKey
      ? recipientState.data
      : null
  const recipientError =
    recipientFailure?.requestKey === recipientRequestKey
      ? recipientFailure.message
      : null
  const loadingRecipients = recipients === null && recipientError === null

  const leadRequestKey = `${leadPage}:${leadSearch}:${leadRefresh}`
  const leadList = leadState?.requestKey === leadRequestKey ? leadState.data : null
  const leadError =
    leadFailure?.requestKey === leadRequestKey ? leadFailure.message : null
  const loadingLeads = leadList === null && leadError === null

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setRecipientSearch(recipientSearchText.trim())
      setRecipientPage(1)
    }, 250)
    return () => window.clearTimeout(timeout)
  }, [recipientSearchText])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setLeadSearch(leadSearchText.trim())
      setLeadPage(1)
    }, 250)
    return () => window.clearTimeout(timeout)
  }, [leadSearchText])

  useEffect(() => {
    const controller = new AbortController()
    fetchCampaignRecipients(
      campaignId,
      recipientPage,
      recipientSearch,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setRecipientState({ requestKey: recipientRequestKey, data })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setRecipientFailure({
            requestKey: recipientRequestKey,
            message:
              error instanceof CampaignApiError
                ? error.message
                : 'We could not load the selected recipients.',
          })
        }
      })
    return () => controller.abort()
  }, [campaignId, recipientPage, recipientRefresh, recipientRequestKey, recipientSearch])

  useEffect(() => {
    const controller = new AbortController()
    fetchLeads(leadPage, leadSearch, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setLeadState({ requestKey: leadRequestKey, data })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLeadFailure({
            requestKey: leadRequestKey,
            message:
              error instanceof LeadApiError
                ? error.message
                : 'We could not load your leads.',
          })
        }
      })
    return () => controller.abort()
  }, [leadPage, leadRefresh, leadRequestKey, leadSearch])

  function toggleLead(leadId: string, checked: boolean) {
    setActionError(null)
      if (
        checked &&
        !selectedLeadIds.has(leadId) &&
        selectedLeadIds.size >= 100
      ) {
        setActionError('Select no more than 100 leads at a time.')
        return
      }

    setSelectedLeadIds((current) => {
      const next = new Set(current)
      if (checked) {
        next.add(leadId)
      } else {
        next.delete(leadId)
      }
      return next
    })
  }

  async function handleAddRecipients() {
    if (selectedLeadIds.size === 0) {
      return
    }

    setAdding(true)
    setActionError(null)
    setFeedback(null)
    try {
      const result = await addCampaignRecipients(
        campaignId,
        [...selectedLeadIds],
      )
      setFeedback(
        `${result.added} added, ${result.skipped} already selected or duplicated.`,
      )
      setSelectedLeadIds(new Set())
      setRecipientRefresh((value) => value + 1)
      onRecipientCountChange(result.recipientCount)
    } catch (error) {
      setActionError(
        error instanceof CampaignApiError
          ? error.message
          : 'We could not add these leads. Please try again.',
      )
    } finally {
      setAdding(false)
    }
  }

  async function handleRemoveRecipient(recipientId: string) {
    setRemovingId(recipientId)
    setActionError(null)
    setFeedback(null)
    try {
      await removeCampaignRecipient(campaignId, recipientId)
      const nextCount = Math.max(0, recipientCount - 1)
      setFeedback('Recipient removed from this campaign.')
      if (recipients?.recipients.length === 1 && recipientPage > 1) {
        setRecipientPage((value) => value - 1)
      } else {
        setRecipientRefresh((value) => value + 1)
      }
      onRecipientCountChange(nextCount)
    } catch (error) {
      setActionError(
        error instanceof CampaignApiError
          ? error.message
          : 'We could not remove this recipient. Please try again.',
      )
    } finally {
      setRemovingId(null)
    }
  }

  const recipientPages = Math.max(recipients?.pagination.totalPages ?? 0, 1)
  const leadPages = Math.max(leadList?.pagination.totalPages ?? 0, 1)

  return (
    <div className="space-y-6">
      {feedback && (
        <p role="status" className="rounded-lg bg-[#eef5ef] px-4 py-3 text-sm text-[#315e45]">
          {feedback}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {actionError}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#e1e6df] bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-[#e8ece7] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h3 className="text-lg font-semibold">Selected recipients</h3>
            <p className="mt-1 text-sm text-[#758078]">
              {recipientCount} {recipientCount === 1 ? 'lead' : 'leads'} selected
            </p>
          </div>
          <label className="block w-full sm:max-w-xs">
            <span className="sr-only">Search selected recipients</span>
            <input
              type="search"
              value={recipientSearchText}
              onChange={(event) => setRecipientSearchText(event.target.value)}
              placeholder="Search selected recipients"
              maxLength={200}
              className="w-full rounded-lg border border-[#dce3dc] px-4 py-2.5 text-sm outline-none placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15"
            />
          </label>
        </div>

        {recipientError && (
          <div className="p-5">
            <p role="alert" className="text-sm text-red-800">{recipientError}</p>
            <button
              type="button"
              onClick={() => setRecipientRefresh((value) => value + 1)}
              className="mt-3 text-sm font-semibold text-[#315e45] underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        )}

        {loadingRecipients && (
          <div role="status" className="px-6 py-10 text-center text-sm text-[#53645a]">
            Loading recipients…
          </div>
        )}

        {!loadingRecipients && !recipientError && recipients?.recipients.length === 0 && (
          <p className="px-6 py-10 text-center text-sm text-[#758078]">
            {recipientSearch
              ? 'No selected recipients match this search.'
              : 'No leads have been selected for this campaign yet.'}
          </p>
        )}

        {!loadingRecipients && !recipientError && recipients && recipients.recipients.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left">
                <thead>
                  <tr className="bg-[#fafbf9] text-xs font-semibold uppercase tracking-[0.08em] text-[#758078]">
                    <th scope="col" className="px-6 py-3">Lead</th>
                    <th scope="col" className="px-6 py-3">Company</th>
                    <th scope="col" className="px-6 py-3">Selection</th>
                    <th scope="col" className="px-6 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf0ec]">
                  {recipients.recipients.map((recipient) => (
                    <tr key={recipient.recipientId}>
                      <td className="px-6 py-3.5">
                        <p className="text-sm font-medium text-[#26352c]">
                          {contactName(recipient)}
                        </p>
                        <p className="mt-1 text-xs text-[#758078]">{recipient.email}</p>
                      </td>
                      <td className="px-6 py-3.5 text-sm text-[#53645a]">
                        {recipient.company || '—'}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="rounded-full bg-[#f1f3f1] px-2.5 py-1 text-xs font-medium capitalize text-[#68736b]">
                          {recipient.status}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveRecipient(recipient.recipientId)}
                          disabled={removingId !== null}
                          className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#9b483d] hover:bg-red-50 disabled:opacity-50"
                        >
                          {removingId === recipient.recipientId ? 'Removing…' : 'Remove'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-[#e8ece7] px-5 py-3 sm:px-6">
              <p className="text-sm text-[#758078]">
                Page {recipientPage} of {recipientPages}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRecipientPage((value) => Math.max(1, value - 1))}
                  disabled={recipientPage <= 1}
                  className="rounded-lg border border-[#dfe5df] px-3 py-1.5 text-sm disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientPage((value) => value + 1)}
                  disabled={recipientPage >= recipientPages}
                  className="rounded-lg border border-[#dfe5df] px-3 py-1.5 text-sm disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e1e6df] bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-[#e8ece7] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h3 className="text-lg font-semibold">Choose leads</h3>
            <p className="mt-1 text-sm text-[#758078]">
              Select up to 100 leads per add. Existing recipients are safely skipped.
            </p>
          </div>
          <label className="block w-full sm:max-w-xs">
            <span className="sr-only">Search leads by name, email, or company</span>
            <input
              type="search"
              value={leadSearchText}
              onChange={(event) => setLeadSearchText(event.target.value)}
              placeholder="Search name, email, or company"
              maxLength={200}
              className="w-full rounded-lg border border-[#dce3dc] px-4 py-2.5 text-sm outline-none placeholder:text-[#9aa59e] focus:border-[#527861] focus:ring-2 focus:ring-[#527861]/15"
            />
          </label>
        </div>

        <div className="flex flex-col gap-3 border-b border-[#e8ece7] px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm font-medium text-[#53645a]">
            {selectedLeadIds.size} selected
          </p>
          <button
            type="button"
            onClick={handleAddRecipients}
            disabled={adding || selectedLeadIds.size === 0}
            className="rounded-lg bg-[#244d3b] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#193d2d] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {adding ? 'Adding…' : 'Add selected leads'}
          </button>
        </div>

        {leadError && (
          <div className="p-5">
            <p role="alert" className="text-sm text-red-800">{leadError}</p>
            <button
              type="button"
              onClick={() => setLeadRefresh((value) => value + 1)}
              className="mt-3 text-sm font-semibold text-[#315e45] underline underline-offset-2"
            >
              Retry search
            </button>
          </div>
        )}

        {loadingLeads && (
          <div role="status" className="px-6 py-10 text-center text-sm text-[#53645a]">
            Loading leads…
          </div>
        )}

        {!loadingLeads && !leadError && leadList?.leads.length === 0 && (
          <p className="px-6 py-10 text-center text-sm text-[#758078]">
            {leadSearch
              ? 'No leads match this search.'
              : 'Add leads to your workspace before selecting campaign recipients.'}
          </p>
        )}

        {!loadingLeads && !leadError && leadList && leadList.leads.length > 0 && (
          <>
            <ul className="divide-y divide-[#edf0ec]">
              {leadList.leads.map((lead) => (
                <li key={lead.id}>
                  <label className="flex cursor-pointer items-center gap-4 px-5 py-3.5 transition hover:bg-[#fcfdfb] sm:px-6">
                    <input
                      type="checkbox"
                      checked={selectedLeadIds.has(lead.id)}
                      onChange={(event) => toggleLead(lead.id, event.target.checked)}
                      disabled={adding}
                      className="size-4 rounded border-[#bdc9bf] accent-[#315e45]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-[#26352c]">
                        {contactName(lead)}
                      </span>
                      <span className="mt-1 block truncate text-xs text-[#758078]">
                        {lead.email}
                        {lead.company ? ` · ${lead.company}` : ''}
                      </span>
                    </span>
                    {selectedLeadIds.has(lead.id) && (
                      <span className="text-xs font-medium text-[#315e45]">Selected</span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-[#e8ece7] px-5 py-3 sm:px-6">
              <p className="text-sm text-[#758078]">
                Page {leadPage} of {leadPages}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLeadPage((value) => Math.max(1, value - 1))}
                  disabled={leadPage <= 1}
                  className="rounded-lg border border-[#dfe5df] px-3 py-1.5 text-sm disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setLeadPage((value) => value + 1)}
                  disabled={leadPage >= leadPages}
                  className="rounded-lg border border-[#dfe5df] px-3 py-1.5 text-sm disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

export default CampaignRecipientsPanel
