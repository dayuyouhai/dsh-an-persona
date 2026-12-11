
import { downloadQQMedia } from './media.mjs'
import { hasQQExpression, normalizeQQText, stripQQMarkup } from './emoji.mjs'

const DEFAULT_API_BASE = 'https://api.bot.qq.com'

const DEFAULT_INTENTS = 1 << 25

const MAX_INTENTS = (1 << 26) - 1
const MAX_CONTENT = 4000
const MAX_SEEN = 200

const MAX_ALLOW = 200
const GATEWAY_PATH = '/gateway/bot'
const TOKEN_PATH = '/app/getAppAccessToken'

function record(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {}
}

function textOf(value) {
  return typeof value === 'string' ? value.trim() : ''
}


function listOf(value, max = MAX_ALLOW) {
  const items = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[\s,;，；]+/)
      : []
  const out = []
  const seen = new Set()
  for (const item of items) {
    if (typeof item !== 'string') continue
    const text = item.trim()
    if (text === '' || seen.has(text)) continue
    seen.add(text)
    out.push(text)
    if (out.length >= max) break
  }
  return out
}

function intOf(value, fallback, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(number)))
}

export function normalizeConfig(raw) {
  const source = record(raw)
  const shardCount = intOf(source.shardCount, 1, 1, 16)
  
  const rawIntents = Number(source.intents)
  const intents = Number.isFinite(rawIntents) && rawIntents !== 1
    ? intOf(rawIntents, DEFAULT_INTENTS, 0, MAX_INTENTS)
    : DEFAULT_INTENTS
  return {
    appId: textOf(source.appId),
    clientSecret: textOf(source.clientSecret),
    apiBase: textOf(source.apiBase) || DEFAULT_API_BASE,
    gatewayUrl: textOf(source.gatewayUrl),
    intents,
    shardIndex: intOf(source.shardIndex, 0, 0, shardCount - 1),
    shardCount,
    tokenRefreshAheadMs: intOf(source.tokenRefreshAheadMs, 60000, 1000, 3600000),
    apiTimeoutMs: intOf(source.apiTimeoutMs, 15000, 1000, 60000),
    reconnectMaxDelayMs: intOf(source.reconnectMaxDelayMs, 30000, 1000, 300000),
    replyAll: source.replyAll === true,
    maxReplySegments: intOf(source.maxReplySegments, 4, 1, 4),
    
    allowedUsers: listOf(source.allowedUsers),
    allowedGroups: listOf(source.allowedGroups),
  }
}


export function scopeOfGroup(groupOpenid) {
  return `qq:g.${textOf(groupOpenid)}`
}

export function scopeOfUser(userOpenid) {
  return `qq:u.${textOf(userOpenid)}`
}


export function parseTarget(raw) {
  if (typeof raw === 'object' && raw !== null) {
    const kind = textOf(raw.kind)
    const openid = textOf(raw.openid)
    if ((kind === 'group' || kind === 'user') && openid !== '') return { kind, openid }
    throw new Error('bad-target')
  }
  const text = textOf(raw)
  const match = /^(group|user):(.+)$/.exec(text)
  if (match === null || match[2].trim() === '') throw new Error('bad-target')
  return { kind: match[1], openid: match[2].trim() }
}

function auth(token) {
  return { authorization: `QQBot ${token}`, 'content-type': 'application/json' }
}

async function jsonOf(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

async function fetchOf(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  if (typeof timer.unref === 'function') timer.unref()
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

function reasonOf(error) {
  return error instanceof Error ? error.message : String(error)
}


export function createQQBot(options = {}) {
  const config = normalizeConfig(options.config)
  const ingress = options.ingress
  const log = typeof options.log === 'function' ? options.log : () => {}
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const socketFactory = options.socketFactory ?? ((url) => new WebSocket(url))
  const now = options.now ?? Date.now
  const observe = typeof options.observe === 'function' ? options.observe : () => {}
  const isOwnerLinked = typeof options.isOwnerLinked === 'function' ? options.isOwnerLinked : () => false

  let token = ''
  let tokenExpiresAt = 0
  let currentToken = ''
  let socket = null
  let heartbeat = null
  let reconnectTimer = null
  let reconnectAttempt = 0
  let lastSeq = null
  let stopped = true
  let replySeq = 0
  const seen = new Set()

  const configured = config.appId !== '' && config.clientSecret !== ''

  function sendFrame(frame) {
    if (socket === null) return
    try {
      socket.send(JSON.stringify(frame))
    } catch (error) {
      log(`send-frame:${reasonOf(error)}`)
    }
  }

  async function accessToken() {
    if (!configured) throw new Error('qq-not-configured')
    if (token !== '' && now() < tokenExpiresAt) return token
    if (typeof fetchImpl !== 'function') throw new Error('fetch-unavailable')
    const response = await fetchOf(fetchImpl, `${config.apiBase}${TOKEN_PATH}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ appId: config.appId, clientSecret: config.clientSecret }),
    }, config.apiTimeoutMs)
    const body = await jsonOf(response)
    const value = typeof body?.access_token === 'string' ? body.access_token : ''
    if (value === '') throw new Error(`qq-token-failed:${body?.code ?? response.status}`)
    const expires = Number(body?.expires_in)
    token = value
    tokenExpiresAt = now() + (Number.isFinite(expires) && expires > 60
      ? Math.max(1000, expires * 1000 - config.tokenRefreshAheadMs)
      : 3600 * 1000)
    return token
  }

  async function gatewayUrl(value) {
    if (config.gatewayUrl !== '') return config.gatewayUrl
    if (typeof fetchImpl !== 'function') throw new Error('fetch-unavailable')
    const response = await fetchOf(fetchImpl, `${config.apiBase}${GATEWAY_PATH}`, {
      method: 'GET',
      headers: auth(value),
    }, config.apiTimeoutMs)
    const body = await jsonOf(response)
    const url = typeof body?.url === 'string' && body.url !== '' ? body.url : ''
    if (url !== '') return url
    return `${config.apiBase.replace(/^http:/, 'ws').replace(/\/$/, '')}/websocket/`
  }

  function heartbeatStart(interval) {
    heartbeatStop()
    const every = Number.isFinite(Number(interval)) && Number(interval) >= 1000 ? Number(interval) : 30000
    heartbeat = setInterval(() => sendFrame({ op: 1, d: lastSeq }), every)
    if (typeof heartbeat.unref === 'function') heartbeat.unref()
  }

  function heartbeatStop() {
    if (heartbeat !== null) clearInterval(heartbeat)
    heartbeat = null
  }

  function reconnectStop() {
    if (reconnectTimer !== null) clearTimeout(reconnectTimer)
    reconnectTimer = null
  }

  function scheduleReconnect() {
    if (stopped || reconnectTimer !== null) return
    const delay = Math.min(config.reconnectMaxDelayMs, 1000 * 2 ** reconnectAttempt)
    reconnectAttempt += 1
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      void connect()
    }, delay)
    if (typeof reconnectTimer.unref === 'function') reconnectTimer.unref()
  }

  function identify(value) {
    currentToken = value
    sendFrame({
      op: 2,
      d: {
        token: `QQBot ${value}`,
        intents: config.intents,
        shard: [config.shardIndex, config.shardCount],
        properties: { os: 'linux', browser: 'dsh-persona', device: 'dsh-persona' },
      },
    })
  }

  async function onFrame(raw) {
    let frame
    try {
      frame = typeof raw === 'string' ? JSON.parse(raw) : JSON.parse(String(raw))
    } catch {
      return
    }
    if (typeof frame?.s === 'number') lastSeq = frame.s
    if (frame?.op === 10) {
      heartbeatStart(frame.d?.heartbeat_interval)
      const value = await accessToken()
      identify(value)
      return
    }
    if (frame?.op === 1) {
      sendFrame({ op: 1, d: lastSeq })
      return
    }
    if (frame?.op === 7) {
      log('gateway-reconnect')
      closeSocket()
      return
    }
    if (frame?.op === 9) {
      log('gateway-invalid-session')
      closeSocket()
      return
    }
    if (frame?.op !== 0) return
    if (frame.t === 'READY') {
      reconnectAttempt = 0
      log('gateway-ready')
      return
    }
    if (typeof frame.t === 'string') void handleEvent(frame.t, record(frame.d))
  }

  function closeSocket() {
    heartbeatStop()
    const old = socket
    socket = null
    if (old !== null) {
      try {
        old.close()
      } catch {
        
      }
    }
    scheduleReconnect()
  }

  async function connect() {
    if (stopped) return
    try {
      const value = await accessToken()
      const url = await gatewayUrl(value)
      currentToken = value
      const next = socketFactory(url)
      socket = next
      next.addEventListener('open', () => log('gateway-open'))
      next.addEventListener('message', (event) => { void onFrame(event?.data) })
      next.addEventListener('error', (event) => log(`gateway-error:${textOf(event?.message) || 'unknown'}`))
      next.addEventListener('close', () => {
        if (socket !== next) return
        socket = null
        heartbeatStop()
        if (!stopped) scheduleReconnect()
      })
    } catch (error) {
      log(`gateway-connect-failed:${reasonOf(error)}`)
      scheduleReconnect()
    }
  }

  async function send(target, text, options_ = {}) {
    const parsed = parseTarget(target)
    const content = textOf(stripQQMarkup(text))
    if (content === '') throw new Error('empty-text')
    if (content.length > MAX_CONTENT) throw new Error('text-too-long')
    const value = await accessToken()
    const path = parsed.kind === 'group'
      ? `/v2/groups/${encodeURIComponent(parsed.openid)}/messages`
      : `/v2/users/${encodeURIComponent(parsed.openid)}/messages`
    const body = { content, msg_type: 0 }
    const msgId = textOf(options_.msgId)
    if (msgId !== '') {
      body.msg_id = msgId
      body.msg_seq = intOf(options_.msgSeq, 1, 1, 4)
    }
    const response = await fetchOf(fetchImpl, `${config.apiBase}${path}`, {
      method: 'POST',
      headers: auth(value),
      body: JSON.stringify(body),
    }, config.apiTimeoutMs)
    const data = await jsonOf(response)
    if (response.ok !== true || data?.code !== undefined || data?.err_code !== undefined) {
      throw new Error(`qq-send-failed:${data?.code ?? data?.err_code ?? response.status}`)
    }
    return { ok: true, id: textOf(data?.id) }
  }

  async function respond(target, scope, text, msgId, media = []) {
    if (ingress === undefined || typeof ingress.feed !== 'function') {
      log('ingress-missing')
      return false
    }
    
    
    
    const cap = Math.max(1, config.maxReplySegments)
    let delivered = 0
    const tail = []
    let sendChain = Promise.resolve()
    const sendLive = (segment) => {
      const content = textOf(segment).slice(0, MAX_CONTENT)
      if (content === '') return
      if (delivered >= cap - 1) {
        tail.push(content)
        return
      }
      delivered += 1
      const seq = delivered
      sendChain = sendChain.then(async () => {
        await send(target, content, { msgId, msgSeq: seq })
        replySeq += 1
      }).catch((error) => {
        log(`reply-failed:${scope}:${reasonOf(error)}`)
      })
    }
    const flushTail = async () => {
      if (tail.length === 0) return
      const content = textOf(tail.join('\n')).slice(0, MAX_CONTENT)
      tail.length = 0
      if (content === '') return
      delivered += 1
      try {
        await send(target, content, { msgId, msgSeq: Math.min(cap, delivered) })
        replySeq += 1
      } catch (error) {
        log(`reply-failed:${scope}:${reasonOf(error)}`)
      }
    }
    let reply
    try {
      reply = await ingress.feed({
        scope,
        text,
        mentions: true,
        
        admitted: true,
        onSegment: sendLive,
        ...(media.length === 0 ? {} : { media }),
      })
    } catch (error) {
      log(`ingress-failed:${scope}:${reasonOf(error)}`)
      return false
    }
    if (delivered > 0 || tail.length > 0) {
      await sendChain
      await flushTail()
      return true
    }
    const segments = Array.isArray(reply?.segments) ? reply.segments : []
    if (reply?.skipped === true || reply?.planKind === 'silent' || segments.length === 0) return true
    const contents = segments.map((segment) => textOf(segment).slice(0, MAX_CONTENT)).filter((content) => content !== '')
    
    const head = contents.slice(0, Math.max(0, cap - 1))
    const rest = contents.slice(head.length)
    let seq = 0
    for (const content of head) {
      seq += 1
      try {
        await send(target, content, { msgId, msgSeq: seq })
      } catch (error) {
        log(`reply-failed:${scope}:${reasonOf(error)}`)
        return false
      }
    }
    if (rest.length > 0) {
      seq += 1
      try {
        await send(target, textOf(rest.join('\n')).slice(0, MAX_CONTENT), { msgId, msgSeq: Math.min(cap, seq) })
      } catch (error) {
        log(`reply-failed:${scope}:${reasonOf(error)}`)
        return false
      }
    }
    replySeq += seq
    return true
  }

  async function handleEvent(type, data) {
    const eventId = textOf(data.id)
    if (eventId !== '') {
      const key = `${type}:${eventId}`
      if (seen.has(key)) return false
      seen.add(key)
      if (seen.size > MAX_SEEN) seen.delete(seen.values().next().value)
    }
    const author = record(data.author)
    if (author.bot === true || textOf(author.bot) === 'true') return false
    const c2cUser = type === 'C2C_MESSAGE_CREATE'
      ? (textOf(author.user_openid) || textOf(author.openid))
      : ''
    if (c2cUser !== '') {
      
      
      try {
        observe({ who: scopeOfUser(c2cUser), label: textOf(author.username) })
      } catch (error) {
        log(`account-observe:${reasonOf(error)}`)
      }
    }
    const content = normalizeQQText(data.content)
    const expression = hasQQExpression(data)
    const groupTarget = type === 'GROUP_AT_MESSAGE_CREATE' || (type === 'GROUP_MESSAGE_CREATE' && config.replyAll)
    const group = groupTarget ? textOf(data.group_openid) : ''
    if (groupTarget && group === '') return false
    if (!groupTarget && type !== 'C2C_MESSAGE_CREATE') return false
    if (type === 'C2C_MESSAGE_CREATE' && c2cUser === '') return false
    
    
    if (groupTarget) {
      if (!config.allowedGroups.includes(group)) {
        log(`denied-group:${group}`)
        return false
      }
    } else if (!config.allowedUsers.includes(c2cUser) && !isOwnerLinked(scopeOfUser(c2cUser))) {
      log(`denied-user:${c2cUser}`)
      return false
    }
    
    const downloaded = await downloadQQMedia(data, { fetchImpl, timeoutMs: config.apiTimeoutMs })
    if (content === '' && downloaded.attempted === 0 && downloaded.media.length === 0 && !expression) return false
    const media = downloaded.media.map((item) => ({ ...item, ...(content === '' ? {} : { context: content }) }))
    const fallback = content !== ''
      ? ''
      : expression
        ? '（对方发来一个表情）'
        : downloaded.attempted > 0 && media.length === 0
          ? '（他发来了附件，但读取失败了，请如实告诉他）'
          : ''
    const text = content || fallback
    if (groupTarget) {
      return respond(`group:${group}`, scopeOfGroup(group), text, eventId, media)
    }
    return respond(`user:${c2cUser}`, scopeOfUser(c2cUser), text, eventId, media)
  }

  return {
    get configured() {
      return configured
    },
    get connected() {
      return socket !== null
    },
    get replySeq() {
      return replySeq
    },
    normalizeConfig,
    start() {
      if (stopped === false) return
      stopped = false
      if (!configured) {
        log('idle:missing-app-id-or-secret')
        return
      }
      void connect()
    },
    stop() {
      stopped = true
      heartbeatStop()
      reconnectStop()
      closeSocket()
      scheduleReconnect()
      reconnectStop()
    },
    send,
    handleEvent,
    accessToken,
  }
}


export default function qqBotPlugin(ctx, input) {
  const persona = record(input?.$persona)
  if (Object.keys(persona).length === 0) throw new Error('qq-bot:missing-persona')
  const config = normalizeConfig(input)
  let bot = null

  const ensure = (ingress) => {
    if (bot !== null) return bot
    bot = createQQBot({
      config, ingress, log: persona.log,
      observe: (account) => {
        if (typeof persona.accounts?.observe === 'function') persona.accounts.observe(account)
      },
      isOwnerLinked: (who) => typeof persona.accounts?.isOwnerLinked === 'function' && persona.accounts.isOwnerLinked(who),
    })
    bot.start()
    return bot
  }

  const disposeAction = persona.actions.register({
    name: 'qq.send',
    description: '向 QQ 群或单聊发一条文本；target 用 group:<group_openid> 或 user:<user_openid>。',
    parameters: { target: 'group:<id> 或 user:<id>', text: '要发送的文本' },
    run: async (args) => {
      const active = ensure(ctx.get?.('persona.ingress'))
      return active.send(args?.target, args?.text, {})
    },
  })

  const cleanup = () => {
    if (bot !== null) bot.stop()
    if (typeof disposeAction === 'function') disposeAction()
  }
  if (typeof ctx.effect === 'function') ctx.effect(() => cleanup, 'qq-bot')

  const boot = (inner) => {
    ensure(inner.get('persona.ingress'))
  }
  if (typeof ctx.inject === 'function') ctx.inject(['persona.ingress'], boot)
  else boot(ctx)
}
