const express = require('express')
const {
  addCampaignRecipients,
  create,
  get,
  list,
  listCampaignRecipients,
  remove,
  removeCampaignRecipient,
  update,
} = require('../controllers/campaignController')
const { authenticate } = require('../middleware/authenticate')
const {
  validateCampaignId,
  validateCampaignInput,
  validateCampaignPagination,
  validateRecipientId,
  validateRecipientLeadIds,
  validateRecipientPagination,
} = require('../middleware/validateCampaignRequest')

const router = express.Router()

router.use(authenticate)
router.get('/', validateCampaignPagination, list)
router.post('/', validateCampaignInput, create)
router.get(
  '/:id/recipients',
  validateCampaignId,
  validateRecipientPagination,
  listCampaignRecipients,
)
router.post(
  '/:id/recipients',
  validateCampaignId,
  validateRecipientLeadIds,
  addCampaignRecipients,
)
router.delete(
  '/:id/recipients/:recipientId',
  validateCampaignId,
  validateRecipientId,
  removeCampaignRecipient,
)
router.get('/:id', validateCampaignId, get)
router.put('/:id', validateCampaignId, validateCampaignInput, update)
router.delete('/:id', validateCampaignId, remove)

module.exports = router
