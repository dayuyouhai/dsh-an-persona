
(function (global) {
  'use strict'

  var API = '/api/dsh-an-persona'
  var REFRESH_MS = 3000
  
  
  
  var DATA_REFRESH_MS = 5000

  var state = {
    tab: 'stars',
    persona: null,
    memory: null,
    context: null,
    owner: null,
    people: null,
    aliases: null,
    observed: null,
    backup: null,
    plugins: null,
    files: null,
    learn: null,
    trace: null,
    debug: null,
    doctor: null,
    config: null,
    update: null,
    updateNotes: null,
    vision: null, model: null,
    
    
    modelAssets: null,
    
    vectorSources: null,
    apiSources: null,
    dshModels: null,
    dataDir: null,
    dataDirProbe: null,
    factAudit: null,
    calibration: null,
    notices: {},
    ui: {
      aboutScroll: false,
      profileDraft: null,
      profileDirty: false,
      profileNote: '',
      profileCatalog: null,
      profileCatalogLoading: false,
      
      profilePicker: '',
      ownerDraft: null,
      ownerDirty: false,
      backupPick: '',
      backupScope: 'all',
      restoreArm: false,
      
      backupRemove: '',
      
      personaRollbackVersion: null,
      growthRemoveText: null,
      observationRejectText: null,
      growthRollbackVersion: null,
      
      ticRemoveText: null,
      ticRollbackVersion: null,
      
      timelinePage: 0,
      growthPage: 0,
      observationPage: 0,
      growthSnapPage: 0,
      
      
      
      recentPage: 0,
      mindPage: 0,
      todoPage: 0,
      todoClosedPage: 0,
      dayPage: 0,
      diaryPage: 0,
      sessionPage: 0,
      
      todoRestOpen: false,
      factFilter: 'all',
      factAuditPage: 0,
      factCardPage: 0,
      calibrationBusy: false,
      dayCuesBusy: false,
      
      mindSettleText: null,
      mindBusy: false,
      mindMode: '',
      mindResult: null,
      
      
      filesOpen: {},
      
      fileView: '',
      filesNote: '',
      
      personWho: '',
      
      personEditId: '',
      
      personEditKind: '',
      
      pluginSettings: '',
      
      pluginQr: null,
      
      pluginRemoveArm: '',
      
      pluginClearArm: '',
      
      learnPage: 0,
      learnInput: '',
      learnMode: 'text',
      learnFolder: null,
      learnKeywords: null,
      learnNote: '',
      learnBusy: false,
      learnConfirm: null,
      
      
      traceRowId: '',
      
      traceKind: 'all',
      
      dataDirDraft: null,
      dataDirMigrate: true,
      dataDirConfirmEmpty: false,
      dirList: null,
      dirPath: '',
      
      guideKinds: null,
      
      guideVectorRelease: null,
      guideChecked: false,
    },
  }
  var debugTimer = null
  var dataTimer = null
  
  
  var traceTipEl = null
  
  
  var traceTipSize = null
  var traceTipSizeLoaded = false
  var traceTipSizeLoading = false
  var traceTipGesture = null
  
  var htmlCache = Object.create(null)


  function $(selector, root) {
    return (root || document).querySelector(selector)
  }

  
  function setHtml(selector, html) {
    var el = $(selector)
    if (!el) return
    if (htmlCache[selector] === html) return
    var scroller = scrollParent(el)
    var top = scroller ? scroller.scrollTop : 0
    el.innerHTML = html
    htmlCache[selector] = html
    if (scroller && scroller.scrollTop !== top) scroller.scrollTop = top
    if (selector === '#debugTrace') refreshTraceTipAfterRender()
  }

  function scrollParent(el) {
    var node = el && el.parentElement ? el.parentElement : null
    while (node) {
      if (typeof node.scrollTop === 'number' && typeof node.scrollHeight === 'number' &&
        typeof node.clientHeight === 'number' && node.scrollHeight > node.clientHeight + 1) return node
      node = node.parentElement || null
    }
    return null
  }


  
  var V = global.AtlasViews
  var esc = V.esc, num = V.num, normalizeNumber = V.normalizeNumber, tag = V.tag, table = V.table
  var setPronouns = V.setPronouns
  var selfRef = V.selfRef
  var multiLimit = V.multiLimit
  
  var fmtTime = V.fmtTime, fmtDateTime = V.fmtDateTime, bytesText = V.bytesText
  var wakeSpeakHint = V.wakeSpeakHint
  var visionHtml = V.visionHtml, modelHtml = V.modelHtml, factCheckHtml = V.factCheckHtml
  var factAuditHtml = V.factAuditHtml
  var calibrationHtml = V.calibrationHtml
  var behaviorHtml = V.behaviorHtml, consolidateHtml = V.consolidateHtml, dataDirHtml = V.dataDirHtml, searchHtml = V.searchHtml, profileHtml = V.profileHtml
  var lifeHtml = V.lifeHtml, lifeNowHtml = V.lifeNowHtml
  var rejectHtml = V.rejectHtml
  var weatherHtml = V.weatherHtml
  var dispositionHtml = V.dispositionHtml, timelineHtml = V.timelineHtml, growthHtml = V.growthHtml
  var observationHtml = V.observationHtml, growthSnapHtml = V.growthSnapHtml
  var driftSettingsHtml = V.driftSettingsHtml
  var ticHtml = V.ticHtml
  var ownerHtml = V.ownerHtml, ownerCallsHtml = V.ownerCallsHtml, ownerSelfCallsHtml = V.ownerSelfCallsHtml, contextHtml = V.contextHtml, aliasHtml = V.aliasHtml
  var peopleHtml = V.peopleHtml, personDetailHtml = V.personDetailHtml
  var mindHtml = V.mindHtml, subjectiveHtml = V.subjectiveHtml, recentHtml = V.recentHtml
  var todoHtml = V.todoHtml, dailyDayHtml = V.dailyDayHtml, dailySessionHtml = V.dailySessionHtml, dailyDiaryHtml = V.dailyDiaryHtml
  var backupActionsHtml = V.backupActionsHtml, backupSettingsHtml = V.backupSettingsHtml
  var backupRestoreHtml = V.backupRestoreHtml, backupListHtml = V.backupListHtml
  var pluginsFormHtml = V.pluginsFormHtml, pluginsMergeHtml = V.pluginsMergeHtml, pluginsListHtml = V.pluginsListHtml
  var filesHtml = V.filesHtml, filePreviewHtml = V.filePreviewHtml, learnHtml = V.learnHtml
  var debugHeaderHtml = V.debugHeaderHtml, doctorHtml = V.doctorHtml, debugLogHtml = V.debugLogHtml
  var mindDebugHtml = V.mindDebugHtml, aboutHtml = V.aboutHtml
  var updatePillHtml = V.updatePillHtml, updateNotesHtml = V.updateNotesHtml


  function traceSummary(record) {
    var parts = []
    if (record.behavior) {
      var behavior = record.behavior
      var behaviorText = behavior.name
      if (behavior.status) behaviorText += ' · ' + behavior.status
      if (behavior.ok === false) behaviorText += ' · 失败'
      if (behavior.detail) behaviorText += ' · ' + behavior.detail
      parts.push(behaviorText)
    }
    if (record.gating) parts.push('门控:' + (record.gating.passed ? '通过' : '拒绝') + '/' + record.gating.rule)
    if (record.llm) parts.push('推理:' + record.llm.outcome)
    if (record.guards) parts.push('守卫:' + record.guards.map(function (guard) { return guard.name + '=' + guard.verdict }).join(','))
    if (record.action) parts.push('动作:' + record.action.kind)
    if (record.recall) {
      var recallTotal = num(record.recall.relevant) + num(record.recall.recent)
      parts.push('回忆:' + (recallTotal > 0 ? recallTotal : '无'))
    }
    if (record.error) parts.push('错误:' + record.error.where)
    return parts.join(' · ') || '—'
  }

  
  function traceTip(record) {
    var llm = (record && record.llm) || {}
    var gating = record && record.gating
    var guards = record && record.guards
    var action = record && record.action
    var recall = record && record.recall
    var memory = record && record.memory
    var error = record && record.error
    var fsm = record && record.fsm
    var meta = []

    function put(label, value) {
      if (value === undefined || value === null || value === '' || value === false) return
      meta.push(label + '：' + value)
    }

    if (llm.outcome) put('推理', llm.outcome + (llm.implementation ? ' · ' + llm.implementation : ''))
    if (record && record.kindLabel) put('类别', record.kindLabel)
    if (record && record.behavior) {
      put('行为', record.behavior.name)
      if (record.behavior.status) put('状态码', record.behavior.status)
      if (record.behavior.ok === false) put('结果', '失败')
      if (record.behavior.plugin) put('插件', record.behavior.plugin)
      if (typeof record.behavior.ms === 'number') put('耗时', record.behavior.ms + ' ms')
    }
    if (typeof llm.ms === 'number') put('耗时', llm.ms + ' ms')
    if (typeof llm.attempts === 'number' && llm.attempts > 1) put('尝试', llm.attempts + ' 次')
    if (typeof llm.history === 'number') put('上文', llm.history + ' 条')
    if (typeof llm.tokensIn === 'number' || typeof llm.tokensOut === 'number') {
      put('token', (typeof llm.tokensIn === 'number' ? llm.tokensIn : '?') + ' → ' +
        (typeof llm.tokensOut === 'number' ? llm.tokensOut : '?'))
    }
    if (llm.note) put('降级说明', llm.note)
    if (gating) put('门控', (gating.passed ? '通过' : '拒绝') + ' / ' + gating.rule)
    if (Array.isArray(guards) && guards.length > 0) {
      put('守卫', guards.map(function (guard) {
        return guard.name + '=' + guard.verdict
      }).join('、'))
    }
    if (action) {
      var actionText = action.kind
      if (typeof action.segments === 'number') actionText += ' · ' + action.segments + ' 段'
      if (typeof action.chars === 'number') actionText += ' · ' + action.chars + ' 字'
      put('动作', actionText)
    }
    if (recall) {
      var recallTotal = num(recall.relevant) + num(recall.recent)
      put('回忆', recallTotal > 0
        ? '相关 ' + num(recall.relevant) + ' · 最近 ' + num(recall.recent)
        : '本轮没检索')
      if (recall.note) put('召回说明', recall.note)
    }
    if (memory) {
      if (Array.isArray(memory.appended) && memory.appended.length > 0) put('记忆', '追加 ' + memory.appended.length + ' 条')
      if (typeof memory.stateVersion === 'number') put('状态版本', memory.stateVersion)
    }
    if (fsm) put('状态机', fsm.from + ' → ' + fsm.to + ' / ' + fsm.rule)
    if (error) put('错误', error.where + (error.message ? ' · ' + error.message : ''))
    if (record && record.proposalId) put('提案', record.proposalId)

    
    
    var blocks = [
      ['他这一句的原话', record && record.input],
      ['模型原话', llm.raw],
      ['思维链', llm.reasoning],
      ['发出去的 user（含上文）', llm.user],
      ['system（实际发出的）', llm.system],
      [selfRef() + '为什么开这个口', llm.why],
      ['门控说明', gating && gating.reason],
    ].filter(function (item) {
      return typeof item[1] === 'string' && item[1] !== ''
    })
    
    if (record && record.behavior) {
      blocks.push(['行为', record.behavior.name])
      if (record.behavior.detail) blocks.push(['详情', record.behavior.detail])
    }
    var oldReasoning = typeof llm.reasoning !== 'string' && typeof llm.reasoningChars === 'number'
    if (blocks.length === 0 && meta.length === 0 && !oldReasoning) {
      blocks.push(['这一轮', '这条记录只有时间和触发，没有记录到可展开的字段。'])
    }
    return {
      title: fmtDateTime(record && record.ts),
      trigger: (record && record.kindLabel) || (record && record.trigger) || '—',
      meta: meta,
      blocks: blocks,
      note: oldReasoning ? '这条来自旧日志：只记了思维链 ' + num(llm.reasoningChars) + ' 字，正文从新记录起落盘。' : '',
    }
  }

  
  function recallStatsHtml(records) {
    var traces = []
    for (var i = 0; i < records.length; i++) {
      var tr = records[i] && records[i].recallTrace
      if (tr && Array.isArray(tr.selected)) traces.push(tr)
    }
    if (traces.length === 0) return ''
    var selected = 0
    var unique = 0
    var durations = []
    var tokens = []
    var ages = []
    var channels = {}
    for (var t = 0; t < traces.length; t++) {
      var trace = traces[t]
      selected += trace.selected.length
      unique += typeof trace.uniqueSelected === 'number' ? trace.uniqueSelected : trace.selected.length
      if (typeof trace.durationMs === 'number') durations.push(trace.durationMs)
      if (typeof trace.tokensUsed === 'number') tokens.push(trace.tokensUsed)
      if (typeof trace.indexAgeMs === 'number') ages.push(trace.indexAgeMs)
      var list = Array.isArray(trace.channels) ? trace.channels : []
      for (var c = 0; c < list.length; c++) {
        var name = list[c] && list[c].name
        if (!name) continue
        channels[name] = (channels[name] || 0) + 1
      }
    }
    durations.sort(function (a, b) { return a - b })
    var p95 = '—'
    if (durations.length > 0) {
      var at = Math.max(0, Math.ceil(durations.length * 0.95) - 1)
      p95 = String(durations[at]) + ' ms'
    }
    var dupRate = selected > 0 ? Math.round(((selected - unique) / selected) * 1000) / 10 : 0
    var avg = traces.length > 0 ? (Math.round((selected / traces.length) * 10) / 10) : 0
    var tokenText = tokens.length > 0
      ? Math.round(tokens.reduce(function (sum, value) { return sum + value }, 0) / tokens.length) + ' / 次'
      : '—'
    var ageText = '—'
    if (ages.length > 0) {
      var age = Math.round(ages.reduce(function (sum, value) { return sum + value }, 0) / ages.length)
      if (age < 60000) ageText = Math.round(age / 1000) + ' 秒'
      else if (age < 3600000) ageText = Math.round(age / 60000) + ' 分钟'
      else ageText = Math.round(age / 3600000) + ' 小时'
    }
    var channelNames = Object.keys(channels).sort()
    var channelText = channelNames.length > 0
      ? channelNames.map(function (name) { return name + ' ' + channels[name] }).join(' · ')
      : '—'
    function item(label, value) {
      return '<span><b>' + esc(label) + '</b> ' + esc(value) + '</span>'
    }
    return '<div class="recall-eval">' +
      item('检索', traces.length + ' 次') +
      item('平均选中', avg + ' 条') +
      item('唯一证据', unique + ' / ' + selected) +
      item('重复率', dupRate + '%') +
      item('token', tokenText) +
      item('索引年龄', ageText) +
      item('p95', p95) +
      item('通道', channelText) +
      '</div>'
  }

  function traceHtml(trace) {
    if (!trace) return '<h3>最近记录</h3><p>读取中…</p>'
    var records = Array.isArray(trace.records) ? trace.records : []
    var fromLog = trace.source === 'log'
    var rows = records.map(function (record, index) {
      var tip = traceTip(record)
      var rowId = String(record && record.id ? record.id : 'row-' + index)
      var active = state.ui.traceRowId === rowId ? ' trace-row-active' : ''
      return '<tr class="trace-row' + active + '" tabindex="0" data-trace-id="' + esc(rowId) +
        '" data-tip="' + esc(JSON.stringify(tip)) + '">' +
        '<td>' + esc(fmtTime(record.ts)) + '</td><td>' + esc(record.kindLabel || record.trigger) + '</td>' +
        '<td>' + esc(traceSummary(record)) + '</td></tr>'
    })
    var source = fromLog
      ? '数据来自调试日志（按天写盘，重启后仍在）：对话轮带原文，接口/动作/子插件等通用行为只记谁做了什么；门控、守卫与「为什么开口」只有内存环记。'
      : '数据来自内存里的原始记录（raw，重启即清空）；打开调试日志后，重启也能看到之前的记录。'
    var kind = trace.kind || state.ui.traceKind || 'all'
    var kindLabel = traceKindLabel(kind, trace.kinds)
    var empty = kind === 'all'
      ? (fromLog ? '日志里还没有记录。' : '还没有记录。若已启用 trace，说明循环没跑起来。')
      : '这一类还没有记录。点「加载调试信息」换一类，或把调试日志打开后再操作一次。'
    return '<div class="trace-head"><div><h3>最近记录</h3><p>最新在前。点击任意一行查看整轮完整记录；再点同一行、点击卡片外或按 Esc 收起。' + source + '</p></div>' +
      '<button type="button" class="btn btn-ghost trace-filter-btn" data-settings-action="trace-filter-open">加载调试信息 · ' + esc(kindLabel) + '</button></div>' +
      recallStatsHtml(records) +
      table(['时间', '类别 / 触发', '链路'], rows, empty)
  }

  
  function traceKindOptions() {
    var options = state.trace && Array.isArray(state.trace.kinds) ? state.trace.kinds : []
    return options.length > 0 ? options : [{ kind: 'all', label: '全部' }]
  }

  function traceKindLabel(kind, options) {
    var list = Array.isArray(options) ? options : traceKindOptions()
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].kind === kind) return list[i].label || kind
    }
    return kind === 'all' ? '全部' : kind
  }

  function traceFilterHtml(options, selected) {
    var list = (options || []).map(function (option) {
      var active = option.kind === selected ? ' trace-filter-option-on' : ''
      return '<button type="button" class="trace-filter-option' + active + '" data-settings-action="trace-kind" data-value="' + esc(option.kind) + '">' +
        '<span class="trace-filter-option-name">' + esc(option.label || option.kind) + '</span>' +
        '<span class="trace-filter-option-mark">' + (option.kind === selected ? '当前' : '') + '</span></button>'
    }).join('')
    return '<div class="trace-filter-list">' + list + '</div>'
  }

  function openTraceFilter() {
    var dialog = $('#traceFilterDialog')
    var body = $('#traceFilterBody')
    if (!dialog || !body) return
    body.innerHTML = traceFilterHtml(traceKindOptions(), state.ui.traceKind || 'all')
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
  }

  function closeTraceFilter() {
    var dialog = $('#traceFilterDialog')
    if (!dialog) return
    if (typeof dialog.close === 'function') dialog.close()
    else dialog.removeAttribute('open')
  }

  function setTraceKind(kind) {
    var found = false
    traceKindOptions().forEach(function (option) {
      if (option.kind === kind) found = true
    })
    if (!found) return
    state.ui.traceKind = kind
    closeTraceFilter()
    loadDebug(true)
  }

  
  function ensureTraceTip() {
    if (traceTipEl) return traceTipEl
    if (!document.body || typeof document.createElement !== 'function') return null
    traceTipEl = document.createElement('div')
    traceTipEl.id = 'traceTip'
    traceTipEl.className = 'trace-tip'
    traceTipEl.setAttribute('role', 'dialog')
    traceTipEl.setAttribute('aria-label', '最近记录详情')
    traceTipEl.setAttribute('aria-hidden', 'true')
    traceTipEl.innerHTML = '<div class="trace-tip-head" data-trace-drag="1">' +
      '<span class="trace-tip-time"></span><span class="trace-tip-trigger"></span>' +
      '<span class="trace-tip-move">拖动 · 点空白收起</span></div><div class="trace-tip-scroll"></div>'
    ;['nw', 'ne', 'sw', 'se', 'n', 's'].forEach(function (direction) {
      var handle = document.createElement('div')
      handle.className = 'trace-resize trace-resize-' + direction
      handle.setAttribute('data-trace-resize', direction)
      traceTipEl.appendChild(handle)
    })
    traceTipEl.addEventListener('pointerdown', startTraceTipGesture)
    document.body.appendChild(traceTipEl)
    return traceTipEl
  }

  function renderTraceTip(tip) {
    var el = ensureTraceTip()
    if (!el) return null
    var time = el.querySelector('.trace-tip-time')
    var trigger = el.querySelector('.trace-tip-trigger')
    if (time) time.textContent = tip.title
    if (trigger) trigger.textContent = tip.trigger
    var meta = (tip.meta || []).map(function (item) {
      return '<span class="trace-tip-pill">' + esc(item) + '</span>'
    }).join('')
    var blocks = (tip.blocks || []).map(function (item) {
      return '<section class="trace-tip-block"><div class="trace-tip-label">' + esc(item[0]) + '</div>' +
        '<div class="trace-tip-text">' + esc(item[1]) + '</div></section>'
    }).join('')
    var scroll = el.querySelector('.trace-tip-scroll')
    if (scroll) {
      
      scroll.innerHTML = (blocks ? '<div class="trace-tip-body">' + blocks + '</div>' : '') +
        (meta ? '<div class="trace-tip-meta">' + meta + '</div>' : '') +
        (tip.note ? '<p class="trace-tip-note">' + esc(tip.note) + '</p>' : '')
    }
    return el
  }

  function applyTraceTipSize() {
    if (!traceTipEl) return
    if (traceTipSize) {
      traceTipEl.style.width = traceTipSize.width + 'px'
      traceTipEl.style.height = traceTipSize.height + 'px'
      traceTipEl.style.maxHeight = 'none'
    } else {
      traceTipEl.style.width = ''
      traceTipEl.style.height = ''
      traceTipEl.style.maxHeight = ''
    }
  }

  function validTraceTipSize(size) {
    return size && typeof size === 'object' &&
      typeof size.width === 'number' && Number.isFinite(size.width) && size.width > 0 &&
      typeof size.height === 'number' && Number.isFinite(size.height) && size.height > 0
  }

  
  function loadTraceTipSize() {
    if (traceTipSizeLoaded || traceTipSizeLoading) return
    traceTipSizeLoading = true
    get('/atlas/look').then(function (data) {
      traceTipSizeLoaded = true
      traceTipSizeLoading = false
      var look = data && data.look
      var size = look && look.traceTipSize
      
      if (traceTipSize || !validTraceTipSize(size)) return
      traceTipSize = { width: size.width, height: size.height }
      if (traceTipEl && traceTipEl.classList.contains('open')) {
        applyTraceTipSize()
        var row = traceRowById(state.ui.traceRowId)
        if (row) placeTraceTip(rowCenter(row))
      }
    }, function () {
      traceTipSizeLoaded = true
      traceTipSizeLoading = false
    })
  }

  
  function persistTraceTipSize() {
    if (!traceTipSize) return
    post('/atlas/look', { traceTipSize: traceTipSize }).catch(function () {})
  }

  function traceTipViewport() {
    return {
      width: window.innerWidth || 1280,
      height: window.innerHeight || 800,
      gap: 12,
    }
  }

  function clampNumber(value, min, max) {
    return Math.max(min, Math.min(value, max))
  }

  function rowCenter(row) {
    var rect = row.getBoundingClientRect()
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  }

  
  function placeTraceTip(anchor) {
    var box = traceTipViewport()
    var width = traceTipEl.offsetWidth || 1200
    var height = traceTipEl.offsetHeight || 360
    var point = anchor && typeof anchor.x === 'number' && typeof anchor.y === 'number'
      ? anchor
      : { x: box.width / 2, y: box.height / 2 }
    var left = point.x + box.gap
    var top = point.y + box.gap
    if (left + width > box.width - box.gap) left = point.x - width - box.gap
    if (top + height > box.height - box.gap) top = point.y - height - box.gap
    if (left < box.gap) left = clampNumber(point.x - width / 2, box.gap, box.width - width - box.gap)
    if (top < box.gap) top = clampNumber(point.y - height / 2, box.gap, box.height - height - box.gap)
    left = clampNumber(left, box.gap, Math.max(box.gap, box.width - width - box.gap))
    top = clampNumber(top, box.gap, Math.max(box.gap, box.height - height - box.gap))
    traceTipEl.style.left = left + 'px'
    traceTipEl.style.top = top + 'px'
  }

  function traceRows() {
    if (!document || typeof document.querySelectorAll !== 'function') return []
    return document.querySelectorAll('#debugTrace tr.trace-row')
  }

  function traceRowById(id) {
    var rows = traceRows()
    for (var i = 0; i < rows.length; i += 1) {
      if (rows[i].getAttribute('data-trace-id') === id) return rows[i]
    }
    return null
  }

  function markTraceRow(id) {
    var rows = traceRows()
    for (var i = 0; i < rows.length; i += 1) {
      if (id && rows[i].getAttribute('data-trace-id') === id) rows[i].classList.add('trace-row-active')
      else rows[i].classList.remove('trace-row-active')
    }
  }

  
  function refreshTraceTipAfterRender() {
    var id = state.ui.traceRowId
    if (!id) return
    var row = traceRowById(id)
    if (!row) {
      hideTraceTip()
      return
    }
    markTraceRow(id)
    if (!traceTipEl || !traceTipEl.classList.contains('open')) return
    var raw = row.getAttribute('data-tip')
    if (!raw) return
    var tip
    try {
      tip = JSON.parse(raw)
    } catch (error) {
      return
    }
    var el = renderTraceTip(tip)
    if (el) applyTraceTipSize()
  }

  function showTraceTip(row, anchor) {
    var raw = row.getAttribute('data-tip')
    if (!raw) return
    var tip
    try {
      tip = JSON.parse(raw)
    } catch (error) {
      return
    }
    var el = renderTraceTip(tip)
    if (!el) return
    var rowId = row.getAttribute('data-trace-id') || ''
    state.ui.traceRowId = rowId
    markTraceRow(rowId)
    applyTraceTipSize()
    el.classList.add('open')
    el.setAttribute('aria-hidden', 'false')
    placeTraceTip(anchor || rowCenter(row))
  }

  function toggleTraceTip(row, anchor) {
    var rowId = row.getAttribute('data-trace-id') || ''
    var open = traceTipEl && traceTipEl.classList.contains('open') && state.ui.traceRowId === rowId
    if (open) hideTraceTip()
    else showTraceTip(row, anchor)
  }

  function startTraceTipGesture(event) {
    if (!traceTipEl || event.button !== 0) return
    var target = event.target
    if (!target || typeof target.closest !== 'function') return
    var handle = target.closest('[data-trace-resize]')
    var bar = target.closest('[data-trace-drag]')
    if (!handle && !bar) return
    event.preventDefault()
    event.stopPropagation()
    var rect = traceTipEl.getBoundingClientRect()
    traceTipGesture = {
      mode: handle ? handle.getAttribute('data-trace-resize') : 'move',
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      pointerId: event.pointerId,
    }
    document.body.classList.add('trace-tip-gesture')
    if (event.pointerId !== undefined && typeof traceTipEl.setPointerCapture === 'function') {
      try { traceTipEl.setPointerCapture(event.pointerId) } catch (error) {  }
    }
    document.addEventListener('pointermove', moveTraceTipGesture)
    document.addEventListener('pointerup', endTraceTipGesture)
    document.addEventListener('pointercancel', endTraceTipGesture)
  }

  function moveTraceTipGesture(event) {
    if (!traceTipGesture) return
    event.preventDefault()
    var box = traceTipViewport()
    var g = traceTipGesture
    var dx = event.clientX - g.startX
    var dy = event.clientY - g.startY
    var left = g.left
    var top = g.top
    var width = g.width
    var height = g.height
    var mode = g.mode
    if (mode === 'move') {
      left = g.left + dx
      top = g.top + dy
    } else {
      if (mode.indexOf('e') !== -1) width = g.width + dx
      if (mode.indexOf('w') !== -1) width = g.width - dx
      if (mode.indexOf('s') !== -1) height = g.height + dy
      if (mode.indexOf('n') !== -1) height = g.height - dy
      var maxWidth = mode.indexOf('e') !== -1
        ? box.width - g.left - box.gap
        : g.left + g.width - box.gap
      var maxHeight = mode.indexOf('s') !== -1
        ? box.height - g.top - box.gap
        : g.top + g.height - box.gap
      maxWidth = Math.max(420, maxWidth)
      
      maxHeight = Math.max(260, maxHeight)
      width = clampNumber(width, 420, maxWidth)
      height = clampNumber(height, 260, maxHeight)
      if (mode.indexOf('w') !== -1) left = g.left + (g.width - width)
      if (mode.indexOf('n') !== -1) top = g.top + (g.height - height)
      traceTipSize = { width: width, height: height }
      traceTipEl.style.width = width + 'px'
      traceTipEl.style.height = height + 'px'
      traceTipEl.style.maxHeight = 'none'
    }
    left = clampNumber(left, box.gap, Math.max(box.gap, box.width - width - box.gap))
    top = clampNumber(top, box.gap, Math.max(box.gap, box.height - height - box.gap))
    traceTipEl.style.left = left + 'px'
    traceTipEl.style.top = top + 'px'
  }

  function endTraceTipGesture() {
    if (!traceTipGesture) return
    var gesture = traceTipGesture
    traceTipGesture = null
    document.body.classList.remove('trace-tip-gesture')
    document.removeEventListener('pointermove', moveTraceTipGesture)
    document.removeEventListener('pointerup', endTraceTipGesture)
    document.removeEventListener('pointercancel', endTraceTipGesture)
    if (gesture.mode !== 'move') persistTraceTipSize()
    if (traceTipEl && gesture.pointerId !== undefined &&
      typeof traceTipEl.releasePointerCapture === 'function') {
      try { traceTipEl.releasePointerCapture(gesture.pointerId) } catch (error) {  }
    }
  }

  function hideTraceTip() {
    if (traceTipGesture) return
    state.ui.traceRowId = ''
    markTraceRow('')
    if (traceTipEl) {
      traceTipEl.classList.remove('open')
      traceTipEl.setAttribute('aria-hidden', 'true')
    }
  }

  function traceRowOf(target) {
    if (!target || typeof target.closest !== 'function') return null
    var row = target.closest('tr[data-trace-id]')
    if (!row || typeof row.getAttribute !== 'function') return null
    return row.getAttribute('data-trace-id') ? row : null
  }



  function get(path) {
    return fetch(API + path, { credentials: 'same-origin' }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status)
      return response.json()
    })
  }

  function post(path, body) {
    return fetch(API + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
    }).then(function (response) {
      return response.json().catch(function () { return { ok: false, error: { code: 'bad-json' } } })
    })
  }

  function errorCode(data) {
    return data && data.error && data.error.code ? data.error.code : 'error'
  }

  function errorMessage(data) {
    return data && data.error && typeof data.error.message === 'string' && data.error.message !== ''
      ? data.error.message
      : errorCode(data)
  }

  function setNotice(key, message, bad) {
    state.notices[key] = message === '' ? null : { text: message, bad: bad === true }
    var el = $('[data-notice="' + key + '"]')
    if (!el) return
    var item = state.notices[key]
    el.className = 'notice' + (item ? (item.bad ? ' bad' : ' ok') : '')
    el.textContent = item ? item.text : ''
  }

  function renderError(selector, message) {
    setHtml(selector, '<div class="notice bad">' + esc(message) + '</div>')
  }

  function renderDataDir() {
    if (!state.dataDir) return
    setHtml('#generalDataDir', dataDirHtml(state.dataDir, state.dataDirProbe, state.ui, state.notices))
    syncDataDirMigrate()
  }


  function renderFactReview() {
    if (!state.model) return
    setHtml('#factReviewBody', factCheckHtml(state.model, state.notices, state.modelAssets))
  }


  function renderGeneral() {
    renderDataDir()
    if (!state.persona) return
    var data = state.persona
    var persona = data.persona || {}
    setHtml('#generalWake', behaviorHtml(data.wake, state.notices))
    setHtml('#lifeNow', lifeNowHtml(data.life, data.lifeStats, data.mindStatus))
    if (window.AtlasWorld && typeof window.AtlasWorld.update === 'function') window.AtlasWorld.update(data.lifeStats && data.lifeStats.world, data.weatherStatus, data.lifeStats && data.lifeStats.now)
    setHtml('#generalLife', lifeHtml(data.life, data.lifeStats, state.notices))
    setHtml('#generalReject', rejectHtml(data.reject, data.rejectStats, state.notices, state.ui))
    setHtml('#generalWeather', weatherHtml(data.weather, data.weatherStatus, state.notices))
    setHtml('#generalSearch', searchHtml(data.search, state.notices, state.modelAssets, state.vectorSources, state.apiSources, state.ui, state.dshModels))
    setHtml('#generalVision', visionHtml(state.vision, state.notices, state.model))
    setHtml('#generalModel', modelHtml(state.model, state.notices))
  }

  
  function loadCatalogOnce() {
    if (state.ui.profileCatalog || state.ui.profileCatalogLoading) return
    state.ui.profileCatalogLoading = true
    get('/catalog').then(function (data) {
      if (data.ok === true && data.catalog) state.ui.profileCatalog = data.catalog
    }).catch(function () {}).then(function () {
      state.ui.profileCatalogLoading = false
      if (state.persona) renderProfile()
    })
  }

  function renderProfile() {
    var data = state.persona && state.persona.persona ? state.persona.persona : {}
    setHtml('#personaProfile', profileHtml(
      state.ui.profileDraft || data.profile || null,
      state.ui.profileCatalog,
      data.version,
      state.ui,
      state.notices,
      state.persona && state.persona.drift,
      data,
      state.persona && state.persona.reply,
    ))
  }

  function renderPersona() {
    if (!state.persona) return
    var data = state.persona.persona || {}
    renderProfile()
    setHtml('#personaTic', ticHtml(state.persona, state.ui, state.notices))
    setHtml('#personaTimeline', timelineHtml(data, state.ui, state.notices))
    setHtml('#personaGrowth', growthHtml(data, state.ui, state.notices))
    setHtml('#personaObservation', observationHtml(data, state.ui, state.notices))
    setHtml('#personaGrowthSnap', growthSnapHtml(data, state.ui, state.notices))
  }

  function renderOwner() {
    var card = state.owner && state.owner.card
    setHtml('#memoryOwner', ownerHtml(state.ui.ownerDraft || card || {}, state.ui, state.notices))
    setHtml('#memoryCalls', ownerCallsHtml(card, state.owner && state.owner.calls, state.owner && state.owner.preferred))
    setHtml('#memorySelfCalls', ownerSelfCallsHtml(card, state.owner && state.owner.selfCalls))
  }

  function renderContext() {
    setHtml('#memoryContext', contextHtml(state.context, state.notices))
  }

  function renderAlias() {
    var aliases = state.aliases || (state.memory && state.memory.memory && state.memory.memory.aliases) || []
    setHtml('#pluginsAccount', aliasHtml(aliases, state.observed || [], state.ui, state.notices))
  }

  function findPerson(who) {
    var list = state.people || []
    for (var i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].who === who) return list[i]
    }
    return undefined
  }

  
  function renderPersonDetail() {
    var card = findPerson(state.ui.personWho)
    if (!card) { closePerson(); return }
    setHtml('#personDialogBody', personDetailHtml(card, state.ui))
  }

  function renderPeople() {
    setHtml('#peopleList', peopleHtml(state.people || []))
    
    
    if (state.ui.personWho === '') return
    if (state.ui.personEditId !== '') {
      if (!findPerson(state.ui.personWho)) closePerson()
      return
    }
    renderPersonDetail()
  }

  function loadPeople(force) {
    if (state.people !== null && force !== true) {
      renderPeople()
      return Promise.resolve()
    }
    return get('/people').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.people = Array.isArray(data.people) ? data.people : []
      renderPeople()
    }).catch(function (error) {
      renderError('#peopleList', '人物卡读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  
  function personNoteTarget(value) {
    var parts = String(value || '').split('|')
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null
    return { who: parts[0], id: parts[1] }
  }

  
  function retirePersonNote(value) {
    var target = personNoteTarget(value)
    if (!target) return
    setNotice('person', '收起中…')
    post('/person/retire', { who: target.who, id: target.id }).then(function (data) {
      if (!data || data.ok !== true) {
        setNotice('person', '未收起：' + errorCode(data), true)
        return
      }
      return loadPeople(true).then(function () { openPerson(target.who) })
    }).catch(function (error) {
      setNotice('person', '请求失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function editPersonNote(value) {
    var target = personNoteTarget(value)
    if (!target) return
    state.ui.personEditId = target.id
    state.ui.personEditKind = 'note'
    setNotice('person', '')
    renderPersonDetail()
    var area = $('#personNoteText')
    if (area) {
      area.focus()
      area.setSelectionRange(area.value.length, area.value.length)
    }
  }

  function cancelPersonEdit() {
    if (state.ui.personEditId === '') return
    state.ui.personEditId = ''
    state.ui.personEditKind = ''
    setNotice('person', '')
    renderPersonDetail()
  }

  
  function factActionError(data) {
    var code = errorCode(data)
    var map = {
      expr_object_not_in_evidence: '原话里没有这个说法',
      'fact-claim-not-active': '这条事实已经不生效',
      'fact-claim-not-found': '这条事实已经不在',
      'fact-claim-invalid': '原话不支持这个改法',
      fact_not_nominal: '原话里这句不是事实短语',
    }
    return map[code] || code
  }

  
  function editPersonFact(value) {
    var target = personNoteTarget(value)
    if (!target) return
    state.ui.personEditId = target.id
    state.ui.personEditKind = 'fact'
    setNotice('person', '')
    renderPersonDetail()
    var area = $('#personNoteText')
    if (area) {
      area.focus()
      area.setSelectionRange(area.value.length, area.value.length)
    }
  }

  
  function retirePersonFact(value) {
    var target = personNoteTarget(value)
    if (!target) return
    setNotice('person', '收回中…')
    post('/facts/' + encodeURIComponent(target.id) + '/retract', { reason: 'human_retracted' }).then(function (data) {
      if (!data || data.ok !== true) {
        setNotice('person', '未收回：' + factActionError(data), true)
        return
      }
      return loadPeople(true).then(function () {
        openPerson(target.who)
        setNotice('person', '已收回')
      })
    }).catch(function (error) {
      setNotice('person', '请求失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function savePersonFact(value) {
    var target = personNoteTarget(value)
    var area = $('#personNoteText')
    if (!target || !area) return
    var text = String(area.value || '').trim()
    if (text === '') {
      setNotice('person', '事实不能为空', true)
      return
    }
    setNotice('person', '保存中…')
    post('/facts/' + encodeURIComponent(target.id) + '/revise', { value: text }).then(function (data) {
      if (!data || data.ok !== true) {
        setNotice('person', '未保存：' + factActionError(data), true)
        return
      }
      state.ui.personEditId = ''
      state.ui.personEditKind = ''
      return loadPeople(true).then(function () {
        openPerson(target.who)
        setNotice('person', '已改好')
      })
    }).catch(function (error) {
      setNotice('person', '请求失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function savePersonNote(value) {
    var target = personNoteTarget(value)
    var area = $('#personNoteText')
    if (!target || !area) return
    var text = String(area.value || '').trim()
    if (text === '') {
      setNotice('person', '判断不能为空', true)
      return
    }
    setNotice('person', '保存中…')
    post('/person/revise', { who: target.who, id: target.id, text: text }).then(function (data) {
      if (!data || data.ok !== true) {
        setNotice('person', '未保存：' + errorCode(data), true)
        return
      }
      state.ui.personEditId = ''
      state.ui.personEditKind = ''
      return loadPeople(true).then(function () {
        openPerson(target.who)
        setNotice('person', '已改好')
      })
    }).catch(function (error) {
      setNotice('person', '请求失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function deletePerson(who) {
    var card = findPerson(who)
    if (!card || card.owner) return
    var name = card.name || card.label || '这张卡'
    if (!window.confirm('删除「' + name + '」这张人物卡？' + selfRef() + '的判断和叫法会一起删掉，聊天记录保留。')) return
    setNotice('person', '删除中…')
    post('/person/delete', { who: who }).then(function (data) {
      if (!data || data.ok !== true) {
        setNotice('person', '未删除：' + errorCode(data), true)
        return
      }
      closePerson()
      state.people = null
      return loadPeople(true)
    }).catch(function (error) {
      setNotice('person', '请求失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function openPerson(who) {
    var card = findPerson(who)
    if (!card) return
    state.ui.personWho = who
    state.ui.personEditId = ''
    state.ui.personEditKind = ''
    setNotice('person', '')
    setHtml('#personDialogTitle', esc(card.name ? card.name : (card.owner ? '你' : '未命名')))
    setHtml('#personDialogMeta', card.owner ? 'PERSON · 主人线' : 'PERSON · 这条关系线')
    renderPersonDetail()
    var dialog = $('#personDialog')
    if (!dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
  }

  function closePerson() {
    var dialog = $('#personDialog')
    if (dialog) {
      if (typeof dialog.close === 'function' && dialog.open !== false) dialog.close()
      else dialog.removeAttribute('open')
    }
    state.ui.personWho = ''
    state.ui.personEditId = ''
    state.ui.personEditKind = ''
  }

  function renderMemory() {
    if (!state.memory) return
    var memory = state.memory.memory || {}
    renderOwner()
    renderContext()
    setHtml('#memoryDay', dailyDayHtml(memory))
    setHtml('#memorySession', dailySessionHtml(memory))
    setHtml('#memoryDiary', dailyDiaryHtml(memory, state.persona && state.persona.diary, state.ui, state.notices))
    setHtml('#memoryTodo', todoHtml(memory, state.persona && state.persona.wake, state.notices, state.ui))
    setHtml('#memoryConsolidate', consolidateHtml(state.persona && state.persona.wake, state.notices))
    setHtml('#memoryMind', mindHtml(memory, state.ui, state.notices))
    setHtml('#memorySubjective', subjectiveHtml(memory))
    setHtml('#memoryRecent', recentHtml(memory))
  }

  function runDayCues(stop) {
    if (state.ui.dayCuesBusy) return
    state.ui.dayCuesBusy = true
    post('/memory/day-cues/run', stop === true ? { stop: true } : {}).then(function (data) {
      if (data.ok !== true) throw new Error(errorMessage(data))
      if (state.persona && state.persona.search && data.dayCues) state.persona.search.dayCues = data.dayCues
      setNotice('day-cues', stop === true ? '已请求停止修补。' : '日段检索词开始补全。')
      renderGeneral()
    }).catch(function (error) {
      setNotice('day-cues', '补全失败：' + (error && error.message ? error.message : String(error)), true)
      renderGeneral()
    }).then(function () {
      state.ui.dayCuesBusy = false
    })
  }

  function renderBackup() {
    if (!state.backup) return
    setHtml('#backupActions', backupActionsHtml(state.backup, state.notices))
    setHtml('#backupSettings', backupSettingsHtml(state.backup, state.notices))
    setHtml('#backupRestore', backupRestoreHtml(state.backup, state.ui, state.notices))
    setHtml('#backupList', backupListHtml(state.backup, state.ui, state.notices))
  }

  function renderPlugins() {
    if (!state.plugins) return
    setHtml('#pluginsForm', pluginsFormHtml(state.plugins, state.notices))
    setHtml('#pluginsMerge', pluginsMergeHtml(state.plugins))
    setHtml('#pluginsList', pluginsListHtml(state.plugins, state.ui))
  }

  function renderFiles() {
    setHtml('#filesBrowser', filesHtml(state.files, state.ui, state.notices))
  }

  function renderLearn() {
    setHtml('#learnBrowser', learnHtml(state.learn, state.ui, state.notices))
  }

  function renderDebug() {
    setHtml('#debugHeader', debugHeaderHtml(state.trace, state.doctor))
    setHtml('#debugDoctor', doctorHtml(state.doctor))
    setHtml('#debugLog', debugLogHtml(state.debug, state.notices))
    setHtml('#debugMind', mindDebugHtml(state.ui))
    setHtml('#debugTrace', traceHtml(state.trace))
  }

  function renderAbout() {
    setHtml('#aboutInfo', aboutHtml(state.config, state.doctor, state.update))
    if (state.ui.aboutScroll === true) {
      state.ui.aboutScroll = false
      setTimeout(scrollAboutVersion, 0)
    }
  }

  function scrollAboutVersion() {
    var row = $('#aboutVersion')
    if (!row) return
    if (typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'center', behavior: 'smooth' })
    if (row.classList && typeof row.classList.add === 'function') {
      row.classList.add('about-version-flash')
      setTimeout(function () {
        if (row.classList && typeof row.classList.remove === 'function') row.classList.remove('about-version-flash')
      }, 1600)
    }
  }


  function syncProfileDraft() {
    var persona = state.persona && state.persona.persona
    if (!persona) return
    if (!state.ui.profileDirty || !state.ui.profileDraft) {
      state.ui.profileDraft = cloneProfile(persona.profile)
    }
  }

  function loadPersona(force) {
    if (state.persona && !force) {
      syncProfileDraft()
      renderGeneral()
      renderPersona()
      return Promise.resolve()
    }
    return get('/persona').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.persona = data
      setPronouns({ self: data.persona && data.persona.profile ? data.persona.profile.gender : undefined })
      syncProfileDraft()
      loadCatalogOnce()
      renderGeneral()
      renderPersona()
    }).catch(function (error) {
      renderError('#personaProfile', '人格设置读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  function loadDataDir(force) {
    if (state.dataDir && !force) {
      renderDataDir()
      return Promise.resolve()
    }
    if (force) state.dataDirProbe = null
    return get('/data-dir').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.dataDir = data.dataDir || null
      renderDataDir()
    }).catch(function (error) {
      renderError('#generalDataDir', '数据目录读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  function dataDirValue() {
    if (state.ui.dataDirDraft !== null) return state.ui.dataDirDraft
    return state.dataDir && state.dataDir.selected ? state.dataDir.selected : ''
  }

  
  function dataDirMigrateChecked() {
    var box = $('#generalDataDir [data-settings-input="data-dir-migrate"]')
    if (box && typeof box.checked === 'boolean') {
      state.ui.dataDirMigrate = box.checked
      return box.checked
    }
    return state.ui.dataDirMigrate !== false
  }

  function syncDataDirMigrate() {
    dataDirMigrateChecked()
  }

  function dataDirErrorText(code) {
    var labels = {
      'config-locked': '插件配置已指定数据目录，面板不能改',
      'relative-path': '请输入绝对路径',
      'bad-path': '路径不合法',
      'bad-type': '路径必须是文本',
      'nested': '新目录不能是当前目录的上级或子目录',
      'no-change': '目录没有变化',
      'not-directory': '目标路径不是目录',
      'not-writable': '目标目录不可写',
      'copy-failed': '复制现有数据失败，未保存指针',
      'target-occupied': '目标目录已有数据，未覆盖',
    }
    return labels[code] || code
  }

  function saveDataDir(mode) {
    if (!state.dataDir || state.dataDir.locked === true) return
    var value = dataDirValue()
    var kind = mode || ''
    var confirmEmpty = kind === 'empty'
    var overwrite = kind === 'overwrite'
    var adopt = kind === 'adopt'
    var confirmOccupied = overwrite || adopt
    var migrate = overwrite ? true : (adopt ? false : dataDirMigrateChecked())
    setNotice('general-data-dir', overwrite ? '覆盖并复制中（可能正在复制数据）…' : (migrate ? '保存中（可能正在复制数据）…' : '保存中…'))
    post('/data-dir', {
      dir: value,
      migrate: migrate,
      confirmEmpty: confirmEmpty,
      confirmOccupied: confirmOccupied,
      overwrite: overwrite,
    }).then(function (data) {
      if (data.ok !== true) {
        if (data.error && data.error.code === 'empty-target') {
          state.ui.dataDirConfirmEmpty = true
          state.ui.dataDirOccupied = false
          state.dataDirProbe = data.probe || state.dataDirProbe
          setNotice('general-data-dir', '目标目录还没有鲸梦数据；确认后重启会从空库开始。', true)
          renderDataDir()
          return
        }
        if (data.error && data.error.code === 'target-occupied') {
          state.ui.dataDirOccupied = true
          state.ui.dataDirConfirmEmpty = false
          state.dataDirProbe = data.probe || state.dataDirProbe
          setNotice('general-data-dir', '目标目录已有鲸梦数据：选「覆盖并切换」或「使用现有数据」。', true)
          renderDataDir()
          return
        }
        if (data.dataDir) state.dataDir = data.dataDir
        if (data.probe) state.dataDirProbe = data.probe
        setNotice('general-data-dir', '未保存：' + dataDirErrorText(errorCode(data)), true)
        renderDataDir()
        return
      }
      state.dataDir = data.dataDir || state.dataDir
      state.dataDirProbe = null
      state.ui.dataDirDraft = null
      state.ui.dataDirConfirmEmpty = false
      state.ui.dataDirOccupied = false
      var target = state.dataDir && state.dataDir.selected ? state.dataDir.selected : value
      var copied = data.migrated
      var copiedText = ''
      if (copied) {
        var parts = []
        if (copied.database) parts.push('persona.db')
        if (copied.settings) parts.push('设置')
        if (copied.files) parts.push(copied.files + ' 个附件（' + bytesText(copied.bytes) + '）')
        copiedText = parts.length ? '；已复制 ' + parts.join('、') : ''
      }
      var emptyText = confirmEmpty === true && !copied ? '（空库开始）' : ''
      var adoptText = adopt ? '（使用目标现有数据）' : ''
      var overwriteText = overwrite ? '（已覆盖目标原有数据）' : ''
      setNotice('general-data-dir', '已保存' + emptyText + adoptText + overwriteText + copiedText + '，重启 DSH 后切换到 ' + target)
      renderDataDir()
    }).catch(function (error) {
      setNotice('general-data-dir', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function resetDataDir() {
    if (!state.dataDir || state.dataDir.locked === true) return
    setNotice('general-data-dir', '恢复默认中…')
    post('/data-dir', { dir: '', migrate: false, confirmEmpty: false }).then(function (data) {
      if (data.ok !== true) {
        setNotice('general-data-dir', '未恢复：' + dataDirErrorText(errorCode(data)), true)
        return
      }
      state.dataDir = data.dataDir || state.dataDir
      state.dataDirProbe = null
      state.ui.dataDirDraft = null
      state.ui.dataDirConfirmEmpty = false
      state.ui.dataDirOccupied = false
      setNotice('general-data-dir', '已恢复默认；重启 DSH 后生效。')
      renderDataDir()
    }).catch(function (error) {
      setNotice('general-data-dir', '恢复失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function probeDataDirDraft() {
    if (!state.dataDir || state.dataDir.locked === true) return
    var target = dataDirValue()
    if (target === '') target = state.dataDir.defaultDir
    return get('/data-dir?path=' + encodeURIComponent(target)).then(function (data) {
      
      if (state.ui.dataDirDraft !== target) return
      if (data.ok !== true) throw new Error(errorCode(data))
      if (data.dataDir) state.dataDir = data.dataDir
      state.dataDirProbe = data.probe || null
      renderDataDir()
    }).catch(function (error) {
      if (state.ui.dataDirDraft !== target) return
      setNotice('general-data-dir', '目标目录探测失败：' + (error && error.message ? error.message : String(error)), true)
      renderDataDir()
    })
  }

  
  function openDirPicker() {
    if (!state.dataDir || state.dataDir.locked === true) return
    setNotice('general-data-dir', '正在打开系统目录选择框…')
    post('/data-dir/pick', {}).then(function (data) {
      if (data && data.ok === true) {
        setNotice('general-data-dir', '')
        if (typeof data.dir === 'string' && data.dir !== '') applyPickedDataDir(data.dir)
        return
      }
      var code = data && data.error ? data.error.code : ''
      if (code === 'busy') {
        setNotice('general-data-dir', '已经有一个目录选择窗口开着，先把它处理掉。', true)
        return
      }
      openBuiltinDirPicker()
    }).catch(function () {
      openBuiltinDirPicker()
    })
  }

  function applyPickedDataDir(path) {
    state.ui.dataDirDraft = path
    state.ui.dataDirConfirmEmpty = false
    state.ui.dataDirOccupied = false
    var input = $('#dataDirInput')
    if (input) input.value = path
    renderDataDir()
    probeDataDirDraft()
  }

  function openBuiltinDirPicker() {
    var dialog = $('#dirDialog')
    if (!dialog) return
    state.ui.dirList = null
    setHtml('#dirList', '<div class="dir-empty">读取中…</div>')
    var hint = $('#dirDialogHint')
    if (hint) hint.textContent = ''
    var start = dataDirValue() || (state.dataDir && state.dataDir.active) || ''
    if (typeof dialog.showModal === 'function') dialog.showModal()
    loadDirList(start)
  }

  function closeDirPicker() {
    var dialog = $('#dirDialog')
    if (dialog && typeof dialog.close === 'function') dialog.close()
    state.ui.dirList = null
  }

  function loadDirList(path) {
    state.ui.dirPath = path || ''
    setHtml('#dirList', '<div class="dir-empty">读取中…</div>')
    var hint = $('#dirDialogHint')
    if (hint) hint.textContent = ''
    return get('/data-dir/browse?path=' + encodeURIComponent(state.ui.dirPath)).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.ui.dirList = data
      var input = $('#dirPathInput')
      if (input) input.value = data.path || state.ui.dirPath
      renderDirList()
      var note = data.truncated ? '目录太多，只显示前 300 个。' : ''
      if (data.hasDatabase) note = (note ? note + ' ' : '') + '当前目录里有 persona.db，可直接选用。'
      if (hint) hint.textContent = note
    }).catch(function (error) {
      setHtml('#dirList', '<div class="dir-empty">读取失败：' + esc(error && error.message ? error.message : String(error)) + '</div>')
      if (hint) hint.textContent = '目录不可读：' + (error && error.message ? error.message : String(error))
    })
  }

  function renderDirList() {
    var listing = state.ui.dirList
    if (!listing) return
    var rows = ''
    ;(listing.entries || []).forEach(function (entry) {
      rows += '<button class="dir-entry" type="button" data-settings-action="dir-enter" data-value="' +
        esc(entry.path) + '"><span class="dir-icon">▸</span><span>' + esc(entry.name) + '</span></button>'
    })
    if (rows === '') rows = '<div class="dir-empty">没有子目录</div>'
    setHtml('#dirList', rows)
  }

  function goDir() {
    var input = $('#dirPathInput')
    loadDirList(input ? input.value : '')
  }

  function upDir() {
    var listing = state.ui.dirList
    if (!listing || !listing.parent) return
    loadDirList(listing.parent)
  }

  function chooseDir() {
    var listing = state.ui.dirList
    if (!listing) return
    state.ui.dataDirDraft = listing.path
    state.ui.dataDirConfirmEmpty = false
    state.ui.dataDirOccupied = false
    var input = $('#dataDirInput')
    if (input) input.value = listing.path
    closeDirPicker()
    renderDataDir()
    probeDataDirDraft()
  }

  function loadVision(force) {
    if (state.vision && !force) { renderGeneral(); return Promise.resolve() }
    return get('/vision').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.vision = { model: data.model, send: data.send }
      renderGeneral()
    }).catch(function (error) { renderError('#generalVision', '视觉设置读取失败：' + (error && error.message ? error.message : String(error))) })
  }

  function loadModel(force) {
    if (state.model && !force) { renderGeneral(); renderFactReview(); return Promise.resolve() }
    return get('/model').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.model = { locked: data.locked, reasoningEffort: data.reasoningEffort, localModels: Array.isArray(data.localModels) ? data.localModels : [], localIdleTimeoutSeconds: typeof data.localIdleTimeoutSeconds === 'number' ? data.localIdleTimeoutSeconds : null, searchModel: data.searchModel || { mode: 'follow', provider: '', model: '' }, searchSources: Array.isArray(data.searchSources) ? data.searchSources : [], brainModel: data.brainModel || { mode: 'follow', provider: '', model: '' }, factCheck: data.factCheck || { mode: 'off', threshold: 0.9 }, factCheckStatus: data.factCheckStatus || null, capabilities: data.capabilities || null, catalog: data.catalog || {} }
      renderGeneral()
      renderFactReview()
      maybeOpenModelGuide()
    }).catch(function (error) {
      var detail = error && error.message ? error.message : String(error)
      renderError('#generalModel', '模型设置读取失败：' + detail)
      renderError('#factReviewBody', '事实复核状态读取失败：' + detail)
    })
  }

  
  function memoryPath() {
    var chat = Math.max(0, Math.floor(num(state.ui.recentPage)))
    var diary = Math.max(0, Math.floor(num(state.ui.diaryPage)))
    var session = Math.max(0, Math.floor(num(state.ui.sessionPage)))
    var day = Math.max(0, Math.floor(num(state.ui.dayPage)))
    var query = []
    if (chat > 0) query.push('chatPage=' + chat)
    if (diary > 0) query.push('diaryPage=' + diary)
    if (session > 0) query.push('sessionPage=' + session)
    if (day > 0) query.push('dayPage=' + day)
    return query.length === 0 ? '/memory' : '/memory?' + query.join('&')
  }

  
  function loadMemoryPage() {
    if (!state.memory) { renderMemory(); return }
    get(memoryPath()).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.memory = data
      renderMemory()
    }).catch(function (error) {
      renderError('#memoryRecent', '记忆分页读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  function loadMemory(force) {
    if (state.memory && state.context && state.owner && state.persona && !force) {
      renderMemory()
      return Promise.resolve()
    }
    
    
    return Promise.all([get(memoryPath()), get('/context'), get('/owner'), loadPersona(false)]).then(function (result) {
      var memory = result[0], context = result[1], owner = result[2]
      if (memory.ok !== true || context.ok !== true || owner.ok !== true) throw new Error('memory')
      state.memory = memory
      state.context = context
      state.owner = owner
      setPronouns({ owner: owner.card && owner.card.gender })
      if (!state.ui.ownerDirty || !state.ui.ownerDraft) {
        state.ui.ownerDraft = owner.card ? Object.assign({}, owner.card) : {}
      }
      renderMemory()
    }).catch(function (error) {
      renderError('#memoryOwner', '记忆设置读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  
  function loadAliases(force) {
    if (state.aliases && !force) {
      renderAlias()
      return Promise.resolve()
    }
    return get('/aliases').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.aliases = Array.isArray(data.aliases) ? data.aliases : []
      state.observed = Array.isArray(data.observed) ? data.observed : []
      renderAlias()
    }).catch(function (error) {
      renderError('#pluginsAccount', '账号关联读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  
  function loadLife(reload) {
    return loadPersona(reload).then(function () { return loadMemory(reload) })
  }

  function loadBackup(force) {
    if (state.backup && !force) {
      renderBackup()
      return Promise.resolve()
    }
    return get('/backup').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.backup = data.backup || {}
      var backups = state.backup.backups || []
      var exists = backups.some(function (item) { return item.id === state.ui.backupPick })
      if (!exists) state.ui.backupPick = backups.length > 0 ? backups[0].id : ''
      if (!backups.some(function (item) { return item.id === state.ui.backupRemove })) state.ui.backupRemove = ''
      renderBackup()
    }).catch(function (error) {
      renderError('#backupActions', '备份设置读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  
  function pluginsState(data) {
    return {
      entries: Array.isArray(data.entries) ? data.entries : [],
      max: num(data.max, 16),
      mergeSeconds: num(data.mergeSeconds, 3),
      mergeMax: num(data.mergeMax, 10),
    }
  }

  function loadPlugins(force) {
    if (state.plugins && !force) {
      renderPlugins()
      return Promise.resolve()
    }
    return get('/subplugins').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.plugins = pluginsState(data)
      renderPlugins()
    }).catch(function (error) {
      renderError('#pluginsForm', '子插件登记表读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  function findPlugin(id) {
    var entries = state.plugins && state.plugins.entries ? state.plugins.entries : []
    for (var index = 0; index < entries.length; index += 1) {
      if (entries[index].id === id) return entries[index]
    }
    return null
  }

  function pluginErrorText(code) {
    var known = {
      'bad-format': '只收 .tgz / .tar.gz / .js / .mjs / .cjs',
      'bad-gzip': '压缩包坏了，或者不是 gzip',
      'bad-tar': '包里的 tar 结构读不出来',
      'missing-package-json': 'tgz 里没有 package.json',
      'bad-package-json': 'package.json 不是合法 JSON',
      'bad-entry': '入口路径不合法：只收包内相对路径',
      'missing-entry': '清单写的入口文件不在包内',
      'duplicate-id': '这个 id 已被手工登记的条目占用，先在列表里卸载它',
      'builtin-protected': '内置包是仓库资产，只能停用，不能覆盖或卸载',
      'limit-reached': '子插件数量到上限了',
      'write-failed': '写入插件目录失败，看 doctor 的 notes',
      'body-too-large': '包超过 8 MB 上限',
      'missing-filename': '浏览器没把文件名带上来，换一个包再试',
      'subplugins-unavailable': '面板没拿到子插件接口',
      'bad-path': '包里有一个路径想跑出包外',
      'unsupported-entry': '包里含符号链接/硬链接/设备文件，不收',
      'bad-config': '配置必须是 JSON 对象',
      'config-too-large': '配置超过 8 KB，删掉一些再存',
      'defaults-unavailable': '这个插件没有可读取的默认配置（可能是手工登记的旧条目）',
      'account-unsupported': '这个插件没有可清除的平台账号凭据',
      'not-found': '这个子插件已经不在列表里了，刷新看看',
      'bad-action': '面板发了一个不认识的子插件动作',
      'bad-seconds': '等待秒数要在 0–10 之间，填整数',
      'qr-unsupported': '这个包没有扫码登录入口，按下面的字段手动填',
      'qr-session-missing': '扫码会话已失效，重新获取二维码',
      'qr-upstream': '平台没有返回二维码，稍后再试或改用平台后台手工创建凭据',
      'qr-bad-credentials': '扫码成功了，但凭据字段不完整；去平台后台确认后手动填',
      'qr-need-verifycode': '这个微信号需要在手机端完成验证，暂不支持在面板输入验证码；请先在手机端完成验证再试',
      'qr-verify-blocked': '验证码尝试过多，稍后再扫码，或改用平台后台手工凭据',
      'qr-already-bound': '这个微信已经绑定过，但没返回可用凭据；请在平台后台重新扫码或手工填',
      'qr-too-long': '登录链接太长，生成不了二维码',
    }
    return known[code] || code
  }

  
  function base64Of(text) {
    try {
      var bytes = new TextEncoder().encode(text)
      var binary = ''
      for (var index = 0; index < bytes.length; index += 1) binary += String.fromCharCode(bytes[index])
      return btoa(binary)
    } catch (error) {
      return ''
    }
  }

  function readPluginFile(dropped) {
    if (dropped) return dropped
    var input = $('#pluginFile')
    return input && input.files && input.files.length > 0 ? input.files[0] : null
  }

  function setPluginDropActive(active) {
    var zone = $('#pluginDrop')
    if (!zone || !zone.classList) return
    if (active) zone.classList.add('drag')
    else zone.classList.remove('drag')
  }

  function installPlugin(dropped) {
    var file = readPluginFile(dropped)
    if (!file) {
      setNotice('plugins', '先选一个安装包。', true)
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setNotice('plugins', '包超过 8 MB 上限。', true)
      return
    }
    setNotice('plugins', '正在安装：' + file.name + '…')
    fetch(API + '/subplugins/install', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/octet-stream',
        'x-file-name': base64Of(file.name),
      },
      body: file,
    }).then(function (response) {
      return response.json().catch(function () { return { ok: false, error: { code: 'bad-json' } } })
    }).then(function (data) {
      if (data.ok !== true) throw new Error(pluginErrorText(errorCode(data)))
      state.plugins = pluginsState(data)
      setNotice('plugins', '已安装并挂载：' + file.name)
      renderPlugins()
    }).catch(function (error) {
      setNotice('plugins', '没成：' + (error && error.message ? error.message : String(error)), true)
      renderPlugins()
    })
  }

  
  function mutatePlugin(payload, success) {
    post('/subplugins', payload).then(function (data) {
      if (data.ok !== true) throw new Error(pluginErrorText(errorCode(data)))
      state.plugins = pluginsState(data)
      setNotice('plugins', success)
      renderPlugins()
    }).catch(function (error) {
      setNotice('plugins', '没成：' + (error && error.message ? error.message : String(error)), true)
      renderPlugins()
    })
  }

  function togglePlugin(id, enabled) {
    state.ui.pluginRemoveArm = ''
    mutatePlugin({ action: 'toggle', id: id, enabled: enabled }, (enabled ? '已启用：' : '已停用：') + id)
  }

  
  function saveMergeSeconds() {
    var input = $('#pluginMergeSeconds')
    var value = Number(input ? input.value : '')
    var max = state.plugins ? num(state.plugins.mergeMax, 10) : 10
    if (!Number.isFinite(value) || value < 0 || value > max || Math.round(value) !== value) {
      setNotice('plugins', '等待秒数填 0 到 ' + max + ' 之间的整数', true)
      renderPlugins()
      return
    }
    mutatePlugin({ action: 'merge-seconds', seconds: value },
      value === 0 ? '已关闭平台合并，来一条回一条' : '平台合并等待已设为 ' + value + ' 秒')
  }

  function armRemovePlugin(id) {
    state.ui.pluginRemoveArm = id
    setNotice('plugins', '再点一次「确认卸载」才会删除：' + id, true)
    renderPlugins()
  }

  function removePlugin(id) {
    state.ui.pluginRemoveArm = ''
    mutatePlugin({ action: 'remove', id: id }, '已卸载：' + id)
  }

  function pluginSettingsHint(text) {
    var hint = $('#pluginSettingsHint')
    if (hint) hint.textContent = text || ''
  }

  
  
  function closePluginQr() {
    var current = state.ui.pluginQr
    state.ui.pluginQr = null
    if (!current) return
    if (current.timer) clearTimeout(current.timer)
    if (current.session) {
      post('/subplugins', { action: 'qr-cancel', session: current.session }).catch(function () {})
    }
  }

  function closePluginSettings() {
    closePluginQr()
    state.ui.pluginSettings = ''
    state.ui.pluginClearArm = ''
    pluginSettingsHint('')
    var dialog = $('#pluginDialog')
    if (dialog && typeof dialog.open === 'boolean' && dialog.open) dialog.close()
  }

  function paintPluginSettings(item) {
    var body = $('#pluginSettingsBody')
    if (!body) return
    body.innerHTML = V.pluginSettingsHtml(item, state.ui)
  }

  function openPluginSettings(id) {
    var item = findPlugin(id)
    if (item === null) return
    var dialog = $('#pluginDialog')
    if (!dialog) return
    state.ui.pluginRemoveArm = ''
    closePluginQr()
    state.ui.pluginSettings = id
    state.ui.pluginClearArm = ''
    paintPluginSettings(item)
    var title = $('#pluginDialogTitle')
    if (title) title.textContent = item.title || id
    pluginSettingsHint('')
    if (typeof dialog.showModal === 'function') dialog.showModal()
  }

  
  function pluginConfigFromDialog() {
    var body = $('#pluginSettingsBody')
    if (!body) throw new Error('设置面板不在')
    var json = body.querySelector('#pluginConfigJson')
    if (json) {
      var text = String(json.value || '').trim()
      var parsed = text === '' ? {} : JSON.parse(text)
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('配置必须是 JSON 对象')
      }
      return parsed
    }
    var inputs = typeof body.querySelectorAll === 'function' ? body.querySelectorAll('[data-plugin-key]') : []
    var config = {}
    for (var i = 0; i < inputs.length; i++) {
      var input = inputs[i]
      var key = input.getAttribute('data-plugin-key')
      if (!key) continue
      var type = input.getAttribute('data-plugin-type')
      if (type === 'boolean') config[key] = input.checked === true
      else if (type === 'number') {
        var value = Number(input.value)
        if (!Number.isFinite(value)) throw new Error(key + ' 不是数字')
        config[key] = value
      } else config[key] = String(input.value || '')
    }
    return config
  }

  
  function fillPluginConfig(config) {
    var body = $('#pluginSettingsBody')
    if (!body || !config || typeof config !== 'object') return
    var json = body.querySelector('#pluginConfigJson')
    if (json) {
      var current = {}
      try { current = JSON.parse(String(json.value || '{}')) } catch (error) { current = {} }
      if (typeof current !== 'object' || current === null || Array.isArray(current)) current = {}
      var merged = {}
      var key
      for (key in current) if (Object.prototype.hasOwnProperty.call(current, key)) merged[key] = current[key]
      for (key in config) if (Object.prototype.hasOwnProperty.call(config, key)) merged[key] = config[key]
      json.value = JSON.stringify(merged, null, 2)
      return
    }
    var inputs = typeof body.querySelectorAll === 'function' ? body.querySelectorAll('[data-plugin-key]') : []
    for (var i = 0; i < inputs.length; i++) {
      var input = inputs[i]
      var name = input.getAttribute('data-plugin-key')
      if (!name || !Object.prototype.hasOwnProperty.call(config, name)) continue
      var value = config[name]
      var type = input.getAttribute('data-plugin-type')
      if (type === 'boolean') input.checked = value === true
      else if (type === 'number') input.value = String(value === null || value === undefined ? 0 : value)
      else input.value = String(value === null || value === undefined ? '' : value)
    }
  }

  function schedulePluginQrPoll(token) {
    if (!token || state.ui.pluginQr !== token || token.stopped) return
    token.timer = setTimeout(function () { pollPluginQr(token) }, 2000)
  }

  function pollPluginQr(token) {
    if (!token || state.ui.pluginQr !== token || token.stopped) return
    token.timer = null
    post('/subplugins', { action: 'qr-poll', id: token.id, session: token.session }).then(function (data) {
      if (state.ui.pluginQr !== token) return
      if (data.ok !== true) {
        token.stopped = true
        var code = errorCode(data)
        pluginSettingsHint(code === 'qr-session-missing'
          ? '扫码会话已失效，点「换一张」重新获取'
          : '扫码失败：' + pluginErrorText(code))
        return
      }
      if (data.status === 'confirmed') {
        token.stopped = true
        fillPluginConfig(data.config || {})
        pluginSettingsHint('扫码成功，正在保存并重新挂载…')
        savePluginConfig()
        return
      }
      if (data.status === 'expired') {
        token.stopped = true
        pluginSettingsHint('二维码已过期，点「换一张」重新获取')
        return
      }
      pluginSettingsHint(data.status === 'scanned' ? '已扫码，请在手机上确认' : '等待扫码…')
      schedulePluginQrPoll(token)
    }).catch(function (error) {
      if (state.ui.pluginQr !== token) return
      token.stopped = true
      pluginSettingsHint('扫码失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  function startPluginQr() {
    var id = state.ui.pluginSettings
    if (!id) return
    closePluginQr()
    var token = { id: id, session: '', timer: null, stopped: false, starting: true }
    state.ui.pluginQr = token
    pluginSettingsHint('正在获取二维码…')
    post('/subplugins', { action: 'qr-start', id: id }).then(function (data) {
      if (state.ui.pluginQr !== token) return
      if (data.ok !== true) {
        state.ui.pluginQr = null
        pluginSettingsHint('没拿到二维码：' + pluginErrorText(errorCode(data)))
        return
      }
      token.starting = false
      token.session = String(data.session || '')
      var stage = $('#pluginQrStage')
      if (stage) stage.innerHTML = String(data.svg || '')
      var start = $('#pluginSettingsBody [data-settings-action="plugin-qr-start"]')
      if (start) start.textContent = '换一张'
      pluginSettingsHint(data.kind === 'qq' ? '用手机 QQ 扫码，选择要绑定的机器人' : '用微信扫码，并在手机上确认')
      schedulePluginQrPoll(token)
    }).catch(function (error) {
      if (state.ui.pluginQr !== token) return
      state.ui.pluginQr = null
      pluginSettingsHint('没拿到二维码：' + (error && error.message ? error.message : String(error)))
    })
  }

  function savePluginConfig() {
    var id = state.ui.pluginSettings
    if (!id) return
    var config
    try {
      config = pluginConfigFromDialog()
    } catch (error) {
      pluginSettingsHint('没成：' + (error && error.message ? error.message : String(error)))
      return
    }
    post('/subplugins', { action: 'config', id: id, config: config }).then(function (data) {
      if (data.ok !== true) throw new Error(pluginErrorText(errorCode(data)))
      state.plugins = pluginsState(data)
      closePluginSettings()
      setNotice('plugins', '已保存并重挂：' + id)
      renderPlugins()
    }).catch(function (error) {
      pluginSettingsHint('没成：' + (error && error.message ? error.message : String(error)))
    })
  }

  
  function runPluginMaintenance(action, id, okText) {
    if (!id) return
    closePluginQr()
    pluginSettingsHint(action === 'reset' ? '正在恢复默认…' : '正在清除账号…')
    post('/subplugins', { action: action, id: id }).then(function (data) {
      if (data.ok !== true) throw new Error(pluginErrorText(errorCode(data)))
      state.plugins = pluginsState(data)
      closePluginSettings()
      setNotice('plugins', okText + id)
      renderPlugins()
    }).catch(function (error) {
      pluginSettingsHint('没成：' + (error && error.message ? error.message : String(error)))
    })
  }

  function resetPlugin(id) {
    runPluginMaintenance('reset', id || state.ui.pluginSettings, '已恢复默认（登录保留）：')
  }

  
  function armClearPlugin(id) {
    var target = id || state.ui.pluginSettings
    var item = findPlugin(target)
    if (item === null) return
    closePluginQr()
    state.ui.pluginClearArm = target
    paintPluginSettings(item)
    pluginSettingsHint('再点一次「确认清除」才会清掉登录凭据。')
  }

  function clearPluginAccount(id) {
    runPluginMaintenance('clear-account', id || state.ui.pluginSettings, '已清除账号：')
  }

  function loadFiles(force) {
    if (state.files && !force) {
      renderFiles()
      return Promise.resolve()
    }
    
    if (force) state.files = null
    return get('/files/list').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.files = { root: data.root || '', files: Array.isArray(data.files) ? data.files : [], total: num(data.total) }
      renderFiles()
    }).catch(function (error) {
      renderError('#filesBrowser', '附件列表读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  function learnErrorText(data) {
    var code = errorCode(data)
    var labels = {
      'bad-url': '地址不是合法的 http/https 网页',
      'fetch-failed': '抓取失败：网页打不开或返回了错误',
      'empty-page': '没有可读正文或可核验的搜索来源',
      'no-model': '没有可用的模型，蒸馏不了',
      unparseable: '模型的输出没能解析成一条学问',
      'unsupported-claim': '模型给出的事实没有来源编号，已拒绝入库',
      'no-text': '没有可学的正文',
      'no-search': '没有可用的搜索口（先在通用页指定搜索模型）',
      'search-failed': '搜索失败，稍后可以再试一次',
      'no-source': '还没有开搜索或文件夹学习',
      'bad-folder': '文件夹读不了，或还没选',
      'empty-folder': '文件夹里没有可学的新文件',
      'store-unavailable': '学问库不可用',
      'unsupported-file': '这类附件读不出正文',
      'no-caption': '这张图没有描述，学不了',
    }
    var message = data && data.error && data.error.message
    
    if ((code === 'search-failed' || code === 'bad-folder' || code === 'empty-page') && message) return String(message)
    return labels[code] || code || (message ? String(message) : '未知错误')
  }

  function loadLearn(force) {
    if (state.learn && !force) {
      renderLearn()
      return Promise.resolve()
    }
    if (force) state.learn = null
    return get('/learn?limit=100').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.learn = {
        entries: Array.isArray(data.entries) ? data.entries : [],
        status: data.status || {},
        auto: data.auto || {},
        autoStatus: data.autoStatus || {},
      }
      renderLearn()
    }).catch(function (error) {
      renderError('#learnBrowser', '学问读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  
  function saveLearnAuto(patch, after, notice) {
    post('/learn/auto', patch).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      if (state.learn) {
        state.learn.auto = data.auto || Object.assign({}, state.learn.auto, patch)
        state.learn.autoStatus = data.status || state.learn.autoStatus
      }
      setNotice('learn', notice || '自主学习设置已保存')
      if (after) after()
      renderLearn()
    }).catch(function (error) {
      setNotice('learn', '自主学习设置保存失败：' + (error && error.message ? error.message : String(error)), true)
      renderLearn()
    })
  }

  function toggleAutoLearn() {
    var auto = state.learn && state.learn.auto
    if (!auto) return
    saveLearnAuto({ enabled: auto.enabled !== true })
  }

  function toggleAutoSearch() {
    var auto = state.learn && state.learn.auto
    if (!auto) return
    saveLearnAuto({ searchEnabled: auto.searchEnabled === false })
  }

  function toggleAutoFolder() {
    var auto = state.learn && state.learn.auto
    if (!auto) return
    var next = auto.folderEnabled !== true
    saveLearnAuto(
      { folderEnabled: next },
      null,
      next && String(auto.localFolder || '') === ''
        ? '文件夹学习已开；先去「本地」模式选一个文件夹'
        : null,
    )
  }

  
  function saveLearnFolder(text, notice) {
    var folder = String(text || '').trim()
    var auto = state.learn && state.learn.auto
    if (!auto) return
    if (String(auto.localFolder || '').trim() === folder) {
      state.ui.learnFolder = null
      renderLearn()
      return
    }
    saveLearnAuto(
      { localFolder: folder },
      function () { state.ui.learnFolder = null },
      notice || '文件夹路径已保存',
    )
  }

  function toggleLearnSelf() {
    var auto = state.learn && state.learn.auto
    if (!auto) return
    saveLearnAuto({ inventKeyword: auto.inventKeyword !== true })
  }

  
  function saveLearnKeywords(el) {
    var text = String((el && el.value) || '')
    state.ui.learnKeywords = text
    var list = text.split(/[,，、\n]/u)
      .map(function (item) { return item.replace(/\s+/gu, ' ').trim() })
      .filter(function (item, index, all) { return item !== '' && all.indexOf(item) === index })
    var current = state.learn && state.learn.auto && Array.isArray(state.learn.auto.keywords)
      ? state.learn.auto.keywords
      : []
    if (JSON.stringify(list) === JSON.stringify(current)) {
      state.ui.learnKeywords = null
      renderLearn()
      return
    }
    saveLearnAuto({ keywords: list }, function () { state.ui.learnKeywords = null })
  }

  function addLearn() {
    if (state.ui.learnBusy) return
    var mode = state.ui.learnMode === 'search' || state.ui.learnMode === 'local' ? state.ui.learnMode : 'text'
    if (mode === 'local') {
      var folder = String(state.ui.learnFolder || '').trim()
      if (folder === '') {
        state.ui.learnNote = '先选一个文件夹，或粘贴文件夹的绝对路径'
        renderLearn()
        return
      }
      state.ui.learnBusy = true
      state.ui.learnNote = '正在扫文件夹、挑文件…'
      renderLearn()
      post('/learn/folder', { path: folder }).then(function (data) {
        if (data.ok !== true) throw new Error(learnErrorText(data))
        var learned = Array.isArray(data.learned) ? data.learned : []
        var scanned = num(data.scanned)
        var skipped = num(data.skipped)
        var selected = Array.isArray(data.selected) ? data.selected : []
        state.ui.learnBusy = false
        state.ui.learnConfirm = null
        state.ui.learnNote = learned.length === 0
          ? (selected.length === 0
            ? '这个文件夹里没有没看过的文本文件' + (skipped > 0 ? '（已跳过 ' + skipped + ' 个看过的）' : '')
            : selfRef() + '看了 ' + selected.map(function (name) { return '「' + name + '」' }).join('、') + '，没有值得留的')
          : '学到：' + learned.map(function (item) { return item.title }).join('、') +
            (selected.length > 0 ? '（来自 ' + selected.join('、') + '）' : '') +
            (skipped > 0 ? '；跳过 ' + skipped + ' 个看过的' : (scanned > 0 ? '（扫了 ' + scanned + ' 个文件）' : ''))
        loadLearn(true)
      }).catch(function (error) {
        state.ui.learnBusy = false
        state.ui.learnNote = '文件夹学习失败：' + (error && error.message ? error.message : String(error))
        renderLearn()
      })
      return
    }
    var input = String(state.ui.learnInput || '').trim()
    if (input === '') {
      state.ui.learnNote = mode === 'search'
        ? '先输入一个要搜的关键词'
        : '先贴一个网址或一段话；要学附件就拖进下面的框'
      renderLearn()
      return
    }
    
    var payload = mode === 'search'
      ? { search: input }
      : (/^https?:\/\//i.test(input) ? { url: input } : { text: input })
    state.ui.learnBusy = true
    state.ui.learnNote = mode === 'search' ? '正在用宿主搜索读结果列表、整合…' : '正在蒸馏…'
    renderLearn()
    post('/learn', payload).then(function (data) {
      if (data.ok !== true) throw new Error(learnErrorText(data))
      var learned = Array.isArray(data.learned) ? data.learned : []
      state.ui.learnBusy = false
      state.ui.learnConfirm = null
      state.ui.learnInput = ''
      state.ui.learnNote = learned.length === 0
        ? selfRef() + '觉得这份材料没有可留的，没入库'
        : '学到：' + learned.map(function (item) { return item.title }).join('、')
      loadLearn(true)
    }).catch(function (error) {
      state.ui.learnBusy = false
      state.ui.learnNote = '学习失败：' + (error && error.message ? error.message : String(error))
      renderLearn()
    })
  }

  
  var TIC_FILE_LIMIT = 3000 
  var TIC_FILE_EXT = /\.(?:txt|md|markdown|json|jsonl|csv|tsv|xml|ya?ml|log|ini|toml|conf|cfg|js|jsx|ts|tsx|mjs|cjs|py|rb|go|rs|java|c|h|cpp|hpp|css|scss|html?|sql|sh|bat|ps1|diff|patch)$/i

  function ticInputValue(id) {
    var el = document.getElementById(id)
    return el && typeof el.value === 'string' ? el.value.trim() : ''
  }

  function ticFileReadable(file) {
    var name = String(file && file.name ? file.name : '')
    var type = String(file && file.type ? file.type : '')
    return TIC_FILE_EXT.test(name) || type.indexOf('text/') === 0
  }

  function readTicFile(file) {
    if (file && typeof file.text === 'function') return file.text()
    return new Promise(function (resolve, reject) {
      if (typeof FileReader === 'undefined') return reject(new Error('这个窗口不能读本地文件'))
      var reader = new FileReader()
      reader.onload = function () { resolve(String(reader.result || '')) }
      reader.onerror = function () { reject(reader.error || new Error('读不出这个文件')) }
      reader.readAsText(file, 'utf-8')
    })
  }

  function learnTicFile(file) {
    if (!file) return
    var name = String(file.name || '文件')
    if (!ticFileReadable(file)) {
      return setNotice('persona-tic', '「' + name + '」不是能直接读的文本文件，换 txt / md / csv 这类再试', true)
    }
    if (file.size === 0) return setNotice('persona-tic', '「' + name + '」是空文件', true)
    if (typeof file.size === 'number' && file.size > 2 * 1024 * 1024) {
      return setNotice('persona-tic', '「' + name + '」太大，先截到 2MB 以下再学', true)
    }
    var voice = ticInputValue('ticVoice')
    setNotice('persona-tic', '正在读「' + name + '」…')
    readTicFile(file).then(function (raw) {
      var text = String(raw || '').trim()
      if (text === '') throw new Error('文件里没有可读的正文')
      var clipped = text.length > TIC_FILE_LIMIT
      if (clipped) text = text.slice(0, TIC_FILE_LIMIT)
      return post('/tic/learn', {
        text: text,
        sourceName: name,
        ...(voice === '' ? {} : { voice: voice }),
      }).then(function (data) {
        if (data.ok !== true) throw new Error(learnErrorText(data))
        setNotice('persona-tic', ticLearnedText(data.learned) + (clipped ? '（文件较长，只读前 ' + TIC_FILE_LIMIT + ' 字）' : ''))
        loadPersona(true)
      })
    }).catch(function (error) {
      setNotice('persona-tic', '文件学习失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function ticLearnedText(entries) {
    var list = Array.isArray(entries) ? entries : []
    return list.length === 0 ? '没学到新的口头禅' : '学到：' + list.map(function (item) { return '「' + item.text + '」' }).join('、')
  }

  function learnTicText() {
    var text = ticInputValue('ticText')
    if (text === '') return setNotice('persona-tic', '先贴一段话', true)
    var voice = ticInputValue('ticVoice')
    setNotice('persona-tic', '正在认口癖…')
    post('/tic/learn', voice === '' ? { text: text } : { text: text, voice: voice }).then(function (data) {
      if (data.ok !== true) throw new Error(learnErrorText(data))
      setNotice('persona-tic', ticLearnedText(data.learned))
      loadPersona(true)
    }).catch(function (error) {
      setNotice('persona-tic', '学习失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function learnTicSearch() {
    var search = ticInputValue('ticSearch')
    if (search === '') return setNotice('persona-tic', '先输入一个关键词', true)
    var voice = ticInputValue('ticVoice')
    setNotice('persona-tic', '正在搜索并认口癖…')
    post('/tic/learn', voice === '' ? { search: search } : { search: search, voice: voice }).then(function (data) {
      if (data.ok !== true) throw new Error(learnErrorText(data))
      setNotice('persona-tic', ticLearnedText(data.learned))
      loadPersona(true)
    }).catch(function (error) {
      setNotice('persona-tic', '学习失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function learnTicFolder() {
    var voice = ticInputValue('ticVoice')
    setNotice('persona-tic', '正在打开文件夹选择…')
    post('/tic/folder/pick', {}).then(function (data) {
      if (data.ok !== true) throw new Error(learnErrorText(data))
      var dir = String(data.dir || '')
      if (dir === '') return setNotice('persona-tic', '已取消')
      setNotice('persona-tic', '正在扫文件夹、挑文件…')
      return post('/tic/folder', voice === '' ? { path: dir } : { path: dir, voice: voice })
    }).then(function (data) {
      if (!data) return
      if (data.ok !== true) throw new Error(learnErrorText(data))
      var learned = Array.isArray(data.learned) ? data.learned : []
      var selected = Array.isArray(data.selected) ? data.selected : []
      var skipped = num(data.skipped)
      setNotice('persona-tic', learned.length === 0
        ? (selected.length === 0 ? '这个文件夹里没有没看过的文本文件' : selfRef() + '看了 ' + selected.join('、') + '，没有学到新的口头禅') + (skipped > 0 ? '（跳过 ' + skipped + ' 个看过的）' : '')
        : ticLearnedText(learned) + (selected.length > 0 ? '（来自 ' + selected.join('、') + '）' : ''))
      loadPersona(true)
    }).catch(function (error) {
      setNotice('persona-tic', '文件夹学习失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function removeTic(text) {
    post('/tic/remove', { text: text }).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      setNotice('persona-tic', '已去除一条口头禅。')
      loadPersona(true)
    }).catch(function (error) {
      setNotice('persona-tic', '去除失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function rollbackTic(version) {
    post('/tic/rollback', { version: version }).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      setNotice('persona-tic', '已回档到口头禅快照 v' + version + '。')
      loadPersona(true)
    }).catch(function (error) {
      setNotice('persona-tic', '回档失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }


  
  function pickLearnFolder() {
    if (state.ui.learnBusy) return
    state.ui.learnNote = '正在打开文件夹选择…'
    renderLearn()
    post('/learn/folder/pick', {}).then(function (data) {
      if (data.ok !== true) throw new Error(learnErrorText(data))
      var dir = String(data.dir || '')
      if (dir === '') {
        state.ui.learnNote = '已取消'
        renderLearn()
        return
      }
      state.ui.learnFolder = dir
      state.ui.learnNote = '已选：' + dir
      saveLearnFolder(dir)
    }).catch(function (error) {
      state.ui.learnNote = '选文件夹失败：' + (error && error.message ? error.message : String(error))
      renderLearn()
    })
  }

  
  function uploadLearnFile(file) {
    if (!file || state.ui.learnBusy) return
    if (file.size === 0) {
      state.ui.learnNote = '这个文件是空的'
      renderLearn()
      return
    }
    state.ui.learnBusy = true
    state.ui.learnNote = '正在学：' + file.name
    renderLearn()
    var name = b64Header(file.name || '附件')
    var mime = b64Header(file.type || 'application/octet-stream')
    fetch(API + '/learn/upload', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/octet-stream', 'x-file-name': name, 'x-file-mime': mime },
      body: file,
    }).then(function (response) {
      return response.json().catch(function () { return { ok: false, error: { code: 'bad-json' } } })
    }).then(function (data) {
      if (data.ok !== true) throw new Error(learnErrorText(data))
      var learned = Array.isArray(data.learned) ? data.learned : []
      state.ui.learnBusy = false
      state.ui.learnConfirm = null
      state.ui.learnNote = learned.length === 0
        ? selfRef() + '觉得这份附件没有可留的，没进附件库'
        : '学到：' + learned.map(function (item) { return item.title }).join('、') + '（附件已入库）'
      loadLearn(true)
    }).catch(function (error) {
      state.ui.learnBusy = false
      state.ui.learnNote = '学习失败：' + (error && error.message ? error.message : String(error))
      renderLearn()
    })
  }

  function b64Header(text) {
    return btoa(String.fromCharCode.apply(null, new TextEncoder().encode(text)))
  }

  function pasteLearn() {
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      state.ui.learnNote = '这个窗口不支持一键粘贴，请用 Ctrl+V'
      renderLearn()
      return
    }
    navigator.clipboard.readText().then(function (text) {
      if (!text) {
        state.ui.learnNote = '剪贴板是空的'
      } else if (state.ui.learnMode === 'local') {
        state.ui.learnFolder = text.trim()
        state.ui.learnNote = '已粘贴文件夹路径'
        saveLearnFolder(text.trim())
      } else {
        state.ui.learnInput = text
        state.ui.learnNote = '已粘贴 ' + text.length + ' 字'
      }
      renderLearn()
    }).catch(function () {
      state.ui.learnNote = '浏览器拒绝了读剪贴板，请用 Ctrl+V'
      renderLearn()
    })
  }

  function clearLearn() {
    if (state.ui.learnMode === 'local') {
      state.ui.learnFolder = ''
      saveLearnFolder('', '文件夹路径已清空')
    } else {
      state.ui.learnInput = ''
    }
    state.ui.learnNote = ''
    renderLearn()
  }

  function removeLearn(id) {
    if (state.ui.learnConfirm !== id) {
      state.ui.learnConfirm = id
      state.ui.learnNote = '再点一次「确认删除」'
      renderLearn()
      return
    }
    state.ui.learnConfirm = null
    post('/learn/remove', { id: id }).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.ui.learnNote = '已删除'
      loadLearn(true)
    }).catch(function (error) {
      state.ui.learnNote = '删除失败：' + (error && error.message ? error.message : String(error))
      renderLearn()
    })
  }

  function loadDebug(force) {
    var kind = state.ui.traceKind || 'all'
    if (state.trace && state.debug && state.doctor && !force && (state.trace.kind || 'all') === kind) {
      renderDebug()
      return Promise.resolve()
    }
    var traceQuery = '/trace?limit=50' + (kind === 'all' ? '' : '&kind=' + encodeURIComponent(kind))
    return Promise.all([get(traceQuery), get('/debug'), get('/doctor')]).then(function (result) {
      var trace = result[0], debug = result[1], doctor = result[2]
      if (trace.ok !== true || debug.ok !== true || doctor.ok !== true) throw new Error('debug')
      state.trace = trace
      state.debug = debug
      state.doctor = doctor
      renderDebug()
    }).catch(function (error) {
      renderError('#debugHeader', '调试数据读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  function renderUpdate() {
    setHtml('#updatePillSlot', updatePillHtml(state.update))
    if (state.tab === 'about') renderAbout()
  }

  
  function loadUpdate(force) {
    if (state.update && force !== true) {
      renderUpdate()
      return Promise.resolve(state.update)
    }
    if (force === true && state.update) {
      state.update.checking = true
      renderUpdate()
    }
    return get('/update' + (force === true ? '?refresh=1' : '')).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.update = data
      renderUpdate()
      return data
    }).catch(function (error) {
      state.update = {
        state: 'error',
        local: state.config && state.config.version ? state.config.version : '',
        latest: null,
        url: null,
        checkedAt: null,
        checking: false,
        dismissed: false,
        error: error && error.message ? error.message : String(error),
      }
      renderUpdate()
      return state.update
    })
  }

  
  function openUpdateNotes() {
    var update = state.update || {}
    if (!update.latest) return
    state.updateNotes = null
    renderUpdateNotes()
    var dialog = $('#updateNotesDialog')
    if (dialog && typeof dialog.showModal === 'function' && dialog.open !== true) dialog.showModal()
    get('/update/notes?version=' + encodeURIComponent(update.latest)).then(function (data) {
      if (state.update && state.update.latest !== update.latest) return
      state.updateNotes = data && data.ok === true ? data : { error: errorCode(data) }
      renderUpdateNotes()
    }).catch(function (error) {
      state.updateNotes = { error: error && error.message ? error.message : String(error) }
      renderUpdateNotes()
    })
  }

  function renderUpdateNotes() {
    var update = state.update || {}
    var title = $('#updateNotesTitle')
    if (title) title.textContent = update.latest ? 'v' + update.latest : '新版本'
    var sub = $('#updateNotesSub')
    if (sub) {
      var bits = []
      if (update.local) bits.push('本机 v' + update.local)
      if (update.checkedAt) bits.push('检测于 ' + fmtDateTime(update.checkedAt))
      sub.textContent = bits.length ? bits.join(' · ') : '来自 GitHub Release'
    }
    setHtml('#updateNotesBody', updateNotesHtml(update, state.updateNotes))
    var source = $('#updateNotesSource')
    if (source) {
      var notesUrl = state.updateNotes && state.updateNotes.url
      if (notesUrl) {
        source.setAttribute('href', notesUrl)
        source.style.display = ''
      } else {
        source.style.display = 'none'
      }
    }
    var link = $('#updateNotesDownload')
    if (!link) return
    if (update.url) {
      link.setAttribute('href', update.url)
      link.style.display = ''
    } else {
      link.style.display = 'none'
    }
  }

  function closeUpdateNotes() {
    var dialog = $('#updateNotesDialog')
    if (dialog && typeof dialog.close === 'function' && dialog.open !== false) dialog.close()
    state.updateNotes = null
  }

  function bindUpdateNotes() {
    var dialog = $('#updateNotesDialog')
    if (!dialog) return
    var close = $('#updateNotesClose')
    if (close) close.addEventListener('click', closeUpdateNotes)
    var done = $('#updateNotesDone')
    if (done) done.addEventListener('click', closeUpdateNotes)
    dialog.addEventListener('close', function () { state.updateNotes = null })
  }

  function loadAbout(force) {    if (state.config && state.doctor && !force) {
      renderAbout()
      return Promise.resolve()
    }
    return Promise.all([get('/config'), get('/doctor')]).then(function (result) {
      var config = result[0], doctor = result[1]
      if (config.ok !== true || doctor.ok !== true) throw new Error('about')
      state.config = config
      state.doctor = doctor
      renderAbout()
    }).catch(function (error) {
      renderError('#aboutInfo', '关于页读取失败：' + (error && error.message ? error.message : String(error)))
    })
  }

  function startDebugTimer() {
    if (debugTimer !== null) return
    debugTimer = setInterval(function () {
      if (state.tab === 'debug') loadDebug(true)
    }, REFRESH_MS)
  }

  function stopDebugTimer() {
    if (debugTimer === null) return
    clearInterval(debugTimer)
    debugTimer = null
  }

  
  function activate(tab, refresh) {
    if (tab !== 'factaudit') clearAuditPoll()
    state.tab = tab
    
    if (tab !== 'people' && state.ui.personWho !== '') closePerson()
    var reload = refresh === true
    var pending = null
    if (tab === 'general' || tab === 'persona') loadPersona(reload)
    else if (tab === 'life') loadLife(reload)
    if (tab === 'general') { loadVision(reload); loadModel(reload); loadDataDir(reload); if (state.modelAssets) loadModelAssets() }
    else if (tab === 'memory') loadMemory(reload)
    else if (tab === 'people') loadPeople(reload)
    else if (tab === 'factaudit') { loadFactAudit(reload); loadCalibration(reload); loadModel(reload) }
    else if (tab === 'files') loadFiles(reload)
    else if (tab === 'learn') loadLearn(reload)
    else if (tab === 'backup') loadBackup(reload)
    else if (tab === 'plugins') { loadPlugins(reload); loadAliases(reload) }
    else if (tab === 'debug') {
      loadDebug(reload)
      startDebugTimer()
    } else if (tab === 'about') pending = loadAbout(reload)
    if (tab !== 'debug') {
      stopDebugTimer()
      hideTraceTip()
    }
    return pending
  }

  
  function paneEditing() {
    var el = document.activeElement
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return true
    if (state.ui.profileDirty || state.ui.ownerDirty) return true
    if (traceTipEl && traceTipEl.classList.contains('open')) return true
    return false
  }

  
  function reloadCurrent() {
    var tab = state.tab
    if (tab === 'debug' || tab === 'plugins' || tab === 'stars' || tab === 'map') return
    if (tab === 'general' || tab === 'persona') loadPersona(true)
    else if (tab === 'life') loadLife(true)
    if (tab === 'general') { loadVision(true); loadModel(true); loadDataDir(true) }
    else if (tab === 'memory') loadMemory(true)
    else if (tab === 'people') loadPeople(true)
    else if (tab === 'factaudit') loadFactAudit(true)
    else if (tab === 'files') loadFiles(true)
    else if (tab === 'learn') loadLearn(true)
    else if (tab === 'backup') loadBackup(true)
    else if (tab === 'about') loadAbout(true)
  }

  function startDataTimer() {
    if (dataTimer !== null) return
    dataTimer = setInterval(function () {
      
      if (document.visibilityState !== 'visible') return
      if (paneEditing()) return
      reloadCurrent()
    }, DATA_REFRESH_MS)
  }


  function toggleWake(key) {
    var wake = state.persona && state.persona.wake
    if (!wake) return
    var next = wake[key] !== true
    post('/wake', { [key]: next }).then(function (data) {
      if (data.ok !== true) {
        setNotice('general-wake', '未保存：' + errorCode(data), true)
        return
      }
      state.persona.wake = data.wake || Object.assign({}, wake, { [key]: next })
      setNotice('general-wake', '唤醒设置已保存')
      setHtml('#generalWake', behaviorHtml(state.persona.wake, state.notices))
    }).catch(function (error) {
      setNotice('general-wake', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function saveLife(patch, message) {
    var current = state.persona && state.persona.life
    if (current) {
      var keys = Object.keys(patch || {})
      var unchanged = keys.length > 0 && keys.every(function (key) { return current[key] === patch[key] })
      if (unchanged) {
        setNotice('general-life', '没有改动')
        return Promise.resolve(true)
      }
    }
    setNotice('general-life', '保存中…')
    return post('/life/settings', patch).then(function (data) {
      if (data.ok !== true) {
        if (errorCode(data) === 'no-valid-field') {
          loadPersona(true).then(function () { setNotice('general-life', '没有改动；已按当前设置刷新') })
          return false
        }
        setNotice('general-life', '未保存：' + errorCode(data), true)
        return false
      }
      if (state.persona) state.persona.life = data.life || state.persona.life
      setNotice('general-life', message || '生活设置已保存')
      renderGeneral()
      return true
    }).catch(function (error) {
      setNotice('general-life', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      return false
    })
  }

  function toggleLife() {
    if (!state.persona) return
    
    
    loadPersona(true).then(function () {
      var life = state.persona && state.persona.life
      if (!life) return
      saveLife({ enabled: life.enabled !== true }, life.enabled === true ? '已关闭：不再取新 case，她自己的时间也停' : '已开启：' + selfRef() + '会有自己的时间')
    })
  }

  
  function toggleLifeQuiet() {
    if (!state.persona) return
    loadPersona(true).then(function () {
      var life = state.persona && state.persona.life
      if (!life) return
      var on = life.quietEnabled !== false
      saveLife({ quietEnabled: !on }, on ? '静默时段已关：主动说话只按冷却基数' : '静默时段已开：主动说话冷却在窗内 ×2')
    })
  }

  
  function toggleLifeWorld() {
    if (!state.persona) return
    loadPersona(true).then(function () {
      var life = state.persona && state.persona.life
      if (!life) return
      var on = life.worldEnabled !== false
      saveLife({ worldEnabled: !on }, on ? '岛景已关：只显示兜底日常，不写岛景、不查新闻' : '岛景已开：每天由模型写六条岛景并检索一次新闻')
    })
  }

  function toggleReject() {
    if (!state.persona) return
    
    
    loadPersona(true).then(function () {
      var reject = state.persona && state.persona.reject
      if (!reject) return
      var enabling = reject.enabled !== true
      post('/reject', { enabled: enabling }).then(function (data) {
        if (data.ok !== true) return setNotice('general-reject', '未保存：' + errorCode(data), true)
        if (state.persona) {
          state.persona.reject = data.reject || Object.assign({}, reject, { enabled: enabling })
          state.persona.rejectStats = data.stats || state.persona.rejectStats
        }
        setNotice('general-reject', enabling ? '已开启：非 JSON 输出会打回重试' : '已关闭：散文会按旧兜底发出')
        setHtml('#generalReject', rejectHtml(state.persona && state.persona.reject, state.persona && state.persona.rejectStats, state.notices, state.ui))
      }).catch(function (error) {
        setNotice('general-reject', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
    }).catch(function (error) {
      setNotice('general-reject', '读取当前设置失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function saveLifeClock(field, value) {
    var text = String(value || '').trim()
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text)) {
      setNotice('general-life', '静默时间要写成 HH:MM，例如 22:00', true)
      return
    }
    var current = state.persona && state.persona.life
    if (current && current[field] === text) {
      setNotice('general-life', '没有改动')
      return
    }
    saveLife({ [field]: text }, field === 'quietFrom' ? '静默起点已保存' : '静默终点已保存')
  }

  function toggleDiary() {
    var diary = state.persona && state.persona.diary
    if (!diary) return
    var next = diary.enabled !== true
    setNotice('memory-diary', '保存中…')
    post('/diary', { enabled: next }).then(function (data) {
      if (data.ok !== true) {
        setNotice('memory-diary', '未保存：' + errorCode(data), true)
        return
      }
      if (state.persona) state.persona.diary = data.diary || Object.assign({}, diary, { enabled: next })
      setNotice('memory-diary', next ? '已开启：每天结束写一篇' : '已关闭：不再自动写，已有日记都留着')
      renderMemory()
    }).catch(function (error) {
      setNotice('memory-diary', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function saveVision(patch, rerender) {
    if (!state.vision) return
    setNotice('general-vision', '保存中…')
    post('/vision', patch).then(function (data) {
      if (data.ok !== true) return setNotice('general-vision', '未保存：' + errorCode(data), true)
      state.vision = { model: data.model, send: data.send }
      setNotice('general-vision', '已保存'); if (rerender) renderGeneral()
    }).catch(function (error) { setNotice('general-vision', '保存失败：' + (error && error.message ? error.message : String(error)), true) })
  }

  function toggleVision(key) {
    if (!state.vision) return
    if (key === 'vision:autoCompress') saveVision({ send: { autoCompress: state.vision.send.autoCompress !== true } }, true)
    else if (key === 'vision:fetchOriginal') saveVision({ send: { fetchOriginal: state.vision.send.fetchOriginal === false } }, true)
  }

  
  function saveWeather(patch, notice) {
    if (!state.persona) return Promise.resolve()
    setNotice('general-weather', '保存中…')
    return post('/weather', patch).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.persona.weather = data.weather || state.persona.weather
      if (data.status) state.persona.weatherStatus = data.status
      var located = data.locatedDistrict ? data.locatedCity + ' · ' + data.locatedDistrict : data.locatedCity
      var suffix = ''
      if (data.status && data.status.text) suffix = '，天气已刷新'
      else if (data.status && data.status.error) suffix = '，天气刷新失败'
      setNotice('general-weather', located ? '已定位到 ' + located + suffix : (notice || '已保存'))
      renderGeneral()
    }).catch(function (error) {
      setNotice('general-weather', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function toggleWeather() {
    var weather = state.persona && state.persona.weather
    if (!weather) return
    var enabling = weather.enabled !== true
    saveWeather({ enabled: enabling }, enabling ? '已开启：正在取一次天气' : '已关闭天气').then(function () {
      if (enabling && weather.mode === 'auto') locateWeather()
    })
  }

  function setWeatherMode(value) {
    if (!state.persona || !state.persona.weather) return
    if (value === 'auto') {
      
      locateWeather()
      return
    }
    saveWeather({ mode: 'manual' }, '已切到手动输入')
  }

  function locateWeather() {
    if (!state.persona || !state.persona.weather) return
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNotice('general-weather', '这台机器没有浏览器定位能力，请改用手动输入', true)
      return
    }
    setNotice('general-weather', '正在定位…')
    navigator.geolocation.getCurrentPosition(function (position) {
      saveWeather({
        mode: 'auto',
        lat: position.coords.latitude,
        lon: position.coords.longitude,
      }, '已定位')
    }, function (error) {
      setNotice('general-weather', '定位失败（' + (error && error.message ? error.message : '未授权') + '）；可改用手动输入', true)
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
  }

  function saveWeatherCity(value) {
    if (!state.persona || !state.persona.weather) return
    var city = typeof value === 'string' ? value.trim() : ''
    saveWeather({ mode: 'manual', city: city }, city === '' ? '已清空城市，天气不再显示' : '已保存城市：' + city)
  }

  
  function toggleDrift() {
    var drift = state.persona && state.persona.drift
    if (!drift) return
    var next = drift.enabled === false
    post('/drift', { enabled: next }).then(function (data) {
      if (data.ok !== true) return setNotice('persona-drift', '未保存：' + errorCode(data), true)
      if (state.persona) state.persona.drift = data.drift || Object.assign({}, drift, { enabled: next })
      setNotice('persona-drift', next ? '已启用：' + selfRef() + '会继续长出新的一面' : '已停用：不再长出新的一面；观察态与长期态都保留')
      renderPersona()
    }).catch(function (error) {
      setNotice('persona-drift', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function toggleTic() {
    var tic = state.persona && state.persona.tic
    if (!tic) return
    var next = tic.enabled === false
    post('/tic', { enabled: next }).then(function (data) {
      if (data.ok !== true) return setNotice('persona-tic', '未保存：' + errorCode(data), true)
      if (state.persona) state.persona.tic = data.tic || Object.assign({}, tic, { enabled: next })
      setNotice('persona-tic', next ? '已启用：' + selfRef() + '会学新的口头禅' : '已停用：不再学新的；已经学到的照常注入')
      renderPersona()
    }).catch(function (error) {
      setNotice('persona-tic', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function saveVisionModel(pick) {
    if (!state.vision) return
    saveVision({ model: pick
      ? { mode: 'custom', provider: pick.provider, model: pick.model }
      : { mode: 'follow', provider: '', model: '' } }, false)
  }

  function saveModelSearch(pick) {
    var current = state.model && state.model.searchModel ? state.model.searchModel : { mode: 'follow', provider: '', model: '', official: false }
    saveModel({
      searchModel: Object.assign({}, current, pick
        ? { mode: 'custom', provider: pick.provider, model: pick.model }
        : { mode: 'follow', provider: '', model: '' }),
    }, false)
  }

  
  function toggleModelOfficialSearch() {
    if (!state.model) return
    var current = state.model.searchModel || { mode: 'follow', provider: '', model: '', official: false }
    saveModel({ searchModel: Object.assign({}, current, { official: current.official !== true }) }, false)
  }

  
  function saveSearchSource() {
    if (!state.model) return
    var provider = $('#generalModel [data-settings-input="ss-provider"]')
    var urlInput = $('#generalModel [data-settings-input="ss-url"]')
    var keyInput = $('#generalModel [data-settings-input="ss-key"]')
    var providerId = provider ? String(provider.value || '').trim() : ''
    var url = urlInput ? String(urlInput.value || '').trim() : ''
    var key = keyInput ? String(keyInput.value || '').trim() : ''
    if (providerId === '') return setNotice('general-model', '先选 provider', true)
    if (!/^https?:\/\//iu.test(url)) return setNotice('general-model', '搜索源地址要以 http:// 或 https:// 开头', true)
    var list = (Array.isArray(state.model.searchSources) ? state.model.searchSources : []).filter(function (one) {
      return one && one.provider !== providerId
    })
    list.push({ provider: providerId, url: url, key: key })
    postSearchSources(list, '已保存搜索源')
  }

  function deleteSearchSource(provider) {
    if (!state.model || !provider) return
    var list = (Array.isArray(state.model.searchSources) ? state.model.searchSources : []).filter(function (one) {
      return one && one.provider !== provider
    })
    postSearchSources(list, '已删除搜索源')
  }

  function postSearchSources(list, okText) {
    if (!state.model) return
    setNotice('general-model', '保存中…')
    post('/model', { searchSources: list }).then(function (data) {
      if (data.ok !== true) return setNotice('general-model', '未保存：' + errorCode(data), true)
      state.model.searchSources = Array.isArray(data.searchSources) ? data.searchSources : list
      setNotice('general-model', okText)
      setHtml('#generalModel', modelHtml(state.model, state.notices))
    }).catch(function (error) {
      setNotice('general-model', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function saveBrainPatch(patch) {
    if (!state.model) return
    setNotice('general-vision', '保存中…')
    post('/model', { brainModel: patch }).then(function (data) {
      if (data.ok !== true) return setNotice('general-vision', '未保存：' + errorCode(data), true)
      state.model.brainModel = data.brainModel || patch
      setNotice('general-vision', '已保存')
      loadModel(true)
    }).catch(function (error) { setNotice('general-vision', '保存失败：' + (error && error.message ? error.message : String(error)), true) })
  }

  function saveModelBrain(pick) {
    saveBrainPatch({
      mode: pick ? 'custom' : 'follow',
      provider: pick ? pick.provider : '',
      model: pick ? pick.model : '',
    })
  }

  
  function saveFactCheck(patch) {
    if (!state.model) return
    var current = state.model.factCheck || { mode: 'off', threshold: 0.9 }
    var next = {
      mode: patch.mode !== undefined ? patch.mode : current.mode,
      threshold: patch.threshold !== undefined ? patch.threshold : current.threshold,
    }
    setNotice('fact-review', '保存中…')
    post('/model', { factCheck: next }).then(function (data) {
      if (data.ok !== true) return setNotice('fact-review', '未保存：' + errorCode(data), true)
      state.model.factCheck = data.factCheck || next
      state.model.factCheckStatus = data.factCheckStatus || state.model.factCheckStatus
      setNotice('fact-review', '已保存')
      renderFactReview()
    }).catch(function (error) { setNotice('fact-review', '保存失败：' + (error && error.message ? error.message : String(error)), true) })
  }

  function toggleFactCheck() {
    var current = state.model && state.model.factCheck ? state.model.factCheck : { mode: 'off', threshold: 0.9 }
    saveFactCheck({ mode: current.mode === 'local' ? 'off' : 'local' })
  }

  function uploadModel(kind, file) {
    if (!file) return
    var noticeKey = kind === 'fact' ? 'fact-review' : 'general-search'
    if (!/\.zip$/i.test(file.name || '')) {
      setNotice(noticeKey, '只接受 .zip 模型包', true)
      return
    }
    setNotice(noticeKey, '上传并替换中…（几百 MB 的模型可能要几十秒）')
    fetch(API + '/model/upload/' + kind, {
      method: 'POST',
      headers: { 'content-type': 'application/zip' },
      credentials: 'same-origin',
      body: file,
    }).then(function (response) {
      return response.json().catch(function () { return { ok: false, error: { code: 'bad-json' } } })
    }).then(function (data) {
      if (data.ok !== true) {
        var message = data.error && data.error.message ? data.error.message : errorCode(data)
        return setNotice(noticeKey, '未替换：' + message, true)
      }
      if (kind === 'fact') {
        if (state.model) state.model.factCheckStatus = data.factCheckStatus || state.model.factCheckStatus
        setNotice(noticeKey, 'NLI 模型已替换并重载')
        renderFactReview()
      } else {
        var vectorName = data.label || (data.releaseId === 'custom' ? '自定义模型' : (data.releaseId || '向量模型'))
        setNotice(noticeKey, '向量模型已装好并切换：' + vectorName)
        renderGeneral()
      }
      
      loadModelAssets()
      
      
      if (kind === 'vector') loadPersona(true)
    }).catch(function (error) {
      setNotice(noticeKey, '上传失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function loadModelAssets() {
    return get('/model/assets').then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      state.modelAssets = {
        root: typeof data.root === 'string' ? data.root : '',
        configured: data.configured === true,
        installed: data.installed || {},
        catalog: data.catalog || {},
        downloads: data.downloads || {},
        guide: data.guide || { version: '', dismissed: false },
      }
      renderGeneral()
      renderFactReview()
      renderModelGuide()
      maybeOpenModelGuide()
      syncDownloadPoll()
      loadVectorSources()
      loadApiSources()
    }).catch(function () {})
  }

  
  function loadVectorSources() {
    return get('/model/sources').then(function (data) {
      state.vectorSources = data.ok === true
        ? { active: data.active || null, sources: Array.isArray(data.sources) ? data.sources : [] }
        : state.vectorSources
      renderGeneral()
    }).catch(function () {})
  }

  function loadApiSources() {
    return get('/model/api-sources').then(function (data) {
      state.apiSources = data.ok === true && Array.isArray(data.sources) ? data.sources : state.apiSources
      state.dshModels = data.ok === true && Array.isArray(data.models) ? data.models : state.dshModels
      renderGeneral()
    }).catch(function () {})
  }

  
  function selectVectorSource(sourceId) {
    if (!sourceId) return
    setNotice('general-search', '切换来源中…')
    post('/model/select', { sourceId: sourceId }).then(function (data) {
      if (data.ok !== true) throw data
      var rebuilt = data.rebuilt === true ? '，索引已排入后台重建' : ''
      setNotice('general-search', data.switched === false ? '已经是这个来源。' : '已切换' + rebuilt)
      loadVectorSources()
      loadModelAssets()
      loadPersona(true)
    }).catch(function (failure) {
      var error = failure && failure.error ? failure.error : null
      var code = error && error.code ? error.code : ''
      var retry = function (patch) {
        post('/model/select', Object.assign({ sourceId: sourceId }, patch)).then(function (data) {
          if (data.ok !== true) throw data
          setNotice('general-search', '已切换' + (data.rebuilt === true ? '，索引已排入后台重建' : ''))
          loadVectorSources()
          loadModelAssets()
          loadPersona(true)
        }).catch(function (again) {
          var e2 = again && again.error ? again.error : null
          setNotice('general-search', '切换没成：' + (e2 && e2.message ? e2.message : String(again)), true)
        })
      }
      if (code === 'confirm-external') {
        if (window.confirm('这个 API 来源在本机没有历史索引：切过去会换语义空间并全量重建索引。继续？')) retry({ confirmExternal: true })
        else setNotice('general-search', '已取消切换。')
        return
      }
      if (code === 'index-rebuild-required') {
        if (window.confirm('切换后现有索引与新来源不匹配，需要全量重建（旧索引先保留）。继续？')) retry({ confirmRebuild: true })
        else setNotice('general-search', '已取消切换。')
        return
      }
      setNotice('general-search', '切换没成：' + (error && error.message ? error.message : String(failure)), true)
    })
  }

  function pruneOldIndexes() {
    setNotice('general-search', '正在删除旧代索引…')
    post('/model/prune-old-indexes', {}).then(function (data) {
      
      if (data.ok !== true) throw new Error(errorMessage(data))
      var scopes = Array.isArray(data.scopes) ? data.scopes : []
      var skipped = scopes.filter(function (row) { return row && row.skipped })
        .map(function (row) { return row.scope + '：' + row.skipped })
      var removed = typeof data.removed === 'number' ? data.removed : 0
      var text = removed > 0 ? '已删除旧代索引 ' + removed + ' 行。' : '没有可删的旧代索引。'
      if (skipped.length > 0) text += ' 跳过：' + skipped.join('；')
      setNotice('general-search', text)
      loadPersona(true)
    }).catch(function (error) {
      setNotice('general-search', '清理没完成：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function snapshotApiDraft() {
    var model = $('#generalSearch [data-settings-input="api-model"]')
    var base = $('#generalSearch [data-settings-input="api-base-url"]')
    var ref = $('#generalSearch [data-settings-input="api-key-env"]')
    state.ui.apiDraft = {
      model: model ? String(model.value || '') : '',
      baseUrl: base ? String(base.value || '') : '',
      keyRef: ref ? String(ref.value || '') : '',
    }
  }

  
  function readApiForm() {
    var baseUrl = $('#generalSearch [data-settings-input="api-base-url"]')
    var model = $('#generalSearch [data-settings-input="api-model"]')
    var ref = $('#generalSearch [data-settings-input="api-key-env"]')
    var modelRaw = model ? String(model.value || '').trim() : ''
    var modelText = modelRaw.indexOf('|') >= 0 ? modelRaw.slice(modelRaw.indexOf('|') + 1) : modelRaw
    var picked = model && model.selectedOptions && model.selectedOptions[0] ? model.selectedOptions[0] : null
    var baseText = baseUrl ? String(baseUrl.value || '').trim() : ''
    var refText = ref ? String(ref.value || '').trim() : ''
    if (modelText === '') {
      setNotice('general-search', '先选模型。', true)
      return null
    }
    if (baseText === '') {
      setNotice('general-search', '这个 provider 在 DSH 里没有接口地址：先在 DSH 的模型配置里补上 baseURL，再回来保存。', true)
      return null
    }
    var nameText = picked ? String(picked.getAttribute('data-name') || '').trim() : ''
    if (nameText === '') nameText = modelText
    var out = { name: nameText, baseUrl: baseText, model: modelText }
    if (refText !== '') out.apiKeyEnv = refText
    return out
  }

  
  function fillApiModelBase(input) {
    var base = $('#generalSearch [data-settings-input="api-base-url"]')
    var ref = $('#generalSearch [data-settings-input="api-key-env"]')
    if (base) base.value = input.getAttribute('data-base') || ''
    if (ref) ref.value = input.getAttribute('data-key-ref') || ''
  }

  function saveApiSource() {
    snapshotApiDraft()
    var body = readApiForm()
    if (!body) { renderGeneral(); return }
    setNotice('general-search', '保存并探活中…')
    post('/model/api-sources', body).then(function (data) {
      if (data.ok !== true) throw new Error(data.error && data.error.message ? data.error.message : errorCode(data))
      var row = data.source || {}
      var reason = String(row.probeReason || '')
      if (row.probeState === 'ok') {
        state.ui.apiDraft = null
        setNotice('general-search', '探活通过，' + row.dim + ' 维。')
      } else if (/HTTP (401|403)/u.test(reason)) {
        
        setNotice('general-search', '已保存，但端点要鉴权（' + reason + '）：DSH 里这个 provider 的密钥没解析出来（' + (row.keyRef || '没有 apiKeyEnv') + '），补好凭据再点重探。', true)
      } else {
        setNotice('general-search', '已保存，但探活未通过：' + (reason || '未知原因'), true)
      }
      loadApiSources()
      loadVectorSources()
    }).catch(function (error) {
      setNotice('general-search', '没保存成：' + (error && error.message ? error.message : String(error)), true)
      renderGeneral()
    })
  }

  function probeApiSource(slug) {
    if (!slug) return
    setNotice('general-search', '重探中…')
    post('/model/api-sources/probe', { slug: slug }).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      var row = data.source || {}
      setNotice('general-search', row.probeState === 'ok'
        ? '探活通过，' + row.dim + ' 维。'
        : '探活未通过：' + (row.probeReason || '未知原因'), row.probeState !== 'ok')
      loadApiSources()
      loadVectorSources()
    }).catch(function (error) {
      setNotice('general-search', '重探失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function deleteApiSource(slug) {
    if (!slug) return
    if (!window.confirm('删除这个 API 来源？正在用它时检索会降级到字面。')) return
    post('/model/api-sources/delete', { slug: slug }).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      setNotice('general-search', '已删除。')
      loadApiSources()
      loadVectorSources()
    }).catch(function (error) {
      setNotice('general-search', '没删成：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function hasActiveDownload() {
    var assets = state.modelAssets
    if (!assets || !assets.downloads) return false
    var live = ['queued', 'downloading', 'verifying', 'installing']
    for (var key in assets.downloads) {
      var task = assets.downloads[key]
      if (task && live.indexOf(task.state) >= 0) return true
    }
    return false
  }

  var downloadTimer = null
  var downloadWasActive = false

  
  function syncDownloadPoll() {
    if (hasActiveDownload()) {
      downloadWasActive = true
      if (downloadTimer === null) downloadTimer = setInterval(loadModelAssets, 800)
      return
    }
    if (downloadTimer !== null) { clearInterval(downloadTimer); downloadTimer = null }
    if (downloadWasActive) {
      downloadWasActive = false
      setNotice('general-search', '模型已装好；向量索引会在后台重建，检索读数稍后刷新')
      loadPersona(true)
      loadModel(true)
    }
  }

  
  function catalogEntryOf(kind, assets) {
    var catalog = assets && assets.catalog ? assets.catalog : {}
    var rel = catalog[kind]
    if (kind === 'vector' && Array.isArray(rel)) {
      for (var i = 0; i < rel.length; i += 1) {
        if (rel[i] && rel[i].downloadable === true) return rel[i]
      }
      return rel[0] || null
    }
    return rel || null
  }

  function requestDownload(kind, releaseId) {
    var body = { kind: kind }
    if (kind === 'vector') {
      var id = typeof releaseId === 'string' && releaseId !== '' ? releaseId : (catalogEntryOf(kind, state.modelAssets) || {}).id
      if (id) body.releaseId = id
    }
    return post('/model/download', body).then(function (data) {
      if (data.ok !== true) throw new Error(data.error && data.error.message ? data.error.message : errorCode(data))
    })
  }

  
  function startModelDownload(kind) {
    var key = kind === 'fact' ? 'fact-review' : 'general-search'
    if (kind === 'vector') {
      if (!state.ui.downloadOpen) state.ui.downloadOpen = {}
      state.ui.downloadOpen.vector = !state.ui.downloadOpen.vector
      renderGeneral()
      return
    }
    var rel = catalogEntryOf('fact', state.modelAssets)
    if (!rel) { setNotice(key, '清单里没有这个模型的发布物。', true); return }
    if (!window.confirm('下载「' + (rel.label || rel.id) + '」？约 ' + bytesTextOf(rel.zipBytes || rel.installedBytes) + '，装好自动生效。')) return
    startDownloadTask(kind, rel.id, key)
  }

  
  function pickModelDownload(kind, releaseId) {
    var assets = state.modelAssets || {}
    var rows = kind === 'vector' && Array.isArray(assets.catalog && assets.catalog.vector) ? assets.catalog.vector : []
    var rel = null
    for (var i = 0; i < rows.length; i += 1) if (rows[i] && rows[i].id === releaseId) rel = rows[i]
    if (!rel) rel = catalogEntryOf(kind, assets)
    if (!rel) return
    if (!window.confirm('下载「' + (rel.label || rel.id) + '」？约 ' + bytesTextOf(rel.zipBytes || rel.installedBytes) +
      (typeof rel.dim === 'number' && rel.dim > 0 ? '，' + rel.dim + ' 维' : '') + '；装好自动生效。')) return
    startDownloadTask(kind, rel.id, 'general-search')
  }

  function startDownloadTask(kind, releaseId, key) {
    setNotice(key, '已提交下载…')
    requestDownload(kind, releaseId).then(function () {
      setNotice(key, '下载中，进度会自动刷新')
      if (state.ui.downloadOpen) state.ui.downloadOpen[kind] = false
      loadModelAssets()
    }).catch(function (error) {
      setNotice(key, '下载没起来：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function bytesTextOf(value) {
    if (typeof value !== 'number' || value <= 0) return '大小未知'
    if (value >= 1024 * 1024 * 1024) return (value / (1024 * 1024 * 1024)).toFixed(2) + ' GB'
    if (value >= 1024 * 1024) return (value / (1024 * 1024)).toFixed(1) + ' MB'
    return Math.max(1, Math.round(value / 1024)) + ' KB'
  }

  function defaultGuideKinds() {
    var assets = state.modelAssets || {}
    var factState = assets.installed && assets.installed.fact ? assets.installed.fact.state : ''
    var factOn = !!(state.model && state.model.factCheck && state.model.factCheck.mode === 'local')
    var vectorRel = V.guideVectorChoice(assets, state.ui)
    var vectorCan = vectorRel !== null && vectorRel.downloadable === true
    var factRel = catalogEntryOf('fact', assets)
    var factCan = factRel !== null && factRel.downloadable === true
    
    
    return { vector: vectorCan, fact: factCan && factState === 'missing-model' && factOn }
  }

  function openModelGuide() {
    var dialog = $('#modelGuideDialog')
    if (!dialog) return
    if (!state.ui.guideKinds) state.ui.guideKinds = defaultGuideKinds()
    if (!state.ui.guideVectorRelease) {
      var pickedVector = V.guideVectorChoice(state.modelAssets, state.ui)
      state.ui.guideVectorRelease = pickedVector ? pickedVector.id : null
    }
    renderModelGuide()
    if (dialog.open !== true) dialog.showModal()
  }

  
  function closeModelGuide(dismiss) {
    var dialog = $('#modelGuideDialog')
    if (dialog && dialog.open === true) dialog.close()
    state.ui.guideKinds = null
    if (dismiss !== true) return
    post('/model/guide', {}).then(function () {
      if (state.modelAssets && state.modelAssets.guide) state.modelAssets.guide.dismissed = true
    }).catch(function () {})
  }

  function renderModelGuide() {
    if (!$('#modelGuideBody')) return
    setHtml('#modelGuideBody', V.modelGuideHtml(state.modelAssets, state.ui, state.model))
    syncGuideStart()
  }

  function syncGuideStart() {
    var btn = $('#modelGuideStart')
    if (!btn) return
    var assets = state.modelAssets
    var kinds = state.ui.guideKinds || {}
    var wanted = []
    if (kinds.vector === true) wanted.push('vector')
    if (kinds.fact === true) wanted.push('fact')
    var can = !!assets && wanted.length > 0
    for (var i = 0; i < wanted.length; i += 1) {
      var rel = wanted[i] === 'vector'
        ? V.guideVectorChoice(assets, state.ui)
        : catalogEntryOf(wanted[i], assets)
      if (!rel || rel.downloadable !== true) can = false
    }
    btn.disabled = !can || hasActiveDownload()
    var hint = $('#modelGuideHint')
    if (!hint) return
    hint.textContent = can
      ? '下载由本机服务端完成，关掉面板也会继续；装好后自动生效。'
      : '选中的模型还没有下载地址；可以先到设置页手动上传 zip。'
  }

  
  function startGuideDownload() {
    var kinds = state.ui.guideKinds || {}
    var wanted = []
    if (kinds.vector === true) wanted.push('vector')
    if (kinds.fact === true) wanted.push('fact')
    if (wanted.length === 0) return
    var dialog = $('#modelGuideDialog')
    var notice = $('#modelGuideNotice')
    if (notice) { notice.className = 'notice'; notice.textContent = '' }
    var chain = Promise.resolve()
    var vectorRel = V.guideVectorChoice(state.modelAssets, state.ui)
    wanted.forEach(function (kind) {
      chain = chain.then(function () {
        if (kind === 'vector') {
          if (!vectorRel || vectorRel.downloadable !== true) throw new Error('选中的向量模型没有下载地址')
          return requestDownload('vector', vectorRel.id)
        }
        return requestDownload('fact')
      })
    })
    chain.then(function () {
      
      if (dialog && dialog.open === true) dialog.close()
      state.ui.guideKinds = null
      loadModelAssets()
    }).catch(function (error) {
      if (!notice) return
      notice.className = 'notice bad'
      notice.textContent = '下载没起来：' + (error && error.message ? error.message : String(error))
    })
  }

  function maybeOpenModelGuide() {
    if (state.ui.guideChecked) return
    var assets = state.modelAssets
    if (!assets) return
    
    
    if (!state.model) { loadModel(false); return }
    state.ui.guideChecked = true
    var vector = assets.installed.vector || {}
    if (vector.state !== 'missing-model') return
    if (assets.guide && assets.guide.dismissed === true) return
    openModelGuide()
  }

  

  function loadFactLabels(refresh) {
    if (!refresh && state.model && state.model.factLabels) {
      renderFactAudit()
      return
    }
    get('/fact-audit/labels').then(function (data) {
      if (data.ok !== true) return
      state.model = state.model || {}
      state.model.factLabels = {
        defaults: data.defaults || {},
        labels: Array.isArray(data.labels) ? data.labels : [],
      }
      renderFactAudit()
    }).catch(function () {  })
  }

  function saveFactLabel(key) {
    if (!key) return
    var input = null
    var inputs = document.querySelectorAll('[data-fact-label-input]')
    for (var i = 0; i < inputs.length; i += 1) {
      if (inputs[i].getAttribute('data-fact-label-input') === key) { input = inputs[i]; break }
    }
    var raw = input ? String(input.value || '') : ''
    var labels = raw.split(/[\s,，、]+/).filter(function (item) { return item !== '' })
    post('/fact-audit/labels', { key: key, labels: labels }).then(function (data) {
      if (data.ok !== true) throw new Error(errorMessage(data))
      setNotice('fact-labels', '检索词已保存：' + key)
      loadFactLabels(true)
    }).catch(function (error) {
      setNotice('fact-labels', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      renderFactAudit()
    })
  }

  var cardPollTimer = null
  var calPollTimer = null
  function clearAuditPoll() {
    if (cardPollTimer) { clearTimeout(cardPollTimer); cardPollTimer = null }
    if (calPollTimer) { clearTimeout(calPollTimer); calPollTimer = null }
  }
  function scheduleCardPoll() {
    if (cardPollTimer) { clearTimeout(cardPollTimer); cardPollTimer = null }
    var data = state.factAudit && state.factAudit.cardsData
    var bf = data && data.backfill
    if (bf && bf.status === 'running' && state.tab === 'factaudit') {
      cardPollTimer = setTimeout(function () {
        cardPollTimer = null
        if (state.tab === 'factaudit') loadFactCards(true)
      }, 5000)
    }
  }
  function scheduleCalPoll() {
    if (calPollTimer) { clearTimeout(calPollTimer); calPollTimer = null }
    var bf = state.calibration && state.calibration.backfill
    if (bf && bf.status === 'running' && state.tab === 'factaudit') {
      calPollTimer = setTimeout(function () {
        calPollTimer = null
        if (state.tab === 'factaudit') loadCalibration(true)
      }, 2000)
    }
  }

  function loadFactCards(refresh) {
    get('/fact-audit/cards?limit=200').then(function (data) {
      if (data.ok !== true) throw new Error(errorMessage(data))
      state.factAudit = state.factAudit || { status: null, claims: [] }
      state.factAudit.cardsData = data
      renderFactAudit()
      scheduleCardPoll()
    }).catch(function (error) {
      state.factAudit = state.factAudit || { status: null, claims: [] }
      if (refresh || state.factAudit.cardsData === undefined) state.factAudit.cardsData = null
      renderFactAudit()
    })
  }

  function loadFactAudit(refresh) {
    if (!refresh && state.factAudit && state.factAudit.claims && state.factAudit.cardsData !== undefined) {
      renderFactAudit()
      loadFactLabels(false)
      return
    }
    get('/fact-audit?limit=200').then(function (data) {
      if (data.ok !== true) throw new Error(errorMessage(data))
      state.factAudit = {
        status: data.status || null,
        claims: Array.isArray(data.claims) ? data.claims : [],
        cardsData: state.factAudit ? state.factAudit.cardsData : null,
      }
      renderFactAudit()
      loadFactCards(refresh)
      loadFactLabels(refresh)
    }).catch(function (error) {
      state.factAudit = { status: null, claims: [], cardsData: state.factAudit ? state.factAudit.cardsData : null }
      setNotice('general-fact-audit', '审计读取失败：' + (error && error.message ? error.message : String(error)), true)
      renderFactAudit()
      loadFactCards(refresh)
    })
  }

  function renderFactAudit() {
    var panel = state.factAudit
    setHtml('#factAuditBody', factAuditHtml(
      panel ? {
        status: panel.status, claims: panel.claims, filter: state.ui.factFilter, page: state.ui.factAuditPage,
        factLabels: state.model && state.model.factLabels,
        answerCards: panel.cardsData, cardPage: state.ui.factCardPage,
      } : null,
      state.notices,
    ))
  }

  function controlFactCards(path, body, okText) {
    return post(path, body || {}).then(function (data) {
      if (data.ok !== true) throw new Error(errorMessage(data))
      setNotice('general-fact-audit', okText)
      loadFactCards(true)
      return data
    }).catch(function (error) {
      setNotice('general-fact-audit', okText + '失败：' + (error && error.message ? error.message : String(error)), true)
      loadFactCards(true)
    })
  }

  function cardBackfillAction(action) {
    var data = state.factAudit && state.factAudit.cardsData
    var status = data && data.backfill ? data.backfill.status : 'idle'
    var real = action === 'start' && (status === 'paused' || status === 'error') ? 'resume' : action
    if (action === 'reset') {
      if (!window.confirm('清空历史补全进度，并从头重新扫描全库？已生成的答案卡不会删除。')) return
      return controlFactCards('/fact-audit/cards/backfill', { action: 'reset' }, '已清空进度并开始重新扫描全库（不删除任何卡）')
    }
    return controlFactCards('/fact-audit/cards/backfill', { action: real }, action === 'pause' ? '补全已请求暂停' : status === 'done' ? '答案卡新增补全已启动' : '答案卡补全已启动')
  }

  function repairFactCards() {
    return controlFactCards('/fact-audit/cards/repair', {}, '答案卡自检已启动')
  }

  

  function setCalibrationFrom(data, fallback) {
    var prev = fallback || (state.calibration && !state.calibration.error ? state.calibration : null)
    state.calibration = {
      enabled: data.enabled !== false,
      questions: Array.isArray(data.questions) ? data.questions : [],
      stats: data.stats || {},
      backfill: data.backfill || (prev && prev.backfill) || null,
    }
    renderCalibration()
    scheduleCalPoll()
  }

  function loadCalibration(refresh) {
    if (!refresh && state.calibration && !state.calibration.error) {
      renderCalibration()
      scheduleCalPoll()
      return
    }
    get('/fact-audit/calibration').then(function (data) {
      if (data.ok !== true) throw new Error(errorMessage(data))
      setCalibrationFrom(data, null)
    }).catch(function (error) {
      state.calibration = { error: '校准卡读取失败：' + (error && error.message ? error.message : String(error)) }
      renderCalibration()
    })
  }

  function renderCalibration() {
    setHtml('#calibrationBody', calibrationHtml(state.calibration, state.notices))
  }

  function calibrationBackfillAction(action) {
    var current = state.calibration && state.calibration.backfill ? state.calibration : null
    if (action === 'start' && current && (current.backfill.status === 'paused' || current.backfill.status === 'error')) action = 'resume'
    post('/fact-audit/calibration/backfill', { action: action }).then(function (data) {
      if (data.ok !== true) throw new Error(errorMessage(data))
      setCalibrationFrom(data, current)
      setNotice('calibration', action === 'pause' ? '历史题目补全已请求暂停'
        : action === 'reset' ? '已重置历史题目扫描游标（不删除样本或标签）'
          : '历史题目补全已启动')
    }).catch(function (error) {
      setNotice('calibration', '补全操作失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function calibrationQuestion() {
    var panel = state.calibration
    return panel && Array.isArray(panel.questions) ? panel.questions[0] : undefined
  }

  function answerCalibration(pickedKey, verdict) {
    var question = calibrationQuestion()
    if (!question || state.ui.calibrationBusy) return
    state.ui.calibrationBusy = true
    var body = { id: question.id }
    if (pickedKey !== undefined) body.pickedKey = pickedKey
    if (verdict !== undefined) body.verdict = verdict
    post('/fact-audit/calibration/answer', body).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      var text = question.kind === 'A'
        ? (pickedKey === 'none' ? '已记下：这条召回都不对。' : '已记下：选中的这条算命中。')
        : (verdict === 'same' ? '已记下：同一件事。' : '已记下：不是同一件事。')
      setNotice('calibration', text)
      setCalibrationFrom(data, state.calibration)
    }).catch(function (error) {
      setNotice('calibration', '未写入：' + (error && error.message ? error.message : String(error)), true)
    }).then(function () {
      state.ui.calibrationBusy = false
    })
  }

  function skipCalibration() {
    var question = calibrationQuestion()
    if (!question || state.ui.calibrationBusy) return
    state.ui.calibrationBusy = true
    post('/fact-audit/calibration/skip', { id: question.id }).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      setNotice('calibration', '已跳过：只记弱信号，不进正负样本。')
      setCalibrationFrom(data, state.calibration)
    }).catch(function (error) {
      setNotice('calibration', '跳过失败：' + (error && error.message ? error.message : String(error)), true)
    }).then(function () {
      state.ui.calibrationBusy = false
    })
  }

  function toggleCalibration(enabled) {
    if (state.ui.calibrationBusy) return
    state.ui.calibrationBusy = true
    post('/fact-audit/calibration/config', { enabled: enabled }).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      setNotice('calibration', enabled ? '校准卡已打开。' : '校准卡已关闭；不会出题，也不影响聊天与检索。')
      setCalibrationFrom(data, state.calibration)
    }).catch(function (error) {
      setNotice('calibration', '开关未保存：' + (error && error.message ? error.message : String(error)), true)
    }).then(function () {
      state.ui.calibrationBusy = false
    })
  }

  function runFactAudit() {
    setNotice('general-fact-audit', '复核中…')
    post('/fact-audit/run', {}).then(function (data) {
      if (data.ok !== true) return setNotice('general-fact-audit', '复核失败：' + errorMessage(data), true)
      if (data.status) {
        state.factAudit = state.factAudit || { status: null, claims: [] }
        state.factAudit.status = data.status
      }
      var text = data.ran === true
        ? ('已复核 ' + num(data.checked) + ' 条：生效 ' + num(data.active) + '，打回 ' + num(data.rejected) + '，存疑 ' + num(data.disputed))
        : (data.reason === 'busy' ? '上一批还在跑，稍后再试'
          : data.reason === 'off' ? '复核档位是「关闭」：只做逐字/规则闸，不产生新 active'
            : data.reason === 'no-db' ? '没有可读的候选台账' : '这一批没有待复核的候选')
      setNotice('general-fact-audit', data.ran === true && num(data.checked) === 0 ? '没有待复核的候选' : text)
      renderFactAudit()
      loadFactAudit(true)
    }).catch(function (error) { setNotice('general-fact-audit', '复核失败：' + (error && error.message ? error.message : String(error)), true) })
  }

  function reviewFactAudit(id, action) {
    if (!id || !action) return
    
    
    state.ui.factBusy = state.ui.factBusy || {}
    if (state.ui.factBusy[id] === true) return
    state.ui.factBusy[id] = true
    setNotice('general-fact-audit', '处理中…')
    post('/fact-audit/' + encodeURIComponent(id) + '/' + action, {}).then(function (data) {
      state.ui.factBusy[id] = false
      if (data.ok !== true) return setNotice('general-fact-audit', '未处理：' + errorMessage(data), true)
      if (data.status) {
        state.factAudit = state.factAudit || { status: null, claims: [] }
        state.factAudit.status = data.status
      }
      setNotice('general-fact-audit', '已' + ({ recheck: '送重审', confirm: '确认', reject: '打回', dispute: '标存疑' }[action] || '处理'))
      loadFactAudit(true)
    }).catch(function (error) {
      state.ui.factBusy[id] = false
      setNotice('general-fact-audit', '处理失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function setFactFilter(value) {
    state.ui.factFilter = value || 'all'
    state.ui.factAuditPage = 0
    renderFactAudit()
  }

  
  function saveModel(patch, rerender) {
    if (!state.model) return
    setNotice('general-model', '保存中…')
    post('/model', patch).then(function (data) {
      if (data.ok !== true) return setNotice('general-model', '未保存：' + errorCode(data), true)
      state.model = { locked: data.locked, reasoningEffort: data.reasoningEffort, localModels: Array.isArray(data.localModels) ? data.localModels : [], localIdleTimeoutSeconds: typeof data.localIdleTimeoutSeconds === 'number' ? data.localIdleTimeoutSeconds : null, searchModel: data.searchModel || (state.model ? state.model.searchModel : null) || { mode: 'follow', provider: '', model: '' }, searchSources: Array.isArray(data.searchSources) ? data.searchSources : (state.model && Array.isArray(state.model.searchSources) ? state.model.searchSources : []), brainModel: data.brainModel || (state.model ? state.model.brainModel : null) || { mode: 'follow', provider: '', model: '' }, factCheck: data.factCheck || (state.model ? state.model.factCheck : null) || { mode: 'off', threshold: 0.9 }, factCheckStatus: data.factCheckStatus || (state.model ? state.model.factCheckStatus : null) || null, capabilities: data.capabilities || state.model.capabilities, catalog: state.model.catalog }
      setNotice('general-model', '已保存')
      if (rerender) loadModel(true)
      else setHtml('#generalModel', modelHtml(state.model, state.notices))
    }).catch(function (error) { setNotice('general-model', '保存失败：' + (error && error.message ? error.message : String(error)), true) })
  }

  
  function modelTarget() {
    var data = state.model
    if (!data) return null
    if (data.locked) return data.locked
    var current = data.catalog && data.catalog.current
    return current && current.provider && current.model ? { provider: current.provider, model: current.model } : null
  }

  function toggleModelLocal() {
    var data = state.model, target = modelTarget()
    if (!data) return
    if (!target) { setNotice('general-model', '先选择一个模型再标记', true); return }
    var list = (Array.isArray(data.localModels) ? data.localModels : []).slice()
    var at = list.findIndex(function (one) { return one && one.provider === target.provider && one.model === target.model })
    if (at >= 0) list.splice(at, 1)
    else list.push({ provider: target.provider, model: target.model })
    saveModel({ locked: data.locked, reasoningEffort: data.reasoningEffort, localModels: list }, true)
  }

  function commitNumber(el, key) {
    var min = num(el.getAttribute('data-min'))
    var maxRaw = el.getAttribute('data-max')
    var max = maxRaw === null || maxRaw === '' ? Infinity : num(maxRaw, Infinity)
    var original = num(el.getAttribute('data-original'))
    var step = num(el.getAttribute('data-step'))
    var next = normalizeNumber(el.value, min, max, original, step)
    el.value = String(next)
    if (next === original) return
    var parts = key.split(':')
    var kind = parts[0]
    var field = parts[1]
    if (kind === 'factcheck' && field === 'threshold') {
      saveFactCheck({ threshold: next })
      el.setAttribute('data-original', String(next))
      return
    }
    if (kind === 'model') {
      
      if (field !== 'local-idle') return
      setNotice('general-model', '保存中…')
      post('/model', { localIdleTimeoutSeconds: next }).then(function (data) {
        if (data.ok !== true) {
          el.value = String(original)
          return setNotice('general-model', '未保存：' + errorCode(data), true)
        }
        if (state.model) state.model.localIdleTimeoutSeconds = typeof data.localIdleTimeoutSeconds === 'number' ? data.localIdleTimeoutSeconds : null
        el.setAttribute('data-original', String(next))
        setNotice('general-model', '已保存')
      }).catch(function (error) {
        el.value = String(original)
        setNotice('general-model', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
      return
    }
    if (kind === 'search' && (field === 'maxRounds' || field === 'evidenceMin' || field === 'evidenceMax')) {
      post('/search/rounds', { [field]: next }).then(function (data) {
        if (data.ok !== true) {
          el.value = String(original)
          return setNotice('general-search', '未保存：' + errorCode(data), true)
        }
        
        var applied = typeof data[field] === 'number' ? data[field] : next
        el.value = String(applied)
        el.setAttribute('data-original', String(applied))
        var tip = field === 'maxRounds' ? '一轮最多查 ' + applied + ' 次'
          : field === 'evidenceMin' ? '证据至少 ' + applied + ' 条'
            : '证据最多 ' + applied + ' 条'
        setNotice('general-search', '已保存：' + tip)
      }).catch(function (error) {
        el.value = String(original)
        setNotice('general-search', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
      return
    }
    if (kind === 'wake') {
      
      
      var wakeNotice = el.closest && el.closest('#memoryTodo') ? 'memory-todo' : 'general-wake'
      post('/wake', { [field]: next }).then(function (data) {
        if (data.ok !== true) return setNotice(wakeNotice, '未保存：' + errorCode(data), true)
        state.persona.wake = data.wake || state.persona.wake
        el.setAttribute('data-original', String(next))
        setNotice(wakeNotice, '已保存')
        var speak = $('#wakeSpeakHint')
        if (speak) speak.textContent = wakeSpeakHint(state.persona.wake, state.persona.persona && state.persona.persona.behavior)
      }).catch(function (error) {
        setNotice(wakeNotice, '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
      return
    }
    if (kind === 'life') {
      
      
      var lifeInput = el
      saveLife({ [field]: next }, '生活设置已保存').then(function (ok) {
        if (ok) lifeInput.setAttribute('data-original', String(next))
      })
      return
    }
    if (kind === 'weather') {
      saveWeather({ refreshMinutes: next }, '已保存更新间隔')
      return
    }
    if (kind === 'reject') {
      post('/reject', { retries: next }).then(function (data) {
        if (data.ok !== true) return setNotice('general-reject', '未保存：' + errorCode(data), true)
        if (state.persona) {
          state.persona.reject = data.reject || state.persona.reject
          state.persona.rejectStats = data.stats || state.persona.rejectStats
        }
        el.setAttribute('data-original', String(next))
        setNotice('general-reject', '已保存')
        setHtml('#generalReject', rejectHtml(state.persona && state.persona.reject, state.persona && state.persona.rejectStats, state.notices, state.ui))
      }).catch(function (error) {
        setNotice('general-reject', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
      return
    }
    if (kind === 'context') {
      
      var contextPatch = {}
      contextPatch[field] = next
      post('/context', contextPatch).then(function (data) {
        if (data.ok !== true) return setNotice('memory-context', '未保存：' + errorCode(data), true)
        state.context = Object.assign({}, state.context, data)
        el.setAttribute('data-original', String(next))
        setNotice('memory-context', '已保存')
      }).catch(function (error) {
        setNotice('memory-context', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
      return
    }
    if (kind === 'learn') {
      post('/learn/auto', { intervalMinutes: next }).then(function (data) {
        if (data.ok !== true) return setNotice('learn', '未保存：' + errorCode(data), true)
        if (state.learn) {
          state.learn.auto = data.auto || state.learn.auto
          state.learn.autoStatus = data.status || state.learn.autoStatus
        }
        el.setAttribute('data-original', String(next))
        setNotice('learn', '自主学习间隔已保存')
      }).catch(function (error) {
        setNotice('learn', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
      return
    }
    if (kind === 'vision') {
      post('/vision', { send: { maxMb: next } }).then(function (data) {
        if (data.ok !== true) return setNotice('general-vision', '未保存：' + errorCode(data), true)
        state.vision = { model: data.model, send: data.send }
        el.setAttribute('data-original', String(next))
        setNotice('general-vision', '已保存')
      }).catch(function (error) {
        setNotice('general-vision', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
      return
    }
    if (kind === 'drift') {
      post('/drift', { [field]: next }).then(function (data) {
        if (data.ok !== true) return setNotice('persona-drift', '未保存：' + errorCode(data), true)
        if (state.persona) state.persona.drift = data.drift || state.persona.drift
        el.setAttribute('data-original', String(next))
        setNotice('persona-drift', '已保存')
      }).catch(function (error) {
        setNotice('persona-drift', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
      return
    }
    if (kind === 'backup') {
      post('/backup/settings', { [field]: next }).then(function (data) {
        if (data.ok !== true) return setNotice('backup-settings', '未保存：' + errorCode(data), true)
        state.backup = data.backup || {}
        el.setAttribute('data-original', String(next))
        setNotice('backup-settings', '备份设置已保存')
        loadBackup(true)
      }).catch(function (error) {
        setNotice('backup-settings', '保存失败：' + (error && error.message ? error.message : String(error)), true)
      })
    }
  }

  function setProfileField(key, value, rerender) {
    if (!state.ui.profileDraft) state.ui.profileDraft = {}
    state.ui.profileDraft[key] = value
    state.ui.profileDirty = true
    if (key === 'gender') setPronouns({ self: value })
    var dirty = $('#profileDirtyTag')
    if (dirty) dirty.innerHTML = tag('有未保存改动')
    if (rerender === true) renderProfile()
  }

  
  function toggleWithinLimit(list, id, limit) {
    var next = Array.isArray(list) ? list.slice() : []
    var index = next.indexOf(id)
    if (index >= 0) {
      next.splice(index, 1)
      return next
    }
    if (limit > 0 && next.length >= limit) return null
    next.push(id)
    return next
  }

  function traitFamilyOf(id) {
    var catalog = state.ui.profileCatalog
    var traits = (catalog && catalog.traits) || []
    for (var index = 0; index < traits.length; index += 1) {
      if (traits[index].id === id) return traits[index].family || ''
    }
    return ''
  }

  function personalityEntry(id) {
    var rows = (state.ui.profileCatalog && state.ui.profileCatalog.personality) || []
    for (var index = 0; index < rows.length; index += 1) {
      if (rows[index].id === id) return rows[index]
    }
    return null
  }

  function setSelection(axis, id, multi) {
    if (!state.ui.profileDraft) return
    if (!state.ui.profileDraft.selections) state.ui.profileDraft.selections = {}
    var selections = state.ui.profileDraft.selections
    var presetLabel = ''
    if (axis === 'traits') {
      var traits = Array.isArray(selections.traits) ? selections.traits.slice() : []
      var at = traits.indexOf(id)
      if (at >= 0) {
        traits.splice(at, 1)
      } else {
        var family = traitFamilyOf(id)
        if (family !== '') {
          traits = traits.filter(function (traitId) { return traitFamilyOf(traitId) !== family })
        }
        traits.push(id)
      }
      selections.traits = traits
    } else if (multi) {
      var list = Array.isArray(selections[axis]) ? selections[axis].slice() : []
      var next = toggleWithinLimit(list, id, multiLimit(axis))
      if (next === null) {
        setNotice('persona-profile', '「口头禅」最多选 ' + multiLimit(axis) + ' 条，想加新的先去掉一个', true)
        return
      }
      selections[axis] = next
    } else {
      var picked = selections[axis] === id ? null : id
      selections[axis] = picked
      if (axis === 'personality' && picked !== null) {
        var entry = personalityEntry(picked)
        if (entry && entry.preset) {
          applyExpressionPatch(selections, entry.preset.selections)
          presetLabel = entry.label || entry.id
        }
      }
    }
    state.ui.profileDirty = true
    
    if (!multi && axis !== 'traits' && ['relation', 'stance', 'voice', 'accent'].indexOf(axis) < 0) state.ui.profilePicker = ''
    setNotice('persona-profile', presetLabel === '' ? '选择已改，点「保存档案」生效' : '已选「' + presetLabel + '」，表达层一起填好；点「保存档案」生效')
    renderProfile()
  }

  function particleList(value) {
    if (Array.isArray(value)) return value.slice()
    return typeof value === 'string' && value !== '' ? [value] : []
  }

  function applyExpressionPatch(selections, patch) {
    Object.keys(patch || {}).forEach(function (key) {
      if (key !== 'typing') {
        selections[key] = patch[key]
        return
      }
      var typing = Object.assign({}, selections.typing || {}, patch.typing || {})
      typing.particle = particleList(patch.typing && patch.typing.particle)
      selections.typing = typing
    })
  }

  function saveReplySettings(patch) {
    var current = (state.persona && state.persona.reply) || {}
    var unchanged = Object.keys(patch).every(function (key) { return current[key] === patch[key] })
    if (unchanged) return
    post('/reply', patch).then(function (data) {
      if (data.ok !== true) throw new Error(errorCode(data))
      if (state.persona) state.persona.reply = data.reply
      setNotice('persona-profile', data.reply && data.reply.mode === 'mood' ? '已切到看心情：硬例外仍会回' : '已切回每条都回')
      renderProfile()
    }).catch(function (error) {
      setNotice('persona-profile', '回消息设置没存上：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function setTyping(key, id) {
    if (!state.ui.profileDraft) return
    if (!state.ui.profileDraft.selections) state.ui.profileDraft.selections = {}
    var selections = state.ui.profileDraft.selections
    var typing = Object.assign({}, selections.typing || {})
    if (key === 'particle') {
      var list = particleList(typing.particle)
      var has = list.indexOf(id) >= 0
      if (has) list = list.filter(function (item) { return item !== id })
      else if (id === 't.particle.none') list = ['t.particle.none']
      else list = list.filter(function (item) { return item !== 't.particle.none' }).concat(id)
      typing.particle = list
    } else {
      typing[key] = typing[key] === id ? null : id
    }
    selections.typing = typing
    state.ui.profileDirty = true
    setNotice('persona-profile', '打字习惯已改，点「保存档案」生效')
    renderProfile()
  }

  function toggleProfilePicker(axis) {
    state.ui.profilePicker = state.ui.profilePicker === axis ? '' : axis
    renderProfile()
  }

  function closeProfilePicker() {
    if (state.ui.profilePicker === '') return
    state.ui.profilePicker = ''
    renderProfile()
  }

  function clearAxis(axis, multi) {
    if (!state.ui.profileDraft) return
    if (!state.ui.profileDraft.selections) state.ui.profileDraft.selections = {}
    if (axis === 'typing') {
      state.ui.profileDraft.selections.typing = { emoji: null, particle: [], punct: null, message: null, action: null }
    } else if (axis === 'relation' || axis === 'stance') {
      state.ui.profileDraft.selections.relation = null
      state.ui.profileDraft.selections.stance = null
    } else if (axis === 'voice' || axis === 'accent') {
      state.ui.profileDraft.selections.voice = null
      state.ui.profileDraft.selections.accent = null
    } else {
      state.ui.profileDraft.selections[axis] = multi ? [] : null
    }
    state.ui.profileDirty = true
    state.ui.profilePicker = ''
    setNotice('persona-profile', '已清空这组，点「保存档案」生效')
    renderProfile()
  }

  function cloneSelections(selections) {
    var source = selections || {}
    return Object.assign({}, source, {
      traits: Array.isArray(source.traits) ? source.traits.slice() : [],
      quirks: Array.isArray(source.quirks) ? source.quirks.slice() : [],
      typing: Object.assign({ emoji: null, particle: [], punct: null, message: null, action: null }, source.typing || {}, {
        particle: particleList(source.typing && source.typing.particle),
      }),
    })
  }

  function cloneProfile(profile) {
    if (!profile) return null
    return Object.assign({}, profile, { selections: cloneSelections(profile.selections) })
  }

  function profileBody(draft, note) {
    var body = Object.assign({}, draft)
    if (body.age === '' || body.age === null) body.age = null
    else if (body.age !== undefined) body.age = Number(body.age)
    if (typeof body.selections !== 'object' || body.selections === null) {
      delete body.selections
    } else {
      var selections = cloneSelections(body.selections)
      if (Array.isArray(selections.traits)) {
        var seenFamilies = {}
        selections.traits = selections.traits.filter(function (id) {
          var family = traitFamilyOf(id)
          if (family === '') return true
          if (seenFamilies[family]) return false
          seenFamilies[family] = true
          return true
        })
      }
      if (Array.isArray(selections.quirks)) selections.quirks = selections.quirks.slice(0, multiLimit('quirks'))
      body.selections = selections
    }
    delete body.presetId
    delete body.identity
    delete body.style
    delete body.blind
    if (typeof note === 'string' && note.trim() !== '') body.note = note.trim()
    return body
  }

  function saveProfile() {
    var draft = state.ui.profileDraft
    if (!draft) {
      setNotice('persona-profile', '还没有档案数据', true)
      return
    }
    setNotice('persona-profile', '保存中…')
    post('/profile', profileBody(draft, state.ui.profileNote)).then(function (data) {
      if (data.ok !== true) {
        setNotice('persona-profile', '未保存：' + errorCode(data), true)
        return
      }
      if (state.persona && state.persona.persona) {
        state.persona.persona.profile = data.profile || draft
        state.persona.persona.version = data.version
        setPronouns({ self: (data.profile || draft).gender })
      }
      state.ui.profileDraft = cloneProfile(data.profile || draft)
      state.ui.profileDirty = false
      state.ui.profileNote = ''
      setNotice('persona-profile', '已保存档案 v' + data.version)
      renderProfile()
    }).catch(function (error) {
      setNotice('persona-profile', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function setOwnerField(key, value) {
    if (!state.ui.ownerDraft) state.ui.ownerDraft = {}
    state.ui.ownerDraft[key] = value
    state.ui.ownerDirty = true
    var dirty = $('#ownerDirtyTag')
    if (dirty) dirty.innerHTML = tag('有未保存改动')
  }

  function saveOwner() {
    var draft = state.ui.ownerDraft || {}
    setNotice('memory-owner', '保存中…')
    post('/owner', { name: draft.name || '', role: draft.role || '', gender: draft.gender || 'none' }).then(function (data) {
      if (data.ok !== true) {
        setNotice('memory-owner', '未保存：' + errorCode(data), true)
        return
      }
      if (state.owner) state.owner.card = data.card
      setPronouns({ owner: data.card && data.card.gender })
      state.ui.ownerDraft = data.card ? Object.assign({}, data.card) : {}
      state.ui.ownerDirty = false
      setNotice('memory-owner', '已保存')
      renderOwner()
    }).catch(function (error) {
      setNotice('memory-owner', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function openAliasPicker() {
    var dialog = $('#aliasDialog')
    if (dialog && typeof dialog.showModal === 'function') dialog.showModal()
  }

  function closeAliasPicker() {
    var dialog = $('#aliasDialog')
    if (dialog && typeof dialog.close === 'function' && dialog.open !== false) dialog.close()
  }

  function saveAlias(action, who) {
    if (action === 'link' && (!who || who.trim() === '')) {
      setNotice('memory-alias', '从列表里选一个账号再关联', true)
      return
    }
    setNotice('memory-alias', action === 'unlink' ? '解除中…' : '登记中…')
    post('/aliases', { action: action, who: who }).then(function (data) {
      if (data.ok !== true) {
        setNotice('memory-alias', '未保存：' + errorCode(data), true)
        return
      }
      state.aliases = Array.isArray(data.aliases) ? data.aliases : []
      state.observed = Array.isArray(data.observed) ? data.observed : state.observed
      if (state.memory && state.memory.memory) state.memory.memory.aliases = state.aliases
      setNotice('memory-alias', action === 'unlink' ? '已解除' : '已关联到主账号')
      closeAliasPicker()
      renderAlias()
    }).catch(function (error) {
      setNotice('memory-alias', '请求失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function cancelTerm(text, side) {
    if (!text) return
    setNotice('memory-owner', '取消中…')
    
    
    post('/terms', side === 'self' || side === 'selfref' ? { text: text, side: side } : { text: text }).then(function (data) {
      if (!data || data.ok !== true) {
        setNotice('memory-owner', '未取消：' + errorCode(data), true)
        return
      }
      setNotice('memory-owner', '已取消「' + text + '」')
      return loadMemory(true)
    }).catch(function (error) {
      setNotice('memory-owner', '请求失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function createBackup() {
    setNotice('backup-actions', '备份中…')
    post('/backup/create', {}).then(function (data) {
      if (data.ok !== true) {
        setNotice('backup-actions', '备份失败：' + errorCode(data), true)
        return
      }
      setNotice('backup-actions', '已备份：' + (data.backup && data.backup.id ? data.backup.id : '—'))
      loadBackup(true)
    }).catch(function (error) {
      setNotice('backup-actions', '备份失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function restoreBody(id, scope) {
    return { id: id, scope: scope }
  }

  function restoreBackup() {
    var id = state.ui.backupPick
    if (!id) {
      setNotice('backup-restore', '还没有选择要恢复的备份', true)
      return
    }
    setNotice('backup-restore', '恢复中…')
    post('/backup/restore', restoreBody(id, state.ui.backupScope)).then(function (data) {
      if (data.ok !== true) {
        setNotice('backup-restore', '恢复失败：' + errorCode(data), true)
        return
      }
      var result = data.result || {}
      state.ui.restoreArm = false
      setNotice('backup-restore', '已恢复 ' + num(result.restored) + ' 个文件（安全份：' + (result.safetyId || '—') + '）。重启宿主后完全生效。')
      loadBackup(true)
    }).catch(function (error) {
      setNotice('backup-restore', '恢复失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function deleteBackup() {
    var id = state.ui.backupRemove
    if (!id) return
    state.ui.backupRemove = ''
    renderBackup()
    setNotice('backup-list', '删除中…')
    post('/backup/delete', { id: id }).then(function (data) {
      if (data.ok !== true) {
        setNotice('backup-list', '删除失败：' + errorCode(data), true)
        return
      }
      setNotice('backup-list', '已删除：' + id)
      loadBackup(true)
    }).catch(function (error) {
      setNotice('backup-list', '删除失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function toggleDebugLog() {
    var debug = state.debug || {}
    var next = debug.enabled === false
    post('/debug', { enabled: next }).then(function (data) {
      if (data.ok !== true) {
        setNotice('debug-log', '未保存：' + errorCode(data), true)
        return
      }
      state.debug = data
      setNotice('debug-log', next ? '已打开日志' : '已关闭日志')
      setHtml('#debugLog', debugLogHtml(state.debug, state.notices))
    }).catch(function (error) {
      setNotice('debug-log', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function clearDebugLog() {
    post('/debug/clear', {}).then(function (data) {
      if (data.ok !== true) {
        setNotice('debug-log', '未删除：' + errorCode(data), true)
        return
      }
      state.debug = data
      setNotice('debug-log', '已删除 ' + data.removed + ' 个日志文件')
      setHtml('#debugLog', debugLogHtml(state.debug, state.notices))
    }).catch(function (error) {
      setNotice('debug-log', '删除失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function retryConsolidation() {
    post('/consolidation/retry', {}).then(function (data) {
      if (data.ok !== true) { setNotice('consolidation-retry', '补账失败：' + errorCode(data), true); return }
      var retried = num(data.retried), holes = num(data.holes)
      var what = retried > 0 ? '已放回 ' + retried + ' 段' : '没有跳过记录'
      var tail = holes === 0
        ? '；现在没有缺口'
        : data.started === true
          ? '；还有 ' + holes + ' 段缺口，已开跑这一拍'
          : '；还有 ' + holes + ' 段缺口，整理器正忙，下一拍继续'
      setNotice('consolidation-retry', what + tail)
      return loadDebug(true)
    }).catch(function (error) {
      setNotice('consolidation-retry', '补账失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  function runMind(mode) {
    if (state.ui.mindBusy) return
    state.ui.mindBusy = true
    state.ui.mindMode = mode
    state.ui.mindResult = null
    setHtml('#debugMind', mindDebugHtml(state.ui))
    post('/debug/mind', { mode: mode }).then(function (data) {
      state.ui.mindBusy = false
      state.ui.mindMode = ''
      state.ui.mindResult = data
      setHtml('#debugMind', mindDebugHtml(state.ui))
    }).catch(function (error) {
      state.ui.mindBusy = false
      state.ui.mindMode = ''
      state.ui.mindResult = { ok: false, error: { message: error && error.message ? error.message : String(error) } }
      setHtml('#debugMind', mindDebugHtml(state.ui))
    })
  }

  function saveBackupDir(value) {
    var current = state.backup && state.backup.settings ? state.backup.settings.dir || '' : ''
    if (value === current) return
    post('/backup/settings', { dir: value }).then(function (data) {
      if (data.ok !== true) {
        setNotice('backup-settings', '未保存：' + errorCode(data), true)
        return
      }
      state.backup = data.backup || {}
      setNotice('backup-settings', value === '' ? '已改回默认目录（数据目录下的 backups）' : '备份目录已保存')
      
      loadBackup(true)
    }).catch(function (error) {
      setNotice('backup-settings', '保存失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }

  
  function pickBackupDir() {
    setNotice('backup-settings', '正在打开目录选择窗口…')
    post('/backup/pick-dir', {}).then(function (data) {
      if (data.ok !== true) {
        setNotice('backup-settings', '没能打开选择窗口：' + errorCode(data), true)
        return
      }
      var dir = typeof data.dir === 'string' ? data.dir : ''
      if (dir === '') {
        setNotice('backup-settings', '已取消选择')
        return
      }
      var input = $('#backupDir')
      if (input) input.value = dir
      saveBackupDir(dir)
    }).catch(function (error) {
      setNotice('backup-settings', '选择目录失败：' + (error && error.message ? error.message : String(error)), true)
    })
  }


  
  function openFilePreview(id) {
    var list = (state.files && state.files.files) || []
    var picked = null
    for (var i = 0; i < list.length; i += 1) if (list[i].id === id) picked = list[i]
    if (!picked) return
    
    if (picked.kind === 'file') {
      state.ui.fileView = id
      state.ui.filesNote = ''
      openFileExternally()
      return
    }
    state.ui.fileView = id
    state.ui.filesNote = ''
    var dialog = $('#fileDialog')
    if (!dialog) return
    var title = $('#fileDialogTitle')
    var meta = $('#fileDialogMeta')
    var body = $('#fileDialogBody')
    var hint = $('#fileDialogHint')
    if (title) title.textContent = picked.name
    if (meta) meta.textContent = (picked.kind === 'image' ? 'IMAGE' : picked.kind === 'text' ? 'TEXT' : 'FILE') +
      ' · ' + bytesText(picked.bytes) + ' · ' + fmtDateTime(picked.at)
    if (body) body.innerHTML = filePreviewHtml(picked)
    if (hint) hint.textContent = picked.path || ''
    var about = $('#fileDialogAbout')
    if (about) {
      var lines = []
      if (picked.caption) lines.push('描述：' + picked.caption)
      if (picked.context) lines.push('当时说：' + picked.context)
      if (picked.excerpt) lines.push('开头：' + picked.excerpt)
      about.textContent = lines.join('\n')
      about.style.display = lines.length === 0 ? 'none' : ''
    }
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    if (picked.kind === 'text') {
      fetch(API + '/files/' + encodeURIComponent(picked.id), { credentials: 'same-origin' })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status)
          return response.text()
        })
        .then(function (text) {
          var node = $('#fileTextBody')
          
          if (node && state.ui.fileView === picked.id) node.textContent = text.slice(0, 200000)
        })
        .catch(function (error) {
          var node = $('#fileTextBody')
          if (node) node.textContent = '读不出来：' + (error && error.message ? error.message : String(error))
        })
    }
  }

  function closeFilePreview() {
    state.ui.fileView = ''
    state.ui.filesNote = ''
    var dialog = $('#fileDialog')
    if (!dialog) return
    if (typeof dialog.close === 'function') dialog.close()
    else dialog.removeAttribute('open')
  }

  
  function openFileExternally() {
    var id = state.ui.fileView
    if (!id) return
    state.ui.filesNote = '已交给系统打开'
    post('/files/open?id=' + encodeURIComponent(id), {}).then(function (data) {
      if (data.ok !== true) {
        state.ui.filesNote = '打不开：' + errorCode(data)
        renderFiles()
        return
      }
      renderFiles()
    }).catch(function (error) {
      state.ui.filesNote = '打不开：' + (error && error.message ? error.message : String(error))
      renderFiles()
    })
  }

  
  function applyPage(action, index, pages) {
    var page = Math.max(0, Math.floor(num(index)))
    if (pages) page = Math.min(page, Math.max(0, Math.floor(num(pages)) - 1))
    if (action === 'timeline-page') {
      state.ui.timelinePage = page
      renderPersona()
    } else if (action === 'fact-audit-page') {
      state.ui.factAuditPage = page
      renderFactAudit()
    } else if (action === 'fact-card-page') {
      state.ui.factCardPage = page
      renderFactAudit()
    } else if (action === 'growth-page') {
      state.ui.growthPage = page
      renderPersona()
    } else if (action === 'observation-page') {
      state.ui.observationPage = page
      renderPersona()
    } else if (action === 'growth-snap-page') {
      state.ui.growthSnapPage = page
      renderPersona()
    } else if (action === 'memory-recent-page') {
      state.ui.recentPage = page
      loadMemoryPage()
    } else if (action === 'memory-mind-page') {
      state.ui.mindPage = page
      renderMemory()
    } else if (action === 'memory-diary-page') {
      state.ui.diaryPage = page
      loadMemoryPage()
    } else if (action === 'memory-day-page') {
      state.ui.dayPage = page
      loadMemoryPage()
    } else if (action === 'memory-session-page') {
      state.ui.sessionPage = page
      loadMemoryPage()
    } else if (action === 'memory-todo-page') {
      state.ui.todoPage = page
      renderMemory()
    } else if (action === 'memory-todo-closed-page') {
      state.ui.todoClosedPage = page
      renderMemory()
    } else if (action === 'learn-page') {
      state.ui.learnPage = page
      renderLearn()
    }
  }

  function bindEvents() {
    var dropDepth = 0
    function pluginDropOf(event) {
      var target = event && event.target
      return target && typeof target.closest === 'function' ? target.closest('#pluginDrop') : null
    }
    function dragFile(event) {
      var files = event && event.dataTransfer && event.dataTransfer.files
      return files && files.length > 0 ? files[0] : null
    }
    document.addEventListener('dragenter', function (event) {
      if (!pluginDropOf(event)) return
      event.preventDefault()
      dropDepth += 1
      setPluginDropActive(true)
    })
    document.addEventListener('dragover', function (event) {
      if (!pluginDropOf(event)) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
      setPluginDropActive(true)
    })
    document.addEventListener('dragleave', function (event) {
      if (!pluginDropOf(event)) return
      dropDepth = Math.max(0, dropDepth - 1)
      if (dropDepth === 0) setPluginDropActive(false)
    })
    document.addEventListener('drop', function (event) {
      var zone = pluginDropOf(event)
      if (!zone) return
      event.preventDefault()
      dropDepth = 0
      setPluginDropActive(false)
      var file = dragFile(event)
      if (file) installPlugin(file)
    })
    
    function learnDropOf(event) {
      var target = event && event.target
      return target && typeof target.closest === 'function' ? target.closest('#learnDrop') : null
    }
    document.addEventListener('dragenter', function (event) {
      var zone = learnDropOf(event)
      if (!zone) return
      event.preventDefault()
      if (zone.classList) zone.classList.add('on')
    })
    document.addEventListener('dragover', function (event) {
      var zone = learnDropOf(event)
      if (!zone) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
      if (zone.classList) zone.classList.add('on')
    })
    document.addEventListener('dragleave', function (event) {
      var zone = learnDropOf(event)
      if (zone && zone.classList) zone.classList.remove('on')
    })
    document.addEventListener('drop', function (event) {
      var zone = learnDropOf(event)
      if (!zone) return
      event.preventDefault()
      if (zone.classList) zone.classList.remove('on')
      var file = dragFile(event)
      if (file) uploadLearnFile(file)
    })
    document.addEventListener('change', function (event) {
      var input = event && event.target
      if (!input || typeof input.getAttribute !== 'function') return
      if (input.getAttribute('data-settings-input') === 'learn-mode') {
        state.ui.learnMode = input.value === 'search' || input.value === 'local' ? input.value : 'text'
        state.ui.learnNote = ''
        renderLearn()
        return
      }
      if (input.id === 'vectorModelFile') {
        var vectorFile = input.files && input.files[0]
        uploadModel('vector', vectorFile)
        input.value = ''
        return
      }
      if (input.getAttribute('data-settings-source-select') === 'vector') {
        selectVectorSource(input.value)
        return
      }
      if (input.getAttribute('data-api-model-pick') === '1') {
        fillApiModelBase(input)
        return
      }
      var guideRelease = input.getAttribute('data-guide-release')
      if (guideRelease && input.checked === true) {
        state.ui.guideVectorRelease = guideRelease
        if (!state.ui.guideKinds) state.ui.guideKinds = defaultGuideKinds()
        state.ui.guideKinds.vector = true
        renderModelGuide()
        return
      }
      var guideKind = input.getAttribute('data-guide-kind')
      if (guideKind === 'vector' || guideKind === 'fact') {
        if (!state.ui.guideKinds) state.ui.guideKinds = defaultGuideKinds()
        state.ui.guideKinds[guideKind] = input.checked === true
        renderModelGuide()
        return
      }
      if (input.id === 'factModelFile') {
        var factFile = input.files && input.files[0]
        uploadModel('fact', factFile)
        input.value = ''
        return
      }
      if (input.id === 'ticFile') {
        var ticFiles = input.files
        if (ticFiles && ticFiles[0]) learnTicFile(ticFiles[0])
        input.value = ''
        return
      }
      if (input.id !== 'learnFile') return
      var files = input.files
      if (files && files[0]) uploadLearnFile(files[0])
    })
    
    
    document.addEventListener('toggle', function (event) {
      var el = event && event.target
      if (!el || typeof el.getAttribute !== 'function') return
      
      
      var group = el.getAttribute('data-file-group')
      if (!group) {
        var detailsKey = el.getAttribute('data-settings-details')
        if (detailsKey) {
          if (!state.ui.detailsOpen) state.ui.detailsOpen = {}
          if (el.open === true) state.ui.detailsOpen[detailsKey] = true
          else delete state.ui.detailsOpen[detailsKey]
        }
        return
      }
      if (el.open === true) state.ui.filesOpen[group] = true
      else delete state.ui.filesOpen[group]
    }, true)

    document.addEventListener('keydown', function (event) {
      if (!event) return
      if (event.key === 'Escape') {
        hideTraceTip()
        return
      }
      if (event.key !== 'Enter' && event.key !== ' ') return
      var row = traceRowOf(event.target)
      if (!row) return
      event.preventDefault()
      toggleTraceTip(row, rowCenter(row))
    })
    window.addEventListener('resize', hideTraceTip)
    window.addEventListener('blur', hideTraceTip)
    
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return
      if (paneEditing()) return
      reloadCurrent()
    })

    document.addEventListener('atlas:tab', function (event) {
      
      if (event && event.detail && event.detail.tab) activate(event.detail.tab, true)
    })

    document.addEventListener('click', function (event) {
      var target = event.target
      if (!target || typeof target.closest !== 'function') return
      
      if (state.ui.profilePicker !== '' && state.persona && !target.closest('.pf')) closeProfilePicker()
      
      if (target.id === 'aliasDialog' && typeof target.getBoundingClientRect === 'function') {
        var aliasBox = target.getBoundingClientRect()
        var aliasInside = event.clientX >= aliasBox.left && event.clientX <= aliasBox.right &&
          event.clientY >= aliasBox.top && event.clientY <= aliasBox.bottom
        if (!aliasInside) closeAliasPicker()
        return
      }
      var traceRow = traceRowOf(target)
      if (traceRow) {
        var point = typeof event.clientX === 'number' && typeof event.clientY === 'number'
          ? { x: event.clientX, y: event.clientY }
          : null
        toggleTraceTip(traceRow, point)
        return
      }
      if (traceTipEl && traceTipEl.classList.contains('open') && !traceTipEl.contains(target)) {
        hideTraceTip()
      }
      if (traceTipEl && traceTipEl.contains(target)) return
      var toggle = target.closest('[data-settings-toggle]')
      if (toggle) {
        var toggleKey = toggle.getAttribute('data-settings-toggle')
        if (toggleKey && toggleKey.indexOf('vision:') === 0) toggleVision(toggleKey)
        else if (toggleKey === 'weather:enabled') toggleWeather()
        else if (toggleKey === 'drift:enabled') toggleDrift()
        else if (toggleKey === 'life:enabled') toggleLife()
        else if (toggleKey === 'life:quietEnabled') toggleLifeQuiet()
        else if (toggleKey === 'life:worldEnabled') toggleLifeWorld()
        else if (toggleKey === 'reject:enabled') toggleReject()
        else if (toggleKey === 'tic:enabled') toggleTic()
        else if (toggleKey === 'model:local') toggleModelLocal()
        else if (toggleKey === 'model:search-official') toggleModelOfficialSearch()
        else if (toggleKey === 'factcheck:local') toggleFactCheck()
        else if (toggleKey === 'diary:enabled') toggleDiary()
        else if (toggleKey === 'learn:auto') toggleAutoLearn()
        else if (toggleKey === 'learn:autoSearch') toggleAutoSearch()
        else if (toggleKey === 'learn:autoFolder') toggleAutoFolder()
        else if (toggleKey === 'learn:self') toggleLearnSelf()
        else toggleWake(toggleKey)
        return
      }
      var button = target.closest('[data-settings-action]')
      if (!button) return
      var action = button.getAttribute('data-settings-action')
      var value = button.getAttribute('data-value') || ''
      if (action === 'day-cues-heal' || action === 'day-cues-stop') runDayCues(action === 'day-cues-stop')
      else if (action === 'fact-label-save') saveFactLabel(button.getAttribute('data-key') || '')
      else if (action === 'model-source-prune') pruneOldIndexes()
      else if (action === 'model-api-save') saveApiSource()
      else if (action === 'search-source-save') saveSearchSource()
      else if (action === 'search-source-delete') deleteSearchSource(value)
      else if (action === 'model-api-probe') probeApiSource(value)
      else if (action === 'model-api-delete') deleteApiSource(value)
      else if (action === 'fact-audit-run') runFactAudit()
      else if (action === 'fact-audit-refresh') loadFactAudit(true)
      else if (action === 'fact-audit-filter') setFactFilter(value)
      else if (action === 'fact-audit-review') reviewFactAudit(button.getAttribute('data-claim-id'), button.getAttribute('data-claim-action'))
      else if (action === 'fact-cards-repair') repairFactCards()
      else if (action === 'fact-cards-refresh') loadFactCards(true)
      else if (action === 'fact-cards-backfill') cardBackfillAction('start')
      else if (action === 'fact-cards-backfill-pause') cardBackfillAction('pause')
      else if (action === 'fact-cards-backfill-reset') cardBackfillAction('reset')
      else if (action === 'calibration-backfill-start') calibrationBackfillAction('start')
      else if (action === 'calibration-backfill-pause') calibrationBackfillAction('pause')
      else if (action === 'calibration-backfill-resume') calibrationBackfillAction('resume')
      else if (action === 'calibration-backfill-reset') calibrationBackfillAction('reset')
      else if (action === 'calibration-pick') answerCalibration(value)
      else if (action === 'calibration-verdict') answerCalibration(undefined, value)
      else if (action === 'calibration-skip') skipCalibration()
      else if (action === 'calibration-enable') toggleCalibration(true)
      else if (action === 'calibration-disable') toggleCalibration(false)
      else if (action === 'weather-mode') setWeatherMode(value)
      else if (action === 'weather-locate') locateWeather()
      else if (action === 'life-dry-run') {
        post('/life/dry-run', {}).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          var run = data.dryRun || {}
          var text = Array.isArray(run.scene) && run.scene.length > 0 ? run.scene.join(' / ') : (run.note || '这一拍没有可干跑的活动。')
          setNotice('general-life', '干跑：' + text)
        }).catch(function (error) {
          setNotice('general-life', '干跑失败：' + (error && error.message ? error.message : String(error)), true)
        })
      }
      else if (action === 'life-drop') {
        if (!value) return
        post('/life/drop', { id: value }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          setNotice('general-life', '已从手边删掉。')
          loadPersona(true)
        }).catch(function (error) {
          setNotice('general-life', '没删成：' + (error && error.message ? error.message : String(error)), true)
        })
      }
      else if (action === 'life-shift' || action === 'life-note') {
        var lifeInput = $('#generalLife [data-settings-input="life-shift"]')
        var lifeText = lifeInput ? String(lifeInput.value || '').trim() : ''
        if (lifeText === '') {
          setNotice('general-life', '先写一件想让' + selfRef() + '做/记下的事。', true)
          return
        }
        post(action === 'life-shift' ? '/life/shift' : '/life/note', { text: lifeText }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          setNotice('general-life', action === 'life-shift' ? '已经换到这件事。' : '已记到手边，下一拍会取。')
          loadPersona(true)
        }).catch(function (error) {
          setNotice('general-life', '未写入：' + (error && error.message ? error.message : String(error)), true)
        })
      }
      else if (action === 'timeline-page' || action === 'fact-audit-page' || action === 'fact-card-page' || action === 'growth-page' || action === 'observation-page' || action === 'growth-snap-page' || action === 'memory-recent-page' || action === 'memory-mind-page' || action === 'memory-diary-page' || action === 'memory-day-page' || action === 'memory-session-page' || action === 'memory-todo-page' || action === 'memory-todo-closed-page' || action === 'learn-page') applyPage(action, value)
      else if (action === 'memory-todo-rest') {
        state.ui.todoRestOpen = !state.ui.todoRestOpen
        renderMemory()
      } else if (action === 'pick-open') {
        toggleProfilePicker(button.getAttribute('data-axis') || '')
      } else if (action === 'pick-close') {
        closeProfilePicker()
      } else if (action === 'pick') {
        var axis = button.getAttribute('data-axis') || ''
        var multi = axis === 'traits' || axis === 'quirks'
        setSelection(axis, value, multi)
      } else if (action === 'pick-typing') {
        setTyping(button.getAttribute('data-key') || '', value)
      } else if (action === 'reply-mode') {
        saveReplySettings({ mode: value })
      } else if (action === 'reply-owner') {
        var replyNow = state.persona && state.persona.reply
        saveReplySettings({ ownerMood: !(replyNow && replyNow.ownerMood) })
      } else if (action === 'reply-max') {
        saveReplySettings({ maxConsecutiveIgnores: Number(value) })
      } else if (action === 'clear-axis') {
        var clear = button.getAttribute('data-axis') || ''
        clearAxis(clear, clear === 'traits' || clear === 'quirks')
      } else if (action === 'gender') setProfileField('gender', value, true)
      else if (action === 'save-profile') saveProfile()
      else if (action === 'alias-picker-open') openAliasPicker()
      else if (action === 'alias-picker-close') closeAliasPicker()
      else if (action === 'alias-link-who') saveAlias('link', value)
      else if (action === 'alias-unlink') saveAlias('unlink', value)
      else if (action === 'cancel-term') cancelTerm(value, button.getAttribute('data-side') || 'owner')
      else if (action === 'save-owner') saveOwner()
      else if (action === 'owner-gender') {
        setOwnerField('gender', value)
        renderOwner()
      }
      else if (action === 'person-open') openPerson(value)
      else if (action === 'person-retire') retirePersonNote(value)
      else if (action === 'person-edit') editPersonNote(value)
      else if (action === 'fact-edit') editPersonFact(value)
      else if (action === 'fact-retract') retirePersonFact(value)
      else if (action === 'person-edit-cancel') cancelPersonEdit()
      else if (action === 'person-revise-save') savePersonNote(value)
      else if (action === 'fact-revise-save') savePersonFact(value)
      else if (action === 'person-delete') deletePerson(value)
      else if (action === 'create-backup') createBackup()
      else if (action === 'pick-backup-dir') pickBackupDir()
      else if (action === 'backup-scope') {
        state.ui.backupScope = value
        renderBackup()
      } else if (action === 'backup-arm') {
        state.ui.restoreArm = true
        renderBackup()
      } else if (action === 'backup-cancel') {
        state.ui.restoreArm = false
        renderBackup()
      } else if (action === 'backup-restore') restoreBackup()
      else if (action === 'backup-remove') {
        state.ui.backupRemove = value
        renderBackup()
      } else if (action === 'backup-remove-cancel') {
        state.ui.backupRemove = ''
        renderBackup()
      } else if (action === 'backup-remove-confirm') deleteBackup()
      else if (action === 'toggle-debug') toggleDebugLog()
      else if (action === 'clear-debug') clearDebugLog()
      else if (action === 'consolidation-retry') retryConsolidation()
      else if (action === 'mind-normal') runMind('normal')
      else if (action === 'mind-imagine') runMind('imagine')
      else if (action === 'mind-settle') {
        state.ui.mindSettleText = value
        renderMemory()
      } else if (action === 'mind-settle-cancel') {
        state.ui.mindSettleText = null
        renderMemory()
      } else if (action === 'mind-settle-confirm') {
        var settleText = state.ui.mindSettleText
        state.ui.mindSettleText = null
        if (!settleText) return
        post('/memory/mind/settle', { text: settleText }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          setNotice('memory-mind', '已收起：还在日记里，只是排到后面。')
          loadMemory(true)
        }).catch(function (error) {
          setNotice('memory-mind', '收起失败：' + (error && error.message ? error.message : String(error)), true)
        })
      }
      else if (action === 'mind-promote') {
        post('/memory/mind/promote', { text: value }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          var label = data.kind === 'thread' ? '线索' : data.kind === 'stance' ? '看法' : String(data.kind || '')
          setNotice('memory-mind', '已升一格：现在是' + label + '。')
          loadMemory(true)
        }).catch(function (error) {
          setNotice('memory-mind', '升格失败：' + (error && error.message ? error.message : String(error)), true)
        })
      }
      else if (action === 'mind-keep') {
        post('/memory/mind/keep', { text: value }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          setNotice('memory-mind', data.truncated === true
            ? '已留作人格（原文超 40 字，已裁断；可在人格页回档）。'
            : '已留作人格，可在人格页回档。')
          loadMemory(true)
        }).catch(function (error) {
          setNotice('memory-mind', '留作人格失败：' + (error && error.message ? error.message : String(error)), true)
        })
      }
      else if (action === 'model-download') startModelDownload(value)
      else if (action === 'model-download-pick') pickModelDownload(button.getAttribute('data-kind') || 'vector', value)
      else if (action === 'refresh-general') { loadPersona(true); loadVision(true); loadModel(true); loadModelAssets(); loadUpdate(true) }
      else if (action === 'update-open') {
        state.ui.aboutScroll = true
        
        if (typeof document.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          document.dispatchEvent(new CustomEvent('atlas:switch-tab', { detail: { tab: 'about' } }))
        }
        var aboutReady = activate('about', true)
        var revealNotes = function () { openUpdateNotes() }
        if (aboutReady && typeof aboutReady.then === 'function') aboutReady.then(revealNotes, revealNotes)
        else revealNotes()
      }
      else if (action === 'update-notes') openUpdateNotes()
      else if (action === 'update-check') loadUpdate(true)
      else if (action === 'update-dismiss' || action === 'update-restore') {
        var updateVersion = action === 'update-restore' ? '' : (state.update && state.update.latest ? state.update.latest : '')
        if (action === 'update-dismiss' && updateVersion === '') return
        post('/update/dismiss', { version: updateVersion }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          state.update = data
          renderUpdate()
        }).catch(function (error) {
          if (!state.update) return
          state.update.error = error && error.message ? error.message : String(error)
          renderUpdate()
        })
      }
      else if (action === 'refresh-persona') loadPersona(true)
      else if (action === 'persona-rollback') {
        state.ui.personaRollbackVersion = value ? Number(value) : null
        renderPersona()
      } else if (action === 'persona-rollback-cancel') {
        state.ui.personaRollbackVersion = null
        renderPersona()
      } else if (action === 'persona-rollback-confirm') {
        var rbVersion = state.ui.personaRollbackVersion
        state.ui.personaRollbackVersion = null
        if (rbVersion == null) return
        post('/persona/rollback', { version: rbVersion }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          setNotice('persona-timeline', '已回档到 v' + rbVersion + (data.message ? '：' + data.message : ''))
          loadPersona(true)
        }).catch(function (error) {
          setNotice('persona-timeline', '回档失败：' + (error && error.message ? error.message : String(error)), true)
        })
      } else if (action === 'observation-keep') {
        post('/persona/observation/keep', { text: value }).then(function (data) {
          if (data.ok !== true) throw new Error(errorMessage(data))
          setNotice('persona-observation', '已保留：这一面变成长期性格。')
          loadPersona(true)
        }).catch(function (error) {
          setNotice('persona-observation', '保留失败：' + (error && error.message ? error.message : String(error)), true)
        })
      } else if (action === 'observation-reject') {
        state.ui.observationRejectText = value
        renderPersona()
      } else if (action === 'observation-reject-cancel') {
        state.ui.observationRejectText = null
        renderPersona()
      } else if (action === 'observation-reject-confirm') {
        var rejText = state.ui.observationRejectText
        state.ui.observationRejectText = null
        if (!rejText) return
        post('/persona/observation/reject', { text: rejText }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          setNotice('persona-observation', '已去除：' + selfRef() + '当没长过，这一句不会再长回来。')
          loadPersona(true)
        }).catch(function (error) {
          setNotice('persona-observation', '去除失败：' + (error && error.message ? error.message : String(error)), true)
        })
      } else if (action === 'growth-remove') {
        state.ui.growthRemoveText = value
        renderPersona()
      } else if (action === 'growth-remove-cancel') {
        state.ui.growthRemoveText = null
        renderPersona()
      } else if (action === 'growth-remove-confirm') {
        var rmText = state.ui.growthRemoveText
        state.ui.growthRemoveText = null
        if (!rmText) return
        post('/persona/growth/remove', { text: rmText }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          setNotice('persona-growth', '已去除一条长出来的性格。')
          loadPersona(true)
        }).catch(function (error) {
          setNotice('persona-growth', '去除失败：' + (error && error.message ? error.message : String(error)), true)
        })
      } else if (action === 'growth-rollback') {
        state.ui.growthRollbackVersion = value ? Number(value) : null
        renderPersona()
      } else if (action === 'growth-rollback-cancel') {
        state.ui.growthRollbackVersion = null
        renderPersona()
      } else if (action === 'growth-rollback-confirm') {
        var rbSnap = state.ui.growthRollbackVersion
        state.ui.growthRollbackVersion = null
        if (rbSnap == null) return
        post('/persona/growth/rollback', { version: rbSnap }).then(function (data) {
          if (data.ok !== true) throw new Error(errorCode(data))
          var restored = Array.isArray(data.entries) ? data.entries.length : 0
          setNotice('persona-growth-snap', '已回档到成长快照 v' + rbSnap + '（' + restored + ' 条）。')
          loadPersona(true)
        }).catch(function (error) {
          setNotice('persona-growth-snap', '回档失败：' + (error && error.message ? error.message : String(error)), true)
        })
      } else if (action === 'tic-learn-text') {
        learnTicText()
      } else if (action === 'tic-learn-search') {
        learnTicSearch()
      } else if (action === 'tic-learn-file') {
        var ticFileInput = document.getElementById('ticFile')
        if (ticFileInput && typeof ticFileInput.click === 'function') ticFileInput.click()
        else setNotice('persona-tic', '这个窗口不能打开文件选择器', true)
      } else if (action === 'tic-learn-folder') {
        learnTicFolder()
      } else if (action === 'tic-remove') {
        state.ui.ticRemoveText = value
        renderPersona()
      } else if (action === 'tic-remove-cancel') {
        state.ui.ticRemoveText = null
        renderPersona()
      } else if (action === 'tic-remove-confirm') {
        var ticRm = state.ui.ticRemoveText
        state.ui.ticRemoveText = null
        if (!ticRm) return
        removeTic(ticRm)
      } else if (action === 'tic-rollback') {
        state.ui.ticRollbackVersion = value ? Number(value) : null
        renderPersona()
      } else if (action === 'tic-rollback-cancel') {
        state.ui.ticRollbackVersion = null
        renderPersona()
      } else if (action === 'tic-rollback-confirm') {
        var ticRb = state.ui.ticRollbackVersion
        state.ui.ticRollbackVersion = null
        if (ticRb == null) return
        rollbackTic(ticRb)
      }
      else if (action === 'refresh-memory') loadMemory(true)
      else if (action === 'refresh-files') loadFiles(true)
      else if (action === 'refresh-learn') loadLearn(true)
      else if (action === 'learn-add') addLearn()
      else if (action === 'learn-paste') pasteLearn()
      else if (action === 'learn-clear') clearLearn()
      else if (action === 'learn-pick-folder') pickLearnFolder()
      else if (action === 'learn-remove') removeLearn(value)
      else if (action === 'learn-cancel') {
        state.ui.learnConfirm = null
        state.ui.learnNote = ''
        renderLearn()
      }
      else if (action === 'file-view') openFilePreview(value)
      else if (action === 'refresh-backup') loadBackup(true)
      else if (action === 'refresh-plugins') loadPlugins(true)
      else if (action === 'plugin-install') installPlugin()
      else if (action === 'plugin-merge-save') saveMergeSeconds()
      else if (action === 'plugin-settings') openPluginSettings(value)
      else if (action === 'plugin-qr-start') startPluginQr()
      else if (action === 'plugin-reset') resetPlugin(value)
      else if (action === 'plugin-clear-account') armClearPlugin(value)
      else if (action === 'plugin-clear-account-confirm') clearPluginAccount(value)
      else if (action === 'plugin-toggle') {
        var plugin = findPlugin(value)
        if (plugin !== null) togglePlugin(value, plugin.enabled === false)
      } else if (action === 'plugin-remove') {
        if (state.ui.pluginRemoveArm === value) removePlugin(value)
        else armRemovePlugin(value)
      }
      else if (action === 'refresh-debug') loadDebug(true)
      else if (action === 'trace-filter-open') openTraceFilter()
      else if (action === 'trace-filter-close') closeTraceFilter()
      else if (action === 'trace-kind') setTraceKind(value)
      else if (action === 'refresh-about') loadAbout(true)
      else if (action === 'pick-data-dir') openDirPicker()
      else if (action === 'save-data-dir') saveDataDir('')
      else if (action === 'reset-data-dir') resetDataDir()
      else if (action === 'data-dir-confirm-empty') saveDataDir('empty')
      else if (action === 'data-dir-overwrite') saveDataDir('overwrite')
      else if (action === 'data-dir-adopt') saveDataDir('adopt')
      else if (action === 'data-dir-cancel-occupied') {
        state.ui.dataDirOccupied = false
        renderDataDir()
      }
      else if (action === 'dir-enter') loadDirList(value)
    })

    document.addEventListener('input', function (event) {
      var el = event.target
      if (!el || typeof el.getAttribute !== 'function') return
      var key = el.getAttribute('data-settings-input')
      if (!key) return
      if (key === 'profile-name') setProfileField('name', el.value, false)
      else if (key === 'profile-note') state.ui.profileNote = el.value
      else if (key.indexOf('profile-') === 0) setProfileField(key.slice(8), el.value, false)
      else if (key === 'owner-name' || key === 'owner-role') setOwnerField(key === 'owner-name' ? 'name' : 'role', el.value)
      else if (key === 'learn-input') state.ui.learnInput = el.value
      else if (key === 'learn-folder') state.ui.learnFolder = el.value
      else if (key === 'learn-mode') {
        state.ui.learnMode = el.value === 'search' || el.value === 'local' ? el.value : 'text'
        state.ui.learnNote = ''
        renderLearn()
      }
      else if (key === 'learn-keywords') state.ui.learnKeywords = el.value
      else if (key === 'data-dir') {
        state.ui.dataDirDraft = el.value
        state.ui.dataDirConfirmEmpty = false
        state.ui.dataDirOccupied = false
      } else if (key === 'data-dir-migrate') state.ui.dataDirMigrate = el.checked !== false
    })

    document.addEventListener('focusout', function (event) {
      var el = event.target
      if (!el || typeof el.getAttribute !== 'function') return
      var numberKey = el.getAttribute('data-settings-number')
      if (numberKey) commitNumber(el, numberKey)
      var inputKey = el.getAttribute('data-settings-input')
      if (inputKey === 'profile-age') {
        setProfileField('age', el.value === '' ? null : num(el.value), false)
      } else if (inputKey === 'backup-dir') {
        saveBackupDir(el.value.trim())
      } else if (inputKey === 'learn-keywords') {
        saveLearnKeywords(el)
      } else if (inputKey === 'learn-folder') {
        saveLearnFolder(el.value)
      } else if (inputKey === 'weather-city') {
        saveWeatherCity(el.value)
      } else if (inputKey === 'life-quiet-from') {
        saveLifeClock('quietFrom', el.value)
      } else if (inputKey === 'life-quiet-to') {
        saveLifeClock('quietTo', el.value)
      } else if (inputKey === 'data-dir') {
        probeDataDirDraft()
      }
    })

    document.addEventListener('change', function (event) {
      var el = event.target
      if (!el || typeof el.getAttribute !== 'function') return
      var pageKey = el.getAttribute('data-settings-page')
      if (pageKey) {
        applyPage(pageKey, num(el.value) - 1, el.getAttribute('data-page-count'))
        return
      }
      var selectKey = el.getAttribute('data-settings-select'), lock = null
      if (selectKey === 'model') {
        try { lock = el.value === '' ? null : JSON.parse(el.value) } catch (error) { lock = null }
        saveModel({ locked: lock, reasoningEffort: state.model ? state.model.reasoningEffort : '' }, true)
      } else if (selectKey === 'model-effort') saveModel({ locked: state.model ? state.model.locked : null, reasoningEffort: el.value }, false)
      else if (selectKey === 'vision-model') {
        var pick = null
        try { pick = el.value === '' ? null : JSON.parse(el.value) } catch (error) { pick = null }
        saveVisionModel(pick)
      }
      else if (selectKey === 'model-search') {
        var searchPick = null
        try { searchPick = el.value === '' ? null : JSON.parse(el.value) } catch (error) { searchPick = null }
        saveModelSearch(searchPick)
      }
      else if (selectKey === 'object-router') {
        var routerOriginal = el.getAttribute('data-original') || 'on'
        post('/search/rounds', { objectRouter: el.value }).then(function (data) {
          if (data.ok !== true) {
            el.value = routerOriginal
            return setNotice('general-search', '未保存：' + errorCode(data), true)
          }
          el.setAttribute('data-original', el.value)
          setNotice('general-search', '已保存：对象路由 ' + el.value)
        }).catch(function (error) {
          el.value = routerOriginal
          setNotice('general-search', '保存失败：' + (error && error.message ? error.message : String(error)), true)
        })
      }
      else if (selectKey === 'life-search-cap') {
        var capOriginal = el.getAttribute('data-original') || 'unlimited'
        var capNext = el.value === 'unlimited' ? -1 : num(el.value)
        saveLife(
          { maxSearchesPerDay: capNext },
          capNext < 0 ? '每天搜索：不限制' : capNext === 0 ? '每天搜索：不查外面' : '每天搜索：' + capNext + ' 次',
        ).then(function (ok) {
          if (!ok) el.value = capOriginal
        })
      }
      else if (selectKey === 'brain-model') {
        var brainPick = null
        try { brainPick = el.value === '' ? null : JSON.parse(el.value) } catch (error) { brainPick = null }
        saveModelBrain(brainPick)
      }
      else if (selectKey === 'backup-pick') { state.ui.backupPick = el.value; renderBackup() }
    })

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return
      var el = event.target
      if (!el || typeof el.getAttribute !== 'function') return
      if (el.tagName === 'TEXTAREA') return
      var pageKey = el.getAttribute('data-settings-page')
      if (pageKey) {
        event.preventDefault()
        applyPage(pageKey, num(el.value) - 1, el.getAttribute('data-page-count'))
        return
      }
      var numberKey = el.getAttribute('data-settings-number')
      if (numberKey) {
        event.preventDefault()
        commitNumber(el, numberKey)
        return
      }
      var inputKey = el.getAttribute('data-settings-input')
      if (inputKey === 'data-dir') {
        event.preventDefault()
        saveDataDir('')
      } else if (inputKey === 'weather-city') {
        event.preventDefault()
        el.blur()
      } else if (inputKey === 'profile-name' || inputKey === 'profile-age' || inputKey === 'owner-name' || inputKey === 'owner-role') {
        event.preventDefault()
        el.blur()
      }
    })
  }

  function init() {
    bindEvents()
    bindFileDialog()
    bindDirDialog()
    bindPluginDialog()
    bindPersonDialog()
    bindModelGuide()
    bindUpdateNotes()
    loadTraceTipSize()
    var selected = $('.nav-item[aria-selected="true"]')
    var tab = selected && selected.dataset ? selected.dataset.tab : 'stars'
    
    
    startDataTimer()
    activate(tab)
    
    loadModelAssets()
    
    loadUpdate(false)
  }

  
  function bindPersonDialog() {
    var dialog = $('#personDialog')
    if (!dialog) return
    var close = $('#personDialogClose')
    if (close) close.addEventListener('click', closePerson)
    var done = $('#personDialogDone')
    if (done) done.addEventListener('click', closePerson)
    dialog.addEventListener('close', function () { state.ui.personWho = '' })
    dialog.addEventListener('click', function (event) {
      if (event.target !== dialog) return
      var box = dialog.getBoundingClientRect()
      var inside = event.clientX >= box.left && event.clientX <= box.right &&
        event.clientY >= box.top && event.clientY <= box.bottom
      if (!inside) closePerson()
    })
  }

  
  function bindModelGuide() {
    var dialog = $('#modelGuideDialog')
    if (!dialog) return
    var close = $('#modelGuideClose')
    if (close) close.addEventListener('click', function () { closeModelGuide(true) })
    var later = $('#modelGuideLater')
    if (later) later.addEventListener('click', function () { closeModelGuide(true) })
    var start = $('#modelGuideStart')
    if (start) start.addEventListener('click', startGuideDownload)
    
    dialog.addEventListener('cancel', function () {
      post('/model/guide', {}).then(function () {
        if (state.modelAssets && state.modelAssets.guide) state.modelAssets.guide.dismissed = true
      }).catch(function () {})
    })
    dialog.addEventListener('close', function () {
      state.ui.guideKinds = null
      state.ui.guideVectorRelease = null
    })
  }

  
  function bindFileDialog() {
    var dialog = $('#fileDialog')
    if (!dialog) return
    var close = $('#fileDialogClose')
    if (close) close.addEventListener('click', closeFilePreview)
    var openBtn = $('#fileDialogOpen')
    if (openBtn) openBtn.addEventListener('click', openFileExternally)
    
    dialog.addEventListener('close', function () { state.ui.fileView = '' })
    
    dialog.addEventListener('click', function (event) {
      if (event.target !== dialog) return
      var box = dialog.getBoundingClientRect()
      var inside = event.clientX >= box.left && event.clientX <= box.right &&
        event.clientY >= box.top && event.clientY <= box.bottom
      if (!inside) closeFilePreview()
    })
  }

  
  function bindPluginDialog() {
    var dialog = $('#pluginDialog')
    if (!dialog) return
    var close = $('#pluginDialogClose')
    if (close) close.addEventListener('click', closePluginSettings)
    var cancel = $('#pluginSettingsCancel')
    if (cancel) cancel.addEventListener('click', closePluginSettings)
    var save = $('#pluginSettingsSave')
    if (save) save.addEventListener('click', savePluginConfig)
    
    dialog.addEventListener('close', function () {
      closePluginQr()
      state.ui.pluginSettings = ''
      pluginSettingsHint('')
    })
  }

  
  function bindDirDialog() {
    var dialog = $('#dirDialog')
    if (!dialog) return
    var close = $('#dirDialogClose')
    if (close) close.addEventListener('click', closeDirPicker)
    var cancel = $('#dirCancel')
    if (cancel) cancel.addEventListener('click', closeDirPicker)
    var choose = $('#dirChoose')
    if (choose) choose.addEventListener('click', chooseDir)
    var go = $('#dirGo')
    if (go) go.addEventListener('click', goDir)
    var up = $('#dirUp')
    if (up) up.addEventListener('click', upDir)
    var path = $('#dirPathInput')
    if (path) path.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return
      event.preventDefault()
      goDir()
    })
    dialog.addEventListener('close', function () { state.ui.dirList = null })
  }

  
  var api = {
    state: state,
    profileBody: profileBody,
    applyExpressionPatch: applyExpressionPatch,
    toggleWithinLimit: toggleWithinLimit,
    restoreBody: restoreBody,
    traceSummary: traceSummary,
    traceTip: traceTip,
    traceHtml: traceHtml,
    traceFilterHtml: traceFilterHtml,
    traceKindLabel: traceKindLabel,
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
    else init()
  }
})(typeof window !== 'undefined' ? window : globalThis)

