function getHealth(_request, response) {
  response.status(200).json({
    status: 'ok',
    message: 'ReachFlow API is running.',
  })
}

module.exports = { getHealth }
