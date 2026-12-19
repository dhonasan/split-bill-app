import { blobToBase64, resizeImage } from './image'

export interface ScannedReceiptItem {
  name: string
  price: number
}

export interface ReceiptScanResult {
  items: ScannedReceiptItem[]
  rawResponse: string
}

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'

const RECEIPT_PROMPT = `Extract every purchased item from this receipt photo and any explicit item or coupon discount (as a negative price).
Rules:
- Always use the final line total for each item (for example, for "2 x £0.45 0.90", return price 0.90).
- Clean product names by removing barcode/product codes (for example "0083566") and trailing tax letters (for example "A", "B").
- Represent explicit discounts or coupons as negative prices (for example -0.50).
- Exclude TOTAL, SUBTOTAL, CARD, VISA, CASH, CHANGE, BALANCE, VAT, NET, unit-weight sub-lines like "0.704 kg @ £0.90/kg", store headers, dates, and survey/footer text.
- Return only JSON matching the requested schema.`

interface GeminiPart {
  text?: unknown
  thought?: unknown
}

interface GeminiCandidate {
  finishReason?: unknown
  content?: {
    parts?: GeminiPart[]
  }
}

interface GeminiApiResponse {
  candidates?: GeminiCandidate[]
  promptFeedback?: {
    blockReason?: unknown
  }
}

const stripMarkdownFences = (text: string): string => {
  const trimmed = text.trim()
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return fenceMatch ? fenceMatch[1].trim() : trimmed
}

export const parseGeminiReceiptResponse = (
  apiResponse: unknown
): { items: ScannedReceiptItem[]; rawText: string } => {
  const response = apiResponse as GeminiApiResponse | null | undefined
  const candidate = response?.candidates?.[0]
  const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : []

  const textParts = parts.filter((part): part is { text: string; thought?: unknown } => typeof part?.text === 'string')
  const nonThoughtParts = textParts.filter(part => !part.thought)
  const selectedPart =
    nonThoughtParts.length > 0
      ? nonThoughtParts[nonThoughtParts.length - 1]
      : textParts[textParts.length - 1]

  if (!selectedPart) {
    const blockReason =
      typeof response?.promptFeedback?.blockReason === 'string'
        ? response.promptFeedback.blockReason
        : undefined
    const finishReason =
      typeof candidate?.finishReason === 'string' ? candidate.finishReason : undefined

    const details = [
      blockReason ? `blockReason: ${blockReason}` : '',
      finishReason ? `finishReason: ${finishReason}` : '',
    ]
      .filter(Boolean)
      .join(', ')

    throw new Error(
      details
        ? `Gemini returned no text output (${details}).`
        : 'Gemini returned no text output.'
    )
  }

  const rawText = selectedPart.text
  const cleanedText = stripMarkdownFences(rawText)

  let parsed: unknown
  try {
    parsed = JSON.parse(cleanedText)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new Error(`Failed to parse Gemini JSON response: ${message}`)
  }

  const rawItems = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { items?: unknown }).items)
      ? (parsed as { items: unknown[] }).items
      : null

  if (!rawItems) {
    throw new Error('Gemini JSON response did not contain an items array.')
  }

  const items: ScannedReceiptItem[] = []
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as { name?: unknown; price?: unknown }
    const name = typeof record.name === 'string' ? record.name.trim() : ''
    const price =
      typeof record.price === 'number'
        ? record.price
        : typeof record.price === 'string' && record.price.trim() !== ''
          ? Number(record.price)
          : NaN

    if (!name || !Number.isFinite(price)) continue
    items.push({
      name,
      price: Math.round(price * 100) / 100,
    })
  }

  return { items, rawText: JSON.stringify(parsed, null, 2) }
}

export const scanReceiptWithGemini = async (
  file: File,
  options: {
    apiKey: string
    model?: string
    onStatus?: (status: string) => void
  }
): Promise<ReceiptScanResult> => {
  const apiKey = options.apiKey.trim()
  if (!apiKey) {
    throw new Error('Missing Gemini API key.')
  }

  const model = options.model?.trim() || DEFAULT_GEMINI_MODEL

  options.onStatus?.('Optimizing image...')
  const resized = await resizeImage(file, 1600)
  const { base64, mimeType } = await blobToBase64(resized)

  options.onStatus?.(`Scanning with ${model}...`)
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              inline_data: {
                mime_type: mimeType,
                data: base64,
              },
            },
            {
              text: RECEIPT_PROMPT,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            items: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING' },
                  price: { type: 'NUMBER' },
                },
                required: ['name', 'price'],
              },
            },
          },
          required: ['items'],
        },
      },
    }),
  })

  if (!res.ok) {
    let message = res.statusText || 'Request failed'
    try {
      const errorData = (await res.json()) as { error?: { message?: unknown } }
      if (typeof errorData?.error?.message === 'string' && errorData.error.message.trim()) {
        message = errorData.error.message.trim()
      }
    } catch {
    }
    throw new Error(`Gemini API error (${res.status}): ${message}`)
  }

  const data: unknown = await res.json()
  const { items, rawText } = parseGeminiReceiptResponse(data)

  return {
    items,
    rawResponse: rawText,
  }
}
