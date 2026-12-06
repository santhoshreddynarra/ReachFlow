const {
  createLead,
  deleteLead,
  getLead,
  listLeads,
  updateLead,
} = require('../services/leadService')
const { importLeadCsv } = require('../services/leadCsvService')

async function list(request, response, next) {
  try {
    const result = await listLeads(
      request.authenticatedUser.id,
      request.leadPagination,
    )
    return response.status(200).json(result)
  } catch (error) {
    return next(error)
  }
}

async function get(request, response, next) {
  try {
    const lead = await getLead(request.authenticatedUser.id, request.params.id)
    return response.status(200).json({ lead })
  } catch (error) {
    return next(error)
  }
}

async function create(request, response, next) {
  try {
    const lead = await createLead(
      request.authenticatedUser.id,
      request.validatedLeadInput,
    )
    return response.status(201).json({ lead })
  } catch (error) {
    return next(error)
  }
}

async function update(request, response, next) {
  try {
    const lead = await updateLead(
      request.authenticatedUser.id,
      request.params.id,
      request.validatedLeadInput,
    )
    return response.status(200).json({ lead })
  } catch (error) {
    return next(error)
  }
}

async function remove(request, response, next) {
  try {
    await deleteLead(request.authenticatedUser.id, request.params.id)
    return response.status(204).end()
  } catch (error) {
    return next(error)
  }
}

async function importCsv(request, response, next) {
  try {
    const result = await importLeadCsv(request.authenticatedUser.id, request.file)
    return response.status(200).json(result)
  } catch (error) {
    return next(error)
  }
}

module.exports = { create, get, importCsv, list, remove, update }
