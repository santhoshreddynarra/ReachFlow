const { parse } = require('csv-parse/sync')
const { TextDecoder } = require('node:util')
const { pool } = require('../config/database')
const { normalizeLeadInput } = require('../utils/leadInput')
const { LeadError } = require('./leadService')

const MAX_DATA_ROWS = 2000
const HEADER_ALIASES = new Map([
  ['firstname', 'firstName'],
  ['givenname', 'firstName'],
  ['lastname', 'lastName'],
  ['familyname', 'lastName'],
  ['email', 'email'],
  ['emailaddress', 'email'],
  ['company', 'company'],
  ['companyname', 'company'],
  ['jobtitle', 'jobTitle'],
  ['title', 'jobTitle'],
  ['website', 'website'],
  ['industry', 'industry'],
  ['location', 'location'],
  ['notes', 'notes'],
])

function normalizeHeader(header) {
  return typeof header === 'string'
    ? header.trim().toLowerCase().replace(/[\s_-]+/g, '')
    : ''
}

function validateHeaders(headerRow) {
  if (!headerRow || headerRow.length === 0) {
    throw new LeadError('CSV file must include a header row.', 400)
  }

  const headers = []
  const seenHeaders = new Set()
  for (const rawHeader of headerRow) {
    const header = HEADER_ALIASES.get(normalizeHeader(rawHeader))
    if (!header) {
      throw new LeadError('CSV contains an empty or unsupported column header.', 400)
    }
    if (seenHeaders.has(header)) {
      throw new LeadError('CSV contains duplicate column headers.', 400)
    }
    seenHeaders.add(header)
    headers.push(header)
  }

  for (const requiredHeader of ['firstName', 'lastName', 'email']) {
    if (!seenHeaders.has(requiredHeader)) {
      throw new LeadError(
        'CSV must include first name, last name, and email columns.',
        400,
      )
    }
  }

  return headers
}

function readCsvRecords(buffer) {
  let contents
  try {
    contents = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
    return parse(contents, {
      bom: true,
      max_record_size: 16000,
      relax_column_count: true,
      skip_empty_lines: false,
    })
  } catch {
    throw new LeadError('CSV file is malformed or is not valid UTF-8.', 400)
  }
}

function inputForRow(headers, row) {
  const input = {}
  headers.forEach((header, index) => {
    input[header] = row[index] ?? ''
  })
  return normalizeLeadInput(input)
}

function rowIsBlank(row) {
  return row.every((cell) => typeof cell !== 'string' || cell.trim() === '')
}

async function insertLeads(userId, inputs) {
  if (inputs.length === 0) {
    return new Set()
  }

  const values = []
  const records = inputs.map(({ input }) => {
    const valuesStart = values.length + 1
    values.push(
      userId,
      `${input.firstName} ${input.lastName}`.trim(),
      input.firstName,
      input.lastName,
      input.email,
      input.company,
      input.jobTitle,
      input.website,
      input.industry,
      input.location,
      input.notes,
    )
    return `(${Array.from({ length: 11 }, (_, index) => `$${valuesStart + index}`).join(', ')})`
  })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      `INSERT INTO leads (
         user_id, name, first_name, last_name, email, company, job_title,
         website, industry, location, notes
       )
       VALUES ${records.join(', ')}
       ON CONFLICT (user_id, (lower(email))) DO NOTHING
       RETURNING lower(email) AS email`,
      values,
    )
    await client.query('COMMIT')
    return new Set(result.rows.map((row) => row.email))
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      console.error('Failed to roll back CSV lead import:', rollbackError)
    }
    throw error
  } finally {
    client.release()
  }
}

async function importLeadCsv(userId, file) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.size === 0) {
    throw new LeadError('Choose a non-empty CSV file to import.', 400)
  }

  const records = readCsvRecords(file.buffer)
  if (records.length === 0) {
    throw new LeadError('CSV file must include a header row.', 400)
  }

  const headers = validateHeaders(records[0])
  const dataRows = records.slice(1)
  if (dataRows.length > MAX_DATA_ROWS) {
    throw new LeadError(`CSV files may contain at most ${MAX_DATA_ROWS} data rows.`, 413)
  }

  const rows = []
  const candidates = []
  const seenEmails = new Set()

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2
    if (rowIsBlank(row)) {
      rows.push({ row: rowNumber, status: 'skipped', message: 'Blank row.' })
      return
    }

    if (row.length > headers.length) {
      rows.push({
        row: rowNumber,
        status: 'failed',
        errors: { row: 'Row contains more values than the header.' },
      })
      return
    }

    const { fields, input } = inputForRow(headers, row)
    if (Object.keys(fields).length > 0) {
      rows.push({ row: rowNumber, status: 'failed', errors: fields })
      return
    }

    if (seenEmails.has(input.email)) {
      rows.push({
        row: rowNumber,
        status: 'skipped',
        email: input.email,
        message: 'Email is duplicated in this file.',
      })
      return
    }

    seenEmails.add(input.email)
    const candidate = { rowNumber, input }
    candidates.push(candidate)
    rows.push(candidate)
  })

  const insertedEmails = await insertLeads(userId, candidates)
  const results = rows.map((row) => {
    if (!row.input) {
      return row
    }

    if (insertedEmails.has(row.input.email)) {
      return { row: row.rowNumber, status: 'imported', email: row.input.email }
    }

    return {
      row: row.rowNumber,
      status: 'skipped',
      email: row.input.email,
      message: 'A lead with this email already exists.',
    }
  })

  const summary = results.reduce(
    (counts, row) => {
      counts[row.status] += 1
      return counts
    },
    { totalRows: results.length, imported: 0, skipped: 0, failed: 0 },
  )

  return { summary, rows: results }
}

module.exports = { importLeadCsv }
