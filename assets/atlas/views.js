
(function (global) {
  'use strict'

  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
  }

  function num(value, fallback) {
    var n = Number(value)
    return Number.isFinite(n) ? n : (fallback === undefined ? 0 : fallback)
  }

  
  
  var PRONOUNS = { male: '他', female: '她', none: 'Ta' }
  var refs = { self: 'Ta', owner: 'Ta' }
  
  var DOMESTIC_MODEL_URL = 'https://www.ilanzou.com/s/WqPyoIshh'

  function pronounOf(gender) {
    return PRONOUNS[gender] || 'Ta'
  }

  function setPronouns(next) {
    if (!next) return
    if (next.self !== undefined) refs.self = pronounOf(next.self)
    if (next.owner !== undefined) refs.owner = pronounOf(next.owner)
  }

  function selfRef() {
    return refs.self
  }

  function ownerRef() {
    return refs.owner
  }

  function normalizeNumber(raw, min, max, fallback, step) {
    var n = Number(raw)
    if (!Number.isFinite(n)) n = fallback
    
    
    var unit = step || 1
    n = Math.round(n / unit) * unit
    return Math.min(max, Math.max(min, Number(n.toFixed(6))))
  }

  function fmtTime(iso) {
    if (!iso) return '—'
    var date = new Date(iso)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleTimeString('zh-CN', { hour12: false })
  }

  function fmtDateTime(iso) {
    if (!iso) return '—'
    var date = new Date(iso)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleString('zh-CN', { hour12: false })
  }

  
  function dayTimeHtml(iso) {
    var text = fmtDateTime(iso)
    var cut = text.indexOf(' ')
    if (cut < 0) return esc(text)
    return esc(text.slice(0, cut)) + '<div class="field-hint">' + esc(text.slice(cut + 1)) + '</div>'
  }

  
  function dayKeyOf(iso) {
    var date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ''
    return date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate()
  }

  
  function shortDay(iso) {
    if (!iso) return ''
    var date = new Date(iso)
    return Number.isNaN(date.getTime()) ? '' : (date.getMonth() + 1) + ' 月 ' + date.getDate() + ' 日'
  }

  function bytesText(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  }

  
  function modelTaskText(task) {
    if (!task || typeof task.state !== 'string') return ''
    if (task.state === 'queued') return '排队中'
    if (task.state === 'downloading') return '下载中 ' + modelTaskPct(task) + '%'
    if (task.state === 'verifying') return '校验中'
    if (task.state === 'installing') return '安装中'
    if (task.state === 'ready') return '已安装'
    if (task.state === 'failed') return '下载失败' + (task.reason ? '（' + task.reason + '）' : '')
    if (task.state === 'cancelled') return '已取消'
    return task.state
  }

  function modelTaskPct(task) {
    var total = task && typeof task.bytesTotal === 'number' ? task.bytesTotal : 0
    var done = task && typeof task.bytesDone === 'number' ? task.bytesDone : 0
    if (total <= 0) return 0
    return Math.max(0, Math.min(100, Math.round(done / total * 100)))
  }

  function modelTaskBar(task) {
    if (!task || task.state !== 'downloading') return ''
    return '<div class="bar"><i style="width:' + modelTaskPct(task) + '%"></i></div>'
  }

  function modelTaskOf(kind, assets) {
    var downloads = assets && assets.downloads ? assets.downloads : null
    if (!downloads) return null
    
    var direct = downloads[kind]
    if (direct) return direct
    for (var key in downloads) {
      if (downloads[key] && downloads[key].kind === kind) return downloads[key]
    }
    return null
  }

  function modelCatalogOf(kind, assets) {
    return assets && assets.catalog && assets.catalog[kind] ? assets.catalog[kind] : null
  }

  
  function modelPrimaryVector(assets) {
    var catalog = modelCatalogOf('vector', assets)
    if (Array.isArray(catalog)) {
      for (var i = 0; i < catalog.length; i += 1) {
        if (catalog[i] && catalog[i].recommended === true) return catalog[i]
      }
      for (var j = 0; j < catalog.length; j += 1) {
        if (catalog[j] && catalog[j].downloadable === true) return catalog[j]
      }
      return catalog[0] || null
    }
    return null
  }

  function modelKindEntry(kind, assets) {
    return kind === 'vector' ? modelPrimaryVector(assets) : modelCatalogOf(kind, assets)
  }

  
  function modelCanDownload(kind, assets) {
    var rel = modelKindEntry(kind, assets)
    return rel !== null && rel.downloadable === true
  }

  
  function modelDownloadButton(kind, assets) {
    var can = modelCanDownload(kind, assets)
    return '<button class="quick-btn" type="button" data-settings-action="model-download" data-value="' + kind + '"' +
      (can ? '' : ' disabled title="这个模型还没有下载地址"') + '>从网络下载</button>'
  }

  function modelDownloadTip(kind, assets) {
    if (!assets) return ''
    if (!modelCanDownload(kind, assets)) {
      return '这个模型还没有下载地址：发布版填好后这里会出现「从网络下载」；现在只能手动上传 zip。'
    }
    var catalog = modelKindEntry(kind, assets)
    var size = catalog && typeof catalog.installedBytes === 'number' ? '（约 ' + bytesText(catalog.installedBytes) + '）' : ''
    return '也可以点「从网络下载」' + size + '直接装到模型目录，装好自动生效。'
  }

  
  function modelStateWithTask(base, task, installed) {
    if (!task || task.state === 'ready' || task.state === 'cancelled') return base
    if (installed === true && task.state === 'failed') return base
    var text = modelTaskText(task)
    return text === '' ? base : text
  }

  
  function searchWithAssets(search, assets) {
    if (!search || !search.model || search.model.state !== 'missing-model') return search
    var installed = assets && assets.installed ? assets.installed.vector : null
    if (!installed || !installed.state || installed.state === 'missing-model') return search
    var dim = typeof search.model.dim === 'number' && search.model.dim > 0 ? search.model.dim : 512
    var model = { state: installed.state, dim: dim }
    if (typeof installed.reason === 'string' && installed.reason !== '') model.reason = installed.reason
    var copy = {}
    for (var key in search) {
      if (Object.prototype.hasOwnProperty.call(search, key)) copy[key] = search[key]
    }
    copy.model = model
    return copy
  }

  function bandLabel(value) {
    var n = typeof value === 'number' ? value : 0
    if (n < 0.35) return '偏低'
    if (n > 0.65) return '偏高'
    return '中'
  }

  function reasonLabel(reason) {
    var value = typeof reason === 'string' ? reason : ''
    if (value === 'bootstrap') return '初始化'
    if (value === 'manual') return '手动'
    if (value === 'auto') return '自动'
    if (value === 'write') return '保留'
    if (value === 'remove') return '去除'
    if (value === 'rollback') return '回档'
    if (value === 'pre-restore') return '恢复前安全份'
    if (value.indexOf('manual:preset:') === 0) return '切换预设'
    if (value.indexOf('manual:set:') === 0) return '改了一栏'
    if (value.indexOf('manual:profile') === 0) return '手动改档案'
    if (value.indexOf('manual:mode') === 0) return '改行为设置'
    return value === '' ? '—' : value
  }

  var GENDER_LABEL = { male: '男', female: '女', none: '无' }

  function tag(label, tone) {
    var cls = 'tag' + (tone === true ? ' ok' : tone === false ? ' bad' : '')
    return '<span class="' + cls + '">' + esc(label) + '</span>'
  }

  function noticeBlock(notices, key) {
    var item = notices && notices[key]
    var cls = 'notice' + (item ? (item.bad ? ' bad' : ' ok') : '')
    return '<div class="' + cls + '" data-notice="' + esc(key) + '">' + esc(item ? item.text : '') + '</div>'
  }

  function field(label, hint, control) {
    return '<div class="form-row"><div><div class="field-name">' + esc(label) + '</div>' +
      (hint ? '<div class="field-hint">' + esc(hint) + '</div>' : '') +
      '</div>' + control + '</div>'
  }

  
  function tightField(label, hint, control) {
    return '<div class="form-row tight"' + (hint ? ' title="' + esc(hint) + '"' : '') + '>' +
      '<div class="field-name">' + esc(label) + '</div>' + control + '</div>'
  }

  function numberInput(key, label, value, min, max, unit, step) {
    var maxData = max === null || max === undefined ? '' : ' data-max="' + max + '"'
    var maxHtml = max === null || max === undefined ? '' : ' max="' + max + '"'
    return '<div class="stat-line" style="margin:0">' +
      '<input class="form-input narrow mono" type="number"' +
      ' data-settings-number="' + esc(key) + '"' +
      ' data-min="' + min + '"' + maxData + ' data-original="' + value + '" data-step="' + (step || 1) + '"' +
      ' min="' + min + '"' + maxHtml + ' step="' + (step || 1) + '" value="' + value + '"' +
      ' aria-label="' + esc(label) + '">' +
      '<span class="field-hint">' + esc(unit) + '</span></div>'
  }

  function toggleInput(key, label, on, hint) {
    var text = on ? '开' : '关'
    return '<div class="form-row inline"><div><div class="field-name">' + esc(label) + '</div>' +
      (hint ? '<div class="field-hint">' + esc(hint) + '</div>' : '') +
      '</div><div class="stat-line" style="margin:0">' +
      '<span class="switch-state">' + text + '</span>' +
      '<button class="switch" type="button" role="switch" aria-checked="' + on + '"' +
      ' data-settings-toggle="' + esc(key) + '" aria-label="' + esc(label) + '">' +
      '<span class="sr-only">' + text + '</span></button></div></div>'
  }

  function statCard(key, value, detail, tone) {
    var cls = tone === 'warn' ? ' warn' : tone === 'bad' ? ' bad' : tone === true ? ' hot' : ''
    return '<div class="stat-card"><div class="k">' + esc(key) + '</div>' +
      '<div class="v' + cls + '">' + esc(value) + '</div>' +
      '<div class="d">' + esc(detail) + '</div></div>'
  }

  function table(headers, rows, emptyText, opts) {
    if (!rows || rows.length === 0) {
      return '<div class="list-row" style="cursor:default">' + esc(emptyText || '还没有记录。') + '</div>'
    }
    var widths = (opts && opts.widths) || []
    var extraClass = opts && opts.className ? ' ' + opts.className : ''
    return '<div class="tbl-wrap static' + extraClass + '"><table><thead><tr>' +
      headers.map(function (head, i) {
        var width = widths[i]
        return '<th scope="col"' + (width ? ' style="width:' + esc(width) + '"' : '') + '>' + esc(head) + '</th>'
      }).join('') +
      '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'
  }

  
  function pagerHtml(action, page, pages, total, unit) {
    if (pages <= 1) return ''
    var attr = ' data-settings-action="' + esc(action) + '"'
    return '<div class="form-actions pager">' +
      '<button class="quick-btn pager-jump" type="button"' + attr + ' data-value="0" title="回到第一页" aria-label="回到第一页"' +
      (page <= 0 ? ' disabled' : '') + '>' + pagerIcon(false) + '</button>' +
      '<button class="quick-btn" type="button"' + attr + ' data-value="' + (page - 1) + '"' +
      (page <= 0 ? ' disabled' : '') + '>上一页</button>' +
      '<span class="field-hint pager-count">第 <input class="pager-input" type="number" min="1" max="' + pages + '" value="' + (page + 1) +
      '" data-settings-page="' + esc(action) + '" data-page-count="' + pages + '" aria-label="跳到第几页"> / ' + pages +
      ' 页 · 共 ' + total + ' ' + esc(unit || '条') + '</span>' +
      '<button class="quick-btn" type="button"' + attr + ' data-value="' + (page + 1) + '"' +
      (page >= pages - 1 ? ' disabled' : '') + '>下一页</button>' +
      '<button class="quick-btn pager-jump" type="button"' + attr + ' data-value="' + (pages - 1) + '" title="回到最后一页" aria-label="回到最后一页"' +
      (page >= pages - 1 ? ' disabled' : '') + '>' + pagerIcon(true) + '</button>' +
      '</div>'
  }

  
  function pagerIcon(last) {
    var d = last ? 'M6 4l4 4-4 4M10 4l4 4-4 4M14 4v8' : 'M10 4L6 8l4 4M6 4L2 8l4 4M2 4v8'
    return '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">' +
      '<path d="' + d + '" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>'
  }

  
  function modelSelect(catalog, picked, current, emptyLabel, missingNote) {
    var out = '<option value=""' + (picked === null ? ' selected' : '') + '>' + emptyLabel + '</option>', found = false
    ;(Array.isArray(catalog && catalog.groups) ? catalog.groups : []).forEach(function (group) {
      out += '<optgroup label="' + esc(group.name || group.id) + '">'
      ;(Array.isArray(group.models) ? group.models : []).forEach(function (item) {
        var on = picked && group.id === picked[0] && item.id === picked[1]
        if (on) found = true
        out += '<option value="' + esc(JSON.stringify({ provider: group.id, model: item.id })) + '"' + (on ? ' selected' : '') + '>' + esc(item.name || item.id) + (current && current.provider === group.id && current.model === item.id ? '（当前）' : '') + '</option>'
      })
      out += '</optgroup>'
    })
    if (picked && !found) out += '<option value="' + esc(JSON.stringify({ provider: picked[0], model: picked[1] })) + '" selected>' + esc(picked[0] + ' / ' + picked[1]) + missingNote + '</option>'
    return out
  }

  function visionHtml(vision, notices, modelState) {
    var data = vision || { model: { enabled: false, provider: '', model: '' }, send: { maxMb: 2, autoCompress: true } }, send = data.send || {}
    var custom = data.model || { mode: 'follow', enabled: false, provider: '', model: '' }
    var state = modelState || {}, cat = state.catalog || {}, current = cat.current || {}, locked = state.locked || null
    var effective = locked || current
    var chosenLabel = effective.provider && effective.model ? effective.provider + ' / ' + effective.model : '未读到'
    var customTarget = custom.provider && custom.model ? { provider: custom.provider, model: custom.model } : null
    var customPick = custom.mode === 'custom' && customTarget ? [customTarget.provider, customTarget.model] : null
    var customOptions = modelSelect(cat, customPick, effective, '跟随默认模型（' + esc(chosenLabel) + '）', '（已保存，目录里没有）')
    var brain = state.brainModel || { mode: 'follow', provider: '', model: '' }
    var brainTarget = brain.provider && brain.model ? { provider: brain.provider, model: brain.model } : null
    var brainPick = brain.mode === 'custom' && brainTarget ? [brainTarget.provider, brainTarget.model] : null
    var brainOptions = modelSelect(cat, brainPick, effective, '跟随默认模型（' + esc(chosenLabel) + '）', '（已保存，目录里没有）')
    return '<h3>识图与发图</h3>' +
      field('指定识图模型', '', '<select class="form-input" data-settings-select="vision-model">' + customOptions + '</select>') +
      '<div class="group-name">发图</div>' +
      field('单图上限', '选图超过此值会按「自动压缩」处理；后端也按此值拦截', numberInput('vision:maxMb', '单图上限', num(send.maxMb, 2), 0.5, 8, 'MB', 0.5)) +
      toggleInput('vision:autoCompress', '自动压缩保真', send.autoCompress === true, '开启时选图用画布等比缩放压到上限内；关闭则超限直接提示，不发出') +
      toggleInput('vision:fetchOriginal', '按需取件', send.fetchOriginal !== false, '' + selfRef() + '回忆到旧附件时，按 id 把原图/原文取回来再读；关掉只按文字条目回想，省 token') +
      '<div class="box-sep" role="separator" aria-hidden="true"></div>' +
      '<div class="group-name">整理与摘要</div>' +
      field('指定整理模型', '', '<select class="form-input" data-settings-select="brain-model">' + brainOptions + '</select>') +
      noticeBlock(notices, 'general-vision')
  }

  function modelHtml(model, notices) {
    var data = model || { locked: null, reasoningEffort: '', catalog: {} }
    var catalog = data.catalog || {}, locked = data.locked || null, current = catalog.current || {}
    var effective = locked || current
    var currentLabel = current.provider && current.model ? current.provider + ' / ' + current.model : '未读到'
    var chosenLabel = effective.provider && effective.model ? effective.provider + ' / ' + effective.model : '未读到'
    var picked = locked ? [locked.provider, locked.model] : null
    var options = modelSelect(catalog, picked, current, '跟随 DSH 当前模型（' + esc(currentLabel) + '）', '（已锁定，目录里没有）')
    var localModels = Array.isArray(data.localModels) ? data.localModels : []
    var localIdle = typeof data.localIdleTimeoutSeconds === 'number' ? data.localIdleTimeoutSeconds : 90
    var localTarget = locked || (current.provider && current.model ? { provider: current.provider, model: current.model } : null)
    var markedLocal = localTarget
      ? localModels.some(function (one) { return one && one.provider === localTarget.provider && one.model === localTarget.model })
      : false
    var effort = data.reasoningEffort || ''
    var caps = data.capabilities || null
    var search = data.searchModel || { mode: 'follow', provider: '', model: '', official: false }
    var searchOfficial = search.official === true
    var searchTarget = search.mode === 'custom' && search.provider && search.model
      ? { provider: search.provider, model: search.model }
      : null
    var searchPick = searchTarget ? [searchTarget.provider, searchTarget.model] : null
    var searchOptions = modelSelect(catalog, searchPick, effective, '跟随默认模型（' + esc(chosenLabel) + '）', '（已保存，目录里没有）')
    var capHint = ''
    if (caps) {
      var capParts = []
      capParts.push(caps.image === true ? '图片 ✓' : caps.image === false ? '图片 ✕' : '图片 ?')
      capParts.push(caps.file === true ? (caps.fileMode === 'native' ? '文件 ✓' : '文件（文本抽取）') : caps.file === false ? '文件 ✕' : '文件 ?')
      capHint = '<p class="field-hint">当前模型能力：' + esc(capParts.join(' · ')) +
        (caps.checkedAt ? '（探测于 ' + esc(fmtTime(caps.checkedAt)) + '）' : '') + '</p>'
      if (caps.errors && Object.keys(caps.errors).length) {
        capHint += '<p class="field-hint">能力探测有问题：' + esc(Object.keys(caps.errors).map(function (key) { return key + '：' + caps.errors[key] }).join('；')) + '</p>'
      }
    }
    
    var real = catalog.reasoning
    var effortField = ''
    if (real && Array.isArray(real.efforts) && real.efforts.length) {
      var known = false
      var followLabel = real.defaultEffort ? '跟随提供方默认（' + real.defaultEffort + '）' : '跟随提供方默认'
      var efforts = '<option value=""' + (effort === '' ? ' selected' : '') + '>' + esc(followLabel) + '</option>'
      real.efforts.forEach(function (item) {
        if (item.id === effort) known = true
        efforts += '<option value="' + esc(item.id) + '"' + (item.id === effort ? ' selected' : '') +
          ' title="' + esc(item.description || item.name) + '">' + esc(item.name) + '</option>'
      })
      
      if (effort !== '' && !known) {
        efforts += '<option value="' + esc(effort) + '" selected>' + esc(effort + '（宿主当前没有）') + '</option>'
      }
      effortField = field('推理强度',
        '档位来自 DSH 对该模型的报告' + (real.defaultEffort ? '，该模型默认 ' + real.defaultEffort : ''),
        '<select class="form-input" data-settings-select="model-effort">' + efforts + '</select>')
    }
    return '<h3>模型</h3><p>聊天用它；识图、搜索、整理不指定时跟随它，指定后直接用指定模型。</p>' +
      field('默认模型', 'DSH 当前：' + currentLabel, '<select class="form-input" data-settings-select="model">' + options + '</select>') +
      effortField +
      '<div class="form-row inline"><div class="field-name">本地空闲超时</div>' + numberInput('model:local-idle', '本地空闲超时（秒）', localIdle, 30, 1800, '秒', 1) + '</div>' +
      toggleInput('model:local', '标记当前模型为本地模型', markedLocal) +
      capHint +
      (Array.isArray(catalog.failures) && catalog.failures.length ? '<p class="field-hint">部分目录读取失败：' + esc(catalog.failures.map(function (f) { return f.name || f.id }).join('、')) + '</p>' : '') +
      '<div class="model-search-sep" role="separator" aria-hidden="true"></div>' +
      '<div class="group-name">搜索</div>' +
      field('指定搜索模型', '搜索学习的选题、蒸馏用它；检索可走下面的官方 DeepSeek 搜索，或模型自带搜索', '<select class="form-input" data-settings-select="model-search">' + searchOptions + '</select>') +
      toggleInput('model:search-official', '使用官方 DeepSeek 搜索', searchOfficial,
        '插件内所有宿主 web 搜索都走官方，搜索按次计费；选题和蒸馏仍用上面的模型。失败会显示，不自动改走模型搜索。') +
      searchSourceHtml(data, catalog) +
      noticeBlock(notices, 'general-model')
  }

  
  function searchSourceHtml(data, catalog) {
    var sources = Array.isArray(data.searchSources) ? data.searchSources : []
    var groups = Array.isArray(catalog && catalog.groups) ? catalog.groups : []
    var options = '<option value="">选择 provider…</option>' + groups.map(function (group) {
      return '<option value="' + esc(group.id) + '">' + esc(group.name || group.id) + '</option>'
    }).join('')
    var rows = sources.length === 0
      ? '<p class="field-hint">还没有搜索源。没配的 provider 会用模型自带搜索，拿不到 URL。</p>'
      : '<div class="api-source-list tight">' + sources.map(function (one) {
        return '<div class="api-source-row">' +
          '<span class="api-source-name">' + esc(one.provider) + '</span>' +
          '<span class="api-source-meta mono" title="' + esc(one.url) + '">' + esc(one.url) + (one.key ? ' · 已配令牌' : ' · 无令牌') + '</span>' +
          '<span class="api-source-actions"><button type="button" class="quick-btn" data-settings-action="search-source-delete" data-value="' + esc(one.provider) + '">删除</button></span>' +
          '</div>'
      }).join('') + '</div>'
    return '<div class="model-search-sep" role="separator" aria-hidden="true"></div>' +
      '<div class="group-name">搜索源（按 provider）</div>' +
      rows +
      '<div class="form-grid api-form tight">' +
      '<select class="form-input" data-settings-input="ss-provider">' + options + '</select>' +
      '<input class="form-input" type="text" data-settings-input="ss-url" placeholder="http://192.168.0.188:8790/v1" autocomplete="off">' +
      '<input class="form-input" type="password" data-settings-input="ss-key" placeholder="桥接令牌（可空）" autocomplete="off">' +
      '<button class="quick-btn" type="button" data-settings-action="search-source-save">保存搜索源</button>' +
      '</div>'
  }

  var FACT_REASON_LABELS = {
    verified: '逐字与判官通过',
    verbatim: '原话逐字（无可判改写）',
    human_verified: '人工确认',
    no_evidence: '没有原话',
    quote_mismatch: '原话对不上',
    quote_ambiguous: '原话指代不清',
    nli_neutral: '判官不支持',
    nli_contradicted: '与原话矛盾',
    nli_low_margin: '判官低置信',
    nli_off: '复核已关闭',
    judge_error: '判官异常',
    judge_no_evidence: '判官未引原句',
    rule_date: '日期越界',
    rule_measure: '数量越界',
    rule_negation: '否定翻转',
    rule_slot_value: '槽位值越界',
    slot_conflict: '槽位冲突',
    duplicate_fact: '同一句重复',
    expr_echo: '整句回声',
    slot_missing: '缺属性槽位',
    expr_missing: '缺结构化表达式',
    expr_invalid: '表达式无效',
    expr_cue_missing: '缺表达线索',
    expr_evidence_outside_quote: '证据不在原话里',
    expr_object_not_in_evidence: '对象不在证据里',
    expr_polarity: '陈述方向不一致',
    expr_modality: '事实/推测不一致',
    fact_not_nominal: '不是事实陈述',
    recheck: '待重审',
    legacy_unstructured: '旧版无结构',
    legacy_no_statement: '旧版无证据行',
    legacy_unverified: '旧版原话未核',
    legacy_no_expr: '旧版无表达式',
    legacy: '旧版迁移',
    superseded: '已被新说法接班',
    human_rejected: '人工打回',
    human_disputed: '人工存疑',
  }

  var FACT_STATUS_LABELS = { pending: '待核实', active: '已生效', rejected: '已打回', disputed: '存疑', superseded: '已退位' }

  
  var FACT_AUDIT_PAGE_SIZE = 50

  function factReasonLabel(code) {
    return FACT_REASON_LABELS[code] || (code || '未记录')
  }

  var FACT_CARD_PAGE_SIZE = 10
  var CARD_STATE_LABELS = { confirmed: '已确认', active: '已生效', said: '自述', searched: '检索来源' }
  var CARD_SELF_LABELS = {
    name_origin: '名字出处', nickname: '昵称', birthday: '生日', address: '住址', appearance: '外貌',
    voice: '声音', temper: '性格', boundary: '边界', liking: '喜好', dislike: '讨厌', fear: '害怕',
  }
  var CARD_SLOT_LABELS = {
    name: '名字', city: '住址', job: '工作', birthday: '生日', allergy: '过敏',
    diet: '饮食', pet: '宠物', family: '家人', preference: '偏好',
  }
  var CARD_BACKFILL_TEXT = { idle: '未开始/可补全', running: '补全中', done: '已完成', paused: '已暂停', error: '出错' }
  var CALIB_BACKFILL_TEXT = { idle: '可补全', running: '补全中', done: '已完成', paused: '已暂停', error: '出错' }

  function cardRoleLabel(role) {
    return role === 'user' ? ownerRef() : role === 'persona' ? selfRef() : '未知'
  }

  function answerCardsHtml(data) {
    if (!data) return '<h4>答案卡</h4><p class="field-hint">答案卡未接线或读取失败。</p>'
    var cards = Array.isArray(data.cards) ? data.cards : []
    var repair = data.repair || {}
    var backfill = data.backfill || {}
    var coverage = data.coverage || {}
    var pageCount = Math.max(1, Math.ceil(cards.length / FACT_CARD_PAGE_SIZE))
    var page = Math.min(Math.max(0, Math.floor(num(data.page))), pageCount - 1)
    var pageCards = cards.slice(page * FACT_CARD_PAGE_SIZE, (page + 1) * FACT_CARD_PAGE_SIZE)
    var statusText = CARD_BACKFILL_TEXT[backfill.status] || '未开始'
    var bfDisabled = backfill.status === 'running' ? ' disabled' : ''
    var bfButtons = backfill.status === 'running'
      ? '<button type="button" class="quick-btn ghost" data-settings-action="fact-cards-backfill-pause">暂停</button>'
      : backfill.status === 'paused' || backfill.status === 'error'
        ? '<button type="button" class="quick-btn" data-settings-action="fact-cards-backfill">继续</button>' +
          '<button type="button" class="quick-btn ghost" data-settings-action="fact-cards-backfill-reset">清空进度并重新扫描全库</button>'
        : backfill.status === 'done'
          ? '<button type="button" class="quick-btn" data-settings-action="fact-cards-backfill">补全新增</button>' +
            '<button type="button" class="quick-btn ghost" data-settings-action="fact-cards-backfill-reset">清空进度并重新扫描全库</button>'
          : '<button type="button" class="quick-btn" data-settings-action="fact-cards-backfill"' + bfDisabled + '>补全历史答案卡</button>'
    var bfError = backfill.lastError ? '<div class="field-hint" style="color:var(--bad)">' + esc(backfill.lastError) + '</div>' : ''
    var emptyKeys = (Array.isArray(coverage.emptySelfKeys) ? coverage.emptySelfKeys : []).map(function (key) {
      return CARD_SELF_LABELS[key] || key
    }).concat((Array.isArray(coverage.emptySlots) ? coverage.emptySlots : []).map(function (slot) {
      return CARD_SLOT_LABELS[slot] || slot
    }))
    var emptyLine = emptyKeys.length > 0
      ? '<p class="field-hint">暂无答案卡的槽位：' + esc(emptyKeys.slice(0, 12).join('、')) + (emptyKeys.length > 12 ? ' 等 ' + emptyKeys.length + ' 项' : '') + '</p>'
      : ''
    var body = pageCards.length === 0
      ? '<div class="fact-empty">还没有答案卡：历史还没补全或还没核实出带原话的答案；可点「补全历史答案卡」或等空闲任务。</div>'
      : pageCards.map(function (card) {
        var st = card.state || 'said'
        var sourceText = card.source === 'self' ? '我的说法' : '事实'
        var primary = card.primary || null
        var later = Array.isArray(card.later) ? card.later.length : 0
        var replays = Array.isArray(card.replays) ? card.replays.length : 0
        var legacy = Array.isArray(card.legacyQuotes) ? card.legacyQuotes.length : 0
        var evidence = Array.isArray(card.evidence) ? card.evidence : []
        var direct = evidence.slice()
        if (primary && !direct.some(function (item) {
          return item.chatId === primary.chatId && item.quote === primary.quote
        })) direct.push(primary)
        direct.sort(function (a, b) {
          return String(a.at || '').localeCompare(String(b.at || '')) ||
            String(a.chatId || '').localeCompare(String(b.chatId || ''))
        })
        var earliest = direct.slice(0, 2)
        var quoteLine = earliest.length > 0
          ? '<div class="fact-card-quotes">' + earliest.map(function (item, index) {
            var quoteTitle = earliest.length > 1 ? '最早原话 ' + (index + 1) : '最早原话'
            return '<div class="fact-card-quote"><div class="fact-card-quote-meta">' + esc(quoteTitle) +
              '（' + esc(cardRoleLabel(item.role)) + '，' + esc(fmtDateTime(item.at)) + '）</div>' +
              '<div class="fact-card-quote-text">' + esc(item.quote || '') + '</div></div>'
          }).join('') + '</div>'
          : '<div class="fact-card-quote fact-card-quote-empty">未找到可读原话（只有记录，不当作已确认原话）</div>'
        var allQuotes = evidence.concat(Array.isArray(card.replays) ? card.replays : [])
        var details = allQuotes.length > 0
          ? '<details class="fact-card-evidence"><summary>证据明细</summary>' + allQuotes.map(function (item) {
            return '<div class="fact-meta"><span>' + esc(fmtDateTime(item.at)) + ' · ' + esc(cardRoleLabel(item.role)) +
              ' · ' + esc(item.chatId || '') + '</span><span>' + esc(item.quote || '') + '</span></div>'
          }).join('') + '</details>'
          : ''
        var labels = Array.isArray(card.labels) ? card.labels : []
        var labelLine = labels.length > 0
          ? '<div class="fact-card-tags"><span class="fact-card-tags-label">标签：</span>' + labels.map(function (label) {
            return '<span class="chip">' + esc(label) + '</span>'
          }).join('') + '</div>'
          : ''
        return '<article class="fact-card">' +
          '<div class="fact-card-head"><span class="chip">' + esc(CARD_STATE_LABELS[st] || st) + '</span>' +
          '<span class="fact-card-title">' + esc(card.label || card.key || '') + '</span>' +
          '<span class="mono">' + esc(card.source === 'self' ? card.key : card.slot) + '</span>' +
          '<span class="fact-card-source">来源：' + esc(sourceText) + '</span></div>' +
          '<div class="fact-card-answer">答案：' + esc(card.answer || '') + '</div>' + quoteLine +
          '<div class="fact-meta">后续提及 ' + later + ' 条（不算独立确认） · 复述 ' + replays + ' 条 · 旧无指针 ' + legacy + ' 条</div>' +
          details + labelLine + '</article>'
      }).join('')
    var pager = pagerHtml('fact-card-page', page, pageCount, cards.length, '张')
    return '<h4>答案卡</h4>' +
      '<p class="field-hint">只读卡：当前答案 + 最早原话证据；后续提及/复述不算独立确认。</p>' +
      '<p class="field-hint">答案卡 ' + cards.length + ' 张 · 已检查 ' + num(repair.scanned) + ' 张卡 · 修补 ' + num(repair.repaired) +
      ' 条旧证据 · ' + num(repair.unresolved) + ' 条无指针' +
      (repair.lastAt ? ' · 最近修补 ' + esc(fmtTime(repair.lastAt)) : '') + '</p>' +
      '<div class="form-actions"><button type="button" class="quick-btn" data-settings-action="fact-cards-repair"' +
      (repair.running ? ' disabled' : '') + '>' + (repair.running ? '修补中…' : '答案卡自检') + '</button>' +
      '<button type="button" class="quick-btn ghost" data-settings-action="fact-cards-refresh">刷新</button></div>' +
      '<p class="field-hint">历史补全：已扫 ' + num(backfill.processed) + '/' + (backfill.total ? num(backfill.total) : '—') + ' 条消息（' +
      num(backfill.percent) + '%）· 候选 ' + num(backfill.candidates) + ' · 成卡 ' + num(backfill.cards) + ' · 状态：' + esc(statusText) +
      (num(backfill.skipped) > 0 ? ' · 已跳过 ' + num(backfill.skipped) + ' 段' : '') +
      (backfill.lastBatchAt ? ' · 最近批次 ' + esc(fmtTime(backfill.lastBatchAt)) : '') + '</p>' + bfError +
      '<div class="form-actions">' + bfButtons + '</div>' + emptyLine +
      '<div class="fact-cards-list">' + body + '</div>' + pager
  }

  function factAuditHtml(data, notices) {
    var audit = data || {}
    var status = audit.status || null
    var claims = Array.isArray(audit.claims) ? audit.claims : []
    var cardsHtml = answerCardsHtml(audit.answerCards ? Object.assign({}, audit.answerCards, { page: data.cardPage }) : null)
    if (!status) {
      return '<h3>审计</h3>' + cardsHtml + '<p class="field-hint">事实闸未接线：没有可读的候选台账。</p>' +
        noticeBlock(notices, 'general-fact-audit')
    }
    var model = status.model || {}
    var stateText = model.state === 'ready' ? '已加载'
      : model.state === 'idle' ? '已上传，首次复核时加载'
        : model.state === 'missing-model' ? '未上传模型'
          : model.state === 'missing-runtime' ? '缺 NLI 运行时' : '加载失败'
    if (model.reason) stateText += '：' + model.reason
    var counts = '待核实 ' + num(status.pending) + ' · 已生效 ' + num(status.active) +
      ' · 打回 ' + num(status.rejected) + ' · 存疑 ' + num(status.disputed) +
      ' · 已退位 ' + num(status.superseded)
    var reasons = status.byReason && typeof status.byReason === 'object' ? status.byReason : {}
    var reasonChips = Object.keys(reasons).sort(function (a, b) { return num(reasons[b]) - num(reasons[a]) })
      .map(function (code) {
        return '<span class="fact-reason-chip">' + esc(factReasonLabel(code)) + ' ' + num(reasons[code]) + '</span>'
      }).join('')
    var runBtn = '<div class="form-actions"><button type="button" class="quick-btn" data-settings-action="fact-audit-run"' +
      (status.running ? ' disabled' : '') + '>立即复核一批</button>' +
      '<button type="button" class="quick-btn ghost" data-settings-action="fact-audit-refresh">刷新</button></div>'
    var filters = [
      ['all', '全部'],
      ['suspected', '疑似编造'],
      ['unconfirmed', '未证实'],
      ['contradicted', '与原话矛盾'],
      ['conflict', '槽位冲突'],
      ['superseded', '已退位'],
    ]
    var filter = typeof data.filter === 'string' ? data.filter : 'all'
    var filterHtml = '<div class="fact-filter-row">' + filters.map(function (pair) {
      return '<button type="button" class="fact-filter-btn' + (filter === pair[0] ? ' on' : '') +
        '" data-settings-action="fact-audit-filter" data-value="' + pair[0] + '">' + pair[1] + '</button>'
    }).join('') + '</div>'
    var visible = claims.filter(function (claim) {
      var code = claim.reasonCode || ''
      var st = claim.status || ''
      if (filter === 'suspected') return code === 'no_evidence' || code === 'quote_mismatch' || code === 'quote_ambiguous' || code === 'nli_neutral'
      if (filter === 'unconfirmed') return st === 'pending'
      if (filter === 'contradicted') return code === 'nli_contradicted' || code === 'rule_negation'
      if (filter === 'conflict') return code === 'slot_conflict' || code === 'rule_slot_value' || code === 'rule_date' || code === 'rule_measure'
      if (filter === 'superseded') return st === 'superseded'
      return true
    })
    var pageCount = Math.max(1, Math.ceil(visible.length / FACT_AUDIT_PAGE_SIZE))
    var page = Math.min(Math.max(0, Math.floor(num(data.page))), pageCount - 1)
    var pageClaims = visible.slice(page * FACT_AUDIT_PAGE_SIZE, (page + 1) * FACT_AUDIT_PAGE_SIZE)
    var pager = pagerHtml('fact-audit-page', page, pageCount, visible.length, '条')
    var rows = pageClaims.map(function (claim) {
      var st = claim.status || 'pending'
      var reason = claim.reasonCode || ''
      var canConfirmSlot = typeof claim.slot === 'string' && claim.slot.trim() !== '' &&
        typeof claim.value === 'string' && claim.value.trim() !== '' &&
        typeof claim.statementId === 'string' && claim.statementId.trim() !== ''
      var canConfirmExpr = claim.quoteVerified === true && typeof claim.expr === 'string' && claim.expr.trim() !== ''
      var canConfirm = canConfirmSlot && canConfirmExpr
      var confirmMissing = canConfirmSlot ? '缺少原话核验或结构化表达式' : '缺少可识别的属性槽位（居住地/职业/过敏/偏好等）'
      var alreadyActive = st === 'active'
      var actions = [
        ['recheck', '重审'],
        ['confirm', alreadyActive ? '已生效' : '确认'],
        ['reject', '打回'],
        ['dispute', '存疑'],
      ].map(function (pair) {
        
        
        var disabled = ((pair[0] === 'confirm' && (!canConfirm || alreadyActive || st === 'superseded'))
          ? (alreadyActive
            ? ' disabled title="这条已经生效，不必再确认；要重新核一遍点「重审」"'
            : st === 'superseded'
              ? ' disabled title="这条已被新说法接班，要恢复就点「重审」"'
              : ' disabled title="' + esc(confirmMissing) + '，不能确认；只能保留原话、重审、打回或存疑"')
          : '') + (pair[0] !== 'confirm' && st === 'superseded' ? ' disabled title="已退位：只留档，不再参与对话；要翻案先重审"' : '')
        return '<button type="button" class="fact-act-btn' + (pair[0] === 'reject' ? ' danger' : '') +
          '" data-settings-action="fact-audit-review" data-claim-id="' + esc(claim.id) +
          '" data-claim-action="' + pair[0] + '"' + disabled + '>' + pair[1] + '</button>'
      }).join('')
      var confirmNote = st === 'superseded'
        ? '<span class="fact-act-note">已退位：被后来的说法接班，保留只为答得出「以前是这样」</span>'
        : alreadyActive
          ? '<span class="fact-act-note">已生效：确认过就不再重复计</span>'
          : (canConfirm ? '' : '<span class="fact-act-note">确认不可用：' + esc(confirmMissing) + '</span>')
      var confidence = typeof claim.nliConfidence === 'number' && claim.nliConfidence > 0
        ? '判官 ' + (claim.nliLabel || '—') + ' · ' + num(claim.nliConfidence).toFixed(3) +
          (typeof claim.nliMargin === 'number' && claim.nliMargin > 0 ? ' · margin ' + claim.nliMargin.toFixed(3) : '')
        : '未跑判官'
      var window = (claim.validFrom || claim.validTo)
        ? '<div class="fact-meta"><span title="有效 ' + esc(claim.validFrom || '—') + ' ~ ' + esc(claim.validTo || '至今') + '">有效 ' + esc(claim.validFrom || '—') + ' ~ ' + esc(claim.validTo || '至今') + '</span></div>'
        : ''
      return '<article class="fact-claim fact-claim-' + esc(st) + '">' +
        '<div class="fact-claim-head"><div class="fact-claim-line"><span class="fact-status fact-status-' + esc(st) + '">' +
        esc(FACT_STATUS_LABELS[st] || st) + '</span><span class="fact-reason">' + esc(factReasonLabel(reason)) +
        '</span></div><div class="fact-claim-line"><span class="fact-who">' + esc(claim.who || '—') + '</span>' +
        '<span class="fact-time">' + esc(fmtDateTime(claim.updatedAt || claim.createdAt)) + '</span></div></div>' +
        '<div class="fact-claim-text" title="' + esc(claim.claim || '') + '">' + esc(claim.claim || '') + '</div>' +
        '<blockquote class="fact-quote" title="' + esc(claim.quote || '') + '">' + esc(claim.quote || '') + '</blockquote>' +
        '<div class="fact-meta"><span title="证据：' + esc(claim.evidence || '—') + '">证据：' + esc(claim.evidence || '—') + '</span>' +
        '<span title="' + esc(confidence) + '">' + esc(confidence) + '</span>' +
        '<span title="复核：' + esc(claim.verifier || '—') + '">复核：' + esc(claim.verifier || '—') + '</span></div>' + window +
        '<div class="fact-actions">' + actions + confirmNote + '</div></article>'
    }).join('')
    var list = rows === '' ? '<div class="fact-empty">这个筛选下没有候选。' +
      (filter === 'all' ? '整理跑过之后，候选会先落到这里；不会直接进人物卡。' : '') + '</div>' : rows
    var labelBox = ''
    var fl = audit.factLabels
    if (fl && fl.defaults && typeof fl.defaults === 'object') {
      var learnedByKey = {}
      ;(Array.isArray(fl.labels) ? fl.labels : []).forEach(function (row) {
        if (row && typeof row.key === 'string') learnedByKey[row.key] = Array.isArray(row.labels) ? row.labels : []
      })
      var labelRows = []
      ;['self', 'slot'].forEach(function (group) {
        var table = fl.defaults[group] || {}
        Object.keys(table).forEach(function (id) {
          var key = group + ':' + id
          var defaults = Array.isArray(table[id]) ? table[id] : []
          var learned = learnedByKey[key] || []
          labelRows.push('<div class="fact-label-row"><span class="fact-label-key mono">' + esc(key) + '</span>' +
            '<span class="fact-label-defaults">默认：' + esc(defaults.join(' ')) + '</span>' +
            '<input class="form-input fact-label-input" type="text" data-fact-label-input="' + esc(key) + '" value="' + esc(learned.join(' ')) + '" placeholder="补充词，空格或逗号分隔">' +
            '<button type="button" class="quick-btn" data-settings-action="fact-label-save" data-key="' + esc(key) + '">保存</button></div>')
        })
      })
      labelBox = '<details class="fact-label-fold"><summary>检索词</summary>' +
        '<p class="field-hint">默认词来自代码；补充词只影响事实检索打分，不写事实值或状态。</p>' +
        labelRows.join('') + noticeBlock(notices, 'fact-labels') + '</details>'
    } else {
      labelBox = '<details class="fact-label-fold"><summary>检索词</summary><p class="field-hint">事实检索词未接线或读取失败。</p>' +
        noticeBlock(notices, 'fact-labels') + '</details>'
    }
    return '<h3>审计' + (status.running ? ' · 复核中' : '') + '</h3>' +
      '<p><b>候选先记账，过了逐字 + 判官 + 规则 + 槽位才写人物卡。</b>只有「已生效」会进 prompt；其余留在这本台账里，不参与对话。</p>' +
      '<p class="field-hint">' + esc(status.target || '') + '；模型：' + esc(stateText) +
      (model.model ? '（' + esc(model.model) + '）' : '') + '。阈值 ' + (num(status.threshold) || 0.9) + '。</p>' +
      '<p class="field-hint">' + esc(counts) + (status.lastAt ? '；上次复核 ' + esc(fmtTime(status.lastAt)) : '') + '</p>' +
      cardsHtml + (reasonChips ? '<div class="fact-reason-row">' + reasonChips + '</div>' : '') +
      filterHtml + runBtn + '<div class="fact-list">' + list + '</div>' + pager + labelBox +
      noticeBlock(notices, 'general-fact-audit')
  }

  
  function calibrationHtml(data, notices) {
    var panel = data || {}
    var stats = panel.stats || {}
    var questions = Array.isArray(panel.questions) ? panel.questions : []
    var bf = panel.backfill || {}
    var cov = bf.coverage || {}
    var months = Array.isArray(cov.months) ? cov.months : []
    var coveredMonths = months.filter(function (month) { return num(month.samples) >= 2 }).length
    var answered = num(stats.answered)
    var skipped = num(stats.skipped)
    var pending = num(stats.pending, questions.length)
    var threshold = num(stats.threshold, 100)
    var bfStatus = bf.status || 'idle'
    var bfButtons = bfStatus === 'running'
      ? '<button type="button" class="quick-btn ghost" data-settings-action="calibration-backfill-pause">暂停</button>'
      : bfStatus === 'paused' || bfStatus === 'error'
        ? '<button type="button" class="quick-btn" data-settings-action="calibration-backfill-resume">继续</button>' +
          '<button type="button" class="quick-btn ghost" data-settings-action="calibration-backfill-reset">重新扫描</button>'
        : bfStatus === 'done'
          ? '<button type="button" class="quick-btn ghost" data-settings-action="calibration-backfill-reset">已补齐（重新扫描）</button>'
          : '<button type="button" class="quick-btn" data-settings-action="calibration-backfill-start">补全历史题目</button>'
    var monthList = (Array.isArray(cov.emptyMonths) ? cov.emptyMonths : []).map(function (ym) { return ym + '（空）' })
      .concat((Array.isArray(cov.thinMonths) ? cov.thinMonths : []).map(function (ym) { return ym + '（薄弱）' }))
    var gapText = '待答 A ' + num(cov.pendingA) + ' / B ' + num(cov.pendingB) +
      ' · 候选不足 ' + num(bf.skippedInsufficient) + ' · 已覆盖跳过 ' + num(bf.skippedCovered) +
      (monthList.length > 0 ? ' · 空月/薄弱月：' + monthList.slice(0, 6).join('、') + (monthList.length > 6 ? ' 等 ' + monthList.length + ' 个月' : '') : '')
    var bfBlock = '<div class="calib-backfill"><p class="field-hint">历史补全：' + esc(CALIB_BACKFILL_TEXT[bfStatus] || '未开始') +
      ' · 已扫 ' + num(bf.processedQueries) + ' 问句 · 生成 ' + num(bf.questions) + ' 题 · 候选不足 ' + num(bf.skippedInsufficient) +
      ' · 覆盖月份 ' + coveredMonths + '/' + months.length +
      (bf.cursorAt ? ' · 进度至 ' + esc(fmtDateTime(bf.cursorAt)) : '') + '</p>' +
      (bf.lastError ? '<p class="field-hint" style="color:var(--bad)">' + esc(bf.lastError) + '</p>' : '') +
      '<p class="field-hint">' + esc(gapText) + '</p>' +
      '<div class="form-actions">' + bfButtons + '</div></div>'
    var head = '<h3>校准卡</h3>' +
      '<p class="field-hint">只问机器判不了的召回：A 型判这条该不该想起，B 型判两条是不是同一件事。' +
      '答过的题不再出现；跳过只记弱信号，不进正负样本。只积累标签，不改当前排序。</p>' +
      '<div class="calib-stats"><span>已答 <b>' + answered + '</b> 条</span><span>跳过 <b>' + skipped + '</b> 条</span>' +
      '<span>低置信样本 <b>' + num(stats.samples) + '</b> 条</span>' +
      '<span>待答 <b>' + pending + '</b> 题</span><span class="calib-threshold">' +
      (answered >= threshold
        ? '已满 ' + threshold + ' 条，可以算第一次可信 Recall@5。'
        : '离第一次调参门槛还差 ' + Math.max(0, threshold - answered) + ' 条。') +
      '</span></div>' + bfBlock + noticeBlock(notices, 'calibration')
    function optionRole(option) {
      return option && option.role === 'user' ? ownerRef() : option && option.role === 'persona' ? selfRef() : '未知'
    }

    if (panel.error) return head + '<div class="notice bad">' + esc(panel.error) + '</div>'
    if (panel.enabled === false) {
      return head + '<div class="calib-empty">校准卡已关闭：不会出题，也不会动记忆。想答时再打开。</div>' +
        '<div class="calib-foot"><button type="button" class="quick-btn" data-settings-action="calibration-enable">重新打开校准卡</button></div>'
    }
    if (questions.length === 0) {
      return head + '<div class="calib-empty">暂时没有低置信轮次可出题。新对话里召回 ≤2 条且带回至少 2 条原话时会自动记样；也可以点「补全历史题目」从历史问句重建样本。</div>'
    }

    var q = questions[0]
    var kicker = (q.kind === 'A' ? 'A 型 · 判召回' : 'B 型 · 判同族') +
      (q.origin === 'backfill' ? ' <span class="chip">历史补全 · ' + esc(fmtDateTime(q.queryAt)) + '</span>' : '')
    var query = '<div class="calib-query">' + selfRef() + '当时听到：<span class="calib-query-text">' + esc(q.query || '') +
      '</span><span class="calib-query-at">' + esc(fmtDateTime(q.queryAt)) + '</span></div>'
    var body = ''
    if (q.kind === 'A') {
      body = '<p class="field-hint">当时真实召回这几条。你想让' + selfRef() + '想起哪条？</p><div class="calib-options">' +
        (q.options || []).map(function (option, index) {
          return '<button type="button" class="calib-option" data-settings-action="calibration-pick" data-value="' + esc(option.key) + '">' +
            '<span class="calib-option-index">' + (index + 1) + '</span>' +
            '<span class="calib-option-text">' + esc(option.text || '') + '</span>' +
            '<span class="calib-option-meta">' + esc(optionRole(option) + ' · ' + fmtDateTime(option.at)) + '</span>' +
            '</button>'
        }).join('') +
        '<button type="button" class="calib-option calib-none" data-settings-action="calibration-pick" data-value="none">' +
        '<span class="calib-option-index">—</span><span class="calib-option-text">都不是</span>' +
        '<span class="calib-option-meta">这条召回与' + selfRef() + '当时要的事无关</span></button></div>'
    } else {
      body = '<p class="field-hint">这两条是同一件事吗？</p><div class="calib-pair">' +
        (q.options || []).map(function (option, index) {
          return '<blockquote class="calib-quote"><span class="calib-quote-index">' + (index + 1) + '</span>' +
            '<span class="calib-quote-text">' + esc(option.text || '') + '</span>' +
            '<span class="calib-quote-meta">' + esc(optionRole(option) + ' · ' + fmtDateTime(option.at)) + '</span></blockquote>'
        }).join('') + '</div><div class="calib-actions">' +
        '<button type="button" class="quick-btn" data-settings-action="calibration-verdict" data-value="same">同一件事</button>' +
        '<button type="button" class="quick-btn ghost" data-settings-action="calibration-verdict" data-value="diff">不是</button></div>'
    }
    var skip = '<div class="calib-foot"><button type="button" class="quick-btn ghost" data-settings-action="calibration-skip">跳过</button>' +
      '<button type="button" class="quick-btn ghost" data-settings-action="calibration-disable">关闭校准卡</button>' +
      '<span class="field-hint">还有 ' + pending + ' 题可答，不限条数</span></div>'
    return head + '<article class="calib-card"><div class="calib-kicker">' + kicker + '</div>' + query + body + skip + '</article>'
  }

  function factCheckHtml(model, notices, assets) {
    var data = model || {}
    var fact = data.factCheck || { mode: 'off', threshold: 0.9 }
    var status = data.factCheckStatus || null
    var nli = status && status.model ? status.model : null
    var mode = fact.mode === 'local' ? 'local' : 'off'
    var threshold = typeof fact.threshold === 'number' ? fact.threshold : 0.9
    var task = modelTaskOf('fact', assets)
    var stateText = nli ? (nli.state === 'ready' ? '已加载' : nli.state === 'idle' ? '已上传，首次复核时加载' : nli.state === 'missing-model' ? '未上传模型' : nli.state === 'missing-runtime' ? '缺 NLI 运行时' : '加载失败') : '复核状态未接线'
    if (nli && nli.reason) stateText += '：' + nli.reason
    var factInstalled = !!(nli && (nli.state === 'ready' || nli.state === 'idle'))
      || !!(assets && assets.installed && assets.installed.fact && (assets.installed.fact.state === 'ready' || assets.installed.fact.state === 'idle'))
    stateText = modelStateWithTask(stateText, task, factInstalled)
    var modelName = nli && nli.model ? nli.model : ''
    var counts = status
      ? '待复核 ' + num(status.pending) + ' 条 · 已生效 ' + num(status.active) + ' 条 · 打回 ' + num(status.rejected) + ' 条 · 存疑 ' + num(status.disputed) + ' 条 · 已退位 ' + num(status.superseded) + ' 条'
      : '复核状态未接线'
    var recent = status && Array.isArray(status.recent) ? status.recent.filter(function (row) {
      return row && (row.status === 'rejected' || row.status === 'disputed')
    }).slice(0, 3) : []
    var recentHtml = ''
    if (recent.length > 0) {
      recentHtml = '<div class="group-name">最近打回</div>' + recent.map(function (row) {
        var why = row.lastError ? '（' + row.lastError + '）' : ''
        return '<p class="field-hint">' + esc(row.claim || row.quote || '') + why + ' ← 「' + esc(row.quote || '') + '」</p>'
      }).join('')
    }
    return '<h3>事实复核</h3>' +
      '<p><b>事实层只收他亲口说过的原话。</b>模型写下的结论先放候选区，NLI 复核通过后才作为「事实」出现；不通过就只保留原话。复核不生成文字，只判原话与结论是蕴涵、矛盾还是中立。</p>' +
      '<p class="field-hint">关掉也能用：地板照常生效（事实=原话），只是结论一直留在待复核，不影响聊天。复核不在聊天热路径，整理落库后才跑。</p>' +
      '<p class="field-hint">插件默认不内置事实模型；可以点「从网络下载」直接装，也可以手动上传 zip。未上传时打开本地复核也只会报「未上传模型」。</p>' +
      toggleInput('factcheck:local', '启用本地 NLI 复核', mode === 'local', '关 = 只跑地板，不加载模型；开 = 用上传的 NLI 小模型复核。生成式模型不再参与。') +
      field('复核阈值', 'NLI 置信度低于该值按「不支持」；实测 0.90 是准确率与误放的平衡点，调到 0.95 会大量误杀。',
        numberInput('factcheck:threshold', '复核阈值', threshold, 0.5, 0.99, '', 0.01)) +
      '<div class="form-actions"><label class="quick-btn" for="factModelFile">上传 / 替换 NLI 模型（zip）</label>' +
      '<input id="factModelFile" type="file" accept=".zip" hidden>' +
      modelDownloadButton('fact', assets) + '</div>' +
      modelTaskBar(task) +
      '<p class="field-hint">' + esc(modelDownloadTip('fact', assets)) + '</p>' +
      '<p class="field-hint">模型：' + esc(stateText) + (modelName ? '（' + esc(modelName) + '）' : '') + '。</p>' +
      '<p class="field-hint">zip 至少包含 config.json、tokenizer.json、model.onnx（三分类 NLI）。上传即删除并替换包外 <span class="mono">~/.dsh/persona-models/vector/model</span> 下 <span class="mono">fact_</span> 前缀的整套文件（<span class="mono">fact_config.json</span>、<span class="mono">fact_tokenizer.json</span>、<span class="mono">fact_model.onnx</span>），向量模型文件不动；校验失败保留旧模型。必须是单文件 ONNX；带 <span class="mono">model.onnx.data</span> 外部权重的包会被拒绝。</p>' +
      '<p class="field-hint">当前：' + esc(status ? status.target : '未接线') + '。' + esc(counts) + (status && status.lastAt ? '；上次复核 ' + esc(fmtTime(status.lastAt)) : '') + '。</p>' +
      recentHtml +
      noticeBlock(notices, 'fact-review')
  }


  function wakeSpeakHint(wake) {
    var data = wake || {}
    if (data.enabled !== true && data.imagine !== true) return '两个都关着：这一拍什么都不做；到点提醒不受影响。'
    if (data.enabled !== true) return '主动说话关着：' + selfRef() + '不说，但仍会自己想；到点提醒不受影响。'
    if (data.imagine !== true) return '天马行空关着：' + selfRef() + '不写念头，但仍可以开口；说不说、说哪件，由' + selfRef() + '自己定。到点提醒不受影响。'
    return '开着：' + selfRef() + '有时候会开口，也可能只想、或什么都不做；说不说、说哪件，由' + selfRef() + '自己定。'
  }

  
  function behaviorHtml(wake, notices) {
    var data = wake || {}
    return '<h3>' + selfRef() + '的时间</h3><p>每到一个空档，' + selfRef() + '有一拍自己的时间：可能说、可能只想、可能什么都不做。这里只管' + selfRef() + '自己发起的部分——回你的话与到点提醒不归它管。</p>' +
      '<div class="wake-cols"><div class="wake-col">' +
      '<div class="group-name">多久给她一次空档</div>' +
      field('空档间隔', '过了这个时间才给她一拍自己的时间；也是两次一拍尝试的最小间隔', numberInput('wake:idleMinutes', '空档间隔', num(data.idleMinutes, 30), 5, 720, '分钟')) +
      field('没回后静默', '她主动开口后你没回，这段时间内不再开口；只挡主动说话，不挡念头、生活接管与到点提醒。0 = 关掉这段冷却。', numberInput('wake:speakCooldownMinutes', '没回后静默', num(data.speakCooldownMinutes, 120), 0, 1440, '分钟')) +
      '<div class="field-hint">接管台的静默开关打开时，落在静默时段内的开口按 ×2 算。</div>' +
      '</div><div class="wake-col">' +
      '<div class="group-name">说与想</div>' +
      toggleInput('enabled', '主动说话', data.enabled === true, '开 = 她可以开口；关 = 不开口，但仍继续想。到点提醒不受影响。') +
      '<div class="field-hint" id="wakeSpeakHint">' + esc(wakeSpeakHint(data)) + '</div>' +
      toggleInput('imagine', '天马行空', data.imagine === true, '开 = 她可以写念头、自己展开联想；关 = 不写念头，但仍可以说。两个都关 = 这一拍什么都不做。') +
      '</div></div>' +
      noticeBlock(notices, 'general-wake')
  }

  
  function consolidateHtml(wake, notices) {
    var data = wake || {}
    return '<h3>整理器</h3><p>把对话切段、蒸馏成记忆与人物卡。补账只重跑失败的一段，不重置水位。</p>' +
      toggleInput('retry', '失败重试', data.retry === true, '关掉 = 失败一次就停，等下一段对话') +
      '<div class="memory-consolidate-row">' +
      '<div class="form-row inline"><div class="field-name">最多</div>' +
      numberInput('wake:maxRetries', '最多重试', num(data.maxRetries, 2), 0, 10, '次') + '</div>' +
      '<div class="form-actions"><button class="quick-btn" type="button" data-settings-action="consolidation-retry">立即补账</button></div>' +
      '</div>' +
      noticeBlock(notices, 'consolidation-retry')
  }

  
  function lifeNowStateHtml(now) {
    var view = now || {}
    var items = []
    if (view.scene) items.push({ slot: 'scene', item: view.scene })
    if (view.activity) items.push({ slot: 'activity', item: view.activity })
    if (Array.isArray(view.contacts)) {
      view.contacts.forEach(function (item) { items.push({ slot: 'contact', item: item }) })
    }
    var plans = Array.isArray(view.plans) ? view.plans : []
    if (items.length === 0 && plans.length === 0) {
      return '<div class="group-name">' + selfRef() + '此刻</div><p class="field-hint">还没有状态记录。只有' + ownerRef() + '的原话、' + selfRef() + '上屏的台词，或' + selfRef() + '自己在岛上走到的记录才写；没有就空着，不替' + selfRef() + '造场景。</p>'
    }
    var slotLabel = { scene: '地点', activity: '正在做', contact: '接触' }
    var planLabel = { future: '打算', window: '这段时间想做', missed: '本来想做（还没做）', open: '想做', doing: '在做', done: '刚做完', dropped: '放弃了' }
    var presenceLabel = { together: '和你一起', alone: '一个人', unknown: '' }
    var ago = function (ms) {
      var value = Number(ms)
      if (!isFinite(value) || value < 0) return ''
      if (value < 60000) return '刚刚'
      if (value < 3600000) return Math.floor(value / 60000) + ' 分钟前'
      if (value < 86400000) return Math.floor(value / 3600000) + ' 小时前'
      return Math.floor(value / 86400000) + ' 天前'
    }
    var rows = items.map(function (entry) {
      var item = entry.item
      var status = item.status === 'active' ? '现在' : item.status === 'stale' ? '刚才' : item.status === 'expired' ? '上次知道' : '刚才'
      var presence = item.presence && presenceLabel[item.presence] ? '，' + presenceLabel[item.presence] : ''
      var when = item.status === 'active' ? ago(item.ageMs) : (item.lastConfirmedAt ? fmtDateTime(item.lastConfirmedAt) : '')
      var suffix = when ? ' · ' + when : ''
      var closed = item.status === 'closed' ? '（已结束）' : ''
      return '<div class="stat-line"><span>' + esc(status) + ' · ' + esc(slotLabel[entry.slot] || entry.slot) + '</span>' +
        '<span class="field-hint">' + esc(item.text + presence + closed + suffix) + '</span></div>'
    }).join('')
    var planRows = plans.map(function (plan) {
      var phase = plan.phase || 'open'
      var label = planLabel[phase] || '想做'
      var when = ''
      if (phase === 'future' && plan.startAt) when = '，' + shortDay(plan.startAt)
      else if (phase === 'window' && plan.endAt) when = '，到 ' + shortDay(plan.endAt)
      else if (phase === 'missed' && plan.endAt) when = '，本来 ' + shortDay(plan.endAt)
      else if (phase === 'doing' && plan.startedAt) when = '，' + shortDay(plan.startedAt) + ' 开始' + (plan.overdue ? '（过窗）' : '')
      else if ((phase === 'done' || phase === 'dropped') && (plan.endedAt || plan.closedAt)) when = '，' + shortDay(plan.endedAt || plan.closedAt)
      return '<div class="stat-line"><span>' + esc(label + ' · 想做的事') + '</span>' +
        '<span class="field-hint">' + esc((plan.text || '') + '（' + (plan.id || '') + when + '）') + '</span></div>'
    }).join('')
    return '<div class="group-name">' + selfRef() + '此刻</div>' + rows + planRows +
      '<p class="field-hint">“现在”只到软时限；“刚才 / 上次知道”是记录旧了，不表示' + selfRef() + '做了结束动作。计划行只描述她自己记下的想做的事，不会因时间自动消失。</p>'
  }

  var LIFE_STATE_LABELS = { inbox: '待接管', active: '手上', waiting: '等回看', done: '刚完成', settled: '已沉', superseded: '已并入' }
  var LIFE_DECISION_LABELS = { advance: '推进', verify: '查证', connect: '连接', defer: '等待', complete: '做完', settle: '沉掉' }
  var LIFE_SOURCE_LABELS = { queue: '手边', mind: '念头', learn: '学问', chat: '对话' }

  function lifeAgeText(iso) {
    var at = Date.parse(iso || '')
    if (!isFinite(at)) return '—'
    return Math.max(0, Math.floor((Date.now() - at) / 86400000)) + ' 天'
  }

  function lifeGateText(gate, enabled) {
    var code = gate && typeof gate.code === 'string' ? gate.code : ''
    if (code === '') return enabled === false ? '总闸关着，不取新事' : '状态未知'
    var at = gate && gate.at ? fmtDateTime(gate.at) : ''
    if (code === 'off') return '总闸关着，不取新事'
    if (code === 'no-talk') return '还没对话，未启动'
    if (code === 'no-case') return '没有到期的事，空着'
    if (code === 'talk-gap') return at ? '刚聊过；' + at + ' 后才起下一拍' : '刚聊过；等下一拍'
    if (code === 'think-gap') return at ? '下一拍在 ' + at : '下一拍在'
    if (code === 'schedule') return at ? '最早到期 ' + at : '最早到期'
    if (code === 'circuit') return at ? '连续失败暂停到 ' + at : '暂停中'
    if (code === 'ready') return '可以接管，等下一拍'
    return '状态未知'
  }

  
  function lifeOverviewHtml(stats, mindStatus, settings) {
    var st = stats || {}
    var data = settings || {}
    var cases = Array.isArray(st.cases) ? st.cases : []
    var state = st.state || {}
    var summary = st.summary || {}
    var queue = Array.isArray(state.queue) ? state.queue : []
    var problems = Array.isArray(st.problems) ? st.problems : []
    var recent = (Array.isArray(st.recentTrail) ? st.recentTrail : []).filter(function (step) {
      return step && step.legacy !== true && step.decision !== ''
    }).slice(0, 10)
    var total = num(summary.total, num(summary.inbox) + num(summary.active) + num(summary.waiting) + num(summary.done) + num(summary.settled) + num(summary.superseded))
    var countLine = '待接管 ' + num(summary.inbox) + ' · 手上 ' + num(summary.active) + ' · 等回看 ' + num(summary.waiting) +
      ' · 刚完成 ' + num(summary.done) + ' · 已沉 ' + num(summary.settled) + ' · 已并入 ' + num(summary.superseded) + ' · 共 ' + total + ' 条'
    var runLine = '到期 ' + num(summary.due) + ' 条 · 今天处置 ' + num(summary.todayDecisions) + ' 条 / 新增 ' + num(summary.newToday) +
      ' 条 · 手边 ' + queue.length + ' 条 · 上次处置 ' + (state.lastThinkAt ? fmtDateTime(state.lastThinkAt) : '还没处置过')
    var open = cases.filter(function (item) {
      return item && (item.state === 'inbox' || item.state === 'active' || item.state === 'waiting')
    }).slice(0, 8)
    var openHtml = open.length === 0
      ? '<p class="field-hint">没有未结事项。新候选只从手边队列入；念头、学问、对话各走自己的线。</p>'
      : open.map(function (item) {
          var last = item.lastDecision ? (LIFE_DECISION_LABELS[item.lastDecision] || item.lastDecision) : ''
          var parts = []
          if (last !== '') parts.push('最近 ' + last)
          if (item.decisionNote) parts.push('理由：' + item.decisionNote)
          if (item.evidenceRef) parts.push('证据：' + item.evidenceRef)
          if (item.ref) parts.push(item.ref)
          return '<div class="stat-line"><span>' + esc((LIFE_STATE_LABELS[item.state] || item.state || '') + ' · ' + lifeAgeText(item.openedAt)) + '</span>' +
            '<span class="field-hint">' + esc((item.nextReviewAt ? '下次 ' + fmtDateTime(item.nextReviewAt) : '未定回看') + ' · 处置 ' + num(item.reviewCount) + ' 次') + '</span></div>' +
            '<div class="field-hint">' + esc(item.text) + '</div>' +
            (parts.length === 0 ? '' : '<div class="field-hint">' + esc(parts.join(' · ')) + '</div>')
        }).join('')
    var recentHtml = recent.length === 0
      ? '<p class="field-hint">最近还没有处置记录。每拍只处理一条；没有到期的事就不起拍。</p>'
      : recent.map(function (step) {
          var label = LIFE_DECISION_LABELS[step.decision] || step.decision || '处置'
          var source = LIFE_SOURCE_LABELS[step.source] || step.source || '旧来源'
          var from = LIFE_STATE_LABELS[step.fromState] || step.fromState || '—'
          var to = LIFE_STATE_LABELS[step.toState] || step.toState || '—'
          var detail = []
          if (step.note) detail.push('理由：' + step.note)
          if (step.nextReviewAt) detail.push('下次 ' + fmtDateTime(step.nextReviewAt))
          if (step.caseRef) detail.push(step.caseRef)
          return '<div class="stat-line"><span>' + esc(fmtDateTime(step.at) + ' · ' + label + ' · ' + source) + '</span>' +
            '<span class="field-hint">' + esc(from + ' → ' + to) + '</span></div>' +
            '<div class="field-hint">' + esc(step.text || step.caseRef || '') + '</div>' +
            (detail.length === 0 ? '' : '<div class="field-hint">' + esc(detail.join(' · ')) + '</div>')
        }).join('')
    var beats = ['<div class="stat-line"><span>生活接管</span><span class="field-hint">' + esc(lifeGateText(st.gate, data.enabled !== false && st.enabled !== false)) + '</span></div>']
    if (mindStatus && mindStatus.evolve) {
      beats.push('<div class="stat-line"><span>念头整理</span><span class="field-hint">' + esc(mindEvolveParts(mindStatus.evolve).join(' · ')) + '</span></div>')
    }
    if (mindStatus && mindStatus.imagine) {
      beats.push('<div class="stat-line"><span>天马行空</span><span class="field-hint">' + esc(mindImagineText(mindStatus.imagine)) + '</span></div>')
    }
    return '<div class="group-name">信息总览台账</div>' +
      '<p class="field-hint">状态机只读总览：状态分布、未结事项、最近处置与各线心跳。</p>' +
      '<div class="group-name">状态总览</div>' +
      '<p class="field-hint">' + esc(countLine) + '</p>' +
      '<p class="field-hint">' + esc(runLine) + '</p>' +
      (problems.length > 0 ? '<div class="notice bad">账本：' + esc(problems.join('；')) + '</div>' : '') +
      '<div class="group-name">未结事项</div>' + openHtml +
      '<div class="group-name">最近处置</div>' + recentHtml +
      '<div class="group-name">各线心跳</div>' + beats.join('')
  }

  
  function lifeNowHtml(settings, stats, mindStatus) {
    var data = settings || {}
    var st = stats || {}
    var quiet = st.quiet || null
    return '<h3>此刻</h3>' +
      lifeNowStateHtml(st.now) +
      (quiet && quiet.active === true
        ? '<div class="notice">现在是静默时段（' + esc(quiet.from) + '–' + esc(quiet.to) + '）：只停主动说话，生活接管照常；' +
          esc(quiet.resumeAt || quiet.to) + ' 后恢复开口。</div>'
        : '') +
      (data.quietEnabled === false
        ? '<p class="field-hint">静默时段关着：主动说话只按冷却基数，生活接管照常。</p>'
        : '') +
      (data.enabled === false ? '<p class="field-hint">接管总闸关着：不取新 case，也没有她自己的时间；已有 case 与手边队列保留。回话与到点提醒不受影响。</p>' : '') +
      lifeOverviewHtml(st, mindStatus, data)
  }

  
  function lifeHtml(settings, stats, notices) {
    var data = settings || {}
    var state = (stats || {}).state || {}
    var queueRows = Array.isArray(state.queue) ? state.queue : []
    var queueHtml = queueRows.length === 0
      ? '<p class="field-hint">没有手边的事；等有真实来源再建 case，不凭空造一件。</p>'
      : '<div class="field-hint">' + queueRows.slice(0, 5).map(function (item) {
          return '<div class="stat-line"><span>· ' + esc(item.text) + '</span>' +
            '<button class="quick-btn" type="button" data-settings-action="life-drop" data-value="' + esc(item.id) + '">删</button></div>'
        }).join('') + '</div>'
    var searchCap = Math.max(-1, Math.min(12, Math.round(num(data.maxSearchesPerDay, 5))))
    var searchCapOptions = [['unlimited', '不限制'], ['0', '不查外面']]
    for (var cap = 1; cap <= 12; cap += 1) searchCapOptions.push([String(cap), cap + ' 次'])
    var searchCapSelect = '<select class="form-input" data-settings-select="life-search-cap" data-original="' +
      (searchCap < 0 ? 'unlimited' : String(searchCap)) + '" aria-label="每天搜索">' +
      searchCapOptions.map(function (item) {
        var selected = searchCap < 0 ? item[0] === 'unlimited' : item[0] === String(searchCap)
        return '<option value="' + esc(item[0]) + '"' + (selected ? ' selected' : '') + '>' + esc(item[1]) + '</option>'
      }).join('') + '</select>'
    return '<h3>接管台</h3>' +
      '<p>接管参数和手边队列；状态、未结事项、最近处置与各线心跳在上面「此刻」的信息总览台账里。每 <b>' + esc(num(data.thinkMinutes, 60)) + '</b> 分钟最多处理一条，按到期取；没有到期的事就空着。生活页可以写场景和动作，但没有来源就不写；过期只降为“上次知道”，不自动说结束。</p>' +
      toggleInput('life:enabled', '让' + selfRef() + '接管', data.enabled === true, '关掉 = 不取新 case，也没有她自己的时间；回话与到点提醒不受影响') +
      '<div class="form-grid">' +
      field('最短间隔', '两次处置之间的最小间隔；调大省调用', numberInput('life:thinkMinutes', '最短间隔', num(data.thinkMinutes, 60), 10, 90, '分钟')) +
      field('每天搜索', '不限制 = 不按当日次数停；不查外面 = 一次也不搜；查证前先过隐私闸', searchCapSelect) +
      field('每天留下', '搜索后最多留几条成「学问」；0 = 只当证据，上限不限', numberInput('life:maxKeepsPerDay', '每天留下', num(data.maxKeepsPerDay, 5), 0, null, '条')) +
      '</div>' +
      toggleInput('life:quietEnabled', '静默时段翻倍', data.quietEnabled !== false, '开 = 落在静默时段内的主动开口，冷却 ×2；关 = 只按冷却基数。静默本身不挡生活接管、念头与提醒。') +
      toggleInput('life:worldEnabled', '每日岛景', data.worldEnabled !== false, '开 = 每天由模型写六条岛景并检索一次真实新闻；关 = 只显示按天气季节兜底的日常，不额外请模型写岛景。') +
      '<div class="form-grid">' +
      field('静默起点', '本地时间 HH:MM；只限制主动说话，不挡生活接管',
        '<input class="form-input" type="text" maxlength="5" data-settings-input="life-quiet-from" value="' + esc(data.quietFrom || '22:00') + '" aria-label="生活静默起点">') +
      field('静默终点', '本地时间 HH:MM；跨午夜允许起点大于终点',
        '<input class="form-input" type="text" maxlength="5" data-settings-input="life-quiet-to" value="' + esc(data.quietTo || '08:00') + '" aria-label="生活静默终点">') +
      '</div>' +
      '<div class="group-name">手边</div>' + queueHtml +
      '<div class="form-grid">' +
      '<input class="form-input" type="text" maxlength="40" data-settings-input="life-shift" placeholder="记一条手边事，例如：把抽屉里的票据理一遍" aria-label="记一条手边事">' +
      '</div>' +
      '<div class="form-actions">' +
      '<button class="quick-btn" type="button" data-settings-action="life-dry-run">看下一拍</button>' +
      '<button class="quick-btn" type="button" data-settings-action="life-shift">记到手边</button>' +
      '<button class="quick-btn" type="button" data-settings-action="life-note">记一笔</button>' +
      '</div>' +
      noticeBlock(notices, 'general-life')
  }

  
  function rejectHtml(settings, stats, notices, ui) {
    var data = settings || {}
    var st = stats || {}
    var sources = Array.isArray(st.sources) ? st.sources : []
    var purposes = Array.isArray(st.purposes) ? st.purposes : []
    var open = !!(ui && ui.detailsOpen && ui.detailsOpen['reject-ledger'])
    var rows = sources.slice(0, 5).map(function (row) {
      return '<div class="stat-line"><span>' + esc(row.source) + '</span><span>' + esc(num(row.count)) + ' 次</span></div>'
    }).join('')
    return '<h3>输出打回</h3>' +
      '<p>模型没按契约返回 JSON 时，丢掉这次输出，把原话放回对话并要求重写成 JSON。对话、念头轮、生活轮都走这一条；后台整理另有「唤醒 · 整理失败重试」。</p>' +
      toggleInput('reject:enabled', '打回非 JSON 输出', data.enabled === true, '开 = 打回并重试；关 = 旧的人话兜底（散文仍会发出去）') +
      '<div class="form-grid">' +
      field('最多打回', '一次回答最多重写几次；0 = 只判定不重试', numberInput('reject:retries', '最多打回', num(data.retries, 1), 0, 3, '次')) +
      '</div>' +
      
      '<details class="ledger-details" data-settings-details="reject-ledger"' + (open ? ' open' : '') + '>' +
      '<summary class="field-hint">总打回 <b>' + esc(num(st.total)) + '</b> 次；今天 <b>' + esc(num(st.today)) + '</b> 次。' +
      (st.lastAt ? '最近一次 ' + esc(fmtTime(st.lastAt)) + (st.lastSource ? ' · ' + esc(st.lastSource) : '') + (st.lastPurpose ? ' · ' + esc(st.lastPurpose) : '') + '。' : '') +
      '</summary>' +
      '<p class="field-hint">轮次：' + (purposes.length === 0 ? '还没有' : purposes.slice(0, 5).map(function (row) { return esc(row.purpose) + ' ' + esc(num(row.count)) + ' 次' }).join(' · ')) + '</p>' +
      (rows === ''
        ? '<p class="field-hint">还没有打回记录。第一次触发后会在这里按来源累计。</p>'
        : '<div class="field-hint">' + rows + '</div>') +
      '</details>' +
      noticeBlock(notices, 'general-reject')
  }

  
  function weatherTimeText(value) {
    var at = new Date(value)
    if (!isFinite(at.getTime())) return ''
    var now = new Date()
    var time = ('0' + at.getHours()).slice(-2) + ':' + ('0' + at.getMinutes()).slice(-2)
    if (at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth() && at.getDate() === now.getDate()) {
      return '今天 ' + time
    }
    return (at.getMonth() + 1) + '月' + at.getDate() + '日 ' + time
  }

  function weatherHtml(settings, status, notices) {
    var data = settings || {}
    var mode = data.mode === 'auto' ? 'auto' : 'manual'
    var enabled = data.enabled === true
    var city = typeof data.city === 'string' ? data.city : ''
    var district = typeof data.district === 'string' ? data.district : ''
    var place = city === '' ? '' : (district === '' ? city : city + ' · ' + district)
    var statusText = status && typeof status.text === 'string' ? status.text : ''
    var fetchedAt = status && typeof status.fetchedAt === 'string' ? status.fetchedAt : ''
    var cacheState = status && typeof status.cacheState === 'string' ? status.cacheState : ''
    var statusSky = status && typeof status.sky === 'string' ? status.sky : ''
    var statusError = status && typeof status.error === 'string' ? status.error : ''
    var fetchedText = weatherTimeText(fetchedAt)
    var modeRow = '<div class="mode-row">' +
      '<button class="quick-btn' + (mode === 'auto' ? ' on' : '') + '" type="button" data-settings-action="weather-mode" data-value="auto">自动定位</button>' +
      '<button class="quick-btn' + (mode === 'manual' ? ' on' : '') + '" type="button" data-settings-action="weather-mode" data-value="manual">手动输入</button>' +
      '</div>'
    var cityControl = mode === 'auto'
      ? '<div class="stat-line" style="margin:0"><span class="field-hint">' + esc(place || '尚未定位') + '</span>' +
        '<button class="quick-btn" type="button" data-settings-action="weather-locate">' + (city ? '重新定位' : '定位当前区县') + '</button></div>'
      : '<input class="form-input" type="text" maxlength="40" data-settings-input="weather-city" value="' + esc(city) + '" placeholder="例如 泉州" aria-label="天气城市">'
    var cacheText = ''
    if (statusText !== '') {
      cacheText = '当前缓存：' + esc(statusText) + (fetchedText === '' ? '' : '（更新于 ' + esc(fetchedText) + '）')
    } else if (statusError !== '') {
      cacheText = '天气刷新失败：' + esc(statusError) + '；旧缓存已隐藏'
    } else if (cacheState === 'location') {
      cacheText = '定位或区县变了，旧缓存已隐藏，正在等下一次刷新'
    } else if (cacheState === 'source') {
      cacheText = '旧缓存没有通过官方气象源校验，已隐藏'
    } else if (cacheState === 'expired') {
      cacheText = '旧缓存已过期，正在等下一次刷新'
    } else if (enabled && city) {
      cacheText = '还没有取到天气；下一轮心跳会试一次，失败不会影响回复。'
    }
    var cacheLine = cacheText === '' ? '' : '<div class="field-hint">' + cacheText + '</div>'
    var skyLine = statusSky === '' ? '' : '<div class="field-hint">今日天象：' + esc(statusSky) + '</div>'
    return '<h3>天气</h3><p>只加在主人线的【现在】与摘要/日记材料里；群聊、陌生人线不带城市。日出日落、月出月落与月相按所选城市中心大致经纬本地算。</p>' +
      toggleInput('weather:enabled', '在动态里带天气', enabled, '关掉 = 不搜、不写摘要；已经写进日记的天气保留') +
      '<div class="form-grid two">' +
      tightField('定位方式', '自动定位只取最近的区县；坐标只用来选区县，不写进 prompt', modeRow) +
      tightField(mode === 'auto' ? '当前区县' : '城市', mode === 'auto' ? '浏览器定位失败时，可改用手动输入' : '填地级市名，搜索「城市 + 今天天气」', cityControl) +
      '</div>' +
      field('更新间隔', '天气变化慢，15–360 分钟；改了间隔下一轮就按新值判断缓存', numberInput('weather:refreshMinutes', '更新间隔', num(data.refreshMinutes, 60), 15, 360, '分钟', 15)) +
      cacheLine +
      skyLine +
      noticeBlock(notices, 'general-weather')
  }

  function dataDirHtml(dataDir, probe, ui, notices) {
    var data = dataDir || {}
    var draft = ui && ui.dataDirDraft !== null && ui.dataDirDraft !== undefined
      ? ui.dataDirDraft
      : (data.selected || '')
    var locked = data.locked === true
    var migrate = !ui || ui.dataDirMigrate !== false
    var sourceName = data.source === 'config' ? '插件配置' : (data.source === 'panel' ? '面板设置' : '默认')
    var probeText = ''
    if (probe && probe.dir) {
      if (probe.hasDatabase || probe.hasAttachments || probe.hasSettings) probeText = '这个目录里已经有鲸梦数据：保存时会让你选择「覆盖」还是「使用现有数据」。'
      else if (probe.exists) probeText = '目录已存在，但还没有鲸梦数据：勾选复制可把当前记忆带过去，否则重启后会从空库开始。'
      else probeText = '目录还不存在，保存时会创建：勾选复制可把当前记忆带过去，否则重启后会从空库开始。'
    }
    var html = '<h3>数据目录</h3><p>人格、记忆、附件与设置都存放在这里。默认是 <code>' +
      esc(data.defaultDir || '~/.dsh/persona') + '</code>。</p>'
    var fallbackHtml = data.fallbackFrom
      ? '<div class="notice bad">上次启动时 <code>' + esc(data.fallbackFrom) +
        '</code> 不可用，已临时回落到默认目录；可在这里改回一个可写目录。</div>'
      : ''
    if (locked) {
      html += '<div class="form-row"><div class="field-name">数据目录</div>' +
        '<div class="field-hint">已由插件配置 <code>dataDir</code> 指定为 <code>' +
        esc(data.selected || '') + '</code>；面板不能修改。</div></div>' + fallbackHtml
      return html + noticeBlock(notices, 'general-data-dir')
    }
    html += '<div class="form-row"><div class="field-name">数据目录</div>' +
      '<div class="dir-input-row">' +
      '<input class="form-input mono" id="dataDirInput" data-settings-input="data-dir" spellcheck="false"' +
      ' value="' + esc(draft) + '" placeholder="' + esc(data.defaultDir || '~/.dsh/persona') +
      '（留空 = 默认）" aria-label="数据目录">' +
      '<button class="quick-btn" type="button" data-settings-action="pick-data-dir">选择目录…</button>' +
      '</div></div>' +
      '<div class="form-row inline"><div><div class="field-name">复制现有数据</div>' +
      '<div class="field-hint">把 persona.db、设置与附件复制到新目录；原目录原样保留，确认无误后可自行删除。</div></div>' +
      '<input type="checkbox" class="check-box" data-settings-input="data-dir-migrate"' +
      (migrate ? ' checked' : '') + ' aria-label="复制现有数据"></div>' +
      '<div class="form-actions">' +
      '<button class="quick-btn on" type="button" data-settings-action="save-data-dir">保存</button>' +
      '<button class="quick-btn" type="button" data-settings-action="reset-data-dir">恢复默认</button>' +
      (ui && ui.dataDirConfirmEmpty === true
        ? '<button class="quick-btn" type="button" data-settings-action="data-dir-confirm-empty">仍然切换（空库开始）</button>'
        : '') +
      '</div>'
    if (ui && ui.dataDirOccupied === true) {
      html += '<div class="notice bad">目标目录已有鲸梦数据。选「覆盖并切换」会用当前目录的数据替换它；选「使用现有数据」只切换指针，不改动目标里的任何文件。</div>' +
        '<div class="form-actions">' +
        '<button class="quick-btn on" type="button" data-settings-action="data-dir-overwrite">覆盖并切换</button>' +
        '<button class="quick-btn" type="button" data-settings-action="data-dir-adopt">使用现有数据</button>' +
        '<button class="quick-btn" type="button" data-settings-action="data-dir-cancel-occupied">取消</button>' +
        '</div>'
    }
    html += fallbackHtml
    html += '<p class="field-hint">当前生效：<code>' + esc(data.active || '') + '</code>（来源：' + esc(sourceName) + '）</p>'
    if (data.pending) {
      html += '<p class="field-hint">已保存 <code>' + esc(data.selected || '') +
        '</code>，重启 DSH（或禁用再启用插件）后才会切换。</p>'
    }
    if (probeText) html += '<p class="field-hint">' + esc(probeText) + '</p>'
    return html + noticeBlock(notices, 'general-data-dir')
  }

  function searchStatus(search) {
    var data = search || {}
    var model = data.model || {}
    var rows = Array.isArray(data.indexes) ? data.indexes : []
    var total = rows.reduce(function (sum, row) { return sum + num(row.count) }, 0)
    if (model.state === 'missing-runtime') {
      return { text: '语义运行时未安装，检索自动只用字面。装上 onnxruntime-web 与 @huggingface/tokenizers 后重启即可。', total: total, tone: false }
    }
    if (model.state === 'missing-model') {
      return { text: '语义模型不可用：' + (model.reason || '模型文件缺失') + '；检索自动只用字面。', total: total, tone: false }
    }
    if (model.state === 'error') {
      return { text: '语义模型加载失败（' + (model.reason || '未知错误') + '），检索自动只用字面。', total: total, tone: false }
    }
    if (model.state === 'idle') {
      return { text: '运行时齐备、语义模型未加载：首次检索时自动加载（约 1 秒），此前字面检索照常工作。', total: total, tone: true }
    }
    if (data.pruning === true) {
      return { text: '正在分批删除旧代索引…', total: total, tone: true }
    }
    if (data.building) {
      return { text: '后台建索引中：' + data.building.scope + ' ' + data.building.done + '/' + data.building.total, total: total, tone: true }
    }
    var queue = data.queue || {}
    var pending = num(queue.pending)
    var dead = num(queue.dead)
    var queueNote = pending > 0 ? '，chunk 队列还有 ' + pending + ' 条' : ''
    var deadNote = dead > 0 ? '，死信 ' + dead + ' 条（重建索引可重试）' : ''
    var took = data.lastSyncMs ? '，上次同步 ' + Math.round(data.lastSyncMs / 1000) + ' 秒' : ''
    var pruneNote = data.pruneError ? '；上次删旧代没完成：' + data.pruneError : ''
    return { text: '语义模型就绪（' + (model.dim || 512) + ' 维），已索引 ' + total + ' 条' + queueNote + deadNote + took + pruneNote + '。', total: total, tone: true }
  }

  function objectIndexStatus(object) {
    if (!object || !object.state) return ''
    var labels = {
      ready: '对象索引：已就绪',
      building: '对象索引：后台构建中，先走普通检索',
      stale: '对象索引：已过期，先走普通检索',
      missing: '对象索引：缺失，先走普通检索',
      failed: '对象索引：不可用，先走普通检索',
      disabled: '对象索引：关闭',
    }
    var text = labels[object.state] || ('对象索引：' + object.state)
    var counts = object.counts || {}
    if (object.state === 'ready' && typeof counts.objects === 'number') text += '（' + counts.objects + ' 个对象）'
    if (object.detail && object.state !== 'ready') text += ' · ' + object.detail
    return text
  }

  
  var VECTOR_MIN_DIM = 512

  
  function vectorReleaseRows(assets) {
    var catalog = assets && assets.catalog ? assets.catalog.vector : null
    if (Array.isArray(catalog)) return catalog
    return catalog ? [catalog] : []
  }

  
  function downloadPickerHtml(kind, assets, ui) {
    var open = !!(ui && ui.downloadOpen && ui.downloadOpen[kind] === true)
    if (!open) return ''
    var rows = kind === 'vector'
      ? vectorReleaseRows(assets).filter(function (rel) { return typeof rel.dim === 'number' && rel.dim >= VECTOR_MIN_DIM })
      : (assets && assets.catalog && assets.catalog.fact ? [assets.catalog.fact] : [])
    if (rows.length === 0) {
      var empty = kind === 'vector' ? '清单里没有 ≥' + VECTOR_MIN_DIM + ' 维的可下载发布物。' : '清单里没有可下载的发布物。'
      return '<div class="download-pick"><p class="field-hint">' + empty + '</p></div>'
    }
    var body = rows.map(function (rel) {
      var size = typeof rel.zipBytes === 'number' ? bytesText(rel.zipBytes) : (typeof rel.installedBytes === 'number' ? bytesText(rel.installedBytes) : '大小未知')
      var dim = typeof rel.dim === 'number' && rel.dim > 0 ? rel.dim + ' 维' : '维度未知'
      var ready = rel.downloadable === true
      var installed = rel.installed === true
      var status = rel.active === true ? '当前使用' : installed ? '已安装' : ''
      return '<div class="download-pick-row">' +
        '<span class="download-pick-name">' + esc(rel.label || rel.id) + '</span>' +
        '<span class="download-pick-meta mono">' + esc(size + ' · ' + dim + (rel.quant ? ' · ' + rel.quant : '') + (status ? ' · ' + status : '')) + '</span>' +
        '<button class="quick-btn" type="button" data-settings-action="model-download-pick" data-kind="' + esc(kind) + '" data-value="' + esc(rel.id) + '"' +
        (installed ? ' disabled title="已安装，可在上方来源下拉切换"' : (ready ? '' : ' disabled title="这个发布物还没有下载地址"')) + '>' +
        (installed ? '已安装' : '下载') + '</button>' +
        '</div>'
    }).join('')
    return '<div class="download-pick">' +
      '<p class="field-hint">选择要装的模型；下载前会再确认一次。</p>' + body + '</div>'
  }

  
  function vectorSourceHtml(sources, apiSources, ui, dshModels) {
    var sourceData = sources || null
    var active = sourceData && sourceData.active ? sourceData.active : { sourceId: '', provider: '', dim: 0 }
    var rows = sourceData && Array.isArray(sourceData.sources) ? sourceData.sources : []
    var activeId = typeof active.sourceId === 'string' ? active.sourceId : ''
    var options = rows.map(function (row) {
      var dim = typeof row.dim === 'number' && row.dim > 0 ? ' · ' + row.dim + ' 维' : ''
      var mark = row.available === true ? '' : '（不可用' + (row.reason ? '：' + row.reason : '') + '）'
      return '<option value="' + esc(row.sourceId) + '"' + (row.sourceId === activeId ? ' selected' : '') + '>' +
        esc(row.label) + dim + esc(mark) + '</option>'
    }).join('')
    if (options === '' && activeId !== '') {
      options = '<option value="' + esc(activeId) + '" selected>' + esc(activeId) + '</option>'
    }
    var activeText = activeId === ''
      ? '来源读取中…'
      : (active.provider === 'api' ? 'API · ' : '本地 · ') + esc(active.sourceId) + (typeof active.dim === 'number' && active.dim > 0 ? '（' + active.dim + ' 维）' : '')
    var apiRows = Array.isArray(apiSources) ? apiSources : []
    var apiList = apiRows.length === 0
      ? '<p class="field-hint">还没有服务器 API 来源。接 OpenAI 兼容 /embeddings 即可；换来源等于换语义空间，索引会重建。</p>'
      : '<div class="api-source-list">' + apiRows.map(function (row) {
          var state = row.probeState === 'ok' ? '探活通过 · ' + row.dim + ' 维' : '未通过' + (row.probeReason ? '：' + row.probeReason : '')
          return '<div class="api-source-row">' +
            '<span class="api-source-name">' + esc(row.name) + '</span>' +
            '<span class="api-source-meta mono">' + esc(row.baseUrl) + ' / ' + esc(row.model) + (row.keyRef ? ' · 密钥跟随 DSH' : (row.hasKey === true ? ' · 已配密钥' : ' · 未配密钥')) + '</span>' +
            '<span class="api-source-state">' + esc(state) + '</span>' +
            '<span class="api-source-actions">' +
            '<button type="button" class="quick-btn" data-settings-action="model-api-probe" data-value="' + esc(row.slug) + '">重探</button>' +
            '<button type="button" class="quick-btn" data-settings-action="model-api-delete" data-value="' + esc(row.slug) + '">删除</button>' +
            '</span>' +
            '</div>'
        }).join('') + '</div>'
    var models = Array.isArray(dshModels) ? dshModels : []
    var draft = ui && ui.apiDraft && typeof ui.apiDraft === 'object' ? ui.apiDraft : {}
    var pickedValue = typeof draft.model === 'string' ? draft.model : ''
    
    var modelField = models.length === 0
      ? '<input class="form-input" type="text" data-settings-input="api-model" placeholder="模型名，如 bge-m3" value="' + esc(pickedValue) + '" autocomplete="off">'
      : '<select class="form-input" data-settings-input="api-model" data-api-model-pick="1">' +
          '<option value="">从 DSH 列表选模型…</option>' +
          models.map(function (row) {
            var name = row.name && row.name !== row.model ? row.name : row.model
            var value = row.provider + '|' + row.model
            return '<option value="' + esc(value) + '"' + (value === pickedValue ? ' selected' : '') +
              ' data-base="' + esc(row.baseUrl || '') + '"' +
              ' data-key-ref="' + esc(row.apiKeyEnv || '') + '"' +
              ' data-name="' + esc(row.providerName ? row.providerName + ' · ' + name : name) + '">' +
              esc((row.providerName ? row.providerName + ' · ' : '') + name) + '</option>'
          }).join('') +
          '</select>'
    var apiOpen = ui && ui.detailsOpen && ui.detailsOpen['vector-api'] === true
    
    
    var draftBase = typeof draft.baseUrl === 'string' ? draft.baseUrl : ''
    var draftKeyRef = typeof draft.keyRef === 'string' ? draft.keyRef : ''
    return '<div class="source-block">' +
      '<div class="source-line">' +
      '<select class="form-input source-select" data-settings-source-select="vector"' + (options === '' ? ' disabled' : '') + '>' + options + '</select>' +
      '<button class="quick-btn" type="button" data-settings-action="model-source-prune"' + (activeId === '' ? ' disabled' : '') + '>删除旧索引</button>' +
      '</div>' +
      '<p class="field-hint">当前：' + esc(activeText) + '。切换来源后索引在后台自动对齐；旧索引会保留一代（切回旧来源还能续用），多代并存不是故障。确认新来源没问题再点「删除旧索引」；正在重建时不能删。</p>' +
      '<div class="form-grid api-form">' +
      modelField +
      '<input type="hidden" data-settings-input="api-base-url" value="' + esc(draftBase) + '">' +
      '<input type="hidden" data-settings-input="api-key-env" value="' + esc(draftKeyRef) + '">' +
      '<button class="quick-btn" type="button" data-settings-action="model-api-save">保存并探活</button>' +
      '</div>' +
      '<details class="source-details" data-settings-details="vector-api"' + (apiOpen ? ' open' : '') + '>' +
      '<summary>已保存的服务器 API 来源（' + apiRows.length + '）</summary>' +
      apiList +
      '</details>' +
      '</div>'
  }

  function dayCuesErrorText(code) {
    var labels = {
      'infer-failed': '模型调用失败',
      'empty-cues': '没有生成有效检索词',
      'store-failed': '写回数据库失败',
    }
    var text = String(code || '')
    return labels[text] || text
  }

  
  function dayCuesHtml(dc, notices) {
    if (!dc || typeof dc !== 'object') return ''
    var bits = ['缺口 ' + num(dc.pendingCoverage) + ' 段', '待重写 ' + num(dc.pendingDayAsks) + ' 问', '事实标签 ' + num(dc.pendingFactAsks) + ' 问']
    if (dc.running && dc.waiting === true) bits.push('等待前台空闲')
    if (dc.running) bits.push('修补中 ' + num(dc.done) + '/' + num(dc.total))
    if (dc.lastAt) bits.push('上次 ' + fmtTime(dc.lastAt))
    if (dc.lastError) bits.push('失败：' + dayCuesErrorText(dc.lastError))
    var running = dc.running === true
    return '<div class="day-cues-panel" id="dayCuesPanel"><div class="day-cues-row">' +
      '<div class="day-cues-main"><div class="day-cues-title">日段检索词</div>' +
      '<p class="field-hint" id="dayCuesStatus">' + esc(bits.join(' · ')) + '</p></div>' +
      '<button type="button" class="quick-btn' + (running ? ' ghost' : ' on') + '" data-settings-action="' +
      (running ? 'day-cues-stop' : 'day-cues-heal') + '">' + (running ? '停止' : '立即补全') + '</button></div>' +
      noticeBlock(notices, 'day-cues') + '</div>'
  }

  function searchHtml(search, notices, assets, sources, apiSources, ui, dshModels) {
    var data = searchWithAssets(search, assets) || {}
    var status = searchStatus(data)
    var model = data.model || {}
    var task = modelTaskOf('vector', assets)
    var modelState = model.state === 'ready' ? '已加载' : model.state === 'missing-model' ? '未上传模型' : model.state === 'missing-runtime' ? '缺语义运行时' : model.state === 'error' ? '加载失败' : '已上传，首次检索时加载'
    var vectorInstalled = model.state === 'ready' || model.state === 'idle'
      || !!(assets && assets.installed && assets.installed.vector && (assets.installed.vector.state === 'ready' || assets.installed.vector.state === 'idle'))
    modelState = modelStateWithTask(modelState, task, vectorInstalled)
    var rounds = typeof data.maxRounds === 'number' ? data.maxRounds : 5
    var evidenceMin = typeof data.evidenceMin === 'number' ? data.evidenceMin : 3
    var evidenceMax = typeof data.evidenceMax === 'number' ? data.evidenceMax : 5
    var objectRouter = data.objectRouter === 'on' || data.objectRouter === 'off' ? data.objectRouter : 'on'
    var objectStatus = objectIndexStatus(data.object)
    var routerOptions = [['on', '开启：有对象证据就接管'], ['shadow', '影子：只记录'], ['off', '关闭']].map(function (item) {
      return '<option value="' + item[0] + '"' + (objectRouter === item[0] ? ' selected' : '') + '>' + item[1] + '</option>'
    }).join('')
    return '<h3>检索</h3><p>' + esc(status.text) + '</p>' +
      (objectStatus === '' ? '' : '<p class="field-hint">' + esc(objectStatus) + '</p>') +
      '<div class="stat-line">' + tag('自动档 · hybrid', true) + tag('已索引 ' + status.total + ' 条') + tag('向量模型：' + modelState) + '</div>' +
      '<div class="form-grid nums">' +
      tightField('默认检索次数', '一轮最多查几次记忆，1–10 次，默认 5 次。', numberInput('search:maxRounds', '默认检索次数', rounds, 1, 10, '次', 1)) +
      tightField('证据条数下限', '只夹住上限，不会凭空补条；1–24 条，默认 3 条。', numberInput('search:evidenceMin', '证据条数下限', evidenceMin, 1, 24, '条', 1)) +
      tightField('证据条数上限', '进 prompt 的证据最多几条，1–24 条，默认 5 条；上限不会低于下限。她自己查一次也照这个数翻倍取，但不会再单开一个上限。', numberInput('search:evidenceMax', '证据条数上限', evidenceMax, 1, 24, '条', 1)) +
      '</div>' +
      field('对象路由', '默认开启：有唯一对象证据就只答对象成员，没有就回落普通检索；影子只记录不接管。', '<select class="form-input" data-settings-select="object-router" data-original="' + esc(objectRouter) + '">' + routerOptions + '</select>') +
      '<h4>向量模型</h4>' +
      vectorSourceHtml(sources, apiSources, ui, dshModels) +
      '<div class="form-actions"><label class="quick-btn" for="vectorModelFile">上传模型（zip）</label>' +
      '<input id="vectorModelFile" type="file" accept=".zip" hidden>' +
      modelDownloadButton('vector', assets) +
      '<button class="quick-btn" type="button" data-settings-action="refresh-general">刷新状态</button></div>' +
      downloadPickerHtml('vector', assets, ui) +
      modelTaskBar(task) +
      dayCuesHtml(data.dayCues, notices) +
      noticeBlock(notices, 'general-search')
  }

  
  function vectorChoicesOf(assets) {
    var catalog = modelCatalogOf('vector', assets)
    if (!Array.isArray(catalog)) return []
    var out = []
    for (var i = 0; i < catalog.length; i += 1) {
      var rel = catalog[i]
      if (!rel) continue
      if (typeof rel.dim === 'number' && rel.dim < VECTOR_MIN_DIM) continue
      out.push(rel)
    }
    return out
  }

  
  function guideVectorChoice(assets, ui) {
    var choices = vectorChoicesOf(assets)
    var wanted = ui && typeof ui.guideVectorRelease === 'string' ? ui.guideVectorRelease : ''
    var i
    if (wanted !== '') {
      for (i = 0; i < choices.length; i += 1) if (choices[i].id === wanted) return choices[i]
    }
    for (i = 0; i < choices.length; i += 1) if (choices[i].recommended === true) return choices[i]
    for (i = 0; i < choices.length; i += 1) if (choices[i].downloadable === true) return choices[i]
    return choices[0] || null
  }

  
  function vectorChoiceText(rel) {
    var parts = []
    if (typeof rel.dim === 'number') parts.push(rel.dim + ' 维')
    if (typeof rel.zipBytes === 'number') parts.push('下载 ' + bytesText(rel.zipBytes))
    if (typeof rel.installedBytes === 'number') parts.push('装后 ' + bytesText(rel.installedBytes))
    if (typeof rel.note === 'string' && rel.note !== '') parts.push(rel.note)
    return parts.join(' · ')
  }

  
  function modelGuideHtml(assets, ui, model) {
    if (!assets) return '<p class="field-hint">模型状态读取中…</p>'
    var kinds = (ui && ui.guideKinds) || { vector: true, fact: false }
    var installed = assets.installed || {}
    var catalog = assets.catalog || {}
    var factOn = !!(model && model.factCheck && model.factCheck.mode === 'local')
    var rows = ''
    var total = 0

    var vectorState = installed.vector || {}
    var vectorHas = vectorState.state === 'ready' || vectorState.state === 'idle'
    var vectorOn = kinds.vector === true
    var choices = vectorChoicesOf(assets)
    var chosen = guideVectorChoice(assets, ui)
    var vectorTask = modelTaskOf('vector', assets)
    if (vectorHas) {
      rows += '<label class="model-guide-row">' +
        '<input type="checkbox" data-guide-kind="vector" checked disabled>' +
        '<span class="model-guide-text">' +
        '<span class="model-guide-name">向量模型 · 已安装</span>' +
        '<span class="model-guide-note">' + esc((vectorState.model ? vectorState.model + ' · ' : '') +
          '约 ' + bytesText(vectorState.bytes || 0) + '。') + '</span>' +
        '</span>' +
        '<span class="model-guide-state">已安装</span>' +
        '</label>'
    } else {
      rows += '<div class="model-guide-group">' +
        '<label class="model-guide-group-head">' +
        '<input type="checkbox" data-guide-kind="vector"' + (vectorOn ? ' checked' : '') + '> ' +
        '向量模型 · 必装（三选一）</label>' +
        '<span class="model-guide-group-hint">C-MTEB 是检索均分，越高越准；建库时长按本机 4.9 万条实测。</span>' +
        '</div>'
      for (var i = 0; i < choices.length; i += 1) {
        var rel = choices[i]
        var can = rel.downloadable === true
        var picked = vectorOn && chosen !== null && rel.id === chosen.id
        if (picked) total += typeof rel.installedBytes === 'number' ? rel.installedBytes : 0
        var rowState = rel.installed === true
          ? '已安装'
          : (can ? ((vectorTask && vectorTask.releaseId === rel.id ? modelTaskText(vectorTask) : '') || '未安装') : '暂无下载地址')
        rows += '<label class="model-guide-row model-guide-choice' + (picked ? '' : ' off') + '">' +
          '<input type="radio" name="guide-vector" data-guide-release="' + esc(rel.id) + '"' +
          (picked ? ' checked' : '') + (vectorOn && can ? '' : ' disabled') + '>' +
          '<span class="model-guide-text">' +
          '<span class="model-guide-name">' + esc(rel.label || rel.id) + (rel.recommended === true ? ' · 推荐' : '') + '</span>' +
          '<span class="model-guide-note">' + esc(vectorChoiceText(rel)) + '</span>' +
          '</span>' +
          '<span class="model-guide-state">' + esc(rowState) + '</span>' +
          '</label>'
      }
      if (vectorOn && vectorTask && chosen !== null && (vectorTask.releaseId === undefined || vectorTask.releaseId === chosen.id)) {
        rows += modelTaskBar(vectorTask)
      }
    }

    var factRel = catalog.fact || {}
    var factState = installed.fact || {}
    var factTask = modelTaskOf('fact', assets)
    var factHas = factState.state === 'ready' || factState.state === 'idle'
    var factCan = modelCanDownload('fact', assets)
    var factPicked = factHas ? true : (kinds.fact === true && factCan)
    var factNote = '事实复核要用；约 ' + bytesText(factRel.installedBytes || 0) + '。可选，不装不影响聊天。'
    if (factOn && !factHas) {
      factNote = '本地复核已开启，缺这个模型复核跑不起来；约 ' + bytesText(factRel.installedBytes || 0) + '。'
    }
    if (!factHas && !factCan) factNote += ' 这个模型还没有下载地址，只能手动上传 zip。'
    var factStateText = factHas ? '已安装' : (!factCan ? '暂无下载地址' : (modelTaskText(factTask) || '未安装'))
    if (!factHas && factTask && factTask.state === 'ready') factStateText = '已安装'
    if (factPicked && !factHas) total += typeof factRel.installedBytes === 'number' ? factRel.installedBytes : 0
    rows += '<label class="model-guide-row' + (factPicked ? '' : ' off') + '">' +
      '<input type="checkbox" data-guide-kind="fact"' + (factHas ? ' checked disabled' : (!factCan ? ' disabled' : (factPicked ? ' checked' : ''))) + '>' +
      '<span class="model-guide-text">' +
      '<span class="model-guide-name">事实模型 · 可选</span>' +
      '<span class="model-guide-note">' + esc(factNote) + '</span>' +
      '</span>' +
      '<span class="model-guide-state">' + esc(factStateText) + '</span>' +
      '</label>' +
      (factHas ? '' : modelTaskBar(factTask))

    
    var configured = true
    var missing = 0
    if (!vectorHas && vectorOn) {
      missing += 1
      if (chosen === null || chosen.downloadable !== true) configured = false
    }
    if (!factHas && kinds.fact === true) {
      missing += 1
      if (!factCan) configured = false
    }
    if (missing === 0) configured = false
    var head = '<p>插件不把模型打进安装包，省掉每次升级重下几百 MB。模型装在插件目录外 <span class="mono">' +
      esc(assets.root || '~/.dsh/persona-models/vector/model') + '</span>，升级/重装插件不会碰；下载或上传一次即可长期使用。</p>' +
      '<p class="field-hint"><strong>推荐 1792 维</strong>：召回最高；换模型会重建向量索引，建库很慢，建议一次选定。</p>' +
      '<p class="field-hint">国内模型手动下载链接：<a class="about-update-link" href="' + esc(DOMESTIC_MODEL_URL) +
      '" target="_blank" rel="noreferrer">蓝奏云模型包</a>。点击需要下载的相关模型，即可得到下载链接，无需登录；下载后回到这里上传 zip。</p>' +
      '<p class="field-hint">关于页也有下载链接，也可到「关于」页复制。</p>'
    if (!configured) {
      head += '<p class="field-hint">选中的模型里还有没接上下载地址的：那个请到「检索」「事实复核」手动上传 zip，或等发布版填好。</p>'
    }
    var foot = '<p class="field-hint">已选约 ' + bytesText(total) + (configured
      ? '；下载走本机服务端，关掉面板也会继续，装好后自动生效。'
      : '；没接地址的模型要手动上传 zip。') + '</p>'
    return head + '<div class="model-guide-list">' + rows + '</div>' + foot
  }

  var SLOT_DEFS = [
    { key: 'identity', label: '角色', mode: 'single' },
    { key: 'relation', label: '关系', mode: 'single' },
    { key: 'personality', label: '第一反应', mode: 'single' },
    { key: 'traits', label: '特点', mode: 'multi' },
    { key: 'voice', label: '说话', mode: 'single' },
    { key: 'quirks', label: '口头禅', mode: 'multi' },
    { key: 'typing', label: '打字', mode: 'single' },
    { key: 'value', label: '底线', mode: 'single' },
    { key: 'blind', label: '雷点', mode: 'single' },
  ]

  var SLOT_GROUPS = [
    { label: '关系', hint: '' + selfRef() + '是谁、你们多近、她怎么要', keys: ['identity', 'relation'] },
    { label: '性格', hint: '第一反应、八项特点', keys: ['personality', 'traits'] },
    { label: '表达', hint: '语体、腔调、口头禅、打字', keys: ['voice', 'quirks', 'typing'] },
    { label: '判断', hint: '两难先保谁、容易翻的车', keys: ['value', 'blind'] },
  ]

  var SLOT_BY_KEY = {}
  SLOT_DEFS.forEach(function (def) { SLOT_BY_KEY[def.key] = def })

  var MULTI_LIMIT = 5
  var TYPING_KEYS = ['emoji', 'particle', 'punct', 'message', 'action']

  function multiLimit(axis) {
    return axis === 'quirks' ? MULTI_LIMIT : 0
  }

  function selectedOf(selections, key, multi) {
    var value = selections ? selections[key] : null
    if (multi) return Array.isArray(value) ? value : []
    return typeof value === 'string' ? value : ''
  }

  function typingOf(selections) {
    return (selections && selections.typing) || {}
  }

  function typingCount(selections) {
    var typing = typingOf(selections)
    return TYPING_KEYS.filter(function (key) {
      var value = typing[key]
      if (key === 'particle') return Array.isArray(value) ? value.length > 0 : typeof value === 'string' && value !== ''
      return typeof value === 'string' && value !== ''
    }).length
  }

  
  function typingChosen(typing, entry) {
    if (entry.family !== 'particle') return typing[entry.family] === entry.id
    var value = typing.particle
    if (Array.isArray(value)) return value.indexOf(entry.id) >= 0
    return value === entry.id
  }

  
  
  function axisRows(catalog, axis) {
    if (!catalog) return []
    if (axis === 'value') return catalog.values || []
    return catalog[axis] || []
  }

  function groupOf(axis, entry) {
    if (axis === 'identity') return entry.group || entry.authority || ''
    if (axis === 'personality') return entry.group || ''
    if (axis === 'traits') return entry.family || ''
    if (axis === 'quirks') return entry.category || ''
    return ''
  }

  function groupMeta(catalog, axis, key) {
    if (axis === 'identity') {
      var identityGroups = (catalog && catalog.identityGroups) || []
      for (var identityIndex = 0; identityIndex < identityGroups.length; identityIndex += 1) {
        if (identityGroups[identityIndex].id === key) return identityGroups[identityIndex]
      }
    }
    if (axis === 'personality') {
      var personalityGroups = (catalog && catalog.personalityGroups) || []
      for (var index = 0; index < personalityGroups.length; index += 1) {
        if (personalityGroups[index].id === key) return personalityGroups[index]
      }
    }
    if (axis === 'traits') {
      var traitAxes = (catalog && catalog.traitAxes) || []
      for (var axisIndex = 0; axisIndex < traitAxes.length; axisIndex += 1) {
        if (traitAxes[axisIndex].id === key) return traitAxes[axisIndex]
      }
    }
    return { label: key, hint: '' }
  }

  function orderedGroups(catalog, axis, rows) {
    var order = []
    if (axis === 'personality' && catalog && catalog.personalityGroups) {
      order = catalog.personalityGroups.map(function (group) { return group.id })
    } else if (axis === 'traits' && catalog && catalog.traitAxes) {
      order = catalog.traitAxes.map(function (axisEntry) { return axisEntry.id })
    } else {
      rows.forEach(function (entry) {
        var key = groupOf(axis, entry)
        if (key !== '' && order.indexOf(key) < 0) order.push(key)
      })
    }
    var ungrouped = rows.some(function (entry) { return groupOf(axis, entry) === '' })
    if (ungrouped) order.push('')
    return order.filter(function (key) {
      return rows.some(function (entry) { return groupOf(axis, entry) === key })
    })
  }

  function optionHint(axis, entry) {
    if (axis === 'identity') return (entry.samples && entry.samples[0]) || entry.summary || ''
    if (axis === 'personality') return (entry.preset && entry.preset.summary) || (entry.samples && entry.samples[0]) || entry.motive || ''
    if (axis === 'traits') return entry.behavior || ''
    if (axis === 'voice') return (entry.samples && entry.samples[0]) || entry.register || ''
    if (axis === 'accent') return (entry.samples && entry.samples[0]) || entry.sound || ''
    if (axis === 'stance') return (entry.actions && entry.actions[0]) || entry.summary || ''
    if (axis === 'quirks') return (entry.examples && entry.examples[0]) || entry.usage || ''
    if (axis === 'blind') return entry.symptom || ''
    if (axis === 'value') return entry.must || ''
    if (axis === 'typing') return entry.example || entry.usage || ''
    return entry.summary || entry.behavior || entry.usage || ''
  }

  function optionHtml(axis, entry, on, blocked, blockedTitle) {
    var hint = optionHint(axis, entry)
    return '<button class="pf-opt' + (on ? ' on' : '') + (blocked ? ' off' : '') + '" type="button" role="option"' +
      ' aria-selected="' + (on ? 'true' : 'false') + '"' + (blocked ? ' aria-disabled="true" disabled title="' + esc(blockedTitle) + '"' : '') +
      ' data-settings-action="pick" data-axis="' + axis + '" data-value="' + esc(entry.id) + '">' +
      '<span class="pf-mark" aria-hidden="true">' + (on ? '✓' : '') + '</span>' +
      '<span class="pf-opt-label">' + esc(entry.label || entry.id) + '</span>' +
      (hint ? '<span class="pf-opt-hint">' + esc(hint) + '</span>' : '') +
      '</button>'
  }

  function labelOfEntry(rows, id) {
    for (var index = 0; index < rows.length; index += 1) {
      if (rows[index].id === id) return rows[index].label || id
    }
    return id
  }

  function pairHtml(profile, catalog, ui, first, second) {
    var selections = profile.selections || {}
    var open = ui && (ui.profilePicker === first.key || ui.profilePicker === second.key)
    var chosenFirst = selectedOf(selections, first.key, false)
    var chosenSecond = selectedOf(selections, second.key, false)
    var rowsFirst = axisRows(catalog, first.key)
    var rowsSecond = axisRows(catalog, second.key)
    var chips = []
    if (chosenFirst) chips.push(labelOfEntry(rowsFirst, chosenFirst))
    if (chosenSecond) chips.push(labelOfEntry(rowsSecond, chosenSecond))
    var chosenHtml = chips.length > 0
      ? chips.map(function (label) { return '<span class="pf-chip">' + esc(label) + '</span>' }).join('')
      : '<span class="pf-empty">未选</span>'
    var html = '<div class="pf' + (open ? ' open' : '') + '">' +
      '<button class="pf-head" type="button" data-settings-action="pick-open" data-axis="' + first.key + '"' +
      ' aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<span class="pf-name">' + esc(first.label) + '</span>' +
      '<span class="pf-chosen">' + chosenHtml + '</span>' +
      '<span class="pf-caret" aria-hidden="true">▾</span>' +
      '</button>'
    if (open) {
      html += '<div class="pf-pop">' +
        '<div class="pf-pop-head"><span>' + esc(first.label) + ' / ' + esc(second.label) + ' 各选一个</span>' +
        '<button class="pf-clear" type="button" data-settings-action="clear-axis" data-axis="' + first.key + '">清空</button></div>'
      if (rowsFirst.length === 0 && rowsSecond.length === 0) {
        html += '<p class="pf-loading">目录读取中…</p>'
      } else {
        html += '<div class="pf-opts">' +
          '<div class="pf-opts-title">' + esc(first.label) + '</div>' +
          rowsFirst.map(function (entry) { return optionHtml(first.key, entry, chosenFirst === entry.id, false, '') }).join('') +
          '<div class="pf-opts-title">' + esc(second.label) + '</div>' +
          rowsSecond.map(function (entry) { return optionHtml(second.key, entry, chosenSecond === entry.id, false, '') }).join('') +
          '</div>'
      }
      html += '<div class="pf-pop-foot"><button class="pf-done" type="button" data-settings-action="pick-close">选好了</button>' +
        '<span class="pf-count">已选 ' + ((chosenFirst ? 1 : 0) + (chosenSecond ? 1 : 0)) + '/2</span></div></div>'
    }
    html += '</div>'
    return html
  }

  function fieldHtml(profile, catalog, axis, label, mode, ui) {
    var selections = profile.selections || {}
    var multi = mode === 'multi'
    var chosen = selectedOf(selections, axis, multi)
    var rows = axisRows(catalog, axis)
    var open = (ui && ui.profilePicker) === axis
    var limit = multi ? multiLimit(axis) : 0
    var picked = rows.filter(function (entry) {
      return multi ? chosen.indexOf(entry.id) >= 0 : chosen === entry.id
    })
    var full = limit > 0 && picked.length >= limit
    var chosenFamilies = {}
    if (axis === 'traits') {
      rows.forEach(function (entry) {
        if (chosen.indexOf(entry.id) >= 0) chosenFamilies[entry.family] = true
      })
    }
    var chips = picked.length > 0
      ? picked.map(function (entry) {
        return '<span class="pf-chip">' + esc(entry.label || entry.id) + '</span>'
      }).join('')
      : '<span class="pf-empty">未选</span>'
    var popHead = axis === 'traits' ? '八根轴各选一档'
      : axis === 'personality' ? '第一反应单选；有些项会一起填说话 / 腔调 / 打字'
      : multi ? (limit > 0 ? '可多选 · 最多 ' + limit + ' 条' : '可多选') : '选一个'
    var footCount = axis === 'traits' ? '已选 ' + picked.length + '/8 根轴'
      : multi ? '已选 ' + picked.length + (limit > 0 ? '/' + limit : '') + ' 条' : (picked.length > 0 ? '已选 ' + esc(picked[0].label) : '还没选')
    var html = '<div class="pf' + (open ? ' open' : '') + '">' +
      '<button class="pf-head" type="button" data-settings-action="pick-open" data-axis="' + axis + '"' +
      ' aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<span class="pf-name">' + esc(label) + '</span>' +
      '<span class="pf-chosen">' + chips + '</span>' +
      '<span class="pf-caret" aria-hidden="true">▾</span>' +
      '</button>'
    if (open) {
      html += '<div class="pf-pop">' +
        '<div class="pf-pop-head"><span>' + popHead + '</span>' +
        '<button class="pf-clear" type="button" data-settings-action="clear-axis" data-axis="' + axis + '">清空</button></div>'
      if (rows.length === 0) {
        html += '<p class="pf-loading">目录读取中…</p>'
      } else {
        html += '<div class="pf-opts">'
        orderedGroups(catalog, axis, rows).forEach(function (groupKey) {
          var meta = groupMeta(catalog, axis, groupKey)
          if (groupKey !== '') {
            html += '<div class="pf-opts-title">' + esc(meta.label) + (meta.hint ? '<span>' + esc(meta.hint) + '</span>' : '') + '</div>'
          }
          rows.forEach(function (entry) {
            if (groupOf(axis, entry) !== groupKey) return
            var on = multi ? chosen.indexOf(entry.id) >= 0 : chosen === entry.id
            var blocked = false
            var blockedTitle = ''
            if (axis === 'traits' && !on && chosenFamilies[entry.family]) {
              blocked = true
              blockedTitle = '这根轴已经选了一档，先取消原来的'
            }
            if (full && !on && !blocked) {
              blocked = true
              blockedTitle = '已满 ' + limit + ' 条，先取消一个'
            }
            html += optionHtml(axis, entry, on, blocked, blockedTitle)
          })
        })
        html += '</div>'
      }
      html += '<div class="pf-pop-foot">' +
        (multi ? '<button class="pf-done" type="button" data-settings-action="pick-close">选好了</button>' : '<span></span>') +
        '<span class="pf-count">' + footCount + '</span>' +
        '</div></div>'
    }
    html += '</div>'
    return html
  }

  function typingHtml(profile, catalog, ui) {
    var selections = profile.selections || {}
    var typing = typingOf(selections)
    var rows = (catalog && catalog.typing) || []
    var groups = (catalog && catalog.typingGroups) || []
    var open = (ui && ui.profilePicker) === 'typing'
    var chosen = rows.filter(function (entry) { return typingChosen(typing, entry) })
    var chips = chosen.length > 0
      ? chosen.map(function (entry) { return '<span class="pf-chip">' + esc(entry.label) + '</span>' }).join('')
      : '<span class="pf-empty">未选</span>'
    var preview = chosen.length === 0 ? '' : chosen.map(function (entry) { return entry.example || entry.usage }).join(' / ')
    var html = '<div class="pf' + (open ? ' open' : '') + '">' +
      '<button class="pf-head" type="button" data-settings-action="pick-open" data-axis="typing"' +
      ' aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<span class="pf-name">打字</span>' +
      '<span class="pf-chosen">' + chips + '</span>' +
      '<span class="pf-caret" aria-hidden="true">▾</span>' +
      '</button>'
    if (open) {
      html += '<div class="pf-pop pf-typing-pop">' +
        '<div class="pf-pop-head"><span>语气词可多选，其余各选一档</span>' +
        '<button class="pf-clear" type="button" data-settings-action="clear-axis" data-axis="typing">清空</button></div>'
      if (rows.length === 0) {
        html += '<p class="pf-loading">目录读取中…</p>'
      } else {
        html += '<div class="pf-typing">'
        groups.forEach(function (group) {
          html += '<div class="pf-typing-row"><span class="pf-typing-name">' + esc(group.label) + '</span>' +
            '<div class="pf-typing-opts">'
          rows.forEach(function (entry) {
            if (entry.family !== group.id) return
            var on = typingChosen(typing, entry)
            html += '<button class="pf-typing-opt' + (on ? ' on' : '') + '" type="button"' +
              ' role="option" aria-selected="' + (on ? 'true' : 'false') + '"' +
              ' data-settings-action="pick-typing" data-key="' + esc(entry.family) + '" data-value="' + esc(entry.id) + '">' +
              esc(entry.label) + '</button>'
          })
          html += '</div></div>'
        })
        html += '</div>'
      }
      html += '<div class="pf-preview"><span class="pf-preview-label">' + selfRef() + '会这样发</span>' +
        '<span class="pf-preview-text">' + esc(preview || '选一项，这里会实时拼出样例。') + '</span></div>' +
        '<div class="pf-pop-foot"><button class="pf-done" type="button" data-settings-action="pick-close">选好了</button>' +
        '<span class="pf-count">已选 ' + chosen.length + ' 项</span></div></div>'
    }
    html += '</div>'
    return html
  }

  
  function quirkNotesHtml(profile, catalog) {
    var chosen = selectedOf(profile.selections || {}, 'quirks', true)
    var picked = axisRows(catalog, 'quirks').filter(function (entry) { return chosen.indexOf(entry.id) >= 0 })
    var head = '<div class="pf-notes-title">口头禅的例句</div>'
    if (picked.length === 0) {
      return '<div class="pf-notes empty">' + head +
        '<p class="pf-notes-empty">还没选口头禅。选了以后，' + selfRef() + '平时会怎么说，就列在这里。</p></div>'
    }
    return '<div class="pf-notes">' + head +
      picked.map(function (entry) {
        return '<details class="pf-note"><summary>' + esc(entry.label) + ' · ' + esc(entry.usage || '') + '</summary>' +
          (entry.overuseGuard ? '<p class="pf-note-guard">' + esc(entry.overuseGuard) + '</p>' : '') +
          '<ul>' + (entry.examples || []).map(function (example) {
            return '<li>' + esc(example) + '</li>'
          }).join('') + '</ul></details>'
      }).join('') +
      '</div>'
  }

  
  function replyCardHtml(reply, ui) {
    var data = reply || { mode: 'always', ownerMood: false, maxConsecutiveIgnores: 2 }
    var open = (ui && ui.profilePicker) === 'reply'
    var mood = data.mode === 'mood'
    var html = '<div class="pf' + (open ? ' open' : '') + '">' +
      '<button class="pf-head" type="button" data-settings-action="pick-open" data-axis="reply"' +
      ' aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<span class="pf-name">回消息</span>' +
      '<span class="pf-chosen"><span class="pf-chip">' + (mood ? '看心情' : '必回') + '</span></span>' +
      '<span class="pf-caret" aria-hidden="true">▾</span>' +
      '</button>'
    if (open) {
      html += '<div class="pf-pop pf-reply-pop">' +
        '<div class="pf-pop-head"><span>看见消息时</span></div>' +
        '<div class="pf-opts">' +
        '<button class="pf-opt' + (mood ? '' : ' on') + '" type="button" role="option" aria-selected="' + (mood ? 'false' : 'true') + '"' +
        ' data-settings-action="reply-mode" data-value="always">' +
        '<span class="pf-mark" aria-hidden="true">' + (mood ? '' : '✓') + '</span>' +
        '<span class="pf-opt-label">必回</span><span class="pf-opt-hint">每条都回；默认</span></button>' +
        '<button class="pf-opt' + (mood ? ' on' : '') + '" type="button" role="option" aria-selected="' + (mood ? 'true' : 'false') + '"' +
        ' data-settings-action="reply-mode" data-value="mood">' +
        '<span class="pf-mark" aria-hidden="true">' + (mood ? '✓' : '') + '</span>' +
        '<span class="pf-opt-label">看心情</span><span class="pf-opt-hint">低优先级消息可能先不回；问句、急事、点名照回</span></button>' +
        '</div>' +
        (mood ? '<div class="pf-reply-extra">' +
          '<div class="pf-field"><span class="form-label">主人也看心情</span><div class="mode-row">' +
          '<button class="quick-btn' + (data.ownerMood ? ' on' : '') + '" type="button" data-settings-action="reply-owner" aria-pressed="' + (data.ownerMood ? 'true' : 'false') + '">' +
          (data.ownerMood ? '开' : '关') + '</button></div>' +
          '<p class="field-hint">默认关：升级后不会突然忽略主人。</p></div>' +
          '<div class="pf-field"><span class="form-label">连续几次没回后强制回</span><div class="mode-row">' +
          [1, 2, 3].map(function (count) {
            return '<button class="quick-btn' + (data.maxConsecutiveIgnores === count ? ' on' : '') + '" type="button"' +
              ' data-settings-action="reply-max" data-value="' + count + '">' + count + ' 条</button>'
          }).join('') + '</div></div>' +
          '</div>' : '') +
        '<div class="pf-pop-foot"><button class="pf-done" type="button" data-settings-action="pick-close">选好了</button>' +
        '<span class="pf-count">' + (mood ? '硬例外始终回' : '默认不会漏消息') + '</span></div></div>'
    }
    html += '</div>'
    return html
  }

  function profileHtml(profile, catalog, version, ui, notices, drift, persona, reply) {
    if (!profile) return '<h3>' + selfRef() + '的档案</h3><p>档案读取中…</p>'
    var selections = profile.selections || {}
    var picked = 0
    SLOT_DEFS.forEach(function (def) {
      if (def.key === 'typing') {
        if (typingCount(selections) > 0) picked += 1
      } else if (def.key === 'relation') {
        if (selectedOf(selections, 'relation', false) !== '' || selectedOf(selections, 'stance', false) !== '') picked += 1
      } else if (def.key === 'voice') {
        if (selectedOf(selections, 'voice', false) !== '' || selectedOf(selections, 'accent', false) !== '') picked += 1
      } else if (def.mode === 'multi') {
        if (selectedOf(selections, def.key, true).length > 0) picked += 1
      } else if (selectedOf(selections, def.key, false) !== '') {
        picked += 1
      }
    })
    var html = '<h3>' + selfRef() + '的档案</h3>' +
      '<div class="stat-line">' +
      tag('v' + (version === null || version === undefined ? '—' : version)) +
      tag(profile.name || '未命名') +
      tag((GENDER_LABEL[profile.gender] || '无') + ' · ' + (profile.age === null || profile.age === undefined ? '年龄未设定' : profile.age + ' 岁')) +
      tag(picked === 0 ? '什么都没选' : picked + '/9 项') +
      '</div>' +
      '<p>没有现成模板，也没有默认搭配：下面九样按四层排——关系（角色、关系、要法）、性格（第一反应、特点）、表达（说话、腔调、口头禅、打字）、判断（底线、雷点）。每张卡里可以只选一行，也可以两行都选；一样不选也可以，那' + selfRef() + '就只留名字和宪法底线。</p>' +
      '<div class="pf-split pf-body">' +
      '<div class="pf-col">' +
      '<div class="pf-basics">' +
      '<div class="pf-field"><label class="form-label" for="profileName">名字</label>' +
      '<input class="form-input" id="profileName" type="text" data-settings-input="profile-name" value="' + esc(profile.name || '') + '" placeholder="必填"></div>' +
      '<div class="pf-field"><span class="form-label">性别</span><div class="mode-row">' +
      [['male', '男'], ['female', '女'], ['none', '无']].map(function (pair) {
        return '<button class="quick-btn' + (profile.gender === pair[0] ? ' on' : '') + '" type="button"' +
          ' data-settings-action="gender" data-value="' + pair[0] + '">' + pair[1] + '</button>'
      }).join('') + '</div></div>' +
      '<div class="pf-field"><label class="form-label" for="profileAge">年龄</label>' +
      '<input class="form-input narrow" id="profileAge" type="number" data-settings-input="profile-age" value="' +
      (profile.age === null || profile.age === undefined ? '' : profile.age) + '" placeholder="可空"></div>' +
      '</div>' +
      '<div class="pf-grid">' +
      SLOT_GROUPS.map(function (group) {
        return '<div class="pf-group"><div class="pf-group-head"><span class="pf-group-title">' + esc(group.label) + '</span>' +
          '<span class="pf-group-hint">' + esc(group.hint) + '</span></div>' +
          group.keys.map(function (key) {
            var def = SLOT_BY_KEY[key]
            if (key === 'typing') return typingHtml(profile, catalog, ui)
            if (key === 'relation') {
              return pairHtml(profile, catalog, ui, { key: 'relation', label: '关系' }, { key: 'stance', label: '要法' })
            }
            if (key === 'voice') {
              return pairHtml(profile, catalog, ui, { key: 'voice', label: '说话' }, { key: 'accent', label: '腔调' })
            }
            return fieldHtml(profile, catalog, def.key, def.label, def.mode, ui)
          }).join('') + '</div>'
      }).join('') +
      '</div>' +
      '</div>' +
      '<aside class="pf-col pf-rail">' +
      quirkNotesHtml(profile, catalog) +
      '<div class="pf-constraints">' +
      ['must', 'forbid'].map(function (key) {
        return '<div class="pf-field"><label class="form-label" for="profile-' + key + '">' + (key === 'must' ? '硬要求' : '禁止') + '</label>' +
          '<textarea class="form-textarea" id="profile-' + key + '" rows="3" data-settings-input="profile-' + key + '">' +
          esc(profile[key] || '') + '</textarea></div>'
      }).join('') +
      '</div>' +
      '<div class="pf-rail-block">' + driftSettingsHtml(drift, notices) + '</div>' +
      '<div class="pf-rail-block">' + dispositionHtml(persona) + '</div>' +
      '<div class="pf-rail-block">' + replyCardHtml(reply, ui) + '</div>' +
      '</aside>' +
      '</div>' +
      '<p style="margin-top:12px">人物卡：只在这条主人线上建，亲密度最高、只升不降；对 QQ / 微信这些单线里的人做另一张，不会高过主人。贴吧 / 论坛 / 场景这类公开线不建卡，也不读主人的私事。</p>' +
      '<div class="form-actions">' +
      '<button class="quick-btn on" type="button" data-settings-action="save-profile">保存档案</button>' +
      '<input class="form-input" style="max-width:280px" type="text" data-settings-input="profile-note"' +
      ' placeholder="为什么改（可选，会记进时间线）" value="' + esc(ui.profileNote || '') + '">' +
      '<span id="profileDirtyTag">' + (ui.profileDirty ? tag('有未保存改动') : tag('已同步', true)) + '</span>' +
      '</div>' + noticeBlock(notices, 'persona-profile')
    return html
  }

  function dispositionHtml(persona) {
    var data = persona && persona.disposition
    var head = '<div class="pf-notes-title">此刻倾向</div>'
    if (!data) return head + '<p class="pf-notes-empty">还没有自评记录（聊几轮，整理时会打分）。</p>'
    var keys = [['initiative', '主动'], ['warmth', '温暖'], ['curiosity', '好奇']]
    var rows = keys.map(function (pair) {
      return '<tr><th>' + pair[1] + '</th><td>' + esc(bandLabel(data[pair[0]])) + '</td><td>' + num(data[pair[0]]).toFixed(2) + '</td></tr>'
    })
    return head + '<div class="field-hint">由交流形成，不能手调。</div>' +
      '<table class="kv pf-kv">' + rows.join('') + '</table>' +
      (data.why ? '<p class="pf-notes-empty">最近一次：' + esc(data.why) + '</p>' : '')
  }

  function timelineHtml(persona, uiArg, noticesArg) {
    var ui = uiArg || {}
    var notices = noticesArg || {}
    var current = (persona && typeof persona.version === 'number') ? persona.version : -1
    var armed = (ui.personaRollbackVersion === undefined || ui.personaRollbackVersion === null) ? -1 : ui.personaRollbackVersion
    var history = (persona && persona.history) || []
    var items = history.map(function (entry) {
      var isCurrent = entry.version === current
      var ctrl
      if (isCurrent) {
        ctrl = tag('当前', true)
      } else if (armed === entry.version) {
        ctrl = '<button class="quick-btn on" type="button" data-settings-action="persona-rollback-confirm" data-value="' + entry.version + '">确认回档</button>' +
          '<button class="quick-btn" type="button" data-settings-action="persona-rollback-cancel">取消</button>'
      } else {
        ctrl = '<button class="quick-btn" type="button" data-settings-action="persona-rollback" data-value="' + entry.version + '"' + (current < 0 ? ' disabled' : '') + '>回档</button>'
      }
      return {
        at: entry.at || '',
        html: '<tr><td class="cell-now">' + dayTimeHtml(entry.at) + '</td>' +
          '<td class="cell-now"><div>' + esc('设定 v' + entry.version) + '</div>' + (isCurrent ? '<div class="field-hint">当前</div>' : '') + '</td>' +
          '<td>' + esc(reasonLabel(entry.reason)) + '</td>' +
          '<td><div class="cell-clamp-2" title="' + esc(entry.note || '—') + '">' + esc(entry.note || '—') + '</div></td>' +
          '<td class="cell-now"><div class="btn-row">' + ctrl + '</div></td></tr>',
      }
    })
    items.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0 })
    
    var PAGE = 10
    var pages = Math.max(1, Math.ceil(items.length / PAGE))
    var page = Math.min(Math.max(0, Math.floor(num(ui.timelinePage))), pages - 1)
    var rowsHtml = items.slice(page * PAGE, page * PAGE + PAGE).map(function (it) { return it.html }).join('')
    var pager = pagerHtml('timeline-page', page, pages, items.length, '条')
    return '<h3>人格变化时间线</h3><p>设定是人改的、能整版回档（档案 + 五栏 + 行为开关一起回退）；' + selfRef() + '自己长出来的性格走另一条线，见右边。</p>' +
      noticeBlock(notices, 'persona-timeline') +
      (items.length === 0
        ? '<div class="list-row" style="cursor:default">还没有变化记录。</div>'
        : table(['时间', '来源', '变成了什么', '为什么', '操作'], [rowsHtml], '还没有变化记录。', { className: 'fit compact', widths: ['96px', '84px', '', '', '72px'] }) + pager)
  }

  
  function growthHtml(persona, uiArg, noticesArg) {
    var ui = uiArg || {}
    var notices = noticesArg || {}
    var list = (persona && persona.growth) || []
    var rows = list.map(function (entry) {
      var armed = ui.growthRemoveText === entry.text
      var ctrl = armed
        ? '<button class="quick-btn on" type="button" data-settings-action="growth-remove-confirm" data-value="' + esc(entry.text) + '">确认去除</button>' +
          '<button class="quick-btn" type="button" data-settings-action="growth-remove-cancel">取消</button>'
        : '<button class="quick-btn" type="button" data-settings-action="growth-remove" data-value="' + esc(entry.text) + '">去除</button>'
      var gtext = String(entry.text)
      var gwhy = entry.why ? String(entry.why) : '—'
      return '<tr><td><div class="cell-clamp-2" title="' + esc(gtext) + '">' + esc(gtext) + '</div></td>' +
        '<td><div class="cell-clamp-2" title="' + esc(gwhy) + '">' + esc(gwhy) + '</div></td>' +
        '<td class="cell-now">' + (entry.appliedAt ? esc(fmtDateTime(entry.appliedAt)) : '—') + '</td>' +
        '<td class="cell-now"><div class="btn-row">' + ctrl + '</div></td></tr>'
    })
    var PAGE = 10
    var pages = Math.max(1, Math.ceil(rows.length / PAGE))
    var page = Math.min(Math.max(0, Math.floor(num(ui.growthPage))), pages - 1)
    var pager = pagerHtml('growth-page', page, pages, rows.length, '条')
    return '<h3>' + selfRef() + '自己长出来的性格</h3><p>长期态：只有你点过「保留」的才会出现在这里。可去除某一条，或整体回档到人格成长快照（改动会自动留影）。</p>' +
      noticeBlock(notices, 'persona-growth') +
      (rows.length === 0
        ? '<div class="list-row" style="cursor:default">还没有长期化的性格。</div>'
        : table(['设定', '依据', '落地', '操作'], rows.slice(page * PAGE, page * PAGE + PAGE), '还没有长期化的性格。', { className: 'fit compact', widths: ['', '', '104px', '72px'] }) + pager)
  }

  
  function observationHtml(persona, uiArg, noticesArg) {
    var ui = uiArg || {}
    var notices = noticesArg || {}
    var obs = (persona && persona.observations) || []
    var rows = obs.map(function (entry) {
      var armed = ui.observationRejectText === entry.text
      var ctrl = armed
        ? '<button class="quick-btn on" type="button" data-settings-action="observation-reject-confirm" data-value="' + esc(entry.text) + '">确认去除</button>' +
          '<button class="quick-btn" type="button" data-settings-action="observation-reject-cancel">取消</button>'
        : '<button class="quick-btn" type="button" data-settings-action="observation-keep" data-value="' + esc(entry.text) + '">保留</button>' +
          '<button class="quick-btn" type="button" data-settings-action="observation-reject" data-value="' + esc(entry.text) + '">去除</button>'
      var gtext = String(entry.text)
      var refs = Array.isArray(entry.refs) ? entry.refs.length : 0
      var gwhy = (entry.why ? String(entry.why) : '—') + (refs > 0 ? '（' + refs + ' 件事）' : '')
      return '<tr><td><div class="cell-clamp-2" title="' + esc(gtext) + '">' + esc(gtext) + '</div></td>' +
        '<td><div class="cell-clamp-2" title="' + esc(gwhy) + '">' + esc(gwhy) + '</div></td>' +
        '<td class="cell-now">' + (entry.firstAt ? esc(fmtDateTime(entry.firstAt)) : '—') + '</td>' +
        '<td class="cell-now"><div class="btn-row">' + ctrl + '</div></td></tr>'
    })
    var PAGE = 10
    var pages = Math.max(1, Math.ceil(rows.length / PAGE))
    var page = Math.min(Math.max(0, Math.floor(num(ui.observationPage))), pages - 1)
    var pager = pagerHtml('observation-page', page, pages, rows.length, '条')
    return '<h3>' + selfRef() + '刚长出来的（观察态）</h3><p>这些是' + selfRef() + '自己先觉得像的一面，还没定。你点「保留」才会变成长期性格；点「去除」' + selfRef() + '就当没长过，同一句不会再长回来。最多同时留 3 条。</p>' +
      noticeBlock(notices, 'persona-observation') +
      (rows.length === 0
        ? '<div class="list-row" style="cursor:default">暂无观察态。</div>'
        : table(['设定', '依据', '第一次', '操作'], rows.slice(page * PAGE, page * PAGE + PAGE), '暂无观察态。', { className: 'fit compact', widths: ['', '', '104px', '104px'] }) + pager)
  }

  
  function growthSnapHtml(persona, uiArg, noticesArg) {
    var ui = uiArg || {}
    var notices = noticesArg || {}
    var snaps = (persona && persona.growthSnapshots) || []
    var snapRows = snaps.map(function (s) {
      var removedOnly = s.scope === 'removed'
      var verb = removedOnly ? '恢复' : '回档'
      var armed = ui.growthRollbackVersion === s.version
      var ctrl = armed
        ? '<button class="quick-btn on" type="button" data-settings-action="growth-rollback-confirm" data-value="' + s.version + '">确认' + verb + '</button>' +
          '<button class="quick-btn" type="button" data-settings-action="growth-rollback-cancel">取消</button>'
        : '<button class="quick-btn" type="button" data-settings-action="growth-rollback" data-value="' + s.version + '">' + verb + '</button>'
      var entries = Array.isArray(s.entries) ? s.entries : []
      
      
      var head = removedOnly ? ('v' + s.version + ' 去除的设定与依据') : ('v' + s.version + ' 的设定与依据')
      var tip = entries.length === 0
        ? 'v' + s.version + '：空'
        : head + '\n\n' + entries.map(function (entry) {
          return '设定：' + entry.text + '\n依据：' + (entry.why || '—')
        }).join('\n\n')
      ctrl = ctrl.replace(/<button /g, '<button title="" ')
      var hint = removedOnly ? ('已去除 ' + entries.length + ' 条') : ('共 ' + entries.length + ' 条')
      return '<tr title="' + esc(tip) + '"><td class="cell-now">v' + s.version +
        '<div class="field-hint">' + hint + '</div></td><td class="cell-now">' + esc(fmtDateTime(s.at)) + '</td>' +
        '<td class="cell-now" title=""><div class="btn-row">' + ctrl + '</div></td></tr>'
    })
    var PAGE = 10
    var pages = Math.max(1, Math.ceil(snapRows.length / PAGE))
    var page = Math.min(Math.max(0, Math.floor(num(ui.growthSnapPage))), pages - 1)
    var pager = pagerHtml('growth-snap-page', page, pages, snapRows.length, '条')
    return '<h3>人格成长快照</h3>' +
      noticeBlock(notices, 'persona-growth-snap') +
      (snapRows.length === 0
        ? '<div class="list-row" style="cursor:default">暂无快照。</div>'
        : table(['版本', '时间', '操作'], snapRows.slice(page * PAGE, page * PAGE + PAGE), '暂无快照。', { className: 'fit compact', widths: ['64px', '116px', '92px'] }) + pager)
  }

  
  function driftSettingsHtml(drift, notices) {
    var data = drift || {}
    var on = data.enabled !== false
    return '<div class="pf-notes-title">人格成长</div>' +
      toggleInput('drift:enabled', '允许' + selfRef() + '继续长出新的一面', on, '关掉后不再长出新的一面；观察态与已经长出来的长期态都保留。') +
      tightField('最多长到', '长满后再想长，得先自己收回一条；1–12 条，默认 6 条', numberInput('drift:maxGrowth', '长期态上限', num(data.maxGrowth, 6), 1, 12, '条', 1)) +
      noticeBlock(notices, 'persona-drift')
  }

  
  function ticHtml(persona, uiArg, noticesArg) {
    var root = persona || {}
    var settings = root.tic || {}
    var list = root.tics || []
    var snaps = root.ticSnapshots || []
    var ui = uiArg || {}
    var notices = noticesArg || {}
    var on = settings.enabled !== false

    var sourceLabel = function (source) {
      if (!source || typeof source !== 'object') return '—'
      var kind = source.kind === 'search' ? '搜索' : source.kind === 'local' ? '本地' : source.kind === 'url' ? '网页' : source.kind === 'attachment' ? '附件' : source.kind === 'digest' ? '主题整理' : '一段话'
      return (source.name ? String(source.name) : '—') + ' · ' + kind
    }

    var rows = list.map(function (entry) {
      var armed = ui.ticRemoveText === entry.text
      var ctrl = armed
        ? '<button class="quick-btn on" type="button" data-settings-action="tic-remove-confirm" data-value="' + esc(entry.text) + '">确认去除</button>' +
          '<button class="quick-btn" type="button" data-settings-action="tic-remove-cancel">取消</button>'
        : '<button class="quick-btn" type="button" data-settings-action="tic-remove" data-value="' + esc(entry.text) + '">去除</button>'
      return '<tr><td><div class="cell-clamp-2" title="' + esc(entry.text) + '">' + esc(entry.text) + '</div></td>' +
        '<td><div class="cell-clamp-2" title="' + esc(entry.when || '—') + '">' + esc(entry.when || '—') + '</div></td>' +
        '<td><div class="cell-clamp-2" title="' + esc(sourceLabel(entry.source)) + '">' + esc(sourceLabel(entry.source)) + '</div></td>' +
        '<td class="cell-now">' + (entry.learnedAt ? esc(fmtDateTime(entry.learnedAt)) : '—') + '</td>' +
        '<td class="cell-now"><div class="btn-row">' + ctrl + '</div></td></tr>'
    })

    var snapRows = snaps.map(function (s) {
      var armed = ui.ticRollbackVersion === s.version
      var ctrl = armed
        ? '<button class="quick-btn on" type="button" data-settings-action="tic-rollback-confirm" data-value="' + s.version + '">确认回档</button>' +
          '<button class="quick-btn" type="button" data-settings-action="tic-rollback-cancel">取消</button>'
        : '<button class="quick-btn" type="button" data-settings-action="tic-rollback" data-value="' + s.version + '">回档</button>'
      var entries = Array.isArray(s.entries) ? s.entries : []
      var tip = entries.length === 0
        ? 'v' + s.version + '：空'
        : 'v' + s.version + ' 的口头禅\n\n' + entries.map(function (entry) {
          return '「' + entry.text + '」' + (entry.when ? '（' + entry.when + '）' : '')
        }).join('\n')
      ctrl = ctrl.replace(/<button /g, '<button title="" ')
      return '<tr title="' + esc(tip) + '"><td class="cell-now">v' + s.version +
        '<div class="field-hint">' + entries.length + ' 条</div></td><td class="cell-now">' + esc(fmtDateTime(s.at)) + '</td><td class="cell-now" title=""><div class="btn-row">' + ctrl + '</div></td></tr>'
    })

    var fileAccept = '.txt,.md,.markdown,.json,.jsonl,.csv,.tsv,.xml,.yml,.yaml,.log,.ini,.toml,.conf,.cfg,.js,.jsx,.ts,.tsx,.mjs,.cjs,.py,.rb,.go,.rs,.java,.c,.h,.cpp,.hpp,.css,.scss,.html,.htm,.sql,.sh,.bat,.ps1,.diff,.patch'

    return '<h3>口头禅学习</h3>' +
      '<p>只学别处看到的口癖：' + selfRef() + '自己在读材料时决定学不学，你也可以在这里给' + selfRef() + '一段话、一个关键词、一个文件或一个文件夹。学完直接生效，不满意就去除；改动会自动留快照，可回档。</p>' +
      toggleInput('tic:enabled', '允许' + selfRef() + '学新的口头禅', on, '关掉后不再学新的；已经学到的口头禅照常注入，去除与回档也照常可用。') +
      noticeBlock(notices, 'persona-tic') +
      '<div class="tic-learn">' +
      '<div class="field-hint">学一段话</div>' +
      '<textarea class="form-input" id="ticText" rows="3" placeholder="把要学的那段话贴进来；' + selfRef() + '想学的时候也会用这条路径。"></textarea>' +
      '<div class="field-hint tic-label">这是谁的口癖（可空；不写就认材料里最主要的说话人）</div>' +
      '<div class="tic-field-row">' +
      '<input class="form-input" id="ticVoice" placeholder="例如：书里的主角 / 某个作者 / 群里那个人">' +
      '<button class="quick-btn" type="button" data-settings-action="tic-learn-text">学这段</button>' +
      '</div>' +
      '<div class="field-hint tic-label">或按关键词搜</div>' +
      '<div class="tic-field-row">' +
      '<input class="form-input" id="ticSearch" placeholder="关键词，交给宿主搜索后认口癖">' +
      '<button class="quick-btn" type="button" data-settings-action="tic-learn-search">搜来学</button>' +
      '</div>' +
      '<div class="tic-picks">' +
      '<div class="tic-pick"><div class="field-hint">或从文件里学</div>' +
      '<button class="quick-btn" type="button" data-settings-action="tic-learn-file">选文件学</button>' +
      '<input class="sr-only" type="file" id="ticFile" accept="' + fileAccept + '">' +
      '</div>' +
      '<div class="tic-pick"><div class="field-hint">或从文件夹里挑</div>' +
      '<button class="quick-btn" type="button" data-settings-action="tic-learn-folder">选文件夹学</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<h3 style="margin-top:14px">我学到的口头禅</h3>' +
      '<p>这些会插在人格八项里【口头禅】之后、叫【我学到的口头禅】。最多注入 8 条、约 100 字；超出的留在库里，这轮不注入。</p>' +
      (rows.length === 0
        ? '<div class="list-row" style="cursor:default">还没有学到口头禅。</div>'
        : table(['口头禅', '什么时候用', '来源', '学到', '操作'], rows, '还没有学到口头禅。', { className: 'fit', widths: ['', '', '', '148px', '120px'] })) +
      '<div class="tic-snap">' +
      '<h3 style="margin-top:14px">口头禅快照</h3>' +
      (snapRows.length === 0
        ? '<div class="list-row" style="cursor:default">暂无快照。</div>'
        : table(['版本', '时间', '回档'], snapRows, '暂无快照。', { className: 'fit', widths: ['72px', '148px', '96px'] })) +
      '</div>'
  }

  function termEntryOf(rows, text) {
    var list = Array.isArray(rows) ? rows : []
    for (var i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].text === text) return list[i]
    }
    return null
  }

  
  function termRowHtml(text, index, entry, marks, side) {
    var hits = entry && typeof entry.hits === 'number' ? entry.hits : 0
    var last = entry && entry.lastAt ? shortDay(entry.lastAt) : ''
    return '<div class="term-row">' +
      '<div class="term-main"><span class="term-name">' + (index + 1) + '. ' + esc(text) + marks + '</span>' +
      '<span class="term-meta"><span class="term-hits">' + (hits > 0 ? (side === 'selfref' ? '提过 ' : '叫过 ') + num(hits) + ' 次' : '') + '</span>' +
      '<span class="term-last">' + (hits > 0 && last ? '最近 ' + esc(last) : '') + '</span></span></div>' +
      '<button class="quick-btn" type="button" data-settings-action="cancel-term"' +
      (side === 'self' || side === 'selfref' ? ' data-side="' + side + '"' : '') + ' data-value="' + esc(text) + '">取消</button></div>'
  }

  function ownerHtml(card, ui, notices) {
    var data = card || {}
    var topics = Array.isArray(data.topics) ? data.topics.slice(0, 4) : []
    
    
    
    var impressions = Array.isArray(data.impressions) ? data.impressions.filter(function (item) {
      return item && item.closed !== true && item.forgottenAt === undefined && item.kind !== 'pending'
    }).slice(0, 3) : []
    var derived = ''
    if (num(data.eventCount) > 0) {
      derived += '<p>一起经历过 ' + num(data.eventCount) + ' 个瞬间' +
        (data.firstSeen ? '，从 ' + esc(fmtDateTime(data.firstSeen)) + ' 起' : '') + '。</p>'
    }
    if (topics.length > 0) {
      derived += '<p>' + ownerRef() + '常提：' + esc(topics.map(function (item) { return item.term + ' ' + num(item.count) + ' 次' }).join(' · ')) + '</p>'
    }
    if (data.relation && typeof data.relation.stage === 'string' && data.relation.stage !== '陌生') {
      derived += '<p>你们的关系：' + esc(data.relation.stage) + '</p>'
    }
    if (impressions.length > 0) {
      derived += '<p>' + selfRef() + '对' + ownerRef() + '的判断：' + esc(impressions.map(function (item) { return item.text }).join('；')) + '</p>'
    }
    return '<h3>你是谁</h3><p>' + selfRef() + '只从设置认识你，聊天改不了。</p>' +
      '<div class="form-grid owner-grid">' +
      '<div class="form-row"><label class="form-label" for="ownerName">你的姓名</label>' +
      '<input class="form-input" id="ownerName" type="text" data-settings-input="owner-name" value="' + esc(data.name || '') + '"></div>' +
      '<div class="form-row"><span class="form-label">你的性别</span><div class="mode-row">' +
      [['male', '男'], ['female', '女'], ['none', '无']].map(function (pair) {
        return '<button class="quick-btn' + ((data.gender || 'none') === pair[0] ? ' on' : '') + '" type="button"' +
          ' data-settings-action="owner-gender" data-value="' + pair[0] + '">' + pair[1] + '</button>'
      }).join('') + '</div></div>' +
      '<div class="form-row"><label class="form-label" for="ownerRole">你是' + selfRef() + '的谁</label>' +
      '<input class="form-input" id="ownerRole" type="text" data-settings-input="owner-role" value="' + esc(data.role || '') + '"></div>' +
      '</div>' +
      '<div class="form-actions">' +
      '<button class="quick-btn on" type="button" data-settings-action="save-owner">保存</button>' +
      '<span id="ownerDirtyTag">' + (ui.ownerDirty ? tag('有未保存改动') : tag('已同步', true)) + '</span>' +
      '</div>' + noticeBlock(notices, 'memory-owner') + derived
  }

  function ownerCallsHtml(card, calls, preferred) {
    var data = card || {}
    var list = Array.isArray(calls) ? calls : []
    var rows = Array.isArray(data.terms) ? data.terms : []
    var body = list.length === 0
      ? '<p class="field-hint term-empty">' + selfRef() + '还没记住特别的叫法。</p>'
      : '<div class="term-list" aria-label="' + selfRef() + '认得这些叫法">' + list.map(function (text, index) {
          
          var marks = (index === 0 ? tag('最常叫') : '') + (preferred === text ? tag('近期优先', true) : '')
          return termRowHtml(text, index, termEntryOf(rows, text), marks, '')
        }).join('') + '</div>'
    return '<h3>' + selfRef() + '认得这些叫法</h3>' +
      '<p class="field-hint">按叫过的次数排，常叫的在前；取消只是标记作废，不删历史。</p>' + body
  }

  function ownerSelfCallsHtml(card, selfCalls) {
    var data = card || {}
    var list = Array.isArray(selfCalls) ? selfCalls : []
    var rows = Array.isArray(data.selfTerms) ? data.selfTerms : []
    
    var body = list.length === 0
      ? '<p class="field-hint term-empty">你还没用特别的称呼叫' + selfRef() + '。</p>'
      : '<div class="term-list" aria-label="你怎么叫' + selfRef() + '">' + list.map(function (text, index) {
          return termRowHtml(text, index, termEntryOf(rows, text), '', 'self')
        }).join('') + '</div>'
    var selfRefRows = (Array.isArray(data.selfRefs) ? data.selfRefs : []).filter(function (item) {
      return item && item.supersededBy === undefined && item.text
    }).sort(function (a, b) {
      return String(b.lastAt || '').localeCompare(String(a.lastAt || '')) || num(b.hits) - num(a.hits)
    })
    var refBody = selfRefRows.length === 0
      ? '<p class="field-hint term-empty">她还没用特别的自称，默认用「我」。</p>'
      : '<div class="term-list" aria-label="她怎么自称">' + selfRefRows.map(function (item, index) {
          return termRowHtml(item.text, index, item, '', 'selfref')
        }).join('') + '</div>'
    return '<div class="term-group' + (list.length > 0 ? ' grow' : '') + '"><h3>你怎么叫' + selfRef() + '</h3>' +
      '<p class="field-hint">你开口时对' + selfRef() + '的称呼。这里不是「' + selfRef() + '怎么叫你」。</p>' + body + '</div>' +
      '<div class="term-group' + (selfRefRows.length > 0 ? ' grow' : '') + '"><h3>她怎么自称</h3>' +
      '<p class="field-hint">你明确让她称呼自己的词；每轮身份行带最新一条，取消后回到「我」。</p>' + refBody + '</div>'
  }

  
  var PERSON_KINDS = [
    ['fact', '事实'], ['pattern', '行为反应'], ['behavior', '行为方式'], ['habit', '习惯'], ['schedule', '作息'], ['preference', '偏好'], ['dislike', '不喜欢的事'], ['boundary', '雷区'], ['pending', '应下的事'],
  ]

  function personKindLabel(kind) {
    for (var i = 0; i < PERSON_KINDS.length; i += 1) {
      if (PERSON_KINDS[i][0] === kind) return PERSON_KINDS[i][1]
    }
    return '判断'
  }

  function personDisplayName(card) {
    var data = card || {}
    if (data.name) return data.name
    
    
    if (data.label) return data.label
    return data.owner ? '你' : '未命名'
  }

  
  function peopleHtml(cards) {
    var list = Array.isArray(cards) ? cards : []
    if (list.length === 0) {
      return '<h3>' + selfRef() + '认识的人</h3>' +
        '<p>还没有记录到的人。' + selfRef() + '只从聊天与设置里认识人——聊过、被整理过，才会有一张卡。</p>'
    }
    var rows = list.map(function (card) {
      var data = card || {}
      var relation = data.relation || {}
      var meta = []
      if (data.role) meta.push(data.role)
      var source = data.owner ? '' : sourceText(data.sources)
      if (!data.owner) meta.push('来源：' + (source || '未知'))
      meta.push('关系：' + (typeof relation.stage === 'string' ? relation.stage : '陌生'))
      meta.push('熟悉度 ' + Math.round(num(relation.familiarity) * 100) + '%')
      var foot = []
      if (num(data.eventCount) > 0) foot.push('一起经历过 ' + num(data.eventCount) + ' 个瞬间')
      var topics = Array.isArray(data.topics) ? data.topics.slice(0, 2) : []
      if (topics.length > 0) foot.push('常提：' + topics.map(function (item) { return item.term }).join('、'))
      return '<button class="person-card" type="button" data-settings-action="person-open" data-value="' + esc(data.who) + '">' +
        '<div class="person-card-top"><span class="person-card-name">' + esc(personDisplayName(data)) + '</span>' +
        (data.owner ? tag('主人') : '') + '</div>' +
        '<div class="person-card-meta">' + esc(meta.join(' · ')) + '</div>' +
        (foot.length > 0 ? '<div class="person-card-foot">' + esc(foot.join(' · ')) + '</div>' : '') +
        '</button>'
    }).join('')
    return '<h3>' + selfRef() + '认识的人</h3>' +
      '<p>每一张卡都是' + selfRef() + '对一个人的认知，不是属性表。点开看四维关系、判断、叫法和一起经过的瞬间。</p>' +
      '<div class="person-grid">' + rows + '</div>'
  }

  
  function relationMeterHtml(label, value) {
    var pct = Math.round(num(value) * 100)
    return '<div class="person-meter"><span class="person-meter-label">' + esc(label) + '</span>' +
      '<span class="person-meter-bar"><i style="width:' + pct + '%"></i></span>' +
      '<span class="person-meter-value mono">' + pct + '%</span></div>'
  }

  
  function personDetailHtml(card, uiArg) {
    var data = card || {}
    var ui = uiArg || {}
    
    var ta = pronounOf(data.gender || 'none')
    var relation = data.relation || {}
    var head = ''
    var headBits = []
    if (data.role) headBits.push(esc(data.role))
    
    if (data.owner) headBits.push('主人')
    if (headBits.length > 0) {
      head = '<div class="person-detail-head"><div class="person-detail-role">' + headBits.join(' · ') + '</div></div>'
    }
    var source = data.owner ? '' : sourceText(data.sources)
    var sourceBlock = data.owner ? '' : '<p class="person-hint">来源：' + esc(source || '未知') + '</p>'

    var meters = '<h4>我跟' + ta + '的关系</h4>' +
      '<p>现在是「' + esc(typeof relation.stage === 'string' ? relation.stage : '陌生') + '」' +
      (relation.why ? '，最近一次自评的依据：' + esc(relation.why) : '') + '。</p>' +
      '<div class="person-meters">' +
      relationMeterHtml('熟悉度', relation.familiarity) +
      relationMeterHtml('亲近', relation.closeness) +
      relationMeterHtml('信任', relation.trust) +
      relationMeterHtml('张力', relation.tension) +
      '</div>'

    var impressions = Array.isArray(data.impressions) ? data.impressions : []
    var openJudge = function (item) {
      return item && item.closed !== true && item.forgottenAt === undefined && item.supersededBy === undefined
    }
    
    var judgments = impressions.filter(function (item) { return item && item.kind !== 'fact' })
    var legacyFacts = impressions.filter(function (item) { return item && item.kind === 'fact' && openJudge(item) })
    
    
    var open = judgments.filter(openJudge)
    
    var superseded = judgments.filter(function (item) {
      return item && item.closed !== true && item.forgottenAt === undefined && item.supersededBy !== undefined
    }).length
    var closed = judgments.length - open.length - superseded
    var factsFromLedger = Array.isArray(data.facts)
    var factRows = factsFromLedger
      ? data.facts.filter(function (item) { return item && item.id })
      : legacyFacts

    
    function noteHtml(item, kind) {
      var evidence = Array.isArray(item.evidence) ? item.evidence : []
      var editing = ui.personEditId === item.id && ui.personEditKind !== 'fact'
      var value = esc(data.who) + '|' + esc(item.id)
      var text = editing
        ? '<textarea class="form-textarea person-note-edit" id="personNoteText" rows="2" maxlength="160">' + esc(String(item.text || '').slice(0, 160)) + '</textarea>'
        : '<div class="person-note-text">' + esc(item.text) + '</div>'
      var actions = editing
        ? '<button class="quick-btn on" type="button" data-settings-action="person-revise-save" data-value="' + value + '">保存</button>' +
          '<button class="quick-btn" type="button" data-settings-action="person-edit-cancel">取消</button>'
        : '<button class="link-btn" type="button" data-settings-action="person-edit" data-value="' + value + '">改一条</button>' +
          '<button class="link-btn" type="button" data-settings-action="person-retire" data-value="' + value + '">收起这条</button>'
      return '<div class="person-note"><span class="tag">' + esc(personKindLabel(kind)) + '</span>' +
        '<div class="person-note-body">' + text +
        '<div class="person-note-why">' + esc(item.why || '') +
        (num(item.weight) > 0 ? ' · 权重 ' + num(item.weight) + '/5' : '') +
        (num(item.hits) > 1 ? ' · 确认过 ' + num(item.hits) + ' 次' : '') + '</div>' +
        (evidence.length > 0 ? '<div class="field-hint">来自：' + esc(evidence.join('；')) + '</div>' : '') +
        '<div class="person-note-actions">' + actions + '</div>' +
        '</div></div>'
    }

    
    function factHtml(item) {
      var quotes = Array.isArray(item.quotes) ? item.quotes : []
      var quoteHint = quotes.length === 0 ? '' :
        '<div class="field-hint">' + ta + '说「' + esc(String(quotes[0].quote || '')) + '」 · ' +
        esc(quotes[0].at ? fmtDateTime(quotes[0].at) : '') +
        (quotes.length > 1 ? '（共 ' + quotes.length + ' 处）' : '') + '</div>'
      var editing = ui.personEditId === item.id && ui.personEditKind === 'fact'
      var value = esc(data.who) + '|' + esc(item.id)
      var canEdit = factsFromLedger && typeof item.value === 'string' && item.value !== ''
      var shown = editing
        ? '<textarea class="form-textarea person-note-edit" id="personNoteText" rows="2" maxlength="30">' +
          esc(String(item.value || '').replace(/^!/, '').slice(0, 30)) + '</textarea>' +
          '<div class="field-hint">只改原话里说到的那部分；原话里没有会被拒。</div>'
        : '<div class="person-note-text">' + esc(item.text) + '</div>'
      var actions = editing
        ? '<button class="quick-btn on" type="button" data-settings-action="fact-revise-save" data-value="' + value + '">保存</button>' +
          '<button class="quick-btn" type="button" data-settings-action="person-edit-cancel">取消</button>'
        : (canEdit ? '<button class="link-btn" type="button" data-settings-action="fact-edit" data-value="' + value + '">改一条</button>' : '') +
          (factsFromLedger ? '<button class="link-btn" type="button" data-settings-action="fact-retract" data-value="' + value + '">收回这条</button>' : '')
      var why = item.why
        ? esc(String(item.why))
        : (item.updatedAt ? '更新于 ' + esc(fmtDateTime(item.updatedAt)) : '')
      return '<div class="person-note"><span class="tag">' + esc(personKindLabel('fact')) + '</span>' +
        '<div class="person-note-body">' + shown +
        (why === '' ? '' : '<div class="person-note-why">' + why + '</div>') +
        quoteHint +
        (actions === '' ? '' : '<div class="person-note-actions">' + actions + '</div>') +
        '</div></div>'
    }

    var notes = ''
    for (var k = 0; k < PERSON_KINDS.length; k += 1) {
      var kind = PERSON_KINDS[k][0]
      
      if (kind === 'dislike' || kind === 'fact') continue
      var group = open.filter(function (item) { return item.kind === kind })
      if (group.length === 0) continue
      notes += '<div class="person-note-group">' + group.map(function (item) { return noteHtml(item, kind) }).join('') + '</div>'
    }
    var dislikes = open.filter(function (item) { return item.kind === 'dislike' })
    var judgmentCount = open.length - dislikes.length
    var countTag = function (value) {
      return value > 0 ? ' <span class="person-col-count">' + value + '</span>' : ''
    }
    var dislikesInner = '<h4>' + ta + '不喜欢的事' + countTag(dislikes.length) + '</h4>' +
      (dislikes.length === 0
        ? '<p>还没记下' + ta + '不喜欢什么。等' + ta + '说过一次「我不喜欢……」就会收在这里。</p>'
        : '<div class="person-note-group">' + dislikes.map(function (item) { return noteHtml(item, 'dislike') }).join('') + '</div>')
    
    
    var factsInner = factRows.length === 0 ? '' :
      '<h4>事实' + countTag(factRows.length) + '</h4>' +
      '<div class="person-note-group">' + factRows.map(function (item) { return factHtml(item) }).join('') + '</div>'
    var notesBlock = '<section class="person-judgment-col">' +
      '<div class="notice" data-notice="person"></div><h4>' + selfRef() + '对' + ta + '的判断' + countTag(judgmentCount) + '</h4>' +
      (notes === ''
        ? '<p>还没写下什么。等' + selfRef() + '觉得能总结出一点——或者第一眼就够清楚——这里就会出现。</p>'
        : notes + (superseded > 0 ? '<p class="person-hint">另有 ' + superseded + ' 条已经并入别的说法：确认次数与原话都记在留下的那条上。</p>' : '') +
          (closed > 0 ? '<p class="person-hint">另有 ' + closed + ' 条已经收起：仍然可查，只是不再据此行动。</p>' : '')) +
      '</section>'

    var terms = (Array.isArray(data.terms) ? data.terms : []).filter(function (item) {
      return item && item.supersededBy === undefined && item.text
    })
    var callsBlock = '<h4>' + selfRef() + '怎么叫' + ta + '</h4>' +
      (terms.length === 0
        ? '<p>还没学到叫法——叫法要说得出是哪句话学来的，猜的不算。</p>'
        : '<div class="person-chips">' + terms.map(function (item) {
          return '<span class="person-chip">' + esc(item.text) +
            (num(item.hits) > 0 ? ' <i class="mono">' + num(item.hits) + '</i>' : '') + '</span>'
        }).join('') + '</div>')

    
    
    var selfTerms = (Array.isArray(data.selfTerms) ? data.selfTerms : []).filter(function (item) {
      return item && item.supersededBy === undefined && item.text
    })
    if (selfTerms.length > 0) {
      callsBlock += '<h4>' + ta + '怎么叫我</h4><div class="person-chips">' + selfTerms.map(function (item) {
        return '<span class="person-chip">' + esc(item.text) +
          (num(item.hits) > 0 ? ' <i class="mono">' + num(item.hits) + '</i>' : '') + '</span>'
      }).join('') + '</div>'
    }
    var selfRefRows = (Array.isArray(data.selfRefs) ? data.selfRefs : []).filter(function (item) {
      return item && item.supersededBy === undefined && item.text
    }).sort(function (a, b) {
      return String(b.lastAt || '').localeCompare(String(a.lastAt || '')) || num(b.hits) - num(a.hits)
    })
    if (selfRefRows.length > 0) {
      callsBlock += '<h4>她怎么自称</h4><div class="person-chips">' + selfRefRows.map(function (item) {
        return '<span class="person-chip">' + esc(item.text) + '</span>'
      }).join('') + '</div>'
    }

    var topics = Array.isArray(data.topics) ? data.topics.slice(0, 8) : []
    var topicsBlock = topics.length === 0 ? '' :
      '<h4>' + ta + '常提的</h4><div class="person-chips">' + topics.map(function (item) {
        return '<span class="person-chip">' + esc(item.term) + ' <i class="mono">' + num(item.count) + '</i></span>'
      }).join('') + '</div>'

    var arc = Array.isArray(data.arc) ? data.arc : []
    var arcBlock = arc.length === 0 ? '' :
      '<h4>一起经过的瞬间</h4><ol class="person-arc">' + arc.map(function (title) {
        return '<li>' + esc(title) + '</li>'
      }).join('') + '</ol>'

    var timeline = ''
    if (data.firstSeen) timeline += '从 ' + esc(fmtDateTime(data.firstSeen)) + ' 认识'
    if (num(data.eventCount) > 0) timeline += (timeline ? '，' : '') + '一起经过 ' + num(data.eventCount) + ' 个瞬间'
    if (data.lastAt) timeline += (timeline ? '；' : '') + '最近一次 ' + esc(fmtDateTime(data.lastAt))
    var timelineBlock = timeline === '' ? '' : '<p class="person-hint">' + timeline + '。</p>'

    var deleteBlock = data.owner ? '' : '<div class="person-danger">' +
      '<button class="quick-btn danger" type="button" data-settings-action="person-delete" data-value="' + esc(data.who) + '">删除这张卡</button>' +
      '<p class="person-hint">只删这张卡与' + selfRef() + '的判断，不删聊天记录。</p></div>'

    
    
    
    var sideFacts = callsBlock + topicsBlock
    var leftParts = []
    var addLeft = function (inner, extraClass) {
      if (inner === '') return
      leftParts.push(leftParts.length === 0
        ? inner
        : '<div class="person-judgment-more' + (extraClass ? ' ' + extraClass : '') + '">' + inner + '</div>')
    }
    addLeft(arcBlock)
    addLeft(dislikesInner)
    addLeft(factsInner, 'person-facts')
    addLeft(sideFacts)
    var dislikesBlock = '<section class="person-judgment-col">' + leftParts.join('') + '</section>'
    var judgmentBlock = '<div class="person-judgment-grid">' + dislikesBlock + notesBlock + '</div>'

    
    
    return head + sourceBlock + meters + timelineBlock + judgmentBlock + deleteBlock
  }

  function contextHtml(context, notices) {
    var data = context || {}
    var win = data.window || {}
    var limit = num(win.historyLimit, 10)
    return '<h3>最近对话</h3><p>每轮带几轮上文进模型。一轮是你一句加' + selfRef() + '一句，约 40 字。</p>' +
      '<div class="form-row inline memory-inline-field"><div><div class="field-name">历史轮数</div>' +
      '<div class="field-hint">0 = 每轮只看当前这一句，回复之间不会互相承接</div></div>' +
      numberInput('context:historyLimit', '历史轮数', limit, 0, 40, '轮') + '</div>' +
      (data.available === false ? '<p>这个面板还没有聊天记录：调多少都不生效，先在浮球里说几句。</p>' : '') +
      noticeBlock(notices, 'memory-context')
  }

  var PLATFORM_LABELS = {
    wx: '微信', wechat: '微信', qq: 'QQ', wecom: '企业微信', tg: 'Telegram', telegram: 'Telegram', dock: 'Dock',
    tieba: '贴吧', forum: '论坛', scene: '场景',
  }

  function platformLabel(platform) {
    var key = String(platform || '').toLowerCase()
    return PLATFORM_LABELS[key] || key || '未知'
  }

  function sourceText(sources) {
    var list = Array.isArray(sources) ? sources.filter(function (item) { return item }) : []
    return list.length === 0 ? '' : list.map(platformLabel).join(' / ')
  }

  function aliasPlatform(who) {
    return platformLabel(String(who).split(':')[0])
  }

  function aliasHtml(aliases, observed, ui, notices) {
    var list = Array.isArray(aliases) ? aliases : []
    var seen = Array.isArray(observed) ? observed : []
    var seenByWho = {}
    seen.forEach(function (item) {
      if (item && typeof item.who === 'string') seenByWho[item.who] = item
    })
    var linkedWho = {}
    list.forEach(function (item) { linkedWho[item.who] = true })

    var rows = list.map(function (item) {
      var hit = seenByWho[item.who]
      var legacy = String(item.who).indexOf(':u.') < 0
      var label = hit && hit.label ? hit.label + ' · ' : ''
      var hint = legacy
        ? '旧格式，不会走主数据路线；请解除后从「添加账号」里重新关联。'
        : (hit ? '已关联 · 最后出现 ' + esc(fmtDateTime(hit.lastSeenAt)) : '已关联；还没收到这位账号的新消息。') + ' 私聊走主对话 / 主记忆。'
      return '<div class="form-row inline"><div><div class="field-name">' + esc(label + item.who) + ' → ' + esc(item.canonical) + '</div>' +
        '<div class="field-hint">' + hint + '</div></div>' +
        '<button class="quick-btn" type="button" data-settings-action="alias-unlink" data-value="' + esc(item.who) + '">解除</button></div>'
    }).join('')

    var candidates = seen.filter(function (item) {
      return item && typeof item.who === 'string' && linkedWho[item.who] !== true
    })
    var candidateRows = candidates.map(function (item) {
      var label = item.label ? item.label + ' · ' : ''
      var at = fmtDateTime(item.lastSeenAt)
      return '<div class="form-row inline alias-picker-row"><div><div class="field-name">' + esc(aliasPlatform(item.who) + ' · ' + label + item.who) + '</div>' +
        '<div class="field-hint">最后出现 ' + esc(at || '—') + '；只关联私聊，群聊不会进主账号。</div></div>' +
        '<button class="quick-btn on" type="button" data-settings-action="alias-link-who" data-value="' + esc(item.who) + '">关联</button></div>'
    }).join('')

    var picker = '<dialog id="aliasDialog" class="alias-dialog" aria-labelledby="aliasDialogTitle">' +
      '<div class="lightbox alias-picker"><div class="lightbox-head"><div><div class="eyebrow">ACCOUNT PICKER</div>' +
      '<h2 id="aliasDialogTitle">选择要关联的账号</h2></div>' +
      '<button class="lightbox-close" type="button" data-settings-action="alias-picker-close" aria-label="关闭账号列表" title="关闭">×</button></div>' +
      '<div class="lightbox-body">' +
      (candidateRows ? '<h4>发现的账号</h4>' + candidateRows : '<p class="field-hint">还没有可添加的账号。让要关联的微信 / QQ 先给 bot 发一条私聊，再回来刷新。</p>') +
      '</div><div class="dlg-actions"><span class="dlg-spacer"></span>' +
      '<button class="btn btn-ghost" type="button" data-settings-action="alias-picker-close">关闭</button></div></div></dialog>'

    return '<h3>我的账号</h3>' +
      '<p class="field-hint">主账号只走一条线：关联后的私聊消息进主对话、主记忆、主检索；群聊和未关联账号仍各自独立。</p>' +
      (rows ? '<h4>已关联</h4>' + rows : '<p class="field-hint">还没有关联账号。点「添加账号」，从已经发现私聊的列表里选一个。</p>') +
      '<div class="form-actions">' +
      '<button class="quick-btn on" type="button" data-settings-action="alias-picker-open">添加账号</button>' +
      '<span class="field-hint">' + (candidates.length ? '有 ' + candidates.length + ' 个可关联账号' : '暂无可关联账号') + '</span>' +
      '</div>' + picker + noticeBlock(notices, 'memory-alias')
  }

  
  function todoHtml(memory, wakeArg, noticesArg, uiArg) {
    var wake = wakeArg || {}
    var notices = noticesArg || {}
    var ui = uiArg || {}
    var list = (memory && memory.todos) || []
    var drafts = (memory && memory.drafts) || []
    var stateText = { open: '挂着', expired: '过期', closed: '办完了' }
    var hint = {
      open: '每一轮都在提醒' + selfRef() + '',
      expired: '超 90 天，不再算数',
      closed: '办完了，留个痕',
    }
    
    var dueText = function (item) {
      if (!item.dueAt) return ''
      var when = fmtDateTime(item.dueAt)
      if (item.remindedAt === item.dueAt) return when + '（提过了）'
      return when + (Date.parse(item.dueAt) <= Date.now() ? '（到点了）' : '')
    }
    var TODO_PAGE = 5
    var TODO_CLOSED_PAGE = 10
    var TABLE_OPTS = { widths: ['64px', 'auto', '124px', '168px', '148px'], className: 'fit' }
    
    var rowHtml = function (item) {
      var state = String(item.state || 'open')
      var text = String(item.text)
      
      var why = String(item.why || '')
      var evidence = why.indexOf('他说：') === 0
        ? '<div class="field-hint cell-clamp-1">' + esc(why.slice(0, 200)) + '</div>'
        : ''
      return '<tr><td class="cell-now">' + esc(stateText[state] || state) + '</td>' +
        '<td><div class="cell-clamp-2" title="' + esc(text) + '">' + esc(text.slice(0, 160)) + '</div>' + evidence + '</td>' +
        '<td class="cell-wrap">' + esc(hint[state] || '') + '</td>' +
        '<td class="cell-wrap">' + esc(dueText(item)) + '</td>' +
        '<td class="cell-wrap">' + esc(fmtDateTime(item.lastAt)) + '</td></tr>'
    }
    
    var open = list.filter(function (item) { return String(item.state || 'open') === 'open' })
    var pages = Math.max(1, Math.ceil(open.length / TODO_PAGE))
    var page = Math.min(Math.max(0, Math.floor(num(ui.todoPage))), pages - 1)
    var rows = open.slice(page * TODO_PAGE, page * TODO_PAGE + TODO_PAGE).map(rowHtml)
    var expired = list.filter(function (item) { return String(item.state) === 'expired' })
    var closed = list.filter(function (item) { return String(item.state) === 'closed' })
    var closedPages = Math.max(1, Math.ceil(closed.length / TODO_CLOSED_PAGE))
    var closedPage = Math.min(Math.max(0, Math.floor(num(ui.todoClosedPage))), closedPages - 1)
    var closedRows = closed.slice(closedPage * TODO_CLOSED_PAGE, closedPage * TODO_CLOSED_PAGE + TODO_CLOSED_PAGE).map(rowHtml)
    var restTotal = expired.length + closed.length
    var restOpen = ui.todoRestOpen === true
    var restBlock = restTotal === 0 ? '' :
      '<div class="form-actions"><button class="quick-btn" type="button" data-settings-action="memory-todo-rest">' +
      (restOpen ? '收起' : '展开') + '其余分类（过期 ' + expired.length + ' · 办完了 ' + closed.length + '）</button></div>' +
      (restOpen
        ? (expired.length === 0 ? '' : '<div class="group-name">过期</div>' + table(['状态', '内容', '会不会提', '约好提醒', '最近确认'], expired.map(rowHtml), '', TABLE_OPTS)) +
          (closed.length === 0 ? '' : '<div class="group-name">办完了</div>' + table(['状态', '内容', '会不会提', '约好提醒', '最近确认'], closedRows, '', TABLE_OPTS) +
            pagerHtml('memory-todo-closed-page', closedPage, closedPages, closed.length, '条'))
        : '')
    
    var draftRows = drafts.map(function (item) {
      var asked = item.askedAt ? '问过了，等你说' : '' + selfRef() + '还没问出口'
      var when = item.dueAt ? fmtDateTime(item.dueAt) + ' 提一句' : '没定时间'
      var text = String(item.text)
      
      var evidence = item.quote
        ? '<div class="field-hint cell-clamp-1">他说：' + esc(String(item.quote).slice(0, 80)) +
          (item.action ? '；要做：' + esc(String(item.action).slice(0, 60)) : '') +
          (item.done ? '；算完：' + esc(String(item.done).slice(0, 60)) : '') + '</div>'
        : ''
      return '<tr><td class="cell-now">' + esc(asked) + '</td>' +
        '<td><div class="cell-clamp-2" title="' + esc(text) + '">' + esc(text.slice(0, 160)) + '</div>' + evidence + '</td>' +
        '<td class="cell-wrap">' + esc(when) + '</td>' +
        '<td class="cell-wrap">' + esc(fmtDateTime(item.at)) + '</td></tr>'
    })
    return '<h3>他让我做的事</h3>' +
      '<p>他说了「记着」、你也点了头才算数，到点的提醒只从这一节里排。</p>' +
      '<p class="field-hint">要不要记着、什么时候算办完，在聊天里跟' + selfRef() + '说一句就行——' + selfRef() + '按你说的判，判不出来会问你。</p>' +
      '<p class="field-hint">一页 ' + TODO_PAGE + ' 条；办完了的一页 ' + TODO_CLOSED_PAGE + ' 条，过期与办完了的收在下方「其余分类」。</p>' +
      table(['状态', '内容', '会不会提', '约好提醒', '最近确认'], rows, '他还没交办过什么事。', TABLE_OPTS) +
      pagerHtml('memory-todo-page', page, pages, open.length, '条') +
      restBlock +
      '<h3>等你点头</h3>' +
      '<p>' + selfRef() + '认出来、还差你一句确认的事。<b>没点头就不算待办、也不会排提醒</b>；' + selfRef() + '问了你没答，24 小时后这条自己消失。</p>' +
      table(['状态', '内容', '约好提醒', '什么时候认出来的'], draftRows, '没有等你点头的事。', { widths: ['112px', 'auto', '168px', '148px'], className: 'fit' }) +
      '<div class="group-name">没回应怎么催</div>' +
      '<div class="form-grid">' +
      field('没回应就隔', '提了他没回话，隔这么久再提一次', numberInput('wake:remindGapMinutes', '没回应就隔', num(wake.remindGapMinutes, 10), 1, 120, '分钟')) +
      field('最多提', '提满次数就收口', numberInput('wake:remindMaxTimes', '最多提', num(wake.remindMaxTimes, 3), 1, 10, '次')) +
      '</div>' +
      '<div class="field-hint">他一开口，这件事就算完，不必提满次数。</div>' +
      noticeBlock(notices, 'memory-todo')
  }

  
  function dailyDayHtml(memory) {
    var limit = Math.max(1, num(memory && memory.dayLimit, 8))
    var list = (memory && memory.daySections) || []
    var legacy = list.length === 0 && memory && memory.days
    if (legacy) {
      list = []
      ;(memory.days || []).forEach(function (day) {
        ;((day && day.sections) || []).forEach(function (section) {
          list.push({
            from: section.from, to: section.to, title: section.title, summary: section.summary,
            date: day.date, headline: day.headline, status: day.status,
          })
        })
      })
      list = list.slice(0, limit)
    }
    var total = num(memory && memory.dayTotal, 0) || list.length
    if (legacy) total = list.length
    var page = Math.max(0, Math.floor(num(memory && memory.dayPage)))
    var pages = Math.max(1, Math.ceil(total / limit))
    var dateText = function (date) {
      var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''))
      return match === null ? String(date || '') : (Number(match[2]) + '月' + Number(match[3]) + '日')
    }
    var clockText = function (iso) {
      var at = new Date(String(iso || ''))
      if (isNaN(at.getTime())) return ''
      var hour = at.getHours()
      var minute = at.getMinutes()
      return (hour < 10 ? '0' : '') + hour + ':' + (minute < 10 ? '0' : '') + minute
    }
    var spanText = function (section) {
      var from = clockText(section && section.from)
      var to = clockText(section && section.to)
      return from === '' ? '' : (from === to ? from : from + '–' + to)
    }
    var lastDate = ''
    var entries = list.map(function (item) {
      var date = String((item && item.date) || '')
      var fresh = date !== lastDate
      lastDate = date
      var head = fresh
        ? '<div class="day-row-date"><span class="diary-date">' + esc(dateText(date)) + '</span>' +
          (item && item.headline ? '<span class="diary-title">' + esc(item.headline) + '</span>' : '') +
          (item && item.status === 'draft' ? '<span class="field-hint">草稿 · 还在长</span>' : '') + '</div>'
        : ''
      return '<div class="diary-item day-item' + (fresh ? ' day-first' : '') + '">' +
        head +
        '<div class="day-section"><div class="day-section-head"><span class="day-span">' + esc(spanText(item)) + '</span>' +
        '<span class="day-title">' + esc(item && item.title) + '</span></div>' +
        '<div class="day-summary">' + esc(item && item.summary) + '</div></div></div>'
    }).join('')
    return '<h3>本日摘要</h3>' +
      '<p>聊天静下来的区段会立刻收成一条；一天大约 4–8 条，00:10 封口定稿。日记优先读它，没有时回退到当天事件。</p>' +
      '<p class="field-hint">最新在前，一页 ' + limit + ' 条；一条就是一段，翻页看更早的。</p>' +
      (entries === '' ? '<div class="list-row" style="cursor:default">还没有本日摘要。</div>' : entries) +
      pagerHtml('memory-day-page', page, pages, total, '条')
  }

  
  function dailySessionHtml(memory) {
    var list = (memory && memory.sessions) || []
    var limit = Math.max(1, num(memory && memory.sessionLimit, 8))
    var total = num(memory && memory.sessionTotal, list.length)
    var page = Math.max(0, Math.floor(num(memory && memory.sessionPage)))
    var pages = Math.max(1, Math.ceil(total / limit))
    var clockText = function (iso) {
      var at = new Date(String(iso || ''))
      if (isNaN(at.getTime())) return ''
      var hour = at.getHours()
      var minute = at.getMinutes()
      return (hour < 10 ? '0' : '') + hour + ':' + (minute < 10 ? '0' : '') + minute
    }
    var rangeText = function (item) {
      var from = item && item.from ? item.from : item && item.at
      var to = item && item.to ? item.to : item && item.at
      var fromClock = clockText(from)
      var toClock = clockText(to)
      if (fromClock === '') return ''
      var sameDay = dayKeyOf(from) === dayKeyOf(to) && dayKeyOf(from) !== ''
      if (sameDay) return fromClock === toClock ? fromClock : fromClock + '–' + toClock
      return shortDay(from) + ' ' + fromClock + ' – ' + shortDay(to) + ' ' + toClock
    }
    var entries = list.map(function (item) {
      var turns = num(item && item.turns)
      var legacy = item && item.id === 'latest' ? '<span class="field-hint">旧版单槽</span>' : ''
      return '<div class="diary-item day-item">' +
        '<div class="diary-item-head"><span class="diary-date">' + esc(shortDay(item && (item.at || item.to))) + '</span>' +
        '<span class="diary-title">' + esc(rangeText(item)) + '</span>' +
        '<span class="field-hint">' + esc(turns + ' 轮') + '</span>' + legacy + '</div>' +
        '<div class="diary-body">' + esc(item && item.text) + '</div></div>'
    }).join('')
    var live = memory && memory.live
    var liveHtml = ''
    if (live && live.state) {
      var liveFrom = clockText(live.openedAt)
      var liveTo = clockText(live.lastActiveAt)
      var liveReason = { idle: '静默超时', gap: '新消息另起一段', manual: '手动关闭' }[live.closeReason] || ''
      var liveText = live.state === 'active'
        ? '当前会话：进行中 · 从 ' + liveFrom + ' 开始，最近一句 ' + liveTo
        : '当前会话：已结束 · ' + liveFrom + '–' + liveTo + (liveReason === '' ? '' : '（' + liveReason + '）')
      liveHtml = '<div class="list-row" style="cursor:default">' + esc(liveText) + '</div>'
    }
    return liveHtml + '<h3>会话摘要</h3>' +
      '<p>每整理一段对话写一份；同一会话续写同一槽，静默超过 30 分钟算下一段。</p>' +
      '<p class="field-hint">最新在前，一页 ' + limit + ' 份；历史摘要不会被下一段覆盖。</p>' +
      (entries === '' ? '<div class="list-row" style="cursor:default">还没有会话摘要。整理过一段对话后才会出现。</div>' : entries) +
      pagerHtml('memory-session-page', page, pages, total, '份')
  }

  
  function dailyDiaryHtml(memory, diaryArg, uiArg, noticesArg) {
    var diary = diaryArg || {}
    var ui = uiArg || {}
    var notices = noticesArg || {}
    var list = (memory && memory.diary) || []
    var limit = Math.max(1, num(memory && memory.diaryLimit, 2))
    var total = num(memory && memory.diaryTotal, list.length)
    var page = Math.max(0, Math.floor(num(memory && memory.diaryPage)))
    var pages = Math.max(1, Math.ceil(total / limit))
    var keyOfLocal = function (date) {
      var month = date.getMonth() + 1
      var day = date.getDate()
      return date.getFullYear() + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day
    }
    var today = new Date()
    var todayKey = keyOfLocal(today)
    var yesterdayKey = keyOfLocal(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1))
    var dateLabel = function (date) {
      var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''))
      return match === null ? String(date || '') : (Number(match[2]) + '月' + Number(match[3]) + '日')
    }
    
    var dayText = function (date, draft) {
      var key = String(date || '')
      var label = dateLabel(key)
      if (draft === true) return (key === todayKey ? '今天 · ' : '') + label + ' · 草稿'
      return key === yesterdayKey ? '昨天 · ' + label : label
    }
    var sourceText = function (item) {
      var sources = item && item.sources ? item.sources : {}
      var parts = []
      if (num(sources.mind) > 0) parts.push('念头 ' + num(sources.mind))
      if (num(sources.events) > 0) parts.push('事件 ' + num(sources.events))
      if (num(sources.learn) > 0) parts.push('学问 ' + num(sources.learn))
      if (num(sources.chat) > 0) parts.push('对话 ' + num(sources.chat))
      var statusText = item && item.status === 'draft' ? '草稿' : (item && item.status === 'final' ? '定稿' : '')
      if (statusText !== '') parts.unshift(statusText)
      return parts.length === 0 ? '' : parts.join(' · ')
    }
    var renderItem = function (item, draft) {
      var text = String(item.text || '')
      var title = String(item.title || '')
      var sources = sourceText(item)
      var keys = Array.isArray(item.keys) ? item.keys.slice(0, 8) : []
      return '<div class="diary-item' + (draft ? ' diary-draft' : '') + '">' +
        '<div class="diary-item-head"><span class="diary-date">' + esc(dayText(item.date, draft)) + '</span>' +
        (title === '' ? '' : '<span class="diary-title">' + esc(title) + '</span>') +
        (sources === '' ? '' : '<span class="field-hint">' + esc(sources) + '</span>') + '</div>' +
        (keys.length === 0 ? '' : '<div class="field-hint">检索词：' + esc(keys.join(' / ')) + '</div>') +
        '<div class="diary-body">' + esc(text).replace(/\n/g, '<br>') + '</div></div>'
    }
    var byDate = function (left, right) { return String(right.date || '').localeCompare(String(left.date || '')) }
    
    var splitDraft = memory !== null && typeof memory === 'object' && Object.prototype.hasOwnProperty.call(memory, 'diaryDraft')
    var finals = (splitDraft ? list.slice() : list.filter(function (item) { return item && item.status !== 'draft' })).sort(byDate)
    var drafts = splitDraft
      ? (memory.diaryDraft ? [memory.diaryDraft] : [])
      : list.filter(function (item) { return item && item.status === 'draft' }).sort(byDate)
    var entries = finals.map(function (item) { return renderItem(item, false) }).join('')
    var draftHtml = drafts.length === 0 ? '' : '<div class="group-name">还没定稿</div>' +
      '<p class="field-hint">草稿只写到此刻；0:10 后写成定稿，才进上面的日记。定稿前不算写完的一天。</p>' +
      drafts.map(function (item) { return renderItem(item, true) }).join('')
    return '<h3>每日日记</h3>' +
      '<p>每天快结束时，' + selfRef() + '把当天的念头、事件和学到的收成一篇；这是成文的日记，不是念头列表。</p>' +
      toggleInput('diary:enabled', '写日记', diary.enabled === true, '关掉后不再自动写；已经写过的都留着。') +
      '<p class="field-hint">白天每 6 小时刷新一版草稿，0:10 后写前一天的定稿；漏掉的日期会在启动后按最近 7 天补写，没有材料的白天不补。一页 ' + limit + ' 篇。</p>' +
      noticeBlock(notices, 'memory-diary') +
      (entries === '' && draftHtml === '' ? '<div class="list-row" style="cursor:default">还没有每日日记。到晚上再看一眼。</div>' : entries + draftHtml) +
      pagerHtml('memory-diary-page', page, pages, total, '篇')
  }

  
  function mindEvolveParts(evArg) {
    var ev = evArg || {}
    var parts = []
    if (ev.state === 'blocked') {
      parts.push(ev.blocked === 'ledger-broken' ? '⚠ 整理账本损坏，念头整理停着' : '⚠ 缺 brain 模型，整理没在跑')
    } else if (ev.state === 'stalled') {
      parts.push('⚠ 成熟 ' + num(ev.ripeCount) + ' 簇，已经 ' + Math.round(num(ev.oldestRipeHours)) + ' 小时没整理')
    }
    if (ev.lastAt) parts.push('上次整理 ' + shortDay(ev.lastAt) + ' ' + fmtTime(ev.lastAt) + (ev.lastMove ? ' · ' + String(ev.lastMove) : ''))
    else if (ev.state !== 'blocked') parts.push('还没整理过')
    if (typeof ev.ripeCount === 'number') parts.push('成熟 ' + ev.ripeCount + ' 簇' + (ev.pendingRipeCount ? '（待 ' + ev.pendingRipeCount + '）' : ''))
    if (typeof ev.runsToday === 'number') parts.push('今日整理 ' + ev.runsToday + '/' + num(ev.dailyCap))
    if (ev.lastError) parts.push('上次错误：' + String(ev.lastError))
    return parts
  }

  function mindImagineText(imArg) {
    var im = imArg || {}
    return '今日天马行空 ' + num(im.todayCount) + '/' + num(im.target) + (im.lastHoursAgo !== undefined ? ' · 上次 ' + im.lastHoursAgo + ' 小时前' : '') + (im.due ? ' · 到点' : '')
  }

  function mindStatusHtml(ms) {
    if (!ms) return ''
    var parts = mindEvolveParts(ms.evolve)
    parts.push(mindImagineText(ms.imagine))
    return '<p class="field-hint">' + esc(parts.join(' · ')) + '</p>'
  }
  function mindHtml(memory, uiArg, noticesArg) {
    var ui = uiArg || {}
    var notices = noticesArg || {}
    var list = (memory && memory.mind) || []
    var MIND_PAGE = 12
    var pages = Math.max(1, Math.ceil(list.length / MIND_PAGE))
    var page = Math.min(Math.max(0, Math.floor(num(ui.mindPage))), pages - 1)
    var rows = list.slice(page * MIND_PAGE, page * MIND_PAGE + MIND_PAGE).map(function (item) {
      var kind = item.kind === 'imagine' ? '想象' : item.kind === 'thought' ? '念头' : item.kind === 'thread' ? '线索' : '看法'
      var settled = item.settled === true
      var superseded = item.supersededBy !== undefined
      var heat = settled ? '已收起' : superseded ? '被取代' : item.heat === 'hot' ? '常翻' : item.heat === 'warm' ? '偶尔' : '很久没翻'
      var ctrl = settled || superseded
        ? '<span class="field-hint">' + (settled ? '已收起' : '不再算数') + '</span>'
        : (item.kind === 'thread' || item.kind === 'stance'
            ? '<button class="quick-btn" type="button" data-settings-action="mind-keep" data-value="' + esc(item.text) + '">留作人格</button>'
            : '') +
          (item.kind === 'thought' || item.kind === 'thread'
            ? '<button class="quick-btn" type="button" data-settings-action="mind-promote" data-value="' + esc(item.text) + '">升格</button>'
            : '') +
          (ui.mindSettleText === item.text
            ? '<button class="quick-btn on" type="button" data-settings-action="mind-settle-confirm" data-value="' + esc(item.text) + '">确认收起</button>' +
              '<button class="quick-btn" type="button" data-settings-action="mind-settle-cancel">取消</button>'
            : '<button class="quick-btn" type="button" data-settings-action="mind-settle" data-value="' + esc(item.text) + '">收起</button>')
      
      var text = String(item.text)
      var why = String(item.why || '')
      var at = item.firstAt || item.lastAt
      return '<tr><td class="cell-now">' + esc(shortDay(at)) + '</td><td class="cell-now">' + esc(kind) + '</td>' +
        '<td><div class="cell-clamp-2" title="' + esc(text + (why === '' ? '' : '\n因为：' + why)) + '">' + esc(text.slice(0, 160)) + '</div>' +
        (why === '' ? '' : '<div class="field-hint cell-clamp-1">因为：' + esc(why.slice(0, 80)) + '</div>') + '</td>' +
        '<td class="cell-now">' + esc(heat) + '</td><td class="cell-now">' + ctrl + '</td></tr>'
    })
    return '<h3>' + selfRef() + '的日记 · 随手记</h3>' +
      '<p>私人记录：只在面板和显式 scope: mind 里出现；自动演化走念头整理线（成熟簇由模型整理），普通记忆整理不碰它，也不会自动搬进对话。</p>' +
      mindStatusHtml(memory && memory.mindStatus) +
      '<p class="field-hint">一页 ' + MIND_PAGE + ' 条，收起的排在后面；收起只是压到后面，记录还在。</p>' +
      noticeBlock(notices, 'memory-mind') +
      table(['日期', '类型', '内容', '翻看', '操作'], rows, '日记还是空的。', { widths: ['84px', '56px', 'auto', '64px', '230px'], className: 'fit' }) +
      pagerHtml('memory-mind-page', page, pages, list.length, '条')
  }

  
  function subjectiveHtml(memory) {
    var hidden = ['disposition.initiative', 'disposition.warmth', 'disposition.curiosity']
    var list = ((memory && memory.subjectiveCurrent) || []).filter(function (item) {
      return item && hidden.indexOf(item.key) === -1
    })
    var rows = list.map(function (item) {
      var value = String(item.value)
      return '<tr><td class="cell-now">' + esc(item.key) + '</td>' +
        '<td><div class="cell-clamp-2" title="' + esc(value) + '">' + esc(value) + '</div></td>' +
        '<td class="cell-now">' + esc(fmtDateTime(item.at)) + '</td></tr>'
    })
    return '<h3>主观标注</h3><p>每个 key 的当前值，日期是最后一次写入。</p>' +
      table(['key', '值', '日期'], rows, '还没有主观标注。用 /persona feed 喂一句话试试。', { widths: ['120px', 'auto', '148px'], className: 'fit' })
  }

  function recentHtml(memory) {
    var list = (memory && memory.recent) || []
    var pageSize = Math.max(1, num(memory && memory.recentLimit, 20))
    var total = num(memory && memory.recentTotal, list.length)
    
    var page = Math.max(0, Math.floor(num(memory && memory.recentPage)))
    var pages = Math.max(1, Math.ceil(total / pageSize))
    var rows = list.map(function (item) {
      var text = String(item.text)
      
      var think = item.kind === 'action-taken' && item.think ? String(item.think) : ''
      var title = think === '' ? '' : ' title="' + esc(think) + '"'
      return '<tr><td class="cell-now">' + esc(fmtTime(item.at)) + '</td><td class="cell-now">' + esc(item.kind) + '</td>' +
        '<td><div class="cell-clamp-2"' + title + '>' + esc(text.slice(0, 160)) + '</div></td></tr>'
    })
    return '<h3>聊天记录</h3><p>最新在前。一页 ' + pageSize + ' 条，翻页看更早的。</p>' +
      table(['时间', '类型', '内容'], rows, '还没有记录。', { widths: ['92px', '132px', 'auto'], className: 'fit' }) +
      pagerHtml('memory-recent-page', page, pages, total, '条')
  }

  
  function fileDateOf(item) {
    var matched = /^(\d{4})\/(\d{2})\/(\d{2})\//.exec(String(item.path || ''))
    if (matched) return [matched[1], matched[2], matched[3]]
    
    var at = new Date(item.at)
    if (Number.isNaN(at.getTime())) return ['未知', '00', '00']
    var pad = function (n) { return (n < 10 ? '0' : '') + n }
    return [String(at.getFullYear()), pad(at.getMonth() + 1), pad(at.getDate())]
  }

  
  function fileClip(value, max) {
    var text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim()
    return text.length > max ? text.slice(0, max) + '…' : text
  }

  function fileCardHtml(item) {
    var id = esc(item.id)
    var thumb = item.kind === 'image'
      ? '<img src="/api/dsh-an-persona/files/' + id + '" alt="" loading="lazy" decoding="async">'
      : '<span class="file-ext">' + esc((String(item.name).split('.').pop() || '文件').toUpperCase().slice(0, 4)) + '</span>'
    return '<button class="file-card" type="button" data-settings-action="file-view" data-value="' + id + '"' +
      ' title="' + esc(item.name) + '">' +
      '<span class="file-thumb' + (item.kind === 'image' ? ' img' : '') + '">' + thumb + '</span>' +
      '<span class="file-name">' + esc(item.name) + '</span>' +
      '<span class="file-meta mono">' + esc(bytesText(item.bytes)) + ' · ' + esc(fmtTime(item.at)) + '</span>' +
      (item.caption ? '<span class="file-caption">' + esc(fileClip(item.caption, 120)) + '</span>' : '') +
      (item.context ? '<span class="file-context">当时说：' + esc(fileClip(item.context, 100)) + '</span>' : '') +
      (item.excerpt ? '<span class="file-excerpt">开头：' + esc(fileClip(item.excerpt, 120)) + '</span>' : '') +
      (Array.isArray(item.learned) && item.learned.length > 0
        ? '<span class="file-learned">学到：' + esc(item.learned.map(function (one) { return one.title }).join('、')) + '</span>'
        : '') +
      '</button>'
  }

  function filesHtml(data, ui, notices) {
    var list = Array.isArray(data && data.files) ? data.files : []
    var root = (data && data.root) || ''
    var head = '<h3>聊天附件存档</h3><p>' +
      (list.length === 0
        ? '还没有存档的附件。聊天里发一张图或一个文件，它就会落到下面这个目录。'
        : '共 ' + list.length + ' 个 · ' + esc(bytesText(list.reduce(function (sum, item) { return sum + num(item.bytes) }, 0))) +
          '，按发送日期分目录。内容按 sha256 命名，改不动也删不混。') +
      '</p>' +
      (root ? '<div class="field-hint mono">存档位置 ' + esc(root) + '</div>' : '') +
      '<div class="form-actions"><button class="quick-btn" type="button" data-settings-action="refresh-files">重新扫描</button>' +
      (ui && ui.filesNote ? tag(ui.filesNote) : '') + '</div>'
    if (list.length === 0) return head + noticeBlock(notices, 'files')
    var openMap = (ui && ui.filesOpen) || {}
    
    var years = []
    var yearAt = {}
    list.forEach(function (item) {
      var parts = fileDateOf(item)
      var yKey = parts[0], mKey = parts[0] + '/' + parts[1], dKey = mKey + '/' + parts[2]
      if (!yearAt[yKey]) { yearAt[yKey] = { key: yKey, months: [], index: {} }; years.push(yearAt[yKey]) }
      var year = yearAt[yKey]
      if (!year.index[mKey]) { year.index[mKey] = { key: mKey, days: [], index: {} }; year.months.push(year.index[mKey]) }
      var month = year.index[mKey]
      if (!month.index[dKey]) { month.index[dKey] = { key: dKey, day: parts[2], files: [] }; month.days.push(month.index[dKey]) }
      month.index[dKey].files.push(item)
    })
    
    var newest = fileDateOf(list[0])
    var isOpen = function (key, fallback) {
      return Object.prototype.hasOwnProperty.call(openMap, key) ? openMap[key] === true : fallback
    }
    var html = years.map(function (year) {
      var yearOpen = isOpen(year.key, year.key === newest[0])
      var monthHtml = year.months.map(function (month) {
        var monthOpen = isOpen(month.key, month.key === newest[0] + '/' + newest[1])
        var dayHtml = month.days.map(function (day) {
          var dayOpen = isOpen(day.key, day.key === newest[0] + '/' + newest[1] + '/' + newest[2])
          return '<details class="file-day" data-file-group="' + esc(day.key) + '"' + (dayOpen ? ' open' : '') + '>' +
            '<summary>' + esc(day.day) + ' 日 · ' + day.files.length + ' 个</summary>' +
            '<div class="file-grid">' + day.files.map(fileCardHtml).join('') + '</div>' +
            '</details>'
        }).join('')
        return '<details class="file-month" data-file-group="' + esc(month.key) + '"' + (monthOpen ? ' open' : '') + '>' +
          '<summary>' + esc(month.key.split('/')[1]) + ' 月 · ' + month.days.reduce(function (sum, day) { return sum + day.files.length }, 0) + ' 个</summary>' +
          dayHtml + '</details>'
      }).join('')
      return '<details class="file-year" data-file-group="' + esc(year.key) + '"' + (yearOpen ? ' open' : '') + '>' +
        '<summary>' + esc(year.key) + ' 年 · ' + year.months.reduce(function (sum, month) {
          return sum + month.days.reduce(function (inner, day) { return inner + day.files.length }, 0)
        }, 0) + ' 个</summary>' + monthHtml + '</details>'
    }).join('')
    return head + '<div class="file-tree">' + html + '</div>' + noticeBlock(notices, 'files')
  }

  
  function filePreviewHtml(item) {
    if (!item) return ''
    var id = esc(item.id)
    var src = '/api/dsh-an-persona/files/' + id
    if (item.kind === 'image') {
      return '<img class="lightbox-img" src="' + src + '" alt="' + esc(item.name) + '">'
    }
    if (item.kind === 'text') {
      return '<pre class="lightbox-text" id="fileTextBody">读取中…</pre>'
    }
    return '<p class="field-hint">这类文件没法在面板里预览，用系统程序打开看。</p>'
  }

  
  function learnOrigin(item) {
    var source = (item && item.source) || {}
    if (source.kind === 'url') return '网页：' + String(source.name || '') + (source.url ? ' · ' + source.url : '')
    if (source.kind === 'attachment') return '附件：' + String(source.name || '')
    if (source.kind === 'search') {
      var links = Array.isArray(source.sources) ? source.sources : []
      var listed = links.slice(0, 4).map(function (link) {
        return String(link.title || '') + ' ' + String(link.url || '')
      }).join('；')
      return '搜索：' + String(source.keyword || source.name || '') + '（' + links.length + ' 条来源' +
        (links.length === 0 ? '，待核实' : '') +
        (listed ? '：' + listed + (links.length > 4 ? '…' : '') : '') + '）'
    }
    if (source.kind === 'local') return '本地文件：' + String(source.path || source.name || '')
    if (source.kind === 'digest') return '主题整理：' + String(source.name || '')
    return '他给的一段话'
  }

  function learnCardHtml(item, ui) {
    var id = esc(item.id)
    var confirming = ui && ui.learnConfirm === item.id
    var rows = [['心得', item.insight], ['想法', item.idea], ['用法', item.usage]]
      .filter(function (pair) { return pair[1] })
      .map(function (pair) {
        return '<div class="learn-row"><span class="learn-label">' + pair[0] + '</span>' +
          '<span>' + esc(fileClip(pair[1], 400)) + '</span></div>'
      }).join('')
    var tags = Array.isArray(item.tags) && item.tags.length > 0
      ? '<span class="learn-tags">' + item.tags.map(function (tagText) {
          return '<span class="learn-tag">#' + esc(tagText) + '</span>'
        }).join('') + '</span>'
      : ''
    var badge = item.kind === 'digest' ? '<span class="learn-tag on">主题整理</span>' : ''
    if (item.sourceMissing === true) badge += '<span class="learn-tag on">0源待核实</span>'
    var topicLine = (item.seriesLabel || item.topicLabel)
      ? '<div class="learn-topic-line">' + esc([item.seriesLabel, item.topicLabel].filter(Boolean).join(' / ')) + '</div>'
      : ''
    var refs = item.kind === 'digest' && Array.isArray(item.sourceRefs) && item.sourceRefs.length > 0
      ? '<div class="learn-source">由 ' + num(item.sourceRefs.length) + ' 条原始学问整理</div>'
      : ''
    return '<article class="learn-card">' +
      '<header class="learn-head"><h4>' + esc(item.title) + '</h4>' +
      '<span class="learn-time mono">' + esc(fmtDateTime(item.at)) + '</span></header>' + topicLine +
      '<p class="learn-body' + (item.kind === 'digest' ? ' digest' : '') + '">' + esc(item.content) + '</p>' + rows +
      '<div class="learn-source">来源：' + esc(learnOrigin(item)) +
      (item.focus ? ' · 当时觉得：' + esc(fileClip(item.focus, 120)) : '') + '</div>' + refs + badge + tags +
      (item.kind === 'digest' ? '' :
        '<div class="form-actions">' +
        '<button class="quick-btn' + (confirming ? ' on' : '') + '" type="button" data-settings-action="learn-remove" data-value="' + id + '">' +
        (confirming ? '确认删除' : '删除') + '</button>' +
        (confirming ? '<button class="quick-btn" type="button" data-settings-action="learn-cancel">取消</button>' : '') +
        '</div>') + '</article>'
  }

  function learnTopicsHtml(autoStatus) {
    var topics = Array.isArray(autoStatus && autoStatus.topics) ? autoStatus.topics : []
    var statusLabels = { active: '进行中', parked: '等待恢复', closed: '已退休' }
    var stopLabels = {
      depth: '到轮数上限', stalled: '连续无推进（旧）', series: '系列到上限', done: '问题答完',
      migrated: '旧茶线迁移', quota: '等空位暂停', source: '搜索源故障', saturated: '连续无推进',
      unsearchable: '搜不到可用来源'
    }
    var sourceDown = !!(autoStatus && autoStatus.sourceState === 'down')
    var sourceBanner = sourceDown
      ? '<p class="field-hint">搜索源故障：题目保持不动，' +
        (autoStatus.sourceRetryAt ? '约 ' + fmtDateTime(autoStatus.sourceRetryAt) + ' 再试' : '等待下一次真实运行') +
        (autoStatus.sourceError ? '（' + esc(String(autoStatus.sourceError)) + '）' : '') + '。</p>'
      : ''
    var rows = topics.slice(0, 8).map(function (topic) {
      var open = Array.isArray(topic.openQuestions) ? topic.openQuestions.slice(0, 2) : []
      return '<div class="learn-topic">' +
        '<div class="stat-line"><strong>' + esc(topic.label || topic.id) + '</strong>' +
        tag(topic.status === 'closed' && topic.retryAt ? '冷却中' : (statusLabels[topic.status] || topic.status || '')) +
        tag((topic.seriesLabel || '') + ' · ' + (topic.domain || '')) +
        tag(num(topic.depth) + '/' + num(topic.depthBudget) + ' 轮') +
        (num(topic.stalled) > 0 ? tag('无推进 ' + num(topic.stalled) + ' 次') : '') +
        (num(topic.sourceMisses) > 0 ? tag('0 源 ' + num(topic.sourceMisses) + ' 次') : '') +
        (topic.stopReason ? tag('停因：' + (stopLabels[topic.stopReason] || topic.stopReason)) : '') +
        (topic.status !== 'active' && topic.stopReason === 'quota' ? tag('有空位就恢复')
          : topic.status !== 'active' && topic.stopReason === 'source' ? tag('源恢复就恢复')
          : topic.retryAt ? tag('自动恢复 ' + fmtDateTime(topic.retryAt)) : '') +
        (topic.digestError ? tag('整理受阻，会自动重试') : '') +
        '</div>' +
        '<div class="field-hint">' + esc(topic.question || '') + '</div>' +
        (open.length === 0 ? '' : '<div class="field-hint">还空着：' + esc(open.join('；')) + '</div>') +
        '</div>'
    }).join('')
    return '<div class="box learn-overview-box"><h3>学习主题</h3>' +
      '<p>' + selfRef() + '手上的主题板：active 最多 3 个，按最久没碰的轮换；关掉的题也会按下一恢复时刻自动回来，不永久关闭；积压的学问整理优先于开新题。</p>' +
      sourceBanner +
      (rows === ''
        ? '<div class="field-hint">还没有主题板记录；开始自主学习后，' + selfRef() + '手上的题会显示在这里。</div>'
        : '<div class="learn-topics">' + rows + '</div>') +
      '</div>'
  }

  function learnHtml(data, ui, notices) {
    var list = Array.isArray(data && data.entries) ? data.entries : []
    var LEARN_PAGE = 10
    var pages = Math.max(1, Math.ceil(list.length / LEARN_PAGE))
    var page = Math.min(Math.max(0, Math.floor(num(ui && ui.learnPage))), pages - 1)
    var status = (data && data.status) || {}
    var auto = (data && data.auto) || {}
    var autoStatus = (data && data.autoStatus) || {}
    var busy = ui && ui.learnBusy === true
    var mode = ui && (ui.learnMode === 'search' || ui.learnMode === 'local') ? ui.learnMode : 'text'
    var savedFolder = auto && typeof auto.localFolder === 'string' ? auto.localFolder : ''
    var folder = ui && typeof ui.learnFolder === 'string' ? ui.learnFolder : savedFolder
    var autoKeywords = Array.isArray(auto.keywords) ? auto.keywords.join('\n') : ''
    var keywordDraft = ui && typeof ui.learnKeywords === 'string' ? ui.learnKeywords : autoKeywords
    var autoOn = auto.enabled === true
    var autoSearch = auto.searchEnabled !== false
    var autoFolder = auto.folderEnabled === true
    var autoFolderPath = savedFolder
    var autoLog = (autoStatus.lastRunAt ? tag('上次自主学习：' + fmtDateTime(autoStatus.lastRunAt)) : '') +
      (autoStatus.nextAt ? tag('下次：' + fmtDateTime(autoStatus.nextAt)) : '') +
      (autoStatus.lastSource === 'local'
        ? tag('上次学习的文件夹：' + (autoStatus.lastFolder || autoFolderPath || '未记录'))
        : autoStatus.lastKeyword ? tag('上次搜的关键字：' + autoStatus.lastKeyword) : '') +
      (autoStatus.lastTopicLabel ? tag('上次推进的主题：' + autoStatus.lastTopicLabel) : '') +
      (autoStatus.lastModel ? tag('上次模型：' + autoStatus.lastModel) : '') +
      (autoStatus.sourceState === 'down'
        ? tag('搜索源：故障' + (autoStatus.sourceRetryAt ? '，' + fmtDateTime(autoStatus.sourceRetryAt) + ' 再试' : ''))
        : '') +
      (autoStatus.lastError ? tag('自主学习最近失败：' + String(autoStatus.lastError)) : '')
    var topicBoard = learnTopicsHtml(autoStatus)
    var mergeLabels = { keep: '自动合并' }
    var merges = Array.isArray(status.recentMerges) ? status.recentMerges : []
    var mergeBox = '<div class="box learn-overview-box"><h3>最近整理</h3>' +
      '<p>相似学问自动合并的最近记录：主条保留，其余软并入，不删原始正文。</p>' +
      (merges.length === 0
        ? '<div class="field-hint">还没有自动合并记录。</div>'
        : '<div class="learn-merges">' + merges.slice().reverse().map(function (item) {
            return '<div class="learn-merge">' +
              '<div class="stat-line"><span>' + esc(fmtTime(item.at) + ' · ' + (mergeLabels[item.decision] || item.decision) + ' · ' + (Array.isArray(item.refs) ? item.refs.length : 0) + ' 条') + '</span></div>' +
              '<div class="field-hint">' + esc(item.note || '') + '</div>' +
              '</div>'
          }).join('') + '</div>') +
      '</div>'
    var head = '<h3>学问</h3><p>' + selfRef() + '自己学来的东西：不是原文存档，是蒸馏后的标题、内容、心得、想法、用法。' +
      '聊天里' + selfRef() + '判断一份材料以后用得上就会学；这里能学一段文本、按关键词调用宿主搜索，' +
      '或从你选的本地文件夹里挑没看过的文件学。' +
      '传的附件只有真的学成了才进附件库，学不成不留。' +
      (num(status.count) > 0 ? ' 目前 ' + num(status.count) + ' 条。' : ' 目前还是空的。') + '</p>' +
      (status.lastError ? tag('上次失败：' + String(status.lastError.message || '')) : '') +
      (mode === 'local'
        ? '<div class="form-row"><label class="form-label" for="learnFolder">文件夹</label>' +
          '<div class="stat-line learn-folder-row" style="margin:0">' +
          '<input class="form-input" id="learnFolder" type="text" data-settings-input="learn-folder"' +
          ' value="' + esc(folder) + '" placeholder="选一个文件夹，或直接粘贴绝对路径">' +
          '<button class="quick-btn" type="button" data-settings-action="learn-pick-folder">选择文件夹…</button>' +
          '</div><div class="form-hint">只读这个文件夹里的文本文件（最多往下 3 层），看过的按账本跳过；' +
          '每次' + selfRef() + '按文件名挑自己感兴趣的最多两份。</div></div>'
        : '<div class="form-row"><label class="form-label" for="learnDrop">' +
          (mode === 'search' ? '关键词' : '网址、一段话或附件') + '</label>' +
          '<textarea class="form-textarea learn-drop-box" id="learnDrop" rows="3" data-settings-input="learn-input"' +
          ' placeholder="' + (mode === 'search'
            ? '输入要搜的关键词，例如：认知偏差 决策；' + selfRef() + '会先在主题板开题，再读结果列表整合成一篇心得'
            : '贴一个 http(s) 网址，或一段值得记住的话（四千字以内）；也可以把文本文件拖进来') + '">' +
          esc((ui && ui.learnInput) || '') + '</textarea></div>') +
      '<div class="form-actions learn-tools">' +
      '<input class="learn-file" id="learnFile" type="file" data-settings-input="learn-file"' +
      ' aria-label="选择要学的附件" />' +
      '<label class="quick-btn" for="learnFile">选择附件</label>' +
      '<button class="quick-btn" type="button" data-settings-action="learn-paste">粘贴</button>' +
      '<button class="quick-btn" type="button" data-settings-action="learn-clear">清空</button>' +
      '<select class="form-input learn-mode" data-settings-input="learn-mode" aria-label="学习来源">' +
      '<option value="text"' + (mode === 'text' ? ' selected' : '') + '>文本</option>' +
      '<option value="search"' + (mode === 'search' ? ' selected' : '') + '>搜索</option>' +
      '<option value="local"' + (mode === 'local' ? ' selected' : '') + '>本地</option>' +
      '</select>' +
      '<button class="quick-btn' + (busy ? '' : ' on') + '" type="button" data-settings-action="learn-add"' +
      (busy ? ' disabled' : '') + '>' + (busy ? '正在蒸馏…' : '学一个') + '</button>' +
      '<button class="quick-btn" type="button" data-settings-action="refresh-learn">重新读取</button>' +
      '</div>' +
      (ui && ui.learnNote ? tag(ui.learnNote) : '') +
      '<div class="group-name">自主学习</div>' +
      '<div class="learn-auto-toggles">' +
      toggleInput('learn:auto', '自主学习', autoOn, '开着' + selfRef() + '隔一段时间自己找材料学一篇；下面两种来源可以单独开，也可以都开') +
      toggleInput('learn:autoSearch', '搜索学习', autoSearch, '用宿主的联网搜索读结果列表，整合成一篇再入库') +
      toggleInput('learn:autoFolder', '文件夹学习', autoFolder,
        autoFolderPath === ''
          ? '先在「本地」模式里选一个文件夹；选完路径会自动保存'
          : '翻这个文件夹，挑' + selfRef() + '感兴趣或没看过的文件；当前：' + autoFolderPath) +
      '</div>' +
      (autoSearch && autoFolder
        ? '<div class="form-hint">搜索和文件夹都开着：每轮由' + selfRef() + '自己选一条来源，不用你指定。</div>'
        : '') +
      '<div class="form-grid">' +
      field('隔多久学一次', '首次开启也先等满一个间隔；改完下一分钟生效', numberInput('learn:autoInterval', '隔多久学一次', num(auto.intervalMinutes, 60), 5, 1440, '分钟')) +
      field('固定关键字', '逗号或换行分开，最多 8 个；每个词在主题板上开一题，同时最多 3 条在挖，按题轮着挖', '<textarea class="form-textarea" rows="2"' +
        ' data-settings-input="learn-keywords" placeholder="例如：认知偏差\n谈判 心理" aria-label="固定关键字">' +
        esc(keywordDraft) + '</textarea>') +
      '</div>' +
      toggleInput('learn:self', '自己想关键字', auto.inventKeyword === true, '开着' + selfRef() + '按当前主题的开放问题想关键词；最近学过只用来避免重复，不再决定选题。关掉就只按固定关键字开的题挖') +
      autoLog
    var optionsBox = '<div class="box">' + head + '</div>'
    var overview = '<div class="learn-overview">' + topicBoard + mergeBox + '</div>'
    var listBox = '<div class="box"><h3>学问列表</h3>' +
      (list.length === 0
        ? '<p>还没有学问。上面学一段、搜一次，或开自主学习，' + selfRef() + '学到的会按时间排在这里。</p>'
        : '<div class="learn-list">' +
          list.slice(page * LEARN_PAGE, page * LEARN_PAGE + LEARN_PAGE).map(function (item) {
            return learnCardHtml(item, ui)
          }).join('') + '</div>' +
          pagerHtml('learn-page', page, pages, list.length, '条')) +
      noticeBlock(notices, 'learn') + '</div>'
    return optionsBox + overview + listBox
  }

  function backupActionsHtml(backup, notices) {
    var data = backup || {}
    var settings = data.settings || {}
    var days = num(settings.autoDays)
    var autoOn = days > 0
    
    
    
    var last = Date.parse(data.lastAutoAt || '')
    var nextAt = autoOn && Number.isFinite(last) ? new Date(last + days * 86400000).toISOString() : ''
    return '<h3>备份与恢复</h3><p>打包 persona.db（唯一真源）、设置文件与聊天附件（files/）；归档目录与日志不进备份。</p>' +
      '<div class="form-actions">' +
      '<button class="quick-btn on" type="button" data-settings-action="create-backup">立即备份</button>' +
      (autoOn
        ? (nextAt ? tag('下次自动：' + fmtDateTime(nextAt)) : tag('自动备份已开启'))
        : tag('自动备份未开启')) +
      (data.lastAutoAt ? tag('上次自动：' + fmtDateTime(data.lastAutoAt)) : '') +
      '</div>' + noticeBlock(notices, 'backup-actions')
  }

  function backupSettingsHtml(backup, notices) {
    var data = backup || {}
    var settings = data.settings || {}
    return '<h3>备份设置</h3>' +
      '<div class="form-grid">' +
      field('自动间隔', '默认 7 天；0 = 关闭自动备份', numberInput('backup:autoDays', '自动间隔', num(settings.autoDays, 7), 0, 30, '天')) +
      field('保留份数', '', numberInput('backup:keep', '保留份数', num(settings.keep, 3), 1, 50, '份')) +
      '<div class="form-row"><label class="form-label" for="backupDir">备份到</label>' +
      '<div class="stat-line" style="margin:0">' +
      '<input class="form-input" id="backupDir" type="text" data-settings-input="backup-dir" value="' + esc(settings.dir || '') + '"' +
      ' placeholder="留空 = 数据目录下的 backups">' +
      '<button class="quick-btn" type="button" data-settings-action="pick-backup-dir">选择目录…</button>' +
      '</div></div>' +
      '</div>' + noticeBlock(notices, 'backup-settings')
  }

  function backupRestoreHtml(backup, ui, notices) {
    var data = backup || {}
    var backups = Array.isArray(data.backups) ? data.backups : []
    var pickId = ui.backupPick || (backups.length > 0 ? backups[0].id : '')
    var picked = null
    for (var i = 0; i < backups.length; i += 1) if (backups[i].id === pickId) picked = backups[i]
    var armed = ui.restoreArm === true
    var options = backups.length === 0
      ? '<option value="">还没有备份</option>'
      : backups.map(function (item) {
        return '<option value="' + esc(item.id) + '"' + (item.id === pickId ? ' selected' : '') + '>' +
          esc(item.id) + '（' + esc(reasonLabel(item.reason)) + '，' + esc(fmtDateTime(item.at)) + '，' + num(item.fileCount) + ' 个文件）</option>'
      }).join('')
    var scopes = [['all', '全部'], ['memory', '仅记忆'], ['settings', '仅设置']].map(function (pair) {
      return '<button class="quick-btn' + (ui.backupScope === pair[0] ? ' on' : '') + '" type="button"' +
        ' data-settings-action="backup-scope" data-value="' + pair[0] + '">' + pair[1] + '</button>'
    }).join('')
    var hint = armed
      ? '将恢复 ' + (picked ? picked.id : '（未选择）') + ' 的' +
        (ui.backupScope === 'memory' ? '记忆与附件' : ui.backupScope === 'settings' ? '设置' : '全部数据（记忆、附件与设置）') +
        '。恢复前会自动备份当前数据，随时可反悔。'
      : '只覆盖备份里有的文件；备份之后新产生的记忆不会被抹掉。「仅记忆」含聊天附件（files/）。'
    var actions = armed
      ? '<button class="quick-btn on" type="button" data-settings-action="backup-restore"' + (pickId === '' ? ' disabled' : '') + '>确认恢复</button>' +
        '<button class="quick-btn" type="button" data-settings-action="backup-cancel">取消</button>'
      : '<button class="quick-btn" type="button" data-settings-action="backup-arm"' + (pickId === '' ? ' disabled' : '') + '>恢复</button>'
    return '<h3>恢复</h3><p>恢复是唯一能覆盖记忆的动作，所以保留二次确认。</p>' +
      '<div class="form-grid">' +
      '<div class="form-row"><label class="form-label" for="backupPick">备份</label>' +
      '<select class="form-select" id="backupPick" data-settings-select="backup-pick">' + options + '</select></div>' +
      '<div class="form-row"><span class="form-label">范围</span><div class="mode-row">' + scopes + '</div></div>' +
      '</div>' +
      '<div class="form-actions">' + actions + '</div>' +
      '<p>' + esc(hint) + '</p>' + noticeBlock(notices, 'backup-restore')
  }

  function backupListHtml(backup, ui, notices) {
    var data = backup || {}
    var state = ui || {}
    var backups = Array.isArray(data.backups) ? data.backups.slice(0, 8) : []
    var head = '<h3>备份列表</h3>'
    if (backups.length === 0) {
      return head + '<p>还没有备份。点上面的「立即备份」建第一份。</p>' + noticeBlock(notices, 'backup-list')
    }
    
    return head +
      table(['编号', '时间', '原因', '操作', '文件'], backups.map(function (item) {
        var armed = state.backupRemove === item.id
        var action = armed
          ? '<div class="btn-row"><button class="quick-btn danger" type="button" data-settings-action="backup-remove-confirm" data-value="' + esc(item.id) + '">确认删除</button>' +
            '<button class="quick-btn" type="button" data-settings-action="backup-remove-cancel">取消</button></div>'
          : '<div class="btn-row"><button class="quick-btn danger" type="button" data-settings-action="backup-remove" data-value="' + esc(item.id) + '" title="删除这份备份及其文件">删除</button></div>'
        return '<tr><td class="cell-now">' + esc(item.id) + '</td><td class="cell-now">' + esc(fmtDateTime(item.at)) + '</td>' +
          '<td><div class="cell-clamp-2" title="' + esc(reasonLabel(item.reason)) + '">' + esc(reasonLabel(item.reason)) + '</div></td>' +
          '<td class="cell-now">' + action + '</td>' +
          '<td class="cell-now">' + num(item.fileCount) + ' 个 · ' + esc(bytesText(item.totalBytes)) + '</td></tr>'
      }), '还没有备份。', { className: 'backup-list' }) + noticeBlock(notices, 'backup-list')
  }

  function pluginStateTag(state, reason) {
    if (state === 'mounted') return tag('已挂载', true)
    if (state === 'disabled') return tag('已停用')
    if (state === 'error') return tag('失败：' + (reason || '未知原因'), false)
    return tag('加载中')
  }

  
  function pluginSwitchHtml(item) {
    var enabled = item.enabled !== false
    var title = item.title === '' ? item.id : item.title
    return '<button class="switch" type="button" role="switch" aria-checked="' + enabled +
      '" aria-label="' + esc((enabled ? '停用 ' : '启用 ') + title) +
      '" data-settings-action="plugin-toggle" data-value="' + esc(item.id) +
      '" title="' + esc((enabled ? '停用 ' : '启用 ') + title) + '">' +
      '<span class="sr-only">' + (enabled ? '停用' : '启用') + '</span></button>'
  }

  function pluginsFormHtml(plugins, notices) {
    var data = plugins || {}
    var entries = Array.isArray(data.entries) ? data.entries : []
    var max = num(data.max, 16)
    return '<h3>安装子插件</h3>' +
      '<p>上传 <code>.tgz</code>（<code>npm pack</code> 产物）或单个 <code>.js/.mjs/.cjs</code>，也可以把包直接拖进下面的框。' +
      'tgz 里的 package.json 要有 <code>dsh.persona</code> 段（id、title、entry 等，见下方规范）；' +
      '装好立刻挂载并进入' + selfRef() + '的能力，不需要再填模块名。停用、卸载也在这里。</p>' +
      '<div class="form-row"><div class="plugin-drop" id="pluginDrop">' +
      '<div class="field-name">安装包</div>' +
      '<div class="field-hint">拖到这里，或点击选择 .tgz / .tar.gz / .js / .mjs / .cjs，最大 8 MB</div>' +
      '<input class="form-input" id="pluginFile" type="file" accept=".tgz,.tar.gz,.js,.mjs,.cjs"></div></div>' +
      '<div class="form-actions"><button class="quick-btn on" type="button" data-settings-action="plugin-install">安装</button>' +
      tag('已安装 ' + entries.length + ' / ' + max) +
      '<button class="quick-btn" type="button" data-settings-action="refresh-plugins">刷新</button></div>' +
      noticeBlock(notices, 'plugins') +
      '<h4>包规范</h4>' +
      '<p class="field-hint">package.json 的 <code>dsh.persona</code>：<code>id</code>（小写字母数字连字符，≤32）、' +
      '<code>title</code>、<code>version</code>、<code>description</code>、<code>entry</code>（包内相对路径，缺省取 main/module/index.js）、' +
      '<code>config</code>（默认配置，≤8 KB）、<code>capabilities</code>（能力标签，≤16 条）。' +
      '入口导出 Cordis 插件函数即可；挂载时 <code>config.$persona</code> 给出 id、聊天读写、动作注册、log 与主库状态 store。' +
      '包落在 <code>&lt;插件包根&gt;/plugins/&lt;id&gt;/</code>；运行时小状态写主库 <code>subplugin_state</code>，不再另开插件数据目录。</p>'
  }

  
  var PLUGIN_FIELD_META = {
    botToken: { label: '微信机器人令牌', hint: '扫码登录后自动填写；手动改时要确认这个令牌仍然有效。' },
    ilinkUserId: { label: '绑定的微信用户 ID', hint: '扫码后自动填写，指向已登录的微信号。' },
    ilinkBotId: { label: '微信机器人 ID', hint: '扫码后自动填写，指向这个机器人实例。' },
    baseUrl: { label: '微信服务地址', hint: '微信 iLink 服务地址，通常不用改。' },
    channelVersion: { label: '微信通道版本', hint: '协议版本，保持默认即可。' },
    apiTimeoutMs: { label: '接口超时（毫秒）', hint: '单次请求最多等多久；网络慢可以调大。' },
    pollTimeoutMs: { label: '收消息等待时长（毫秒）', hint: '每次收消息最多等多久，超时后自动重试。' },
    typingTimeoutMs: { label: '“正在输入”显示时长（毫秒）', hint: '发出“正在输入”后最多保留多久。' },
    typingRefreshMs: { label: '“正在输入”刷新间隔（毫秒）', hint: '对方看到的状态多久刷新一次。' },
    pollRetryMs: { label: '收消息重试间隔（毫秒）', hint: '收消息失败后隔多久再试。' },
    maxReplyChars: { label: '单条回复字数上限', hint: '一条消息最多写多少字，超出的部分会按平台限制处理。' },
    typing: { label: '发送“正在输入”状态', hint: '开启后，回复前对方能看到“正在输入”。' },
    stripMarkdown: { label: '自动去掉 Markdown 符号', hint: '发送前去掉 **、` 等符号，避免平台原样显示。' },
    appId: { label: 'QQ 机器人 AppID', hint: 'QQ 开放平台给的机器人身份，扫码后自动填写。' },
    clientSecret: { label: 'QQ 机器人密钥', hint: 'QQ 开放平台给的密钥，扫码后自动填写。' },
    intents: { label: '接收的事件类型', hint: '默认值已经包含单聊和群聊 @；不懂就保持默认。' },
    apiBase: { label: 'QQ 接口地址', hint: 'QQ 机器人接口地址，通常不用改。' },
    gatewayUrl: { label: 'QQ 网关地址', hint: '留空由程序自动获取；只有私有部署才需要手填。' },
    shardIndex: { label: '分片序号', hint: '单机部署填 0；多分片时填当前这一片的编号。' },
    shardCount: { label: '分片总数', hint: '单机部署填 1；多分片时填一共几片。' },
    tokenRefreshAheadMs: { label: '令牌提前刷新（毫秒）', hint: '令牌到期前多久自动换新，避免请求突然失效。' },
    reconnectMaxDelayMs: { label: '重连最长等待（毫秒）', hint: '断线后最长等多久再重连。' },
    replyAll: { label: '群里没 @ 也回复', hint: '关闭时只回 @ ' + selfRef() + '的消息；开启后群聊里每句都回。' },
    maxReplySegments: { label: '单次最多分几段', hint: '一条回复最多拆成几段发送，避免刷屏。' },
  }

  function pluginFieldMeta(key) {
    return PLUGIN_FIELD_META[key] || { label: key, hint: '', unknown: true }
  }

  
  function pluginConfigField(key, value) {
    var escapedKey = esc(key)
    var meta = pluginFieldMeta(key)
    var label = '<span class="form-label' + (meta.unknown ? ' mono' : '') + '">' + esc(meta.label) + '</span>'
    var hint = meta.hint ? '<p class="field-hint">' + esc(meta.hint) + '</p>' : ''
    if (typeof value === 'boolean') {
      return '<div class="form-row">' + label +
        '<label class="plugin-check"><input type="checkbox" data-plugin-key="' + escapedKey + '" data-plugin-type="boolean"' +
        (value ? ' checked' : '') + '> <span>启用</span></label>' + hint + '</div>'
    }
    if (typeof value === 'number') {
      return '<div class="form-row">' + label +
        '<input class="form-input mono" type="number" step="any" data-plugin-key="' + escapedKey +
        '" data-plugin-type="number" value="' + esc(value) + '">' + hint + '</div>'
    }
    if (typeof value === 'string') {
      var secret = /(secret|token|password)/i.test(key)
      return '<div class="form-row">' + label +
        '<input class="form-input' + (secret ? '' : ' mono') + '" type="' + (secret ? 'password' : 'text') +
        '" data-plugin-key="' + escapedKey + '" data-plugin-type="string" value="' + esc(value) +
        '" autocomplete="off" spellcheck="false">' + hint + '</div>'
    }
    return ''
  }

  
  function pluginMaintenanceHtml(item, ui) {
    var armed = ui && ui.pluginClearArm === item.id
    var clear = item.qrLogin
      ? '<button class="quick-btn danger" type="button" data-settings-action="' +
        (armed ? 'plugin-clear-account-confirm' : 'plugin-clear-account') +
        '" data-value="' + esc(item.id) + '">' + (armed ? '确认清除' : '清除账号') + '</button>'
      : ''
    return '<div class="plugin-maintenance"><div><div class="form-label">账号与默认值</div>' +
      '<p class="field-hint">恢复默认只重置下面的参数，保留登录凭据；清除账号会清掉登录凭据和本机缓存，但保留「我的账号」里的关联。</p></div>' +
      '<div class="form-actions"><button class="quick-btn" type="button" data-settings-action="plugin-reset" data-value="' + esc(item.id) + '">恢复默认</button>' +
      clear + '</div></div>'
  }

  
  function pluginQrHtml(item) {
    var login = item && item.qrLogin
    if (!login || (login.kind !== 'wechat' && login.kind !== 'qq')) return ''
    var hint = login.kind === 'qq'
      ? '用手机 QQ 扫一扫，选择要绑定的机器人。确认后自动写入 AppID / ClientSecret，并重新挂载。'
      : '用微信扫一扫，确认后自动填入机器人令牌、绑定的微信用户和机器人 ID，并重新挂载。'
    return '<div class="plugin-qr" data-qr-kind="' + esc(login.kind) + '">' +
      '<div class="plugin-qr-head"><div><div class="form-label">' + esc(login.label || '扫码登录') + '</div>' +
      '<p class="field-hint">' + esc(hint) + '</p></div>' +
      '<button class="quick-btn" type="button" data-settings-action="plugin-qr-start">获取二维码</button></div>' +
      '<div class="plugin-qr-stage" id="pluginQrStage" aria-live="polite"></div>' +
      '<p class="field-hint" id="pluginQrHint">二维码由本机生成，登录票据不会发给第三方。</p>' +
      '</div>'
  }

  function pluginSettingsHtml(item, ui) {
    var data = item || {}
    var config = data.config && typeof data.config === 'object' && !Array.isArray(data.config) ? data.config : {}
    var keys = Object.keys(config)
    var complex = keys.some(function (key) {
      var value = config[key]
      return value !== null && typeof value === 'object'
    })
    var fields = complex || keys.length === 0
      ? '<p class="field-hint">' + (complex ? '这个包的配置里有嵌套值，直接编辑 JSON。' : '这个包没有默认配置项，可以填一段 JSON。') + '</p>' +
        '<textarea class="form-textarea mono" id="pluginConfigJson" rows="10" spellcheck="false">' +
        esc(JSON.stringify(config, null, 2)) + '</textarea>'
      : keys.map(function (key) { return pluginConfigField(key, config[key]) }).join('')
    return '<div class="plugin-config-meta"><code>' + esc(data.id) + '</code>' + (data.version ? ' · v' + esc(data.version) : '') + '</div>' +
      pluginQrHtml(data) +
      pluginMaintenanceHtml(data, ui) +
      fields +
      '<p class="field-hint">保存后会重新挂载这个包，让新配置生效；配置写在设置表，不改包目录。</p>'
  }

  
  function pluginsMergeHtml(plugins) {
    var data = plugins || {}
    var seconds = Math.max(0, Math.round(num(data.mergeSeconds, 3)))
    var max = Math.max(1, Math.round(num(data.mergeMax, 10)))
    return '<h3>平台连续消息</h3>' +
      '<div class="plugin-merge">' +
      '<div class="plugin-merge-copy">' +
      '<label class="form-label" for="pluginMergeSeconds">最后一条之后等多久</label>' +
      '<p class="field-hint" id="pluginMergeHint">同一私聊里连续发来的文字，在最后一条之后等这么多秒，合成一轮再统一回复；附件也一起并入这一轮。' +
      '0 秒 = 来一条回一条。只对私聊生效，群聊不合并，避免把不同人的话拼在一起。' +
      '微信、QQ 不提供“正在输入”的信号，只能按静默时间判断。</p></div>' +
      '<div class="plugin-merge-control">' +
      '<input class="form-input mono" id="pluginMergeSeconds" type="number" min="0" max="' + max +
      '" step="1" value="' + seconds + '" aria-describedby="pluginMergeHint">' +
      '<span class="plugin-merge-unit">秒</span>' +
      '<button class="quick-btn" type="button" data-settings-action="plugin-merge-save">保存</button>' +
      '</div></div>'
  }

  function pluginsListHtml(plugins, ui) {
    var data = plugins || {}
    var entries = Array.isArray(data.entries) ? data.entries : []
    if (entries.length === 0) {
      return '<h3>已安装的子插件</h3><div class="plugin-empty">还没有安装。上传一个包，装好即生效。</div>'
    }
    var cards = entries.map(function (item) {
      var enabled = item.enabled !== false
      var kind = item.source === 'upload' ? '上传安装' : item.source === 'builtin' ? '系统内置' : '手动接入'
      var meta = esc(item.id) + (item.version ? ' · v' + esc(item.version) : '') + ' · ' + kind
      var removable = item.source !== 'builtin'
      var armed = ui && ui.pluginRemoveArm === item.id
      var hint = removable ? (enabled ? '外置插件' : '已停用 · 可卸载') : '系统内置 · 只能停用'
      return '<article class="plugin-card' + (enabled ? '' : ' is-off') + '" data-plugin-id="' + esc(item.id) + '">' +
        '<div class="plugin-card-top"><div class="plugin-card-copy">' +
        '<div class="plugin-card-title">' + esc(item.title) + '</div>' +
        '<div class="plugin-card-meta mono">' + meta + '</div>' +
        (item.description ? '<p class="plugin-card-desc">' + esc(item.description) + '</p>' : '') +
        '</div><div class="plugin-card-control">' + pluginStateTag(item.state, item.reason) + pluginSwitchHtml(item) + '</div></div>' +
        '<div class="plugin-card-foot"><span class="plugin-card-hint">' + esc(hint) + '</span>' +
        '<div class="plugin-card-actions">' +
        '<button class="quick-btn" type="button" data-settings-action="plugin-settings" data-value="' + esc(item.id) + '">设置</button>' +
        (removable
          ? '<button class="quick-btn' + (armed ? ' danger' : '') + '" type="button" data-settings-action="plugin-remove" data-value="' + esc(item.id) + '"' +
            ' title="' + esc(armed ? '确认删除包与主库状态' : '卸载这个外置插件') + '">' + (armed ? '确认卸载' : '卸载') + '</button>'
          : '') +
        '</div></div></article>'
    })
    return '<h3>已安装的子插件</h3><div class="plugin-list">' + cards.join('') + '</div>'
  }

  
  function checkLevel(check) {
    if (check.level === 'ok' || check.level === 'warn' || check.level === 'bad') return check.level
    return check.ok === false ? 'bad' : 'ok'
  }

  function doctorCounts(doctor) {
    var checks = doctor && Array.isArray(doctor.checks) ? doctor.checks : []
    var counts = { total: checks.length, ok: 0, warn: 0, bad: 0 }
    checks.forEach(function (check) { counts[checkLevel(check)]++ })
    return counts
  }

  function doctorStatus(doctor) {
    if (!doctor) return { text: '读取中', tone: '' }
    var counts = doctorCounts(doctor)
    if (counts.bad > 0) return { text: '有异常 ' + counts.bad + ' 项', tone: 'bad' }
    if (counts.warn > 0) return { text: '需注意 ' + counts.warn + ' 项', tone: 'warn' }
    if (counts.total === 0 && doctor.allOk !== true) return { text: '—', tone: '' }
    return { text: '全部通过', tone: '' }
  }

  function debugHeaderHtml(trace, doctor) {
    var stats = (trace && trace.stats) || {}
    var status = doctorStatus(doctor)
    return statCard('调试环', (stats.size === undefined ? '—' : stats.size) + '/' + (stats.capacity === undefined ? '—' : stats.capacity) + ' · ' + (stats.level || '—'), '容量与级别') +
      statCard('丢弃', stats.dropped === undefined ? '—' : stats.dropped, '环满后丢弃') +
      statCard('自检', status.text, '运行期检查', status.tone)
  }

  function doctorHtml(doctor) {
    if (!doctor) return '<h3>运行期自检</h3><p>读取中…</p>'
    var checks = Array.isArray(doctor.checks) ? doctor.checks : []
    var rows = checks.map(function (check) {
      var level = checkLevel(check)
      var label = check.label || check.name
      var mark = level === 'ok' ? '✓' : level === 'warn' ? '!' : '✕'
      return '<tr><td><span class="check-' + level + '">' + mark + '</span></td><td>' + esc(label) +
        (label === check.name ? '' : '<div class="check-key">' + esc(check.name) + '</div>') +
        '</td><td>' + esc(check.detail) + '</td></tr>'
    })
    var stamp = doctor.checkedAt
      ? '<p class="field-hint">读数于 ' + esc(fmtTime(doctor.checkedAt)) + '，每 3 秒重读；标「启动时」的项只在宿主启动那刻判定。</p>'
      : ''
    return '<h3>运行期自检</h3>' + stamp +
      '<p class="field-hint">✓ 正常；! 需注意，不影响功能；✕ 异常，功能受影响。</p>' +
      table(['', '检查项', '读数'], rows, '没有检查项。')
  }

  function debugLogHtml(debug, notices) {
    var data = debug || {}
    var on = data.enabled !== false
    var cap = data.maxBytes == null ? '不自动清理' : '上限 ' + bytesText(data.maxBytes)
    return '<h3>调试日志</h3><p>' + (on ? '正在记录（原文，按天写盘）' : '已关闭') + '</p>' +
      '<div class="form-actions">' +
      '<button class="quick-btn' + (on ? ' on' : '') + '" type="button" data-settings-action="toggle-debug">' +
      (on ? '关闭日志' : '打开日志') + '</button>' +
      '<button class="quick-btn" type="button" data-settings-action="clear-debug">清空日志</button>' +
      tag('已占用 ' + bytesText(data.bytes) + ' · ' + cap) +
      '</div>' + noticeBlock(notices, 'debug-log') +
      '<h3>整理补救</h3>' +
      '<p>两种状态都会在这里处理：跳过（拒答/输出写坏、重试额度用完，水位已推、缺口留着）' +
      '与覆盖缺口（模型没盖住却被推过去的段）。点一下会清掉所有关系线的跳过记录，' +
      '并立刻挑最旧的一条线试一拍；缺口补上后自己消失，水位不变。</p>' +
      '<div class="form-actions">' +
      '<button class="quick-btn" type="button" data-settings-action="consolidation-retry">立即补账</button>' +
      '</div>' + noticeBlock(notices, 'consolidation-retry')
  }

  function mindDebugHtml(ui) {
    var busy = ui.mindBusy === true
    var result = ui.mindResult
    var html = '<h3>手动唤醒</h3><p>和定时唤醒走同一段场景构造，绕过定时/冷却门；不占用冷却。</p>' +
      '<div class="form-actions">' +
      '<button class="quick-btn" type="button" data-settings-action="mind-normal"' + (busy ? ' disabled' : '') + '>' +
      (busy && ui.mindMode === 'normal' ? '思考中…' : '唤醒念头') + '</button>' +
      '<button class="quick-btn" type="button" data-settings-action="mind-imagine"' + (busy ? ' disabled' : '') + '>' +
      (busy && ui.mindMode === 'imagine' ? '联想中…' : '天马行空') + '</button>' +
      '</div>'
    if (result) {
      if (result.ok !== true) {
        html += '<p class="notice bad">请求失败：' + esc((result.error && result.error.message) || 'unknown') + '</p>'
      } else if (result.spoke) {
        html += '<div class="trace-evidence"><div class="field-hint">' + selfRef() + '说了：</div><pre>' + esc((result.segments || []).join('\n')) + '</pre></div>'
      } else {
        html += '<p class="notice">' + esc(result.reason || '' + selfRef() + '看了看，没想说。') + '</p>'
      }
      if (result.why) html += '<p class="field-hint">依据：' + esc(result.why) + '</p>'
    }
    return html
  }
  
  function updatePillHtml(update) {
    var data = update || {}
    if (data.state !== 'available' || data.dismissed === true || !data.latest) return ''
    return '<button class="update-pill" type="button" data-settings-action="update-open" role="status" aria-label="发现新版本 v' +
      esc(data.latest) + '，点击查看">' +
      '<span class="update-dot" aria-hidden="true"></span>' +
      '<span>新版本 v' + esc(data.latest) + '</span>' +
      '<span class="update-pill-arrow" aria-hidden="true">↑</span></button>'
  }

  
  function updateNotesHtml(updateArg, notesArg) {
    var data = updateArg || {}
    var local = data.local ? 'v' + data.local : '当前版本'
    var latest = data.latest ? 'v' + data.latest : '新版本'
    var html = '<p class="update-notes-line">' + esc(local) + ' <span aria-hidden="true">→</span> <strong>' + esc(latest) + '</strong></p>'
    html += '<div class="update-notes-section"><div class="update-notes-section-head"><span>更新内容</span><em>RELEASE NOTES</em></div>'
    var notes = notesArg
    if (notes === undefined || notes === null) {
      html += '<div class="update-note-skeleton" aria-hidden="true"><i></i><i></i><i></i></div>' +
        '<p class="update-notes-loading">正在读取更新说明…</p>'
    } else if (notes.error) {
      html += '<div class="update-notes-state is-error"><strong>没能读到更新说明</strong><span>' +
        esc(notesErrorText(notes.error)) + '；可以先去 GitHub 查看完整 Release。</span></div>'
    } else if (!notes.notes) {
      html += '<div class="update-notes-state"><strong>这个版本没有提供更新说明</strong><span>可以直接前往下载。</span></div>'
    } else {
      html += '<div class="update-note-body">' + updateNoteLines(notes.notes) + '</div>'
    }
    html += '</div>'
    return html
  }

  function notesErrorText(code) {
    if (code === 'rate-limited') return 'GitHub 限流'
    if (code === 'timeout') return '请求超时'
    if (code === 'bad-payload') return '返回内容不是 Release'
    if (code === 'fetch-unavailable') return '运行环境没有网络'
    if (code === 'bad-version') return '版本号不对'
    return 'GitHub 连不上'
  }

  
  function updateNoteLines(text) {
    var lines = String(text).split('\n')
    var html = ''
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i].replace(/\s+$/, '')
      if (line.trim() === '') { html += '<div class="update-note-gap"></div>'; continue }
      var head = line.match(/^#{1,6}\s+(.*)$/)
      if (head) { html += '<h4 class="update-note-h">' + esc(head[1]) + '</h4>'; continue }
      var item = line.match(/^\s*[-*]\s+(.*)$/)
      if (item) { html += '<div class="update-note-li">' + esc(plainInline(item[1])) + '</div>'; continue }
      html += '<div>' + esc(plainInline(line)) + '</div>'
    }
    return html
  }

  
  function plainInline(value) {
    return String(value).replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]*)`/g, '$1')
  }

  function aboutHtml(config, doctor, updateArg) {
    var data = config || {}
    var update = updateArg || {}
    var status = doctorStatus(doctor)
    var local = data.version ? 'v' + data.version : '读取中…'
    var versionCell = esc(local)
    if (data.version) {
      if (update.state === 'available' && update.latest) {
        if (update.dismissed === true) {
          versionCell += ' <span class="field-hint">已忽略 v' + esc(update.latest) + '</span>' +
            ' <button class="quick-btn" type="button" data-settings-action="update-restore">恢复提示</button>'
        } else {
          versionCell += update.url
            ? ' <a class="about-update-link" href="' + esc(update.url) + '" target="_blank" rel="noreferrer">新版本 v' +
              esc(update.latest) + ' 可用 · 前往下载</a>'
            : ' <span class="about-update-link">新版本 v' + esc(update.latest) + ' 可用</span>'
          versionCell += ' <button class="quick-btn" type="button" data-settings-action="update-notes">查看更新内容</button>'
          versionCell += ' <button class="quick-btn" type="button" data-settings-action="update-dismiss">忽略此版本</button>'
          if (update.error) versionCell += ' <span class="field-hint">本次检查失败，显示的是缓存结果</span>'
        }
      } else if (update.state === 'current') {
        versionCell += ' <span class="field-hint">已是最新</span>' +
          ' <button class="quick-btn" type="button" data-settings-action="update-check">检查更新</button>'
      } else if (update.state === 'error') {
        versionCell += ' <span class="field-hint">检查更新失败</span>' +
          ' <button class="quick-btn" type="button" data-settings-action="update-check">重试</button>'
      } else {
        versionCell += ' <span class="field-hint">未检查</span>' +
          ' <button class="quick-btn" type="button" data-settings-action="update-check">检查更新</button>'
      }
      if (update.checking === true) versionCell += ' <span class="field-hint">检查中…</span>'
    }
    var rows = [
      ['插件', 'dsh-an-persona', false],
      ['版本', versionCell, true],
      ['数据目录', data.dataDir || '读取中…', false],
      ['数据库结构', data.schemaLoaded === true ? '已加载' : data.schemaLoaded === false ? '未加载' : '读取中', false],
      ['启动时间', data.startedAt ? fmtDateTime(data.startedAt) : '—', false],
      ['运行期自检', status.text + (status.tone === 'bad' || status.tone === 'warn' ? '，去「调试」看明细' : ''), false],
    ]
    return '<h3>关于鲸梦</h3>' +
      '<p>人格、记忆与唤醒都在本地 persona.db 里；星图主界面来自随包发布的 atlas.html，保持原样。</p>' +
      '<table class="kv">' + rows.map(function (row) {
        return '<tr' + (row[0] === '版本' ? ' id="aboutVersion"' : '') + '><th>' + esc(row[0]) + '</th><td>' +
          (row[2] ? row[1] : esc(row[1])) + '</td></tr>'
      }).join('') + '</table>' +
      '<p class="field-hint">升级检查只读取最新版本号，不上传任何数据；检测源是 npm 镜像，GitHub 只作兜底。</p>' +
      '<div class="about-sponsor">' +
        '<div class="about-sponsor-copy">' +
          '<h3>支持鲸梦</h3>' +
          '<p>作者没有固定收入，赞助作者，让作者更有信心维护本项目。</p>' +
          '<p class="field-hint">扫码赞赏，金额随意。</p>' +
        '</div>' +
        '<figure class="about-sponsor-code">' +
          '<img src="/api/dsh-an-persona/atlas/zx.png" alt="赞赏码" loading="lazy" decoding="async">' +
          '<figcaption>赞赏码</figcaption>' +
        '</figure>' +
      '</div>' +
      '<div class="about-community">' +
        '<h3>联系与动态</h3>' +
        '<ul class="about-links">' +
          '<li><span>邮箱</span><a href="mailto:dayuyouhai@qq.com">dayuyouhai@qq.com</a></li>' +
          '<li><span>GitHub</span><a href="https://github.com/dayuyouhai/dsh-an-persona" target="_blank" rel="noreferrer">github.com/dayuyouhai/dsh-an-persona</a></li>' +
          '<li><span>B站</span><a href="https://space.bilibili.com/3707037726804928/dynamic" target="_blank" rel="noreferrer">space.bilibili.com/3707037726804928/dynamic</a></li>' +
          '<li><span>抖音</span><a href="https://v.douyin.com/O5rZePsP-dQ" target="_blank" rel="noreferrer">v.douyin.com/O5rZePsP-dQ</a></li>' +
        '</ul>' +
        '<p class="field-hint">只回复安装与故障，不保证及时。</p>' +
      '</div>' +
      '<div class="about-community">' +
        '<h3>国内模型手动下载</h3>' +
        '<p><strong>推荐 1792 维</strong>：召回最高；换模型会重建向量索引，建库很慢，建议一次选定。</p>' +
        '<p>国内模型手动下载链接：<a class="about-update-link" href="' + esc(DOMESTIC_MODEL_URL) +
          '" target="_blank" rel="noreferrer">www.ilanzou.com/s/WqPyoIshh</a>。点击需要下载的相关模型，即可得到下载链接，无需登录。</p>' +
      '</div>' +
      '<p class="field-hint">外观与主题、字号由右上角的星图设置抽屉管理；星图动效与缩放由画布工具控制。它们只影响这份 HTML 的外观，不写插件配置。</p>'
  }

  var api = {
    esc: esc,
    num: num,
    setPronouns: setPronouns,
    pronounOf: pronounOf,
    selfRef: selfRef,
    ownerRef: ownerRef,
    normalizeNumber: normalizeNumber,
    fmtTime: fmtTime,
    fmtDateTime: fmtDateTime,
    bytesText: bytesText,
    bandLabel: bandLabel,
    reasonLabel: reasonLabel,
    tag: tag,
    noticeBlock: noticeBlock,
    field: field,
    numberInput: numberInput,
    toggleInput: toggleInput,
    statCard: statCard,
    table: table,
    modelSelect: modelSelect,
    visionHtml: visionHtml,
    modelHtml: modelHtml,
    factCheckHtml: factCheckHtml,
    factAuditHtml: factAuditHtml,
    calibrationHtml: calibrationHtml,
    wakeSpeakHint: wakeSpeakHint,
    behaviorHtml: behaviorHtml,
    lifeNowHtml: lifeNowHtml,
    consolidateHtml: consolidateHtml,
    lifeHtml: lifeHtml,
    rejectHtml: rejectHtml,
    weatherHtml: weatherHtml,
    dataDirHtml: dataDirHtml,
    searchStatus: searchStatus,
    searchHtml: searchHtml,
    vectorSourceHtml: vectorSourceHtml,
    downloadPickerHtml: downloadPickerHtml,
    modelStateWithTask: modelStateWithTask,
    searchWithAssets: searchWithAssets,
    modelGuideHtml: modelGuideHtml,
    guideVectorChoice: guideVectorChoice,
    profileHtml: profileHtml,
    multiLimit: multiLimit,
    dispositionHtml: dispositionHtml,
    driftSettingsHtml: driftSettingsHtml,
    ticHtml: ticHtml,
    timelineHtml: timelineHtml,
    growthHtml: growthHtml,
    observationHtml: observationHtml,
    growthSnapHtml: growthSnapHtml,
    ownerHtml: ownerHtml,
    ownerCallsHtml: ownerCallsHtml,
    ownerSelfCallsHtml: ownerSelfCallsHtml,
    dayCuesHtml: dayCuesHtml,
    peopleHtml: peopleHtml,
    personDetailHtml: personDetailHtml,
    contextHtml: contextHtml,
    aliasHtml: aliasHtml,
    todoHtml: todoHtml,
    dailyDayHtml: dailyDayHtml,
    dailySessionHtml: dailySessionHtml,
    dailyDiaryHtml: dailyDiaryHtml,
    mindHtml: mindHtml,
    subjectiveHtml: subjectiveHtml,
    recentHtml: recentHtml,
    filesHtml: filesHtml,
    learnHtml: learnHtml,
    filePreviewHtml: filePreviewHtml,
    backupActionsHtml: backupActionsHtml,
    backupSettingsHtml: backupSettingsHtml,
    backupRestoreHtml: backupRestoreHtml,
    backupListHtml: backupListHtml,
    pluginsFormHtml: pluginsFormHtml, pluginsMergeHtml: pluginsMergeHtml, pluginsListHtml: pluginsListHtml, pluginSettingsHtml: pluginSettingsHtml,
    debugHeaderHtml: debugHeaderHtml,
    doctorHtml: doctorHtml,
    debugLogHtml: debugLogHtml,
    mindDebugHtml: mindDebugHtml,
    aboutHtml: aboutHtml,
    updatePillHtml: updatePillHtml,
    updateNotesHtml: updateNotesHtml,
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api
  global.AtlasViews = api
})(typeof window !== 'undefined' ? window : globalThis)
