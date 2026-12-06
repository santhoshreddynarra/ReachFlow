const {
  createCampaign,
  deleteCampaign,
  getCampaign,
  listCampaigns,
  updateCampaign,
} = require('../services/campaignService')
const {
  addRecipients,
  listRecipients,
  removeRecipient,
} = require('../services/campaignRecipientService')

async function list(request, response, next) {
  try {
    const result = await listCampaigns(
      request.authenticatedUser.id,
      request.campaignPagination,
    )
    return response.status(200).json(result)
  } catch (error) {
    return next(error)
  }
}

async function get(request, response, next) {
  try {
    const campaign = await getCampaign(
      request.authenticatedUser.id,
      request.params.id,
    )
    return response.status(200).json({ campaign })
  } catch (error) {
    return next(error)
  }
}

async function create(request, response, next) {
  try {
    const campaign = await createCampaign(
      request.authenticatedUser.id,
      request.validatedCampaignInput,
    )
    return response.status(201).json({ campaign })
  } catch (error) {
    return next(error)
  }
}

async function update(request, response, next) {
  try {
    const campaign = await updateCampaign(
      request.authenticatedUser.id,
      request.params.id,
      request.validatedCampaignInput,
    )
    return response.status(200).json({ campaign })
  } catch (error) {
    return next(error)
  }
}

async function remove(request, response, next) {
  try {
    await deleteCampaign(request.authenticatedUser.id, request.params.id)
    return response.status(204).end()
  } catch (error) {
    return next(error)
  }
}

async function addCampaignRecipients(request, response, next) {
  try {
    const result = await addRecipients(
      request.authenticatedUser.id,
      request.params.id,
      request.validatedRecipientLeadIds,
      request.duplicateRecipientInputCount,
    )
    return response.status(200).json(result)
  } catch (error) {
    return next(error)
  }
}

async function listCampaignRecipients(request, response, next) {
  try {
    const result = await listRecipients(
      request.authenticatedUser.id,
      request.params.id,
      request.recipientPagination,
    )
    return response.status(200).json(result)
  } catch (error) {
    return next(error)
  }
}

async function removeCampaignRecipient(request, response, next) {
  try {
    await removeRecipient(
      request.authenticatedUser.id,
      request.params.id,
      request.params.recipientId,
    )
    return response.status(204).end()
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  addCampaignRecipients,
  create,
  get,
  list,
  listCampaignRecipients,
  remove,
  removeCampaignRecipient,
  update,
}
