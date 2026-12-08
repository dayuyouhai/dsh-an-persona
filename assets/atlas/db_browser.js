
(function (global) {
  'use strict'

  var API = '/api/dsh-an-persona/db'
  var GROUP_ORDER = ['memory', 'persona', 'people', 'index', 'ledger', 'other', 'shadow']
  var GROUP_LABELS = {
    memory: '记忆', persona: '人格', people: '人物', index: '向量索引',
    ledger: '账本', shadow: '影子表', other: '其他',
  }
  var PAGE_SIZE = 50
  var MIN_WIDTH = 360
  var MIN_HEIGHT = 320
  var VIEWPORT_GAP = 12
  var dbGesture = null

  var state = {
    meta: null,
    mode: 'overview',
    selected: null,
    columns: [],
    rows: [],
    total: null,
    cursor: null,
    cursorStack: [],
    hasMore: false,
    nextCursor: null,
    q: '',
    col: '',
    search: null,
    activeRow: -1,
    showHidden: false,
    loading: false,
    error: null,
    elapsedMs: 0,
    request: 0,
    size: null,
  }

  function $(selector) {
    return global.document ? global.document.querySelector(selector) : null
  }

  function esc(value) {
    var views = global.AtlasViews
    if (views && typeof views.esc === 'function') return views.esc(value)
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
  }

  function bytesText(bytes) {
    var views = global.AtlasViews
    if (views && typeof views.bytesText === 'function') return views.bytesText(bytes)
    var n = Number(bytes)
    if (!Number.isFinite(n) || n <= 0) return '0 B'
    if (n < 1024) return n + ' B'
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'
    return (n / 1024 / 1024).toFixed(1) + ' MB'
  }

  function numText(value) {
    if (value === null || value === undefined) return '—'
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  }

  function errorText(error) {
    if (error === null || error === undefined) return '未知错误'
    return error.message || String(error)
  }

  function setStatus(text, kind) {
    var el = $('#dbStatus')
    if (!el) return
    el.textContent = text || ''
    el.className = 'notice' + (kind ? ' db-status-' + kind : '')
  }

  function setMain(html) {
    var el = $('#dbMain')
    if (el) el.innerHTML = html
  }

  function queryString(params) {
    var parts = []
    Object.keys(params || {}).forEach(function (key) {
      var value = params[key]
      if (value === undefined || value === null || value === '') return
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(value)))
    })
    return parts.length === 0 ? '' : '?' + parts.join('&')
  }

  function request(path, params) {
    var url = API + path + queryString(params)
    return global.fetch(url, { method: 'GET', headers: { accept: 'application/json' } }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok || !data || data.ok !== true) {
          var detail = data && data.error ? data.error : {}
          var error = new Error(detail.message || ('HTTP ' + res.status))
          error.code = detail.code || 'db-query-failed'
          throw error
        }
        return data
      })
    })
  }

  function isOpen() {
    var dialog = $('#dbDialog')
    if (!dialog) return false
    return dialog.open === true || (typeof dialog.hasAttribute === 'function' && dialog.hasAttribute('open'))
  }

  function openDialog() {
    var dialog = $('#dbDialog')
    if (!dialog) return
    state.error = null
    if (typeof dialog.showModal === 'function') dialog.showModal()
    dialog.open = true
    placeDbWindow()
    if (state.meta === null) {
      renderOverview()
      loadTables()
    } else {
      renderMeta()
      renderRail()
      renderCurrent()
    }
    var input = $('#dbSearchInput')
    if (input && typeof input.focus === 'function') input.focus()
  }

  function closeDialog() {
    var dialog = $('#dbDialog')
    if (dbGesture) endDbGesture()
    state.activeRow = -1
    if (dialog) {
      if (typeof dialog.close === 'function') dialog.close()
      dialog.open = false
    }
  }

  function viewportBox() {
    return {
      width: global.innerWidth || 1280,
      height: global.innerHeight || 800,
      gap: VIEWPORT_GAP,
    }
  }

  function clampNumber(value, min, max) {
    return Math.max(min, Math.min(value, max))
  }

  function applyDbSize() {
    var dialog = $('#dbDialog')
    if (!dialog) return
    if (state.size !== null) {
      dialog.style.width = state.size.width + 'px'
      dialog.style.height = state.size.height + 'px'
      dialog.style.maxHeight = 'none'
    } else {
      dialog.style.width = ''
      dialog.style.height = ''
      dialog.style.maxHeight = ''
    }
  }

  
  function placeDbWindow() {
    var dialog = $('#dbDialog')
    if (!dialog) return
    applyDbSize()
    var box = viewportBox()
    var rect = typeof dialog.getBoundingClientRect === 'function' ? dialog.getBoundingClientRect() : null
    var width = state.size !== null ? state.size.width : (dialog.offsetWidth || (rect && rect.width) || Math.min(1120, box.width - 24))
    var height = state.size !== null ? state.size.height : (dialog.offsetHeight || (rect && rect.height) || Math.max(420, box.height - 48))
    var left = Math.max(box.gap, (box.width - width) / 2)
    var top = Math.max(box.gap, (box.height - height) / 2)
    dialog.style.position = 'fixed'
    dialog.style.inset = 'auto'
    dialog.style.margin = '0'
    dialog.style.left = left + 'px'
    dialog.style.top = top + 'px'
  }

  function beginDbGesture(event) {
    var dialog = $('#dbDialog')
    if (!dialog || event.button !== 0) return
    var target = event.target
    if (!target || typeof target.closest !== 'function') return
    var handle = target.closest('[data-db-resize]')
    var bar = target.closest('[data-db-drag]')
    if (!handle && !bar) return
    if (typeof event.preventDefault === 'function') event.preventDefault()
    if (typeof event.stopPropagation === 'function') event.stopPropagation()
    var rect = dialog.getBoundingClientRect()
    var box = viewportBox()
    dbGesture = {
      mode: handle ? handle.getAttribute('data-db-resize') : 'move',
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left,
      top: rect.top,
      width: rect.width || Math.min(1120, box.width - 24),
      height: rect.height || Math.max(420, box.height - 48),
      pointerId: event.pointerId,
    }
    var body = global.document && global.document.body
    if (body && body.classList) body.classList.add('db-gesture')
    if (event.pointerId !== undefined && typeof dialog.setPointerCapture === 'function') {
      try { dialog.setPointerCapture(event.pointerId) } catch (error) {  }
    }
    global.document.addEventListener('pointermove', moveDbGesture)
    global.document.addEventListener('pointerup', endDbGesture)
    global.document.addEventListener('pointercancel', endDbGesture)
  }

  function moveDbGesture(event) {
    if (!dbGesture) return
    if (typeof event.preventDefault === 'function') event.preventDefault()
    var box = viewportBox()
    var gesture = dbGesture
    var dx = event.clientX - gesture.startX
    var dy = event.clientY - gesture.startY
    var left = gesture.left
    var top = gesture.top
    var width = gesture.width
    var height = gesture.height
    var mode = gesture.mode
    var dialog = $('#dbDialog')
    if (!dialog) return
    if (mode === 'move') {
      left = gesture.left + dx
      top = gesture.top + dy
    } else {
      if (mode.indexOf('e') !== -1) width = gesture.width + dx
      if (mode.indexOf('w') !== -1) width = gesture.width - dx
      if (mode.indexOf('s') !== -1) height = gesture.height + dy
      if (mode.indexOf('n') !== -1) height = gesture.height - dy
      var maxWidth = mode.indexOf('e') !== -1
        ? box.width - gesture.left - box.gap
        : gesture.left + gesture.width - box.gap
      var maxHeight = mode.indexOf('s') !== -1
        ? box.height - gesture.top - box.gap
        : gesture.top + gesture.height - box.gap
      width = clampNumber(width, MIN_WIDTH, Math.max(MIN_WIDTH, maxWidth))
      height = clampNumber(height, MIN_HEIGHT, Math.max(MIN_HEIGHT, maxHeight))
      if (mode.indexOf('w') !== -1) left = gesture.left + (gesture.width - width)
      if (mode.indexOf('n') !== -1) top = gesture.top + (gesture.height - height)
      state.size = { width: width, height: height }
      dialog.style.width = width + 'px'
      dialog.style.height = height + 'px'
      dialog.style.maxHeight = 'none'
    }
    left = clampNumber(left, box.gap, Math.max(box.gap, box.width - width - box.gap))
    top = clampNumber(top, box.gap, Math.max(box.gap, box.height - height - box.gap))
    dialog.style.position = 'fixed'
    dialog.style.inset = 'auto'
    dialog.style.margin = '0'
    dialog.style.left = left + 'px'
    dialog.style.top = top + 'px'
  }

  function endDbGesture() {
    if (!dbGesture) return
    var gesture = dbGesture
    dbGesture = null
    var body = global.document && global.document.body
    if (body && body.classList) body.classList.remove('db-gesture')
    global.document.removeEventListener('pointermove', moveDbGesture)
    global.document.removeEventListener('pointerup', endDbGesture)
    global.document.removeEventListener('pointercancel', endDbGesture)
    var dialog = $('#dbDialog')
    if (dialog && gesture.pointerId !== undefined && typeof dialog.releasePointerCapture === 'function') {
      try { dialog.releasePointerCapture(gesture.pointerId) } catch (error) {  }
    }
  }

  function handleKeydown(event) {
    if (!isOpen()) return false
    if (event.key !== 'Escape' && event.keyCode !== 27) return false
    event.preventDefault()
    event.stopPropagation()
    if (state.activeRow >= 0) {
      state.activeRow = -1
      renderRows()
      return true
    }
    closeDialog()
    return true
  }

  function loadTables() {
    var token = ++state.request
    state.loading = true
    state.error = null
    setStatus('正在读取数据库…')
    request('/tables').then(function (data) {
      if (token !== state.request) return
      state.loading = false
      state.meta = data
      setStatus('已读取 ' + data.tables.length + ' 张表 · ' + bytesText(data.bytes))
      renderMeta()
      renderRail()
      renderCurrent()
    }).catch(function (error) {
      if (token !== state.request) return
      state.loading = false
      state.error = error
      setStatus('读取失败：' + errorText(error), 'error')
      renderRail()
      setMain(errorHtml())
    })
  }

  function renderMeta() {
    var el = $('#dbMeta')
    if (!el || !state.meta) return
    var meta = state.meta
    el.textContent = 'persona.db · ' + bytesText(meta.bytes) + ' · schema v' + (meta.schemaVersion || '?')
    el.setAttribute('title', meta.path || 'persona.db')
  }

  function renderRail() {
    var rail = $('#dbRail')
    if (!rail) return
    if (!state.meta) {
      rail.innerHTML = '<div class="db-rail-empty">表清单未读取</div>'
      return
    }
    var tables = state.meta.tables.filter(function (table) {
      return state.showHidden || !table.hidden
    })
    var hiddenCount = state.meta.tables.filter(function (table) { return table.hidden }).length
    var html = '<div class="db-rail-head"><span class="db-rail-title">表</span>' +
      '<button class="db-rail-toggle" type="button" data-db-action="hidden">' +
      (state.showHidden ? '隐藏影子表' : '显示影子表（' + hiddenCount + '）') + '</button></div>'
    GROUP_ORDER.forEach(function (group) {
      var groupTables = tables.filter(function (table) { return table.group === group })
      if (groupTables.length === 0) return
      html += '<div class="db-rail-group">' + GROUP_LABELS[group] + '</div>'
      groupTables.forEach(function (table) {
        html += '<button class="db-table-item' + (state.selected === table.name ? ' on' : '') + '" type="button" ' +
          'data-db-action="table" data-table="' + esc(table.name) + '">' +
          '<span class="db-table-name mono">' + esc(table.name) + '</span>' +
          '<span class="db-table-rows">' + numText(table.rows) + '</span></button>'
      })
    })
    if (state.meta.degraded.length > 0) {
      html += '<div class="db-rail-degraded">' + state.meta.degraded.length + ' 项读取降级</div>'
    }
    rail.innerHTML = html
  }

  function renderCurrent() {
    if (state.error) {
      setMain(errorHtml())
      return
    }
    if (state.mode === 'search') {
      renderSearch()
      return
    }
    if (state.mode === 'table' && state.selected) {
      if (state.rows.length === 0 && state.columns.length === 0) {
        loadRows()
        return
      }
      renderRows()
      return
    }
    renderOverview()
  }

  function renderOverview() {
    if (!state.meta) {
      setMain('<div class="db-empty">正在读取数据库…</div>')
      return
    }
    var visible = state.meta.tables.filter(function (table) { return !table.hidden })
    var hidden = state.meta.tables.filter(function (table) { return table.hidden })
    var html = '<div class="db-overview">' +
      '<div class="db-overview-head"><div><h2>数据库总览</h2>' +
      '<p>选择一张表开始浏览；也可以在上方搜索框里跨表查一段文字。这里只读，不提供写入口。</p></div>' +
      '<div class="db-kpis"><span><b>' + numText(visible.length) + '</b> 张表</span>' +
      '<span><b>' + bytesText(state.meta.bytes) + '</b> 磁盘</span>' +
      '<span><b>v' + esc(state.meta.schemaVersion || '?') + '</b> schema</span></div></div>'
    if (state.meta.degraded.length > 0) {
      html += '<div class="notice db-degraded">部分表计数失败：' + esc(state.meta.degraded.join('；')) + '</div>'
    }
    GROUP_ORDER.forEach(function (group) {
      if (group === 'shadow') return
      var groupTables = visible.filter(function (table) { return table.group === group })
      if (groupTables.length === 0) return
      html += '<section class="db-group-card"><div class="db-group-head"><h3>' + GROUP_LABELS[group] +
        '</h3><span>' + groupTables.length + ' 张</span></div><div class="db-group-tables">'
      groupTables.forEach(function (table) {
        html += '<button class="db-table-card" type="button" data-db-action="table" data-table="' + esc(table.name) + '">' +
          '<span class="db-table-card-name mono">' + esc(table.name) + '</span>' +
          '<span class="db-table-card-meta">' + (table.searchable ? '可搜索' : '仅浏览') +
          ' · ' + numText(table.rows) + ' 行</span></button>'
      })
      html += '</div></section>'
    })
    if (hidden.length > 0) {
      html += '<p class="db-hint">另有 ' + hidden.length + ' 张 FTS 影子表与 SQLite 内部表默认隐藏，可在左侧「显示影子表」里查看。</p>'
    }
    html += '</div>'
    setMain(html)
  }

  function openTable(table, q, col) {
    if (!table) return
    state.mode = 'table'
    state.selected = table
    state.q = q || ''
    state.col = col || ''
    state.cursor = null
    state.cursorStack = []
    state.activeRow = -1
    state.rows = []
    state.columns = []
    setMain('<div class="db-empty">正在读取 ' + esc(table) + '…</div>')
    renderRail()
    loadRows()
  }

  function loadRows() {
    if (!state.selected) return
    var token = ++state.request
    state.loading = true
    state.error = null
    setStatus('正在读取 ' + state.selected + '…')
    request('/rows', {
      table: state.selected,
      limit: PAGE_SIZE,
      cursor: state.cursor,
      q: state.q,
      col: state.col,
    }).then(function (data) {
      if (token !== state.request) return
      state.loading = false
      state.columns = data.columns
      state.rows = data.rows
      state.total = data.total
      state.hasMore = data.hasMore
      state.nextCursor = data.nextCursor
      state.elapsedMs = data.elapsedMs
      state.activeRow = -1
      setStatus(data.rows.length === 0 ? '没有数据' : '本页 ' + data.rows.length + ' 行 · ' + data.elapsedMs + 'ms')
      renderRows()
      var main = $('#dbMain')
      if (main) main.scrollTop = 0
    }).catch(function (error) {
      if (token !== state.request) return
      state.loading = false
      state.error = error
      setStatus('读取失败：' + errorText(error), 'error')
      setMain(errorHtml())
    })
  }

  function renderRows() {
    if (!state.selected) {
      renderOverview()
      return
    }
    if (state.error) {
      setMain(errorHtml())
      return
    }
    var table = state.selected
    var totalText = state.total === null ? '共 — 行' : '共 ' + numText(state.total) + ' 行'
    var filter = state.q
      ? '<button class="db-chip" type="button" data-db-action="clear-table-filter" title="清掉表内筛选">筛选：' +
        esc(state.q) + (state.col ? ' · ' + esc(state.col) : '') + ' ×</button>'
      : ''
    var html = '<div class="db-view-head"><div><h2 class="mono">' + esc(table) + '</h2>' +
      '<p>' + totalText + ' · 本页 ' + state.rows.length + ' 行 · ' + state.elapsedMs + 'ms</p></div>' +
      '<div class="db-view-actions">' + filter +
      '<button class="quick-btn" type="button" data-db-action="refresh">刷新</button>' +
      '<button class="quick-btn" type="button" data-db-action="export">导出本页 JSON</button></div></div>'
    if (state.columns.length === 0) {
      html += '<div class="db-empty">正在读取…</div>'
    } else {
      html += '<div class="db-table-wrap"><table class="db-table"><thead><tr><th class="db-index">#</th>'
      if (isRecordsTable()) html += '<th class="db-summary-head">摘要</th>'
      state.columns.forEach(function (column) {
        html += '<th title="' + esc(column.type || 'ANY') + '">' + esc(column.name) +
          '<small>' + esc(column.type || '') + '</small></th>'
      })
      html += '</tr></thead><tbody>'
      state.rows.forEach(function (row, index) {
        html += '<tr class="db-row' + (state.activeRow === index ? ' on' : '') + '" data-db-action="row" data-row="' + index + '">' +
          '<td class="db-index">' + (index + 1) + '</td>'
        if (isRecordsTable()) html += '<td class="db-summary-cell">' + summaryHtml(row) + '</td>'
        state.columns.forEach(function (column, columnIndex) {
          html += '<td>' + cellHtml(row[columnIndex], column.type, column.name) + '</td>'
        })
        html += '</tr>'
        if (state.activeRow === index) html += detailRow(row, index)
      })
      html += '</tbody></table></div>'
    }
    html += '<div class="db-pager">' +
      '<button class="quick-btn" type="button" data-db-action="prev"' + (state.cursorStack.length === 0 ? ' disabled' : '') + '>上一页</button>' +
      '<span>第 ' + (state.cursorStack.length + 1) + ' 页' + (state.hasMore ? '' : ' · 已到末页') + '</span>' +
      '<button class="quick-btn" type="button" data-db-action="next"' + (state.hasMore ? '' : ' disabled') + '>下一页</button>' +
      '</div>'
    setMain(html)
  }

  function cellHtml(value, type, name) {
    if (value === null || value === undefined) return '<span class="db-null">NULL</span>'
    if (typeof value === 'number') return '<span class="db-num">' + esc(value) + '</span>'
    var text = String(value)
    if (isTimeColumn(name) && isIsoTime(text)) {
      return '<span class="db-cell" title="' + esc(text) + '">' + esc(shortAt(text)) + '</span>'
    }
    if (/^<blob \d+ B>$/.test(text) || /\bBLOB\b/i.test(type || '')) return '<span class="db-blob">' + esc(text) + '</span>'
    if (text.length > 260) text = text.slice(0, 260) + '…'
    return '<span class="db-cell">' + esc(text) + '</span>'
  }

  function prettyValue(value) {
    if (typeof value !== 'string') return String(value)
    var trimmed = value.trim()
    if ((trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[') && trimmed.length > 1) {
      try {
        return JSON.stringify(JSON.parse(trimmed), null, 2)
      } catch {
        
      }
    }
    return value
  }

  function isRecordsTable() {
    if (state.selected !== 'records') return false
    var names = state.columns.map(function (column) { return column.name })
    return names.indexOf('kind') >= 0 && names.indexOf('body') >= 0
  }

  function shortAt(value) {
    if (!value) return ''
    var date = new Date(value)
    if (Number.isNaN(date.getTime())) return String(value)
    var pad = function (number) { return String(number).padStart(2, '0') }
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
      ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
  }

  
  function dateStamp() {
    var date = new Date()
    var pad = function (number) { return String(number).padStart(2, '0') }
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
  }

  
  function isTimeColumn(name) {
    return /(^|_)(at|ts|from|to)$/i.test(String(name || ''))
  }

  function isIsoTime(text) {
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)
  }

  function bodyText(value) {
    if (typeof value !== 'string') return value === null || value === undefined ? '' : String(value)
    var trimmed = value.trim()
    if (trimmed.charAt(0) !== '{') return trimmed
    try {
      var data = JSON.parse(trimmed)
      if (data === null || typeof data !== 'object') return trimmed
      var keys = ['text', 'title', 'what', 'note', 'reason', 'summary', 'value', 'message']
      for (var index = 0; index < keys.length; index += 1) {
        var candidate = data[keys[index]]
        if (typeof candidate === 'string' && candidate.trim() !== '') return candidate
      }
      return trimmed
    } catch {
      return trimmed
    }
  }

  function summaryHtml(row) {
    var indexes = {}
    state.columns.forEach(function (column, index) { indexes[column.name] = index })
    var kind = indexes.kind === undefined ? '' : String(row[indexes.kind] || '')
    var at = indexes.at === undefined ? '' : String(row[indexes.at] || '')
    var body = indexes.body === undefined ? '' : row[indexes.body]
    var text = bodyText(body).replace(/\s+/g, ' ').trim().slice(0, 180)
    var role = ''
    if (typeof body === 'string' && body.charAt(0) === '{') {
      try {
        var data = JSON.parse(body)
        if (data && data.role === 'user') role = '他：'
        else if (data && data.role === 'persona') role = '人格：'
      } catch {
        
      }
    }
    return '<span class="db-sum-kind mono">' + esc(kind || '?') + '</span>' +
      (at === '' ? '' : '<span class="db-sum-at mono">' + esc(shortAt(at)) + '</span>') +
      '<span class="db-sum-text">' + esc(role + (text || '（空）')) + '</span>'
  }

  function detailRow(row, index) {
    var colspan = state.columns.length + (isRecordsTable() ? 2 : 1)
    var html = '<tr class="db-detail-row"><td colspan="' + colspan + '">' +
      '<div class="db-detail-head"><span>第 ' + (index + 1) + ' 行</span>' +
      '<button class="db-link" type="button" data-db-action="copy" data-row="' + index + '">复制整行 JSON</button></div>' +
      '<div class="db-fields">'
    state.columns.forEach(function (column, columnIndex) {
      var value = row[columnIndex]
      var text = prettyValue(value)
      if (text.length > 30000) text = text.slice(0, 30000) + '…'
      html += '<div class="db-field"><span class="db-field-name mono">' + esc(column.name) + '</span>' +
        '<pre class="db-field-value">' + esc(text) + '</pre></div>'
    })
    return html + '</div></td></tr>'
  }

  function runSearch() {
    var input = $('#dbSearchInput')
    var q = input ? String(input.value || '').trim() : ''
    if (q === '') {
      clearSearch()
      return
    }
    state.mode = 'search'
    state.search = null
    state.loading = true
    state.error = null
    state.activeRow = -1
    var token = ++state.request
    setStatus('正在搜索整个数据库…')
    request('/search', { q: q, limit: 40 }).then(function (data) {
      if (token !== state.request) return
      state.loading = false
      state.search = data
      setStatus('搜索完成 · ' + data.groups.length + ' 组命中 · ' + data.elapsedMs + 'ms')
      renderSearch()
      var main = $('#dbMain')
      if (main) main.scrollTop = 0
    }).catch(function (error) {
      if (token !== state.request) return
      state.loading = false
      state.error = error
      setStatus('搜索失败：' + errorText(error), 'error')
      setMain(errorHtml())
    })
  }

  function clearSearch() {
    var input = $('#dbSearchInput')
    if (input) input.value = ''
    state.request += 1
    state.mode = 'overview'
    state.search = null
    state.error = null
    setStatus('')
    renderOverview()
  }

  function highlight(text, q) {
    var source = String(text || '')
    var at = source.toLowerCase().indexOf(q.toLowerCase())
    if (at < 0) return esc(source)
    return esc(source.slice(0, at)) + '<mark>' + esc(source.slice(at, at + q.length)) + '</mark>' +
      esc(source.slice(at + q.length))
  }

  function renderSearch() {
    if (state.error) {
      setMain(errorHtml())
      return
    }
    var result = state.search
    if (!result) {
      setMain('<div class="db-empty">正在搜索…</div>')
      return
    }
    var html = '<div class="db-view-head"><div><h2>搜索「' + esc(result.q) + '」</h2>' +
      '<p>' + result.groups.length + ' 组命中 · 已扫 ' + result.scannedTables + '/' + result.totalTables +
      ' 张表 · ' + result.elapsedMs + 'ms</p></div>' +
      '<button class="quick-btn" type="button" data-db-action="clear">回到总览</button></div>'
    if (result.partial) {
      html += '<div class="notice db-degraded">时间预算用完，后面还有表没扫到；换个更具体的词会更快。</div>'
    }
    if (result.capped) {
      html += '<div class="notice db-degraded">命中组太多，先显示前 ' + result.groups.length + ' 组；点进表里可看完整结果。</div>'
    }
    if (result.degraded.length > 0) {
      html += '<div class="notice db-degraded">' + esc(result.degraded.join('；')) + '</div>'
    }
    if (result.groups.length === 0) {
      html += '<div class="db-empty">没有命中。试试更短的词，或直接在左侧选表翻页。</div>'
    } else {
      html += '<div class="db-search-groups">'
      result.groups.forEach(function (group) {
        html += '<section class="db-search-group"><div class="db-search-head">' +
          '<button class="db-link mono" type="button" data-db-action="open-table" data-table="' + esc(group.table) +
          '" data-q="' + esc(result.q) + '" data-col="' + esc(group.column) + '">' + esc(group.table) + '</button>' +
          '<span>' + GROUP_LABELS[group.group] + ' · ' + esc(group.column) + '</span>' +
          (group.more ? '<span class="db-more">还有更多</span>' : '') + '</div>' +
          '<div class="db-search-hits">'
        group.hits.forEach(function (hit) {
          html += '<div class="db-search-hit">' + highlight(hit.snippet, result.q) + '</div>'
        })
        html += '</div></section>'
      })
      html += '</div>'
    }
    setMain(html)
  }

  function errorHtml() {
    return '<div class="db-empty db-error"><p>读取失败：' + esc(errorText(state.error)) + '</p>' +
      '<button class="quick-btn" type="button" data-db-action="retry">重试</button></div>'
  }

  function pageNext() {
    if (!state.hasMore || !state.nextCursor) return
    state.cursorStack.push(state.cursor)
    state.cursor = state.nextCursor
    loadRows()
  }

  function pagePrev() {
    if (state.cursorStack.length === 0) return
    state.cursor = state.cursorStack.pop()
    loadRows()
  }

  function rowJson(row) {
    var out = {}
    state.columns.forEach(function (column, index) { out[column.name] = row[index] })
    return JSON.stringify(out, null, 2)
  }

  function copyText(text) {
    var navigator = global.navigator
    if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () {
        setStatus('已复制到剪贴板')
      }).catch(function () {
        setStatus('复制失败，请手动选择文本', 'error')
      })
      return
    }
    setStatus('浏览器不允许直接复制，请手动选择文本', 'error')
  }

  function exportPage() {
    var document = global.document
    if (!state.selected || !document || typeof document.createElement !== 'function') return
    var payload = {
      table: state.selected,
      exportedAt: new Date().toISOString(),
      columns: state.columns.map(function (column) { return column.name }),
      rows: state.rows,
    }
    var blob = new global.Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    var url = global.URL.createObjectURL(blob)
    var anchor = document.createElement('a')
    anchor.href = url
    anchor.download = state.selected + '-' + dateStamp() + '.json'
    anchor.click()
    global.URL.revokeObjectURL(url)
    setStatus('已导出本页 ' + state.rows.length + ' 行')
  }

  function onAction(event) {
    var target = event && event.target
    if (!target || typeof target.closest !== 'function') return
    var trigger = target.closest('[data-db-action]')
    if (!trigger) return
    var action = trigger.getAttribute('data-db-action')
    if (action === 'open') { openDialog(); return }
    if (action === 'close') { closeDialog(); return }
    if (action === 'table') { openTable(trigger.getAttribute('data-table'), '', ''); return }
    if (action === 'hidden') {
      state.showHidden = !state.showHidden
      renderRail()
      return
    }
    if (action === 'refresh') {
      if (state.mode === 'table') loadRows()
      return
    }
    if (action === 'retry') {
      if (state.mode === 'search') runSearch()
      else if (state.mode === 'table') loadRows()
      else loadTables()
      return
    }
    if (action === 'row') {
      var index = Number(trigger.getAttribute('data-row'))
      state.activeRow = state.activeRow === index ? -1 : index
      renderRows()
      return
    }
    if (action === 'next') { pageNext(); return }
    if (action === 'prev') { pagePrev(); return }
    if (action === 'copy') {
      var row = state.rows[Number(trigger.getAttribute('data-row'))]
      if (row) copyText(rowJson(row))
      return
    }
    if (action === 'export') { exportPage(); return }
    if (action === 'search') { runSearch(); return }
    if (action === 'clear') { clearSearch(); return }
    if (action === 'clear-table-filter') {
      state.q = ''
      state.col = ''
      state.cursor = null
      state.cursorStack = []
      loadRows()
      return
    }
    if (action === 'open-table') {
      openTable(trigger.getAttribute('data-table'), trigger.getAttribute('data-q') || '', trigger.getAttribute('data-col') || '')
    }
  }

  function init() {
    var document = global.document
    if (!document) return
    document.addEventListener('click', onAction)
    document.addEventListener('keydown', handleKeydown, true)
    var dialog = $('#dbDialog')
    if (dialog && typeof dialog.addEventListener === 'function') {
      dialog.addEventListener('pointerdown', beginDbGesture)
      dialog.addEventListener('close', function () {
        state.activeRow = -1
        dialog.open = false
      })
    }
    var input = $('#dbSearchInput')
    if (input && typeof input.addEventListener === 'function') {
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault()
          runSearch()
        }
      })
    }
  }

  var api = {
    open: openDialog,
    close: closeDialog,
    isOpen: isOpen,
    handleKeydown: handleKeydown,
    beginGesture: beginDbGesture,
    loadTables: loadTables,
    openTable: openTable,
    runSearch: runSearch,
    clearSearch: clearSearch,
    renderRows: renderRows,
    renderSearch: renderSearch,
    state: state,
  }

  init()
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  global.AtlasDb = api
})(typeof window !== 'undefined' ? window : globalThis)
