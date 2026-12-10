import { GoogleGenAI } from '@google/genai'
import {
  COMPARE_EXTRACTION_SCHEMA,
  SINGLE_EXTRACTION_SCHEMA,
} from '../src/schemas/extractionSchemas.js'

const MODELS_TO_TRY = [
  process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
]

const RETRY_DELAYS_MS = [600, 1500]

const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const SUPPORTED_MIME_TYPES = new Set([
  'application/pdf',
  DOCX_MIME_TYPE,
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
])

const EXTENSION_MIME_MAP = {
  '.pdf': 'application/pdf',
  '.docx': DOCX_MIME_TYPE,
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
}

const SINGLE_SYSTEM_INSTRUCTION =
  'You are an expert technical recruiter and talent intelligence analyst. ' +
  'Extract structured skills from the provided job description text and/or attached files. ' +
  'Separate requirements accurately into non_negotiables (mandatory must-haves), negotiables (preferred or nice-to-have), and soft_skills (behavioral, collaboration, communication, and leadership traits). ' +
  'Every skill entry must include an exact or near-verbatim evidence_quote from the source material. ' +
  'Return strictly valid JSON matching the response schema.'

const COMPARE_SYSTEM_INSTRUCTION =
  'You are an expert technical recruiter and talent intelligence analyst. ' +
  'Compare Job Description A and Job Description B from the provided text and/or attached files. ' +
  'Compute a realistic overlap_percentage (0-100), summarize key similarities and differences in comparison_verdict, ' +
  'list shared competencies in common_skills with evidence from both JDs, and list role-specific skills in unique_to_jd_a and unique_to_jd_b with evidence_quote. ' +
  'Return strictly valid JSON matching the response schema.'

function resolveMimeType(file) {
  const declared =
    typeof file?.mimeType === 'string' ? file.mimeType.trim().toLowerCase() : ''
  if (declared && declared !== 'application/octet-stream') {
    return declared
  }

  const name =
    typeof file?.name === 'string' ? file.name.trim().toLowerCase() : ''
  const dotIdx = name.lastIndexOf('.')
  if (dotIdx !== -1) {
    const ext = name.slice(dotIdx)
    if (EXTENSION_MIME_MAP[ext]) {
      return EXTENSION_MIME_MAP[ext]
    }
  }

  return declared
}

function normalizeBase64(rawData) {
  if (typeof rawData !== 'string') {
    return ''
  }
  const trimmed = rawData.trim()
  const commaIdx = trimmed.indexOf(',')
  if (trimmed.startsWith('data:') && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).trim()
  }
  return trimmed
}

function buildContentParts(promptText, files) {
  const parts = []

  if (typeof promptText === 'string' && promptText.trim()) {
    parts.push({ text: promptText.trim() })
  }

  if (Array.isArray(files)) {
    for (const file of files) {
      if (!file || typeof file !== 'object') {
        throw new Error(
          'Each item in files must be an object with mimeType and data.',
        )
      }

      const mimeType = resolveMimeType(file)
      const isSupportedImage = mimeType.startsWith('image/')
      if (!SUPPORTED_MIME_TYPES.has(mimeType) && !isSupportedImage) {
        throw new Error(
          `Unsupported file mimeType "${mimeType || 'unknown'}". Supported formats are PDF, DOCX, and images.`,
        )
      }

      const base64Data = normalizeBase64(file.data ?? file.base64)
      if (!base64Data) {
        throw new Error(
          `File "${file.name || 'unnamed'}" is missing base64 data.`,
        )
      }

      if (file.label || file.name) {
        const descriptor = [file.label, file.name].filter(Boolean).join(' - ')
        parts.push({ text: `Attached document (${descriptor}):` })
      }

      parts.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      })
    }
  }

  return parts
}

function parseRequestBody(body) {
  if (body == null) {
    return {}
  }
  if (typeof body === 'string') {
    return body.trim() ? JSON.parse(body) : {}
  }
  if (typeof body === 'object') {
    return body
  }
  throw new Error('Invalid request body format.')
}

function getErrorInfo(err) {
  const status = typeof err?.status === 'number' ? err.status : Number(err?.code)
  const message = String(err?.message || '').toUpperCase()
  const statusText = String(err?.statusText || '').toUpperCase()
  const isNotFound =
    status === 404 || message.includes('404') || message.includes('NOT_FOUND')
  const isTransient =
    status === 503 ||
    status === 429 ||
    message.includes('503') ||
    message.includes('UNAVAILABLE') ||
    message.includes('HIGH DEMAND') ||
    statusText.includes('UNAVAILABLE')

  return { isNotFound, isTransient }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function generateWithFallback(ai, requestConfig) {
  let lastError = null

  for (let modelIndex = 0; modelIndex < MODELS_TO_TRY.length; modelIndex += 1) {
    const model = MODELS_TO_TRY[modelIndex]

    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          ...requestConfig,
          model,
        })

        const rawText = response.text
        if (!rawText) {
          throw new Error(`Model ${model} returned an empty response.`)
        }

        return JSON.parse(rawText)
      } catch (err) {
        lastError = err
        const { isNotFound, isTransient } = getErrorInfo(err)

        if (isTransient && attempt < RETRY_DELAYS_MS.length) {
          await sleep(RETRY_DELAYS_MS[attempt])
          continue
        }

        if ((isTransient || isNotFound) && modelIndex < MODELS_TO_TRY.length - 1) {
          break
        }

        throw err
      }
    }
  }

  throw lastError || new Error('Failed to extract skills from job description.')
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' })
  }

  let payload
  try {
    payload = parseRequestBody(req.body)
  } catch {
    return res.status(400).json({ error: 'Request body must be valid JSON.' })
  }

  const { mode = 'single', promptText = '', files = [] } = payload

  let parts
  try {
    parts = buildContentParts(promptText, files)
  } catch (err) {
    return res.status(400).json({ error: err.message })
  }

  if (parts.length === 0) {
    return res
      .status(400)
      .json({ error: 'Provide promptText or at least one file to analyze.' })
  }

  const isCompare = mode === 'compare'
  const responseSchema = isCompare
    ? COMPARE_EXTRACTION_SCHEMA
    : SINGLE_EXTRACTION_SCHEMA
  const systemInstruction = isCompare
    ? COMPARE_SYSTEM_INSTRUCTION
    : SINGLE_SYSTEM_INSTRUCTION

  try {
    const ai = new GoogleGenAI({ apiKey })
    const extracted = await generateWithFallback(ai, {
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
        temperature: 0.2,
      },
    })

    return res.status(200).json(extracted)
  } catch (err) {
    console.error('Extraction failed:', err)
    const status = typeof err?.status === 'number' ? err.status : 500
    return res.status(status).json({
      error: err?.message || 'Failed to extract skills from job description.',
    })
  }
}
