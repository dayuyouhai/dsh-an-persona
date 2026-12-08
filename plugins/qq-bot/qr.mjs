
import { createDecipheriv, randomBytes } from 'node:crypto'

const BASE = 'https://q.qq.com'
const START_TIMEOUT_MS = 15000
const POLL_TIMEOUT_MS = 15000
const HEADERS = {
  'content-type': 'application/json',
  accept: 'application/json',
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
    + '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 DSH-Persona/0.1',
}

function record(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {}
}

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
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

function decryptSecret(keyBase64, encryptedBase64) {
  const key = Buffer.from(keyBase64, 'base64')
  const encrypted = Buffer.from(encryptedBase64, 'base64')
  if (key.length !== 32 || encrypted.length < 28) throw new Error('qq-encrypted-secret-bad')
  const iv = encrypted.subarray(0, 12)
  const tag = encrypted.subarray(encrypted.length - 16)
  const payload = encrypted.subarray(12, encrypted.length - 16)
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(payload), decipher.final()]).toString('utf8')
}

export const qr = { kind: 'qq', label: 'QQ 扫码登录', pollTimeoutMs: POLL_TIMEOUT_MS }

export async function start({ fetchImpl }) {
  const key = randomBytes(32).toString('base64')
  const body = await jsonOf(fetchImpl, `${BASE}/lite/create_bind_task`, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({ key }),
  }, START_TIMEOUT_MS)
  if (Number(body.retcode) !== 0) throw new Error('qq-bind-failed')
  const taskId = text(record(body.data).task_id)
  if (taskId === '') throw new Error('qq-task-empty')
  return {
    url: `${BASE}/qqbot/openclaw/connect.html?task_id=${encodeURIComponent(taskId)}&source=dsh-persona&_wv=2`,
    state: { key, taskId },
  }
}

export async function poll({ state, fetchImpl }) {
  const taskId = text(state?.taskId)
  if (taskId === '') return { ok: false, code: 'qr-session-missing' }
  const body = await jsonOf(fetchImpl, `${BASE}/lite/poll_bind_result`, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({ task_id: taskId }),
  }, POLL_TIMEOUT_MS)
  if (Number(body.retcode) !== 0) return { ok: false, code: 'qr-upstream' }
  const data = record(body.data)
  const status = Number(data.status)
  if (status === 3) return { ok: true, status: 'expired' }
  if (status !== 2) return { ok: true, status: 'wait' }
  const appId = text(data.bot_appid)
  const encrypted = text(data.bot_encrypt_secret)
  if (appId === '' || encrypted === '') return { ok: false, code: 'qr-bad-credentials' }
  try {
    const clientSecret = decryptSecret(text(state?.key), encrypted)
    return { ok: true, status: 'confirmed', config: { appId, clientSecret } }
  } catch {
    return { ok: false, code: 'qr-bad-credentials' }
  }
}
