
import { randomBytes, randomUUID } from 'node:crypto'
import { DEFAULT_CDN_BASE, downloadWechatMedia } from './media.mjs'

const DEFAULT_BASE_URL = 'https://ilinkai.weixin.qq.com'
const DEFAULT_CHANNEL_VERSION = '2.0.0'
const DEFAULT_MAX_CHARS = 4000
const CURSOR_KEY = 'cursor'
const CONTEXT_PREFIX = 'ctx:'
const SEEN_MAX = 200
const SESSION_EXPIRED = -14

const MAX_ALLOW = 200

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

function boolOf(value, fallback) {
  return typeof value === 'boolean' ? value : fallback
}

export function normalizeConfig(raw) {
  const source = record(raw)
  return {
    botToken: textOf(source.botToken),
    ilinkUserId: textOf(source.ilinkUserId),
    ilinkBotId: textOf(source.ilinkBotId),
    baseUrl: (textOf(source.baseUrl) || DEFAULT_BASE_URL).replace(/\/$/, ''),
    cdnBaseUrl: (textOf(source.cdnBaseUrl) || DEFAULT_CDN_BASE).replace(/\/$/, ''),
    channelVersion: textOf(source.channelVersion) || DEFAULT_CHANNEL_VERSION,
    apiTimeoutMs: intOf(source.apiTimeoutMs, 15000, 1000, 60000),
    pollTimeoutMs: intOf(source.pollTimeoutMs, 35000, 3000, 70000),
    typingTimeoutMs: intOf(source.typingTimeoutMs, 10000, 1000, 60000),
    typingRefreshMs: intOf(source.typingRefreshMs, 5000, 2000, 30000),
    pollRetryMs: intOf(source.pollRetryMs, 3000, 500, 30000),
    maxReplyChars: intOf(source.maxReplyChars, DEFAULT_MAX_CHARS, 100, 8000),
    typing: boolOf(source.typing, false),
    stripMarkdown: boolOf(source.stripMarkdown, true),
    
    allowedUsers: listOf(source.allowedUsers),
  }
}


export function scopeOfWeChat(userId) {
  return `wx:u.${textOf(userId)}`
}


export function parseTarget(raw) {
  if (typeof raw === 'object' && raw !== null) {
    const kind = textOf(raw.kind)
    const userId = textOf(raw.userId)
    if (kind === 'user' && userId !== '') return { userId }
    throw new Error('bad-target')
  }
  const text = textOf(raw)
  const match = /^user:(.+)$/.exec(text)
  if (match === null || match[1].trim() === '') throw new Error('bad-target')
  return { userId: match[1].trim() }
}

function messageParts(message) {
  const items = Array.isArray(message.item_list) ? message.item_list : []
  const parts = []
  const media = []
  let expression = false
  for (const item of items) {
    const text = textOf(record(item.text_item).text)
    if (text !== '') {
      parts.push(text)
      continue
    }
    const voice = textOf(record(item.voice_item).text)
    if (voice !== '') {
      parts.push(voice)
      continue
    }
    if (Object.keys(record(item.image_item)).length > 0 || Object.keys(record(item.file_item)).length > 0) {
      media.push(item)
      continue
    }
    
    
    if (
      Object.keys(record(item.sticker_item)).length > 0 ||
      Object.keys(record(item.emoji_item)).length > 0 ||
      Object.keys(record(item.face_item)).length > 0 ||
      (item.type !== undefined && ![1, 2, 3, 4, 5].includes(Number(item.type)))
    ) {
      expression = true
    }
  }
  return { text: parts.join('\n').trim(), media, expression }
}


export function stripMarkdown(text) {
  return text
    .replace(/```([\s\S]*?)```/g, (_all, code) => String(code).trim())
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~#]+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}


function stripPlatformMarkup(text) {
  return String(text ?? '')
    .replace(/<emoji:\d+>/g, '[表情]')
    .replace(/\[CQ:face[^\]]*\]/g, '[表情]')
    .replace(/\[QQ表情(?:[：:][^\]]*)?\]/g, '[表情]')
}

function uinHeader() {
  const number = randomBytes(4).readUInt32BE(0)
  return Buffer.from(String(number), 'utf8').toString('base64')
}

function wechatHeaders(token) {
  return {
    'content-type': 'application/json',
    authorization: `Bearer ${token}`,
    authorizationtype: 'ilink_bot_token',
    'x-wechat-uin': uinHeader(),
  }
}

function memoryStore() {
  const values = new Map()
  return {
    read: (key) => values.get(key),
    write: (key, value) => { values.set(key, value) },
    remove: (key) => { values.delete(key) },
    keys: () => [...values.keys()],
  }
}

async function jsonOf(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function reasonOf(error) {
  return error instanceof Error ? error.message : String(error)
}


export function createWeChatBot(options = {}) {
  const config = normalizeConfig(options.config)
  const ingress = options.ingress
  const log = typeof options.log === 'function' ? options.log : () => {}
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const data = options.data ?? { store: memoryStore() }
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
  const observe = typeof options.observe === 'function' ? options.observe : () => {}
  const isOwnerLinked = typeof options.isOwnerLinked === 'function' ? options.isOwnerLinked : () => false

  let stopped = true
  let active = null
  let cursor = ''
  let sessionError = false
  let replies = 0
  let typingTimer = null
  const seen = new Set()

  try {
    cursor = textOf(data.store.read(CURSOR_KEY))
  } catch {
    cursor = ''
  }

  function saveCursor(value) {
    cursor = textOf(value)
    if (cursor === '') return
    try {
      data.store.write(CURSOR_KEY, cursor)
    } catch (error) {
      log(`cursor-save:${reasonOf(error)}`)
    }
  }

  function contextOf(userId) {
    try {
      return textOf(data.store.read(`${CONTEXT_PREFIX}${userId}`))
    } catch {
      return ''
    }
  }

  function rememberContext(userId, token) {
    if (token === '') return
    try {
      data.store.write(`${CONTEXT_PREFIX}${userId}`, token)
    } catch (error) {
      log(`context-save:${reasonOf(error)}`)
    }
  }

  function requestOptions(signal) {
    return {
      method: 'POST',
      headers: wechatHeaders(config.botToken),
      signal,
    }
  }

  async function request(path, body, timeoutMs) {
    if (!configured()) throw new Error('wechat-not-configured')
    if (typeof fetchImpl !== 'function') throw new Error('fetch-unavailable')
    const controller = new AbortController()
    active = controller
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    if (typeof timer.unref === 'function') timer.unref()
    try {
      const response = await fetchImpl(`${config.baseUrl}${path}`, {
        ...requestOptions(controller.signal),
        body: JSON.stringify({ ...body, base_info: { channel_version: config.channelVersion } }),
      })
      if (response.ok !== true) throw new Error(`wechat-http:${response.status}`)
      return await jsonOf(response)
    } catch (error) {
      if (error?.name === 'AbortError') return null
      throw error
    } finally {
      clearTimeout(timer)
      if (active === controller) active = null
    }
  }

  function configured() {
    return config.botToken !== ''
  }

  async function pollOnce() {
    const data = await request('/ilink/bot/getupdates', { get_updates_buf: cursor }, config.pollTimeoutMs)
    if (data === null) return { ret: 0, msgs: [], get_updates_buf: cursor, timeout: true }
    const ret = Number(data.ret ?? 0)
    if (ret === SESSION_EXPIRED || Number(data.errcode) === SESSION_EXPIRED) {
      sessionError = true
      throw new Error('wechat-session-expired')
    }
    if (ret !== 0) throw new Error(`wechat-poll-failed:${data.errmsg ?? ret}`)
    if (typeof data.get_updates_buf === 'string' && data.get_updates_buf !== '') saveCursor(data.get_updates_buf)
    return { ...data, msgs: Array.isArray(data.msgs) ? data.msgs : [] }
  }

  async function sendTyping(userId, token, status) {
    if (!config.typing || config.ilinkUserId === '') return
    const configData = await request('/ilink/bot/getconfig', {
      ilink_user_id: config.ilinkUserId,
      context_token: token,
    }, config.typingTimeoutMs)
    const ticket = textOf(configData?.typing_ticket)
    if (ticket === '') return
    await request('/ilink/bot/sendtyping', {
      ilink_user_id: config.ilinkUserId,
      typing_ticket: ticket,
      status,
    }, config.typingTimeoutMs)
  }

  function typingStop() {
    if (typingTimer !== null) clearInterval(typingTimer)
    typingTimer = null
  }

  function typingKeepalive(userId, token) {
    typingStop()
    if (!config.typing) return
    typingTimer = setInterval(() => {
      void sendTyping(userId, token, 1).catch((error) => log(`typing-refresh:${reasonOf(error)}`))
    }, config.typingRefreshMs)
    if (typeof typingTimer.unref === 'function') typingTimer.unref()
  }

  async function sendText(userId, text, contextToken) {
    const user = textOf(userId)
    const content = textOf(stripPlatformMarkup(text))
    if (user === '' || content === '') throw new Error('bad-message')
    const token = textOf(contextToken) || contextOf(user)
    if (token === '') throw new Error('context-missing')
    const body = {
      msg: {
        from_user_id: '',
        to_user_id: user,
        client_id: randomUUID(),
        message_type: 2,
        message_state: 2,
        context_token: token,
        item_list: [{ type: 1, text_item: { text: content.slice(0, config.maxReplyChars) } }],
      },
    }
    const data = await request('/ilink/bot/sendmessage', body, config.apiTimeoutMs)
    if (data === null) throw new Error('wechat-timeout')
    if (data.ret !== undefined && Number(data.ret) !== 0) {
      throw new Error(`wechat-send-failed:${data.errmsg ?? data.ret}`)
    }
    replies += 1
    return { ok: true, id: textOf(data.message_id) }
  }

  async function handleMessage(message, slot) {
    
    if (Number(message?.message_type) === 2) return false
    const userId = textOf(message?.from_user_id)
    const token = textOf(message?.context_token)
    if (userId === '' || token === '') return false
    
    
    
    if (!config.allowedUsers.includes(userId) && !isOwnerLinked(scopeOfWeChat(userId))) {
      try {
        observe({ who: scopeOfWeChat(userId) })
      } catch (error) {
        log(`account-observe:${reasonOf(error)}`)
      }
      log(`denied-user:${userId}`)
      return false
    }
    try {
      observe({ who: scopeOfWeChat(userId) })
    } catch (error) {
      log(`account-observe:${reasonOf(error)}`)
    }
    const parts = messageParts(message)
    const mediaItems = parts.media.slice(0, 4)
    if (parts.text === '' && mediaItems.length === 0 && parts.expression !== true) return false
    const key = textOf(message.client_id) || String(message.message_id ?? '') || `${userId}:${message.create_time_ms ?? ''}:${parts.text}`
    if (seen.has(key)) return false
    seen.add(key)
    if (seen.size > SEEN_MAX) seen.delete(seen.values().next().value)
    rememberContext(userId, token)
    let typingStarted = false
    try {
      await sendTyping(userId, token, 1)
      typingStarted = config.typing
      if (typingStarted) typingKeepalive(userId, token)
    } catch (error) {
      log(`typing-start:${reasonOf(error)}`)
    }
    const media = []
    for (const item of mediaItems) {
      try {
        const one = await downloadWechatMedia(item, {
          fetchImpl,
          cdnBase: config.cdnBaseUrl,
          timeoutMs: config.apiTimeoutMs,
        })
        if (one !== undefined) media.push({ ...one, ...(parts.text === '' ? {} : { context: parts.text }) })
      } catch (error) {
        log(`media-failed:${reasonOf(error)}`)
      }
    }
    const fallback = parts.text !== ''
      ? ''
      : parts.expression === true
        ? '（对方发来一个表情）'
        : mediaItems.length > 0 && media.length === 0
          ? '（他发来了附件，但读取失败了，请如实告诉他）'
          : ''
    const text = parts.text || fallback
    
    
    let delivered = 0
    let sendChain = Promise.resolve()
    const sendLive = (text) => {
      const raw = textOf(text)
      if (raw === '') return
      const content = config.stripMarkdown ? stripMarkdown(raw) : raw
      if (content === '') return
      delivered += 1
      sendChain = sendChain.then(() => sendText(userId, content, token)).catch((error) => {
        log(`reply-failed:${reasonOf(error)}`)
      })
    }
    const feedInput = {
      scope: scopeOfWeChat(userId),
      text,
      mentions: true,
      
      admitted: true,
      onSegment: sendLive,
      ...(media.length === 0 ? {} : { media }),
    }
    let reply
    try {
      
      
      
      reply = await (slot === undefined ? ingress.feed(feedInput) : slot.feed(feedInput))
    } catch (error) {
      log(`ingress-failed:${reasonOf(error)}`)
      return false
    } finally {
      if (typingStarted) {
        typingStop()
        try {
          await sendTyping(userId, token, 2)
        } catch (error) {
          log(`typing-stop:${reasonOf(error)}`)
        }
      }
    }
    const segments = Array.isArray(reply?.segments) ? reply.segments : []
    
    if (delivered > 0) {
      await sendChain
      return true
    }
    if (reply?.skipped === true || segments.length === 0) return true
    for (const segment of segments) {
      const raw = textOf(segment)
      if (raw === '') continue
      const content = config.stripMarkdown ? stripMarkdown(raw) : raw
      if (content === '') continue
      try {
        await sendText(userId, content, token)
      } catch (error) {
        log(`reply-failed:${reasonOf(error)}`)
        return false
      }
    }
    return true
  }

  
  
  
  let feedTail = Promise.resolve()
  function reserveFeedSlot() {
    const prior = feedTail
    let unlock = () => {}
    const issued = new Promise((resolve) => { unlock = resolve })
    feedTail = issued
    let released = false
    const release = () => {
      if (released) return
      released = true
      unlock()
    }
    return {
      release,
      async feed(input) {
        await prior
        let turn
        try {
          turn = ingress.feed(input)
        } catch (error) {
          release()
          throw error
        }
        
        release()
        return await turn
      },
    }
  }

  async function pollLoop() {
    while (!stopped && !sessionError) {
      try {
        const updates = await pollOnce()
        for (const message of updates.msgs ?? []) {
          if (stopped) return
          const slot = reserveFeedSlot()
          void handleMessage(message, slot)
            .catch((error) => log(`handle-failed:${reasonOf(error)}`))
            .finally(() => slot.release())
        }
      } catch (error) {
        if (stopped) return
        if (reasonOf(error) === 'wechat-session-expired') {
          log('session-expired: scan a new QR code and update botToken')
          stopped = true
          return
        }
        log(`poll-failed:${reasonOf(error)}`)
        await sleep(config.pollRetryMs)
      }
    }
  }

  return {
    get configured() {
      return configured()
    },
    get cursor() {
      return cursor
    },
    get replies() {
      return replies
    },
    get sessionError() {
      return sessionError
    },
    start() {
      if (!stopped) return
      stopped = false
      sessionError = false
      if (!configured()) {
        log('idle:missing-bot-token')
        return
      }
      void pollLoop()
    },
    stop() {
      stopped = true
      typingStop()
      if (active !== null) active.abort()
      active = null
    },
    pollOnce,
    handleMessage,
    sendText,
  }
}


export default function wechatBotPlugin(ctx, input) {
  const persona = record(input?.$persona)
  if (Object.keys(persona).length === 0) throw new Error('wechat-bot:missing-persona')
  const config = normalizeConfig(input)
  let bot = null

  const ensure = (ingress) => {
    if (bot !== null) return bot
    bot = createWeChatBot({
      config, ingress, data: persona.data, log: persona.log,
      observe: (account) => {
        if (typeof persona.accounts?.observe === 'function') persona.accounts.observe(account)
      },
      isOwnerLinked: (who) => typeof persona.accounts?.isOwnerLinked === 'function' && persona.accounts.isOwnerLinked(who),
    })
    bot.start()
    return bot
  }

  const disposeAction = persona.actions.register({
    name: 'wechat.send',
    description: '向微信 ClawBot 会话发一条文本；target 用 user:<from_user_id>，需已有该用户的 context_token。',
    parameters: { target: 'user:<from_user_id>', text: '要发送的文本' },
    run: async (args) => {
      const ingress = typeof ctx.get === 'function' ? ctx.get('persona.ingress') : undefined
      if (ingress === undefined || ingress === null) throw new Error('wechat-ingress-unavailable')
      const active = ensure(ingress)
      const target = parseTarget(args?.userId ?? args?.target)
      return active.sendText(target.userId, args?.text)
    },
  })

  const cleanup = () => {
    if (bot !== null) bot.stop()
    if (typeof disposeAction === 'function') disposeAction()
  }
  if (typeof ctx.effect === 'function') ctx.effect(() => cleanup, 'wechat-bot')

  const boot = (inner) => {
    ensure(inner.get('persona.ingress'))
  }
  
  
  const lazyIngress = {
    feed: (event) => {
      const live = typeof ctx.get === 'function' ? ctx.get('persona.ingress') : undefined
      if (live === undefined || live === null) throw new Error('wechat-ingress-unavailable')
      return live.feed(event)
    },
  }
  ensure(lazyIngress)
  if (typeof ctx.inject === 'function') ctx.inject(['persona.ingress'], boot)
  else boot(ctx)
}
