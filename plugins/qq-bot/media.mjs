const MAX_MEDIA_BYTES = 20 * 1024 * 1024
const MAX_MEDIA = 4

function record(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {}
}

function textOf(value) {
  return typeof value === 'string' ? value.trim() : ''
}


export function attachmentsOf(data) {
  const out = []
  const seen = new Set()
  const collect = (value) => {
    for (const item of Array.isArray(value) ? value : []) {
      const att = record(item)
      const url = textOf(att.url)
      if (url === '' || seen.has(url)) continue
      seen.add(url)
      out.push(att)
    }
  }
  collect(record(data).attachments)
  for (const element of Array.isArray(record(data).msg_elements) ? record(data).msg_elements : []) {
    collect(record(element).attachments)
  }
  return out
}

async function fetchBytes(fetchImpl, url, timeoutMs) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch-unavailable')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  if (typeof timer.unref === 'function') timer.unref()
  try {
    const response = await fetchImpl(url, { method: 'GET', signal: controller.signal })
    if (response?.ok !== true) throw new Error(`qq-media-http:${response?.status ?? 'unknown'}`)
    const buffer = await response.arrayBuffer()
    if (buffer === undefined || buffer.byteLength === 0) throw new Error('qq-media-empty')
    if (buffer.byteLength > MAX_MEDIA_BYTES) throw new Error('qq-media-too-large')
    return new Uint8Array(buffer)
  } finally {
    clearTimeout(timer)
  }
}

function mimeOf(att) {
  const raw = textOf(att.content_type).toLowerCase()
  if (raw === '') return 'application/octet-stream'
  if (raw === 'image') return 'image/jpeg'
  return raw
}


export async function downloadQQMedia(data, options) {
  const attachments = attachmentsOf(data).slice(0, MAX_MEDIA)
  const media = []
  let attempted = 0
  let failed = 0
  for (const att of attachments) {
    const mime = mimeOf(att)
    if (!mime.startsWith('image/') && mime !== 'file') continue
    attempted += 1
    const size = Number(att.size)
    if (Number.isFinite(size) && size > MAX_MEDIA_BYTES) {
      failed += 1
      continue
    }
    try {
      const bytes = await fetchBytes(options.fetchImpl, textOf(att.url), options.timeoutMs)
      const name = textOf(att.filename) || `qq-${mime.startsWith('image/') ? 'image' : 'file'}-${Date.now()}`
      media.push({ bytes, name, mime: mime === 'file' ? 'application/octet-stream' : mime })
    } catch {
      failed += 1
    }
  }
  return { media, attempted, failed }
}
