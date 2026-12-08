
import { createHash } from 'node:crypto'

export function buildAnchors(dst, members, objects) {
  const leafIds = new Set([...objects.values()].filter((object) => isLeaf(object.id)).map((object) => object.id))
  const memberTexts = new Map()
  for (const member of members) {
    if (!leafIds.has(member.object_id)) continue
    if (!memberTexts.has(member.object_id)) memberTexts.set(member.object_id, [])
    memberTexts.get(member.object_id).push(member.text)
  }

  const sentencesByObject = new Map()
  const allSentences = new Set()
  for (const [objectId, texts] of memberTexts) {
    const sentences = [...new Set(texts.flatMap(sentencesOf))]
    sentencesByObject.set(objectId, sentences)
    for (const sentence of sentences) allSentences.add(sentence)
  }

  const patterns = [...allSentences]
  const owners = matchOwners([...memberTexts.values()].map((texts) => texts.join('\n')), patterns)

  const insert = dst.prepare('insert or ignore into anchors values (?,?,?,?,?)')
  let sentenceCount = 0
  let symbolCount = 0
  for (const objectId of [...leafIds].sort()) {
    const unique = (sentencesByObject.get(objectId) ?? []).filter((sentence) => owners.get(sentence)?.size === 1)
    if (unique.length > 0) {
      for (const sentence of unique) {
        insert.run(sentence, objectId, 'sentence', sentence.length, 1)
        sentenceCount += 1
      }
      continue
    }
    let anchor = `⟦${sha1(objectId).slice(0, 6).toUpperCase()}⟧`
    while (dst.prepare('select 1 from anchors where anchor=?').get(anchor) !== undefined) {
      anchor = `⟦${sha1(objectId + anchor).slice(0, 8).toUpperCase()}⟧`
    }
    insert.run(anchor, objectId, 'symbol', anchor.length, 1)
    symbolCount += 1
  }
  return { anchors: sentenceCount, symbols: symbolCount }
}


function matchOwners(texts, patterns) {
  const nodes = [{ next: new Map(), fail: 0, out: [] }]
  for (let index = 0; index < patterns.length; index += 1) {
    let node = 0
    for (const char of patterns[index].toLowerCase()) {
      let next = nodes[node].next.get(char)
      if (next === undefined) {
        next = nodes.length
        nodes.push({ next: new Map(), fail: 0, out: [] })
        nodes[node].next.set(char, next)
      }
      node = next
    }
    nodes[node].out.push(index)
  }

  const queue = []
  for (const next of nodes[0].next.values()) queue.push(next)
  for (let head = 0; head < queue.length; head += 1) {
    const node = queue[head]
    for (const [char, next] of nodes[node].next) {
      let fail = nodes[node].fail
      while (fail !== 0 && !nodes[fail].next.has(char)) fail = nodes[fail].fail
      nodes[next].fail = nodes[fail].next.get(char) ?? 0
      
      queue.push(next)
    }
  }

  const owners = patterns.map(() => new Set())
  for (let objectIndex = 0; objectIndex < texts.length; objectIndex += 1) {
    let node = 0
    for (const char of texts[objectIndex].toLowerCase()) {
      while (node !== 0 && !nodes[node].next.has(char)) node = nodes[node].fail
      node = nodes[node].next.get(char) ?? 0
      for (let cursor = node; cursor !== 0; cursor = nodes[cursor].fail) {
        for (const patternIndex of nodes[cursor].out) {
          const owner = owners[patternIndex]
          if (owner.size < 2) owner.add(objectIndex)
        }
      }
    }
  }
  return new Map(patterns.map((sentence, index) => [sentence, owners[index]]))
}

function sentencesOf(text) {
  const out = []
  for (const raw of String(text ?? '').split(/[。！？\n]+/u)) {
    const sentence = cleanSentence(raw)
    if (sentence.length >= 8 && sentence.length <= 60 && (sentence.match(/[\u4e00-\u9fa5]/gu) ?? []).length >= 4) out.push(sentence)
  }
  return [...new Set(out)]
}

function cleanSentence(text) {
  return String(text ?? '')
    .replace(/```[\s\S]*?```/gu, '')
    .replace(/[#*_>`\[\]（）()]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim()
}

function sha1(text) {
  return createHash('sha1').update(String(text)).digest('hex')
}

function isLeaf(objectId) {
  return objectId !== 'obj:type:diary' && !objectId.startsWith('obj:day:') && !objectId.startsWith('obj:prompt:lineage:')
}
