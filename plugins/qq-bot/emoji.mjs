
const FACE_NAMES = {
  4: '得意',
  5: '流泪',
  9: '大哭',
  10: '尴尬',
  12: '调皮',
  14: '微笑',
  16: '酷',
  20: '偷笑',
  21: '可爱',
  23: '白眼',
  25: '困',
  26: '惊恐',
  27: '流汗',
  28: '憨笑',
  29: '悠闲',
  30: '奋斗',
  32: '疑问',
  33: '嘘',
  201: '点赞',
  214: '啵啵',
  240: '喷脸',
  243: '甩头',
  246: '加油抱抱',
  264: '捂脸',
  270: 'emm',
  272: '呵呵哒',
  281: '无眼笑',
  284: '面无表情',
  293: '摸锦鲤',
  294: '期待',
  307: '喵喵',
  319: '比心'
}


export function normalizeQQText(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  return text.replace(/<emoji:(\d+)>/g, (_match, id) => {
    const name = FACE_NAMES[Number(id)]
    return name === undefined ? '[QQ表情]' : `[QQ表情：${name}]`
  })
}


export function hasQQExpression(data) {
  const source = typeof data === 'object' && data !== null ? data : {}
  for (const field of ['sticker', 'emoji', 'face', 'expression', 'sticker_item', 'emoji_item', 'face_item']) {
    const value = source[field]
    if (value !== undefined && value !== null && value !== '' && value !== false) return true
  }
  const attachments = Array.isArray(source.attachments) ? source.attachments : []
  return attachments.some((item) => {
    const kind = typeof item?.content_type === 'string' ? item.content_type : ''
    return /sticker|emoji|face/i.test(kind)
  })
}


export function stripQQMarkup(value) {
  return String(value ?? '')
    .replace(/<emoji:\d+>/g, '[表情]')
    .replace(/\[CQ:face[^\]]*\]/g, '[表情]')
    .replace(/\[QQ表情(?:[：:][^\]]*)?\]/g, '[表情]')
    .trim()
}
