
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildAnchors } from './object-index-anchors.mjs'
import { sourceFingerprint } from './object-index-source.mjs'
import { mergeTables } from './object_tables.mjs'

const args = parseArgs(process.argv.slice(2))

function main() {
  if (args.help === true) {
    console.log(`build-object-index
  --source <persona.db>   源库，只读
  --out <object_index.db> 派生库；不存在则新建
  --full                  全量重建（默认；为兼容保留）
  --check                 只校验已有派生库
  --status <json>         构建状态文件（运行态自动重建用）
  --concepts <json>       可选概念词典：[{term,object_id,source,confidence,evidence}]`)
    return
  }

  const out = resolve(String(args.out ?? ''))
  if (out === '') throw new Error('missing --out')

  if (args.check === true) {
    const result = checkIndex(out)
    console.log(JSON.stringify(result, null, 2))
    process.exitCode = result.ok ? 0 : 1
    return
  }

  const source = resolve(String(args.source ?? ''))
  if (source === '') throw new Error('missing --source')
  if (source === out) throw new Error('source and out must differ')
  const status = args.status === undefined ? undefined : resolve(String(args.status))
  const concepts = args.concepts === undefined
    ? join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'object-concepts.json')
    : args.concepts

  const built = buildIndex({ source, out, status, concepts })
  console.log(JSON.stringify(built, null, 2))
}

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (!token.startsWith('--')) continue
    const key = token.slice(2)
    const next = argv[i + 1]
    if (next !== undefined && !next.startsWith('--')) {
      out[key] = next
      i += 1
    } else {
      out[key] = true
    }
  }
  return out
}

function buildIndex({ source, out, status, concepts }) {
  const started = Date.now()
  if (!existsSync(source)) throw new Error(`source not found: ${source}`)
  const tmp = `${out}.tmp-${process.pid}-${Math.random().toString(16).slice(2, 8)}`
  if (existsSync(tmp)) rmSync(tmp, { force: true })
  writeStatus(status, { state: 'building', pid: process.pid, startedAt: new Date().toISOString(), source, out })

  let src
  let dst
  try {
    src = new DatabaseSync(source)
    src.exec('PRAGMA query_only = ON')
    dst = new DatabaseSync(tmp)
    dst.exec('PRAGMA journal_mode = DELETE')
    dst.exec(DDL)
    
    
    dst.exec('BEGIN')

    const objects = new Map()
    const members = []
    const aliases = []

    const addObject = (id, type, canonical, confidence, at, contentDate, sourceId, residualOf = '') => {
      objects.set(id, {
        id,
        type,
        canonical: String(canonical ?? '').trim().slice(0, 120),
        confidence: Number(confidence) || 0.7,
        at: String(at ?? ''),
        content_date: String(contentDate ?? ''),
        source_id: String(sourceId ?? ''),
        residual_of: String(residualOf ?? ''),
      })
    }
    const addMember = (objectId, recordId, role, text, at) => {
      const body = String(text ?? '')
      if (body.trim() === '') return
      members.push({ object_id: objectId, record_id: String(recordId ?? ''), role, at: String(at ?? ''), text: body.slice(0, 8000) })
    }
    const addAliases = (objectId, canonical, sourceTag, baseConf = 0.9, maxLen = 24) => {
      const c = String(canonical ?? '').trim()
      if (c === '') return
      const seen = new Set()
      for (const [n, factor] of [[Math.min(c.length, maxLen), 1], [12, 0.9], [8, 0.8], [6, 0.65], [4, 0.5], [2, 0.4]]) {
        if (n < 2 || c.length < n) continue
        const alias = c.slice(0, n)
        if (seen.has(alias)) continue
        seen.add(alias)
        aliases.push({ alias, object_id: objectId, source: sourceTag, confidence: round(baseConf * factor) })
      }
    }

    
    let learnCount = 0
    for (const row of src.prepare("select id,kind,at,body from records where kind='learn'").all()) {
      const d = body(row)
      const title = String(d.title ?? d.text ?? '').trim()
      if (title === '') continue
      const oid = `obj:learn:${row.id}`
      const at = String(row.at ?? '')
      addObject(oid, 'learn', title, 0.7, at, at.slice(0, 10), row.id)
      addMember(oid, row.id, 'full', textOf(row), at)
      addAliases(oid, title, 'learn', 0.7)
      learnCount += 1
    }

    
    let diaryDayCount = 0
    const diaryIds = []
    const dayIds = []
    for (const row of src.prepare("select id,kind,at,body from records where kind in ('diary','day')").all()) {
      const d = body(row)
      const title = String(d.title ?? d.headline ?? row.id ?? '')
      const date = String(d.date ?? '').trim()
      const oid = `obj:${row.kind}:${row.id}`
      addObject(oid, row.kind, title, 0.8, row.at ?? '', date || String(row.at ?? '').slice(0, 10), row.id)
      addMember(oid, row.id, 'full', textOf(row), row.at ?? '')
      addAliases(oid, title, row.kind, 0.8)
      if (date !== '') {
        dst.prepare('insert or replace into content_dates values (?,?,?)').run(row.id, date, 'body.date')
      }
      ;(row.kind === 'diary' ? diaryIds : dayIds).push(oid)
      diaryDayCount += 1
    }

    addObject('obj:type:diary', 'diary', '日记', 0.95, '', '', '')
    for (const row of src.prepare("select id,kind,at,body from records where kind in ('diary','day')").all()) {
      addMember('obj:type:diary', row.id, row.kind, textOf(row), row.at ?? '')
      dst.prepare('insert or replace into object_edges values (?,?,?,?)').run(
        'obj:type:diary', `obj:${row.kind}:${row.id}`, 'type_member', 1,
      )
    }
    for (const alias of ['日记', '日志', '日段']) {
      aliases.push({ alias, object_id: 'obj:type:diary', source: 'type', confidence: 0.95 })
    }

    
    const artifacts = []
    for (const row of src.prepare('select artifact_id,type,first_at,text from artifacts').all()) {
      const text = String(row.text ?? '')
      const fam = row.type === 'prompt' || ['提示词', '18岁', '十八岁', '三段', '第三条'].some((k) => text.slice(0, 400).includes(k))
      artifacts.push({ id: String(row.artifact_id), type: String(row.type ?? ''), at: String(row.first_at ?? ''), text, fam })
    }

    const parent = new Map(artifacts.map((a) => [a.id, a.id]))
    const find = (x) => {
      let cur = x
      while (parent.get(cur) !== cur) {
        parent.set(cur, parent.get(parent.get(cur)))
        cur = parent.get(cur)
      }
      return cur
    }
    const union = (a, b) => {
      const ra = find(a)
      const rb = find(b)
      if (ra !== rb) parent.set(rb, ra)
    }
    for (let i = 0; i < artifacts.length; i += 1) {
      for (let j = i + 1; j < artifacts.length; j += 1) {
        const a = artifacts[i]
        const b = artifacts[j]
        const jac = jaccard(a.text, b.text)
        const sameDay = a.at.slice(0, 10) === b.at.slice(0, 10)
        const diff = Math.abs(timestamp(a.at) - timestamp(b.at)) / 1000
        if (jac >= 0.55) union(a.id, b.id)
        else if (a.fam && b.fam && sameDay && diff <= 7200) union(a.id, b.id)
      }
    }

    const groups = new Map()
    for (const a of artifacts) {
      const root = find(a.id)
      if (!groups.has(root)) groups.set(root, [])
      groups.get(root).push(a)
    }

    let lineageCount = 0
    const grouped = new Set()
    for (const group of groups.values()) {
      if (group.length < 2 || !group.some((a) => a.fam)) continue
      group.sort((a, b) => String(a.at).localeCompare(String(b.at)))
      const anchor = [...group].sort((a, b) => {
        const aScore = a.text.includes('三段齐了') || a.text.includes('齐了') ? 1 : 0
        const bScore = b.text.includes('三段齐了') || b.text.includes('齐了') ? 1 : 0
        return bScore - aScore || String(b.at).localeCompare(String(a.at))
      })[0]
      const lid = `obj:prompt:lineage:${anchor.id}`
      addObject(lid, 'prompt', '三套提示词', 0.95, anchor.at, anchor.at.slice(0, 10), anchor.id)
      addAliases(lid, '三套提示词', 'lineage', 0.95)
      for (const a of group) {
        const selected = a.id === anchor.id || a.type === 'prompt' || a.text.includes('提示词') || jaccard(a.text, anchor.text) >= 0.35
        const role = a.id === anchor.id ? 'anchor' : selected ? 'selected' : 'residual'
        addMember(lid, a.id, role, a.text, a.at)
        const aid = `obj:artifact:${a.id}`
        addObject(aid, 'prompt', (a.text.trim().split('\n')[0] || a.id).slice(0, 60), 0.8, a.at, a.at.slice(0, 10), a.id, lid)
        addMember(aid, a.id, 'full', a.text, a.at)
        addAliases(lid, (a.text.trim().split('\n')[0] || a.id), 'lineage_member', selected ? 0.9 : 0.5, 24)
        dst.prepare('insert or replace into object_edges values (?,?,?,?)').run(lid, aid, 'version', selected ? 0.9 : 0.5)
      }
      for (const alias of ['提示词', '18岁', '十八岁', '三段', '第三条']) {
        aliases.push({ alias, object_id: lid, source: 'curated', confidence: 0.95 })
      }
      for (const a of group) grouped.add(a.id)
      lineageCount += 1
    }

    for (const a of artifacts) {
      if (grouped.has(a.id)) continue
      const oid = `obj:artifact:${a.id}`
      const first = (a.text.trim().split('\n')[0] || a.id).slice(0, 60)
      addObject(oid, 'artifact', first, 0.8, a.at, a.at.slice(0, 10), a.id)
      addMember(oid, a.id, 'full', a.text, a.at)
      addAliases(oid, first, 'artifact', 0.8)
    }

    
    const person = src.prepare('select name,role from persons limit 1').get()
    if (person) {
      addObject('obj:person:owner', 'person', String(person.name ?? ''), 0.9, '', '', 'person:owner')
      addMember('obj:person:owner', 'person:owner', 'card', `名字：${person.name ?? ''}\n角色：${person.role ?? ''}`, '')
      for (const t of src.prepare("select text from terms where superseded_by is null or superseded_by=''").all()) {
        aliases.push({ alias: String(t.text ?? ''), object_id: 'obj:person:owner', source: 'term', confidence: 0.8 })
      }
      for (const a of [person.name, person.role]) {
        if (String(a ?? '').trim() !== '') aliases.push({ alias: String(a), object_id: 'obj:person:owner', source: 'person', confidence: 0.9 })
      }
    }

    
    const names = []
    const nameRows = []
    for (const row of src.prepare("select id,at,body from records where body like '%名字定下%' or body like '%小名%' order by at asc").all()) {
      const text = textOf(row)
      let matched = false
      for (const m of text.matchAll(/名字定下([\u4e00-\u9fa5]{2,4})/gu)) { names.push(m[1]); matched = true }
      for (const m of text.matchAll(/小名([\u4e00-\u9fa5]{2,4})/gu)) { names.push(m[1]); matched = true }
      if (matched) nameRows.push(row)
    }
    const uniqueNames = [...new Set(names)].filter((n) => n.includes('容') || n.includes('余'))
    const nameOrigin = [...nameRows].reverse().find((row) => uniqueNames.some((n) => textOf(row).includes(n))) ?? nameRows[nameRows.length - 1]
    if (uniqueNames.length > 0) {
      addObject('obj:self:name', 'name', uniqueNames[0], 0.95, '', '', 'self:name')
      addMember('obj:self:name', 'self:name', 'card', `名字：${uniqueNames.join('、')}`, '')
      if (nameOrigin !== undefined) {
        addMember('obj:self:name', nameOrigin.id, 'origin', textOf(nameOrigin), nameOrigin.at ?? '')
      }
      for (const n of [...uniqueNames, '余从容', '容容', '小容容', '有容', '我的名字', '名字']) {
        aliases.push({ alias: n, object_id: 'obj:self:name', source: 'mined', confidence: n === '名字' ? 0.98 : 0.9 })
      }
    }

    
    const mem = src.prepare("select artifact_id,text,first_at from artifacts where text like '%忘掉可能不是故障%' limit 1").get()
    if (mem) {
      addObject('obj:meta:memory', 'meta', '记忆与检索', 0.9, mem.first_at ?? '', '', mem.artifact_id)
      addMember('obj:meta:memory', mem.artifact_id, 'note', mem.text ?? '', mem.first_at ?? '')
      for (const a of ['记忆', '检索']) aliases.push({ alias: a, object_id: 'obj:meta:memory', source: 'curated', confidence: 0.9 })
    }
    const plug = src.prepare("select id,at,body from records where body like '%凌晨三点半的插件%' limit 1").get()
    if (plug) {
      addObject('obj:meta:plugin', 'meta', '插件', 0.9, plug.at ?? '', '', plug.id)
      addMember('obj:meta:plugin', plug.id, 'day', textOf(plug), plug.at ?? '')
      aliases.push({ alias: '插件', object_id: 'obj:meta:plugin', source: 'curated', confidence: 0.9 })
    }
    const growth = src.prepare("select id,at,body from records where kind='growth_snapshot' order by at desc limit 1").get()
    if (growth) {
      const d = body(growth)
      const text = `成长快照\n${Array.isArray(d.entries) ? d.entries.filter((e) => e && typeof e.text === 'string').map((e) => e.text).join('\n') : ''}`
      addObject('obj:meta:growth', 'meta', '成长快照', 0.9, growth.at ?? '', '', growth.id)
      addMember('obj:meta:growth', growth.id, 'snapshot', text, growth.at ?? '')
      aliases.push({ alias: '成长快照', object_id: 'obj:meta:growth', source: 'curated', confidence: 0.9 })
    }

    
    const insObject = dst.prepare('insert or replace into objects values (?,?,?,?,?,?,?,?)')
    for (const o of objects.values()) {
      insObject.run(o.id, o.type, o.canonical, o.confidence, o.at, o.content_date, o.source_id, o.residual_of)
    }
    const insMember = dst.prepare('insert or replace into members values (?,?,?,?,?)')
    for (const m of members) insMember.run(m.object_id, m.record_id, m.role, m.at, m.text)
    const insAlias = dst.prepare('insert or replace into aliases values (?,?,?,?)')
    for (const a of aliases) {
      if (a.alias.trim() === '') continue
      insAlias.run(a.alias, a.object_id, a.source, a.confidence)
    }

    
    const anchors = buildAnchors(dst, members, objects)
    const anchorCount = anchors.anchors
    const symbolCount = anchors.symbols

    
    let chunkCount = 0
    const insChunk = dst.prepare('insert or replace into object_chunks values (?,?,?,?,?,?)')
    for (const m of members) {
      if (m.text.trim() === '') continue
      let ord = 0
      let buf = ''
      const parts = m.text.split(/(?<=[。！？])/u)
      for (const part of parts) {
        const p = part.trim()
        if (p === '') continue
        const segs = p.length <= 240 ? [p] : Array.from({ length: Math.ceil(p.length / 240) }, (_, i) => p.slice(i * 240, (i + 1) * 240))
        for (const seg of segs) {
          if (buf.length + seg.length <= 240) {
            buf += seg
          } else {
            if (buf !== '') {
              insChunk.run(chunkId(m.object_id, m.record_id, ord), m.object_id, m.record_id, ord, buf, buf.length)
              ord += 1
              chunkCount += 1
            }
            buf = seg
          }
        }
      }
      if (buf !== '') {
        insChunk.run(chunkId(m.object_id, m.record_id, ord), m.object_id, m.record_id, ord, buf, buf.length)
        chunkCount += 1
      }
    }

    
    const byDate = new Map()
    for (const row of dst.prepare("select id,type,content_date from objects where type in ('diary','day') and content_date != ''").all()) {
      if (!byDate.has(row.content_date)) byDate.set(row.content_date, { diary: [], day: [] })
      byDate.get(row.content_date)[row.type].push(row.id)
    }
    for (const group of byDate.values()) {
      for (const d of group.diary) {
        for (const day of group.day) {
          dst.prepare('insert or replace into object_edges values (?,?,?,?)').run(d, day, 'same_date', 0.5)
          dst.prepare('insert or replace into object_edges values (?,?,?,?)').run(day, d, 'same_date', 0.5)
        }
      }
    }

    
    let conceptCount = 0
    if (concepts !== undefined && existsSync(String(concepts))) {
      const list = JSON.parse(readFileSync(String(concepts), 'utf8'))
      const ins = dst.prepare('insert or replace into concept_terms values (?,?,?,?,?)')
      for (const c of Array.isArray(list) ? list : []) {
        if (typeof c?.term !== 'string' || typeof c?.object_id !== 'string') continue
        if (!objects.has(c.object_id)) continue
        ins.run(c.term, c.object_id, String(c.source ?? ''), Number(c.confidence) || 0.9, String(c.evidence ?? ''))
        conceptCount += 1
      }
    }

    
    const counts = {
      objects: count(dst, 'objects'),
      members: count(dst, 'members'),
      aliases: count(dst, 'aliases'),
      content_dates: count(dst, 'content_dates'),
      anchors: count(dst, 'anchors'),
      object_chunks: count(dst, 'object_chunks'),
      object_edges: count(dst, 'object_edges'),
      concept_terms: count(dst, 'concept_terms'),
      learn: learnCount,
      diary_day: diaryDayCount,
      lineages: lineageCount,
      anchors_sentence: anchorCount,
      anchors_symbol: symbolCount,
    }
    const insMeta = dst.prepare('insert or replace into retrieval_meta values (?,?)')
    for (const [k, v] of Object.entries(counts)) insMeta.run(k, String(v))
    insMeta.run('source', source)
    insMeta.run('schema_version', 'structured-v1')
    insMeta.run('built_at', new Date().toISOString())
    insMeta.run('source_mtime', String(statSync(source).mtimeMs))
    insMeta.run('source_fingerprint', sourceFingerprint(src))
    dst.exec('COMMIT')
    dst.close()
    src.close()

    
    const integrity = checkIndex(tmp)
    if (!integrity.ok) throw new Error(`index check failed: ${JSON.stringify(integrity)}`)
    
    if (existsSync(out)) mergeTables(tmp, out)
    else renameSync(tmp, out)
    const result = {
      out,
      bytes: statSync(out).size,
      ms: Date.now() - started,
      counts,
      integrity: integrity.integrity,
      orphans: integrity.orphans,
    }
    writeStatus(status, { state: 'ready', ...result, builtAt: new Date().toISOString() })
    return result
  } catch (error) {
    try { dst?.exec('ROLLBACK') } catch {  }
    try { dst?.close() } catch {  }
    try { src?.close() } catch {  }
    writeStatus(status, { state: 'failed', pid: process.pid, at: new Date().toISOString(), error: String(error?.message ?? error) })
    throw error
  } finally {
    
    
    removeTempDb(tmp)
  }
}


function removeTempDb(path) {
  const pause = new Int32Array(new SharedArrayBuffer(4))
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      rmSync(path, { force: true })
      return
    } catch {
      Atomics.wait(pause, 0, 0, 50)
    }
  }
  console.error(`warn 构建临时库删不掉，留在 ${path}`)
}
function checkIndex(path) {
  const db = new DatabaseSync(path)
  try {
    const integrity = String(db.prepare('pragma integrity_check').get()?.integrity_check ?? 'unknown')
    const orphans = {
      members: Number(db.prepare('select count(*) c from members m left join objects o on o.id=m.object_id where o.id is null').get()?.c ?? -1),
      aliases: Number(db.prepare('select count(*) c from aliases a left join objects o on o.id=a.object_id where o.id is null').get()?.c ?? -1),
      anchors: Number(db.prepare('select count(*) c from anchors a left join objects o on o.id=a.object_id where o.id is null').get()?.c ?? -1),
      chunks: Number(db.prepare('select count(*) c from object_chunks x left join objects o on o.id=x.object_id where o.id is null').get()?.c ?? -1),
    }
    const counts = Object.fromEntries(['objects', 'members', 'aliases', 'content_dates', 'anchors', 'object_chunks', 'object_edges', 'concept_terms']
      .map((t) => [t, count(db, t)]))
    const ok = integrity === 'ok' && Object.values(orphans).every((n) => n === 0) && counts.objects > 0
    return { ok, path, integrity, orphans, counts }
  } finally {
    db.close()
  }
}

const DDL = `
create table objects(
  id text primary key,
  type text not null,
  canonical text,
  confidence real default 0.7,
  at text default '',
  content_date text default '',
  source_id text default '',
  residual_of text default ''
);
create table members(
  object_id text not null,
  record_id text not null,
  role text not null,
  at text default '',
  text text default '',
  primary key(object_id, record_id, role)
);
create table aliases(
  alias text not null,
  object_id text not null,
  source text default '',
  confidence real default 0.7,
  primary key(alias, object_id)
);
create table content_dates(
  record_id text primary key,
  content_date text,
  source text
);
create table anchors(
  anchor text not null,
  object_id text not null,
  kind text not null,
  anchor_len integer,
  unique_flag integer default 1,
  primary key(anchor, object_id)
);
create table object_chunks(
  chunk_id text primary key,
  object_id text not null,
  record_id text not null,
  ord integer not null,
  text text not null,
  char_count integer not null
);
create table object_edges(
  src_object_id text not null,
  dst_object_id text not null,
  edge_type text not null,
  weight real default 1.0,
  primary key(src_object_id, dst_object_id, edge_type)
);
create table concept_terms(
  term text primary key,
  object_id text not null,
  source text default '',
  confidence real default 0.9,
  evidence text default ''
);
create table retrieval_meta(
  key text primary key,
  value text
);
create index objects_type on objects(type);
create index objects_source on objects(source_id);
create index members_record on members(record_id);
create index aliases_alias on aliases(alias);
create index aliases_object on aliases(object_id);
create index content_dates_date on content_dates(content_date);
create index anchors_anchor on anchors(anchor);
create index anchors_object on anchors(object_id);
create index object_chunks_object on object_chunks(object_id);
create index object_edges_src on object_edges(src_object_id);
create index object_edges_dst on object_edges(dst_object_id);
create index concept_terms_object on concept_terms(object_id);
`

function body(row) {
  try {
    const parsed = JSON.parse(String(row.body ?? '{}'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function textOf(row) {
  const d = body(row)
  const parts = []
  for (const k of ['title', 'headline', 'text', 'summary', 'content']) {
    const v = d[k]
    if (typeof v === 'string' && v.trim() !== '') parts.push(v)
  }
  if (Array.isArray(d.entries)) {
    for (const e of d.entries) if (e && typeof e.text === 'string') parts.push(e.text)
  }
  return parts.join('\n') || String(row.body ?? '')
}

function grams(text) {
  const t = [...String(text ?? '')].filter((ch) => ch.trim() !== '').join('')
  const out = new Set()
  for (let i = 0; i + 1 < t.length; i += 1) out.add(t.slice(i, i + 2))
  return out
}

function jaccard(a, b) {
  const ga = grams(a)
  const gb = grams(b)
  if (ga.size === 0 || gb.size === 0) return 0
  let inter = 0
  for (const x of ga) if (gb.has(x)) inter += 1
  return inter / (ga.size + gb.size - inter)
}

function timestamp(value) {
  const t = Date.parse(String(value ?? '').replace(' ', 'T'))
  return Number.isNaN(t) ? 0 : t
}

function sha1(text) {
  return createHash('sha1').update(String(text)).digest('hex')
}

function chunkId(objectId, recordId, ord) {
  return `oc:${sha1(`${objectId}|${recordId}|${ord}`).slice(0, 16)}`
}

function writeStatus(path, value) {
  if (path === undefined) return
  const tmp = `${path}.tmp-${process.pid}`
  try {
    writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    renameSync(tmp, path)
  } catch {
    try { rmSync(tmp, { force: true }) } catch {  }
  }
}

function round(value) {
  return Math.round(Number(value) * 1000) / 1000
}

function count(db, table) {
  try {
    return Number(db.prepare(`select count(*) c from ${table}`).get()?.c ?? 0)
  } catch {
    return 0
  }
}

main()
