const express = require('express')
const {
  create,
  get,
  importCsv,
  list,
  remove,
  update,
} = require('../controllers/leadController')
const { authenticate } = require('../middleware/authenticate')
const { uploadLeadCsv } = require('../middleware/uploadLeadCsv')
const {
  validateLeadId,
  validateLeadInput,
  validateLeadPagination,
} = require('../middleware/validateLeadRequest')

const router = express.Router()

router.use(authenticate)
router.get('/', validateLeadPagination, list)
router.post('/import', uploadLeadCsv, importCsv)
router.post('/', validateLeadInput, create)
router.get('/:id', validateLeadId, get)
router.put('/:id', validateLeadId, validateLeadInput, update)
router.delete('/:id', validateLeadId, remove)

module.exports = router
