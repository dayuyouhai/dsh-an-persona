
const DEFAULT_BASE = 'https://ilinkai.weixin.qq.com'
const START_TIMEOUT_MS = 15000

export const POLL_TIMEOUT_MS = 45000
const HEADERS = {
  'iLink-App-ClientVersion': '1',
  accept: 'application/json',
}

function record(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {}
}

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function baseUrlOf(config) {
  const value = text(config?.baseUrl)
  if (value === '') return DEFAULT_BASE
  const url = new URL(value)
  if (url.protocol !== 'https:') throw new Error('wechat-base-insecure')
  return `${url.origin}${url.pathname}`.replace(/\/$/, '')
}

async function jsonOf(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  if (typeof timer.unref === 'function') timer.unref()
  try {
    const response = await fetchImpl(url, { ...init, signal: controller.signal })
    if (response.ok !== true) throw new Error(`http-${response.status}`)
    return record(await response.json())
  } finally {
    clearTimeout(timer)
  }
}

function credentialsOf(body) {
  const nested = record(body.credentials)
  const source = Object.keys(nested).length > 0 ? nested : body
  const botToken = text(source.bot_token) || text(body.bot_token)
  if (botToken === '') return undefined
  const result = { botToken }
  const userId = text(source.ilink_user_id) || text(body.ilink_user_id)
  const botId = text(source.ilink_bot_id) || text(body.ilink_bot_id)
  const baseUrl = text(source.baseurl) || text(body.baseurl)
  if (userId !== '') result.ilinkUserId = userId
  if (botId !== '') result.ilinkBotId = botId
  if (baseUrl !== '') result.baseUrl = baseUrl.replace(/\/$/, '')
  return result
}

export const qr = { kind: 'wechat', label: '微信扫码登录', pollTimeoutMs: POLL_TIMEOUT_MS }

export async function start({ config, fetchImpl }) {
  const base = baseUrlOf(config)
  const body = await jsonOf(fetchImpl, `${base}/ilink/bot/get_bot_qrcode?bot_type=3`, {
    method: 'GET',
    headers: HEADERS,
  }, START_TIMEOUT_MS)
  if (body.ret !== undefined && Number(body.ret) !== 0) throw new Error(`wechat-qrcode-${body.ret}`)
  const qrcode = text(body.qrcode)
  const url = text(body.qrcode_img_content)
  if (qrcode === '' || url === '') throw new Error('wechat-qrcode-empty')
  return { url, state: { qrcode } }
}

export async function poll({ config, state, fetchImpl }) {
  const base = baseUrlOf(config)
  const qrcode = text(state?.qrcode)
  if (qrcode === '') return { ok: false, code: 'qr-session-missing' }
  const body = await jsonOf(fetchImpl, `${base}/ilink/bot/get_qrcode_status?qrcode=${encodeURIComponent(qrcode)}`, {
    method: 'GET',
    headers: HEADERS,
  }, POLL_TIMEOUT_MS)
  const status = text(body.status)
  if (status === 'confirmed' || status === 'binded_redirect') {
    const configOut = credentialsOf(body)
    if (configOut === undefined) {
      return status === 'binded_redirect'
        ? { ok: false, code: 'qr-already-bound' }
        : { ok: false, code: 'qr-bad-credentials' }
    }
    return { ok: true, status: 'confirmed', config: configOut }
  }
  if (status === 'scaned' || status === 'scanned' || status === 'scaned_but_redirect') {
    return { ok: true, status: 'scanned' }
  }
  if (status === 'expired') return { ok: true, status: 'expired' }
  if (status === 'need_verifycode') return { ok: false, code: 'qr-need-verifycode' }
  if (status === 'verify_code_blocked') return { ok: false, code: 'qr-verify-blocked' }
  if (body.ret !== undefined && Number(body.ret) !== 0) return { ok: false, code: 'qr-upstream' }
  return { ok: true, status: 'wait' }
}
