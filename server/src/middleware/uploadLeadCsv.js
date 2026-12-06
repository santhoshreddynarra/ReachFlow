const multer = require('multer')

const MAX_FILE_SIZE = 5 * 1024 * 1024

class CsvUploadError extends Error {
  constructor(message) {
    super(message)
    this.statusCode = 400
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter(_request, file, callback) {
    if (!file.originalname.toLowerCase().endsWith('.csv')) {
      return callback(new CsvUploadError('Upload a .csv file.'))
    }
    return callback(null, true)
  },
})

function uploadLeadCsv(request, response, next) {
  upload.single('file')(request, response, (error) => {
    if (!error) {
      return next()
    }

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return response.status(413).json({
          error: 'CSV files must be 5 MB or smaller.',
        })
      }

      return response.status(400).json({ error: 'Upload one CSV file in the file field.' })
    }

    if (error instanceof CsvUploadError) {
      return response.status(error.statusCode).json({ error: error.message })
    }

    return next(error)
  })
}

module.exports = { uploadLeadCsv }
