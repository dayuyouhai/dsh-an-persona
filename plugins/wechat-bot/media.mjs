import { createDecipheriv } from 'node:crypto'

export const DEFAULT_CDN_BASE = 'https://novac2c.cdn.weixin.qq.com/c2c'
const MAX_MEDIA_BYTES = 20 * 1024 * 1024

function record(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {}
}

function textOf(value) {
  return typeof value === 'string' ? value.trim() : ''
}


export function aesKeyOf(value) {
  const raw = textOf(value)
  if (/^[0-9a-f]{32}$/iu.test(raw)) return Buffer.from(raw, 'hex')
  const decoded = Buffer.from(raw, 'base64')
  if (decoded.length === 16) return decoded
  const asHex = decoded.toString('utf8')
  if (/^[0-9a-f]{32}$/iu.test(asHex)) return Buffer.from(asHex, 'hex')
  return undefined
}

function decrypt(bytes, key) {
  if (key === undefined) throw new Error('wechat-media-key-missing')
  try {
    const decipher = createDecipheriv('aes-128-ecb', key, null)
    return new Uint8Array(Buffer.concat([decipher.update(Buffer.from(bytes)), decipher.final()]))
  } catch {
    throw new Error('wechat-media-decrypt-failed')
  }
}

function sniffImageMime(bytes, declared) {
  const head = bytes.subarray(0, 12)
  const ascii = (start, end) => Buffer.from(head.subarray(start, end)).toString('ascii')
  if (head[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png'
  if (head[0] === 0xff && head[1] === 0xd8) return 'image/jpeg'
  if (ascii(0, 3) === 'GIF') return 'image/gif'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  if (head[0] === 0x42 && head[1] === 0x4d) return 'image/bmp'
  return declared.startsWith('image/') ? declared : 'image/jpeg'
}

function extensionOf(mime) {
  if (mime === 'image/png') return '.png'
  if (mime === 'image/gif') return '.gif'
  if (mime === 'image/webp') return '.webp'
  if (mime === 'image/bmp') return '.bmp'
  return '.jpg'
}

async function fetchBytes(fetchImpl, url, timeoutMs) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch-unavailable')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  if (typeof timer.unref === 'function') timer.unref()
  try {
    const response = await fetchImpl(url, { method: 'GET', signal: controller.signal })
    if (response?.ok !== true) throw new Error(`wechat-media-http:${response?.status ?? 'unknown'}`)
    const buffer = await response.arrayBuffer()
    if (buffer === undefined || buffer.byteLength === 0) throw new Error('wechat-media-empty')
    if (buffer.byteLength > MAX_MEDIA_BYTES) throw new Error('wechat-media-too-large')
    return new Uint8Array(buffer)
  } finally {
    clearTimeout(timer)
  }
}

function cdnUrl(media, cdnBase) {
  const query = textOf(media.encrypt_query_param)
  if (query === '') return ''
  return `${cdnBase}/download?encrypted_query_param=${encodeURIComponent(query)}`
}

async function load(item, cdnBase, fetchImpl, timeoutMs) {
  const media = record(item.media)
  const encrypted = textOf(media.encrypt_query_param) !== ''
  const key = aesKeyOf(item.aeskey) ?? aesKeyOf(media.aes_key)
  const url = encrypted ? cdnUrl(media, cdnBase) : textOf(item.url)
  if (url === '') throw new Error('wechat-media-url-missing')
  const raw = await fetchBytes(fetchImpl, url, timeoutMs)
  return encrypted ? decrypt(raw, key) : raw
}

async function imageOf(item, options) {
  const bytes = await load(item, options.cdnBase, options.fetchImpl, options.timeoutMs)
  const mime = sniffImageMime(bytes, textOf(item.mime) || 'image/jpeg')
  const name = textOf(item.filename) || `wechat-image-${Date.now()}${extensionOf(mime)}`
  return { bytes, name, mime }
}

async function fileOf(item, options) {
  const bytes = await load(item, options.cdnBase, options.fetchImpl, options.timeoutMs)
  const media = record(item.media)
  const mime = textOf(item.mime) || textOf(item.content_type) || textOf(media.content_type) || 'application/octet-stream'
  const name = textOf(item.file_name) || textOf(item.filename) || `wechat-file-${Date.now()}`
  return { bytes, name, mime }
}


export async function downloadWechatMedia(item, options) {
  const source = record(item)
  const image = record(source.image_item)
  if (Object.keys(image).length > 0) return imageOf({ ...image, aeskey: source.aeskey }, options)
  const file = record(source.file_item)
  if (Object.keys(file).length > 0) return fileOf(file, options)
  return undefined
}
