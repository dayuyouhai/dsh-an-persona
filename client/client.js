
window.__ModuleLoader__.load({
  id: 'dsh-an-persona',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const API = '/api/dsh-an-persona'
    const REFRESH_MS = 3000

    
    const TOKENS_HREF = `${API}/atlas/tokens.css`
    const SHELL_HREF = `${API}/atlas/shell.css`

    
    let stylesInjected = false
    function injectShellStyles() {
      if (stylesInjected) return
      const doc = typeof document !== 'undefined' ? document : null
      if (doc === null || typeof doc.createElement !== 'function') return
      const head = doc.head || doc.documentElement
      if (head === null || head === undefined || typeof head.appendChild !== 'function') return
      stylesInjected = true
      for (const href of [TOKENS_HREF, SHELL_HREF]) {
        const exists = typeof doc.querySelector === 'function'
          && doc.querySelector(`link[data-persona-style="${href}"]`) !== null
        if (exists) continue
        const link = doc.createElement('link')
        link.rel = 'stylesheet'
        link.href = href
        link.setAttribute('data-persona-style', href)
        head.appendChild(link)
      }
    }

    
    const ATLAS_LOOK_FALLBACK = { theme: 'paper', scale: 1.1 }

    
    function readAtlasLook(frame) {
      try {
        const doc = frame && frame.contentDocument
        const win = frame && frame.contentWindow
        if (!doc || !win || !doc.documentElement) return null
        const el = doc.documentElement
        const theme = typeof el.getAttribute === 'function' ? el.getAttribute('data-theme') : null
        const scaleText = typeof win.getComputedStyle === 'function'
          ? win.getComputedStyle(el).getPropertyValue('--ui-font-scale')
          : ''
        const scale = Number(String(scaleText || '').trim())
        return {
          theme: typeof theme === 'string' && theme !== '' ? theme : ATLAS_LOOK_FALLBACK.theme,
          scale: Number.isFinite(scale) && scale >= 0.5 && scale <= 2 ? scale : ATLAS_LOOK_FALLBACK.scale,
        }
      } catch (_) {
        return null   
      }
    }

    
    function syncAtlasLook(frameRef) {
      setAtlasLook(readAtlasLook(frameRef.current))
    }

    
    let atlasOpen = false
    const atlasListeners = new Set()
    function openAtlas() {
      atlasOpen = true
      for (const notify of atlasListeners) notify(true)
    }
    function closeAtlas() {
      atlasOpen = false
      for (const notify of atlasListeners) notify(false)
    }
    function useAtlasOpen() {
      const [open, setOpen] = React.useState(atlasOpen)
      React.useEffect(() => {
        atlasListeners.add(setOpen)
        setOpen(atlasOpen)
        return () => { atlasListeners.delete(setOpen) }
      }, [])
      return open
    }

    
    let atlasLook = ATLAS_LOOK_FALLBACK
    const lookListeners = new Set()
    const LOOK_THEMES = ['void', 'dusk', 'paper']
    function setAtlasLook(next) {
      if (!next) return
      const theme = LOOK_THEMES.indexOf(next.theme) >= 0 ? next.theme : atlasLook.theme
      const raw = Number(next.scale)
      const scale = Number.isFinite(raw) && raw >= 0.7 && raw <= 1.6 ? Math.round(raw * 100) / 100 : atlasLook.scale
      if (theme === atlasLook.theme && scale === atlasLook.scale) return
      atlasLook = { theme, scale }
      for (const notify of lookListeners) notify(atlasLook)
    }

    function useAtlasLook() {
      const [look, setLook] = React.useState(atlasLook)
      React.useEffect(() => {
        lookListeners.add(setLook)
        setLook(atlasLook)
        return () => { lookListeners.delete(setLook) }
      }, [])
      return look
    }

    
    function loadAtlasLook() {
      try {
        fetch(`${API}/atlas/look`, { credentials: 'same-origin' })
          .then((response) => response.json())
          .then((data) => {
            const look = data && data.ok === true ? data.look : null
            if (look && typeof look === 'object') setAtlasLook({ theme: look.theme, scale: look.fontScale })
          })
          .catch(() => {})
      } catch (_) {}
    }

    
    function AtlasLauncher(props) {
      React.useEffect(() => {
        openAtlas()
        const close = props && props.close
        if (typeof close === 'function') close()
      }, [])
      return null
    }

    

    
    const ATLAS_MIN = { w: 960, h: 560 }
    const ATLAS_GEOM_KEY = 'dsh-persona:atlas-geom:v1'
    let atlasGeomCache = null

    function atlasViewport() {
      return { w: window.innerWidth || 1280, h: window.innerHeight || 800 }
    }

    
    function atlasClamp(geom, viewport) {
      const maxW = Math.max(320, viewport.w - 24)
      const maxH = Math.max(240, viewport.h - 24)
      const minW = Math.min(ATLAS_MIN.w, maxW)
      const minH = Math.min(ATLAS_MIN.h, maxH)
      const w = Math.min(Math.max(geom.w, minW), maxW)
      const h = Math.min(Math.max(geom.h, minH), maxH)
      const x = Math.min(Math.max(geom.x, 12), Math.max(12, viewport.w - w - 12))
      const y = Math.min(Math.max(geom.y, 12), Math.max(12, viewport.h - h - 12))
      return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }
    }

    function atlasDefaultGeom(viewport) {
      const w = Math.min(1120, Math.max(ATLAS_MIN.w, viewport.w - 160))
      const h = Math.min(760, Math.max(ATLAS_MIN.h, viewport.h - 120))
      return atlasClamp({ x: (viewport.w - w) / 2, y: (viewport.h - h) / 2, w, h }, viewport)
    }

    function readAtlasGeom() {
      const viewport = atlasViewport()
      try {
        const raw = window.localStorage.getItem(ATLAS_GEOM_KEY)
        if (raw === null) return atlasDefaultGeom(viewport)
        const parsed = JSON.parse(raw)
        const geom = {
          x: Number(parsed && parsed.x),
          y: Number(parsed && parsed.y),
          w: Number(parsed && parsed.w),
          h: Number(parsed && parsed.h),
        }
        if (![geom.x, geom.y, geom.w, geom.h].every((value) => Number.isFinite(value))) {
          return atlasDefaultGeom(viewport)
        }
        return atlasClamp(geom, viewport)
      } catch {
        
        return atlasDefaultGeom(viewport)
      }
    }

    function currentAtlasGeom() {
      if (atlasGeomCache === null) atlasGeomCache = readAtlasGeom()
      return atlasGeomCache
    }

    function rememberAtlasGeom(geom) {
      atlasGeomCache = geom
      try {
        window.localStorage.setItem(ATLAS_GEOM_KEY, JSON.stringify(geom))
      } catch {
        
      }
    }

    
    function resizeAtlasGeom(start, mode, dx, dy, viewport) {
      const maxW = Math.max(320, viewport.w - 24)
      const maxH = Math.max(240, viewport.h - 24)
      const minW = Math.min(ATLAS_MIN.w, maxW)
      const minH = Math.min(ATLAS_MIN.h, maxH)
      let { x, y, w, h } = start
      if (mode.indexOf('e') >= 0) w = Math.min(Math.max(start.w + dx, minW), maxW)
      if (mode.indexOf('s') >= 0) h = Math.min(Math.max(start.h + dy, minH), maxH)
      if (mode.indexOf('w') >= 0) {
        w = Math.min(Math.max(start.w - dx, minW), maxW)
        x = start.x + start.w - w
      }
      if (mode.indexOf('n') >= 0) {
        h = Math.min(Math.max(start.h - dy, minH), maxH)
        y = start.y + start.h - h
      }
      return atlasClamp({ x, y, w, h }, viewport)
    }

    
    const ATLAS_HANDLES = [
      { id: 'n', style: { top: 0, left: '10px', right: '10px', height: '6px', cursor: 'ns-resize' } },
      { id: 's', style: { bottom: 0, left: '10px', right: '10px', height: '6px', cursor: 'ns-resize' } },
      { id: 'w', style: { left: 0, top: '10px', bottom: '10px', width: '6px', cursor: 'ew-resize' } },
      { id: 'e', style: { right: 0, top: '10px', bottom: '10px', width: '6px', cursor: 'ew-resize' } },
      { id: 'nw', style: { left: 0, top: 0, width: '12px', height: '12px', cursor: 'nwse-resize' } },
      { id: 'ne', style: { right: 0, top: 0, width: '12px', height: '12px', cursor: 'nesw-resize' } },
      { id: 'sw', style: { left: 0, bottom: 0, width: '12px', height: '12px', cursor: 'nesw-resize' } },
      { id: 'se', style: { right: 0, bottom: 0, width: '12px', height: '12px', cursor: 'nwse-resize' } },
    ]

    
    function AtlasShell() {
      const open = useAtlasOpen()
      const frameRef = React.useRef(null)
      const geomRef = React.useRef(null)
      const windowRef = React.useRef(null)
      const [geom, setGeom] = React.useState(currentAtlasGeom())
      const [error, setError] = React.useState('')
      
      const look = useAtlasLook()
      geomRef.current = geom

      const beginPointer = (event, mode) => {
        if (event.button !== 0) return
        const tag = event.target && event.target.tagName
        if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'A') return
        event.preventDefault()
        event.stopPropagation()
        
        
        
        const capture = event.currentTarget
        if (capture && typeof capture.setPointerCapture === 'function' && typeof event.pointerId === 'number') {
          try { capture.setPointerCapture(event.pointerId) } catch {  }
        }
        const startX = event.clientX
        const startY = event.clientY
        const startGeom = { ...geomRef.current }
        const move = (moveEvent) => {
          const dx = moveEvent.clientX - startX
          const dy = moveEvent.clientY - startY
          geomRef.current = mode === 'move'
            ? atlasClamp({ x: startGeom.x + dx, y: startGeom.y + dy, w: startGeom.w, h: startGeom.h }, atlasViewport())
            : resizeAtlasGeom(startGeom, mode, dx, dy, atlasViewport())
          setGeom(geomRef.current)
        }
        const end = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', end)
          window.removeEventListener('pointercancel', end)
          rememberAtlasGeom(geomRef.current)
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', end)
        window.addEventListener('pointercancel', end)
      }

      
      const maximize = () => {
        setError('')
        fetch(`${API}/window/open`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: '{}',
        })
          .then((response) => response.json().then((data) => ({ ok: response.ok, data })))
          .then((result) => {
            if (result.ok && result.data && result.data.ok === true) {
              closeAtlas()
              return
            }
            const detail = result.data && result.data.error && result.data.error.message
            setError(typeof detail === 'string' && detail !== '' ? detail : '打开默认浏览器失败')
          })
          .catch(() => setError('打开默认浏览器失败'))
      }

      React.useEffect(() => {
        if (!open) return undefined
        const onMessage = (event) => {
          if (event.origin !== window.location.origin) return
          if (!event.data) return
          const kind = event.data.type
          if (kind !== 'dsh-persona:atlas-close' && kind !== 'dsh-persona:atlas-look') return
          if (frameRef.current !== null && event.source !== frameRef.current.contentWindow) return
          if (kind === 'dsh-persona:atlas-look') {
            
            
            setAtlasLook({ theme: event.data.theme, scale: event.data.fontScale })
            return
          }
          closeAtlas()
        }
      const onKey = (event) => { if (event.key === 'Escape') closeAtlas() }
      
      const onOutsidePointer = (event) => {
        const win = windowRef.current
        if (win === null || !event || !event.target || typeof win.contains !== 'function') return
        if (typeof Node !== 'undefined' && !(event.target instanceof Node)) return
        if (!win.contains(event.target)) closeAtlas()
      }
      const onResize = () => {
          const next = atlasClamp(geomRef.current, atlasViewport())
          geomRef.current = next
          atlasGeomCache = next
          setGeom(next)
        }
        
        const clamped = atlasClamp(geomRef.current, atlasViewport())
        const before = geomRef.current
        if (clamped.x !== before.x || clamped.y !== before.y || clamped.w !== before.w || clamped.h !== before.h) {
          geomRef.current = clamped
          atlasGeomCache = clamped
          setGeom(clamped)
        }
        window.addEventListener('message', onMessage)
        document.addEventListener('keydown', onKey)
        document.addEventListener('pointerdown', onOutsidePointer, true)
        window.addEventListener('resize', onResize)
        if (frameRef.current && typeof frameRef.current.focus === 'function') frameRef.current.focus()
        return () => {
          window.removeEventListener('message', onMessage)
          document.removeEventListener('keydown', onKey)
          document.removeEventListener('pointerdown', onOutsidePointer, true)
          window.removeEventListener('resize', onResize)
        }
      }, [open])

      if (!open) return null
      return h('div', {
        className: 'dsh-atlas-root',
        'data-persona-scope': '',
        'data-theme': look.theme,
        style: { '--ui-font-scale': look.scale, pointerEvents: 'none' },
        'data-slot': 'dsh-persona-atlas',
      },
        h('div', {
          ref: windowRef,
          'data-atlas-window': 'true',
          className: 'dsh-atlas-window',
          style: {
            left: `${geom.x}px`,
            top: `${geom.y}px`,
            width: `${geom.w}px`,
            height: `${geom.h}px`,
            pointerEvents: 'auto',
          },
        },
          h('div', {
            className: 'dsh-atlas-bar',
            style: { borderBottomWidth: '1px' },
            onPointerDown: (event) => beginPointer(event, 'move'),
          },
            h('span', { className: 'dsh-atlas-title' }, '鲸梦'),
            error === ''
              ? h('span', { className: 'dsh-atlas-hint' }, '拖动标题栏移动 · 拖边角缩放 · Esc 关闭')
              : h('span', { className: 'dsh-atlas-error', role: 'alert' }, error),
            h('div', { className: 'dsh-atlas-actions' },
              h('button', {
                type: 'button',
                className: 'dsh-atlas-btn',
                title: '在系统默认浏览器中打开',
                onClick: maximize,
              }, '最大化'),
              h('button', {
                type: 'button',
                className: 'dsh-atlas-icon',
                title: '关闭面板',
                'aria-label': '关闭面板',
                onClick: closeAtlas,
              }, '×'),
            ),
          ),
          h('iframe', {
            ref: frameRef,
            tabIndex: -1,
            src: `${API}/atlas`,
            title: '鲸梦 · 星图与设置',
            onLoad: () => syncAtlasLook(frameRef),
            className: 'dsh-atlas-frame',
          }),
          ...ATLAS_HANDLES.map((handle) => h('div', {
            key: `h-${handle.id}`,
            'data-atlas-handle': handle.id,
            className: 'dsh-atlas-handle',
            style: handle.style,
            onPointerDown: (event) => beginPointer(event, handle.id),
          })),
        ),
      )
    }

    

    const DOCK_KEY = 'dsh-persona-dock:v1'
    const DOCK_BALL = 52
    const DOCK_GAP = 10
    const DOCK_EDGE = 12
    const DOCK_SNAP = 22
    const DOCK_MIN = { w: 300, h: 320 }
    
    const DOCK_SIZE = { w: 380, h: 520 }

    
    const DOCK_HANDLES = [
      { id: 'n', style: { top: 0, left: '14px', right: '14px', height: '6px' }, cursor: 'ns-resize' },
      { id: 's', style: { bottom: 0, left: '14px', right: '14px', height: '6px' }, cursor: 'ns-resize' },
      { id: 'w', style: { left: 0, top: '14px', bottom: '14px', width: '6px' }, cursor: 'ew-resize' },
      { id: 'e', style: { right: 0, top: '14px', bottom: '14px', width: '6px' }, cursor: 'ew-resize' },
      { id: 'nw', style: { left: 0, top: 0, width: '14px', height: '14px' }, cursor: 'nwse-resize' },
      { id: 'ne', style: { right: 0, top: 0, width: '14px', height: '14px' }, cursor: 'nesw-resize' },
      { id: 'sw', style: { left: 0, bottom: 0, width: '14px', height: '14px' }, cursor: 'nesw-resize' },
      { id: 'se', style: { right: 0, bottom: 0, width: '14px', height: '14px' }, cursor: 'nwse-resize' },
    ]

    function readDockPrefs() {
      try {
        const raw = window.localStorage.getItem(DOCK_KEY)
        const parsed = raw === null ? {} : JSON.parse(raw)
        return parsed !== null && typeof parsed === 'object' ? parsed : {}
      } catch {
        return {}
      }
    }

    function writeDockPrefs(patch) {
      try {
        window.localStorage.setItem(DOCK_KEY, JSON.stringify({ ...readDockPrefs(), ...patch }))
      } catch {
        
      }
    }

    function dockDefaultPos() {
      return {
        x: Math.max(DOCK_EDGE, window.innerWidth - DOCK_BALL - 20),
        
        y: Math.max(DOCK_EDGE, window.innerHeight - DOCK_BALL - 180),
      }
    }

    function dockClampPos(x, y) {
      return {
        x: Math.min(Math.max(x, DOCK_EDGE), Math.max(DOCK_EDGE, window.innerWidth - DOCK_BALL - DOCK_EDGE)),
        y: Math.min(Math.max(y, DOCK_EDGE), Math.max(DOCK_EDGE, window.innerHeight - DOCK_BALL - DOCK_EDGE)),
      }
    }

    
    function dockSnap(x, y) {
      const right = Math.max(DOCK_EDGE, window.innerWidth - DOCK_BALL - DOCK_EDGE)
      const bottom = Math.max(DOCK_EDGE, window.innerHeight - DOCK_BALL - DOCK_EDGE)
      return {
        x: x - DOCK_EDGE < DOCK_SNAP ? DOCK_EDGE : right - x < DOCK_SNAP ? right : x,
        y: y - DOCK_EDGE < DOCK_SNAP ? DOCK_EDGE : bottom - y < DOCK_SNAP ? bottom : y,
      }
    }

    
    function dockToastStack(pos) {
      const viewportW = window.innerWidth
      const onRight = pos.x + DOCK_BALL / 2 > viewportW / 2
      return {
        ...(onRight
          ? { right: `${viewportW - pos.x + DOCK_GAP}px` }
          : { left: `${pos.x + DOCK_BALL + DOCK_GAP}px` }),
        bottom: `${window.innerHeight - pos.y - DOCK_BALL / 2}px`,
        alignItems: onRight ? 'flex-end' : 'flex-start',
      }
    }

    
    function dockMenuPos(pos, size) {
      const viewportW = window.innerWidth
      const viewportH = window.innerHeight
      const w = size && size.w > 0 ? size.w : 118
      const h = size && size.h > 0 ? size.h : 92
      const rightRoom = viewportW - pos.x - DOCK_BALL - DOCK_GAP - DOCK_EDGE
      const leftRoom = pos.x - DOCK_GAP - DOCK_EDGE
      const wantRight = pos.x + DOCK_BALL / 2 <= viewportW / 2
      const fitsRight = rightRoom >= w
      const fitsLeft = leftRoom >= w
      let onRight = wantRight
      if (onRight && !fitsRight && fitsLeft) onRight = false
      else if (!onRight && !fitsLeft && fitsRight) onRight = true
      else if (!fitsRight && !fitsLeft) onRight = rightRoom >= leftRoom
      const rawLeft = onRight ? pos.x + DOCK_BALL + DOCK_GAP : pos.x - DOCK_GAP - w
      const left = Math.min(Math.max(rawLeft, DOCK_EDGE), Math.max(DOCK_EDGE, viewportW - DOCK_EDGE - w))
      const rawTop = pos.y + DOCK_BALL / 2 - h / 2
      const top = Math.min(Math.max(rawTop, DOCK_EDGE), Math.max(DOCK_EDGE, viewportH - DOCK_EDGE - h))
      return { left: `${left}px`, top: `${top}px` }
    }

    
    function dockResize(origin, handle, dx, dy) {
      const viewportW = window.innerWidth
      const viewportH = window.innerHeight
      const right = origin.x + origin.w
      const bottom = origin.y + origin.h
      let { x, y, w, h } = origin

      if (handle.includes('w')) {
        
        x = Math.min(Math.max(origin.x + dx, DOCK_EDGE), right - DOCK_MIN.w)
        w = right - x
      } else if (handle.includes('e')) {
        w = Math.min(Math.max(origin.w + dx, DOCK_MIN.w), viewportW - DOCK_EDGE - origin.x)
      }

      if (handle.includes('n')) {
        y = Math.min(Math.max(origin.y + dy, DOCK_EDGE), bottom - DOCK_MIN.h)
        h = bottom - y
      } else if (handle.includes('s')) {
        h = Math.min(Math.max(origin.h + dy, DOCK_MIN.h), viewportH - DOCK_EDGE - origin.y)
      }

      return { x, y, w, h }
    }

    
    function dockClampRect(rect) {
      
      
      
      if (rect === null || rect === undefined) return null
      const maxW = Math.max(DOCK_MIN.w, window.innerWidth - DOCK_EDGE * 2)
      const maxH = Math.max(DOCK_MIN.h, window.innerHeight - DOCK_EDGE * 2)
      const w = Math.min(Math.max(Math.round(rect.w), DOCK_MIN.w), maxW)
      const h = Math.min(Math.max(Math.round(rect.h), DOCK_MIN.h), maxH)
      return {
        x: Math.min(Math.max(Math.round(rect.x), DOCK_EDGE), Math.max(DOCK_EDGE, window.innerWidth - w - DOCK_EDGE)),
        y: Math.min(Math.max(Math.round(rect.y), DOCK_EDGE), Math.max(DOCK_EDGE, window.innerHeight - h - DOCK_EDGE)),
        w,
        h,
      }
    }

    
    function dataUrlBytes(dataUrl) {
      const comma = dataUrl.indexOf(',')
      const body = comma < 0 ? dataUrl : dataUrl.slice(comma + 1)
      const clean = body.replace(/=+$/, '')
      return Math.floor(clean.length * 3 / 4)
    }

    
    function compressImageToDataUrl(file, maxBytes) {
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => {
          URL.revokeObjectURL(url)
          const draw = (w, h, q) => new Promise((res) => {
            const canvas = document.createElement('canvas')
            canvas.width = w
            canvas.height = h
            canvas.getContext('2d').drawImage(img, 0, 0, w, h)
            res(canvas.toDataURL('image/jpeg', q))
          })
          const run = async () => {
            let w = img.width
            let h = img.height
            let q = 0.85
            let out = await draw(w, h, q)
            let guard = 0
            while (dataUrlBytes(out) > maxBytes && guard < 14) {
              guard += 1
              if (q > 0.4) q -= 0.12
              else { w = Math.max(64, Math.floor(w * 0.8)); h = Math.max(64, Math.floor(h * 0.8)) }
              out = await draw(w, h, q)
            }
            resolve(out)
          }
          run().catch(reject)
        }
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image-decode-failed')) }
        img.src = url
      })
    }

    
    function formatDockTime(at) {
      if (typeof at !== 'string') return ''
      const d = new Date(at)
      if (Number.isNaN(d.getTime())) return ''
      const now = new Date()
      const pad = (n) => String(n).padStart(2, '0')
      const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
      if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) return hm
      const y = new Date(now)
      y.setDate(now.getDate() - 1)
      const isYesterday = d.getFullYear() === y.getFullYear() && d.getMonth() === y.getMonth() && d.getDate() === y.getDate()
      if (isYesterday) return `昨天 ${hm}`
      if (d.getFullYear() === now.getFullYear()) return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`
    }

    
    function dockSourceName(value) {
      const list = Array.isArray(value) ? value : [value]
      const known = {
        wx: '微信', wechat: '微信', qq: 'QQ', tg: 'Telegram', telegram: 'Telegram',
        discord: 'Discord', slack: 'Slack', whatsapp: 'WhatsApp', line: 'LINE', signal: 'Signal',
        feishu: '飞书', lark: '飞书', dingtalk: '钉钉',
      }
      const names = list.filter((one) => typeof one === 'string' && one !== '' && one.toLowerCase() !== 'panel')
        .map((one) => { const key = one.toLowerCase(); return known[key] ?? key.charAt(0).toUpperCase() + key.slice(1) })
      return [...new Set(names)].join('、')
    }

    
    function dockMessageOf(message) {
      return {
        id: message.id,
        role: message.role,
        text: message.text,
        attachments: message.attachments,
        at: typeof message.at === 'string' ? message.at : undefined,
        source: typeof message.source === 'string' && message.source !== '' ? message.source : undefined,
        targets: Array.isArray(message.targets) && message.targets.length > 0 ? message.targets.slice(0, 8) : undefined,
        unsent: typeof message.unsent === 'string' && message.unsent !== '' ? message.unsent : undefined,
      }
    }

    
    function mergeDockMessages(previous, incoming) {
      const rows = [...(previous || [])]
      const index = new Map(rows.map((item, i) => [item.id, i]))
      const fresh = []
      let touched = false
      for (const item of incoming || []) {
        if (item === null || typeof item !== 'object' || typeof item.id !== 'string') continue
        const at = index.get(item.id)
        if (at === undefined) fresh.push(item)
        else if (rows[at].text !== item.text) { rows[at] = { ...rows[at], ...item }; touched = true }
      }
      
      
      if (fresh.length === 0) return touched ? rows : previous
      
      
      
      const headAt = Date.parse(rows.length === 0 ? '' : rows[0].at)
      const freshAt = Math.min(...fresh.map((item) => Date.parse(item.at)).filter((n) => Number.isFinite(n)))
      return Number.isFinite(headAt) && Number.isFinite(freshAt) && freshAt < headAt
        ? [...fresh, ...rows]
        : [...rows, ...fresh]
    }

    
    function dockInitialRect(pos) {
      const viewportW = window.innerWidth
      const viewportH = window.innerHeight
      const side = pos.x + DOCK_BALL / 2 <= viewportW / 2 ? 'right' : 'left'
      const width = Math.min(DOCK_SIZE.w, Math.max(DOCK_MIN.w, viewportW - DOCK_BALL - DOCK_GAP - DOCK_EDGE * 2))
      const height = Math.min(DOCK_SIZE.h, Math.max(DOCK_MIN.h, viewportH - DOCK_EDGE * 2))
      const x = side === 'right'
        ? Math.min(pos.x + DOCK_BALL + DOCK_GAP, Math.max(DOCK_EDGE, viewportW - width - DOCK_EDGE))
        : Math.max(pos.x - DOCK_GAP - width, DOCK_EDGE)
      const y = Math.min(
        Math.max(pos.y + DOCK_BALL / 2 - height * 0.34, DOCK_EDGE),
        Math.max(DOCK_EDGE, viewportH - height - DOCK_EDGE),
      )
      return { x, y, w: width, h: height }
    }

    
    function PersonaDock() {
      const [open, setOpen] = React.useState(false)
      const [pos, setPos] = React.useState(() => {
        const saved = readDockPrefs().pos
        return saved !== undefined && typeof saved.x === 'number' && typeof saved.y === 'number'
          ? dockClampPos(saved.x, saved.y)
          : dockDefaultPos()
      })
      
      const [rect, setRect] = React.useState(() => {
        const prefs = readDockPrefs()
        const saved = prefs.rect
        if (saved !== undefined && typeof saved.x === 'number' && typeof saved.y === 'number'
          && typeof saved.w === 'number' && typeof saved.h === 'number') {
          return dockClampRect(saved)
        }
        
        const legacy = prefs.size
        return legacy !== undefined && typeof legacy.w === 'number' && typeof legacy.h === 'number'
          ? { ...dockInitialRect(pos), w: legacy.w, h: legacy.h }
          : null
      })
      const [pinned, setPinned] = React.useState(() => readDockPrefs().pinned === true)
      const [messages, setMessages] = React.useState([])
      const [input, setInput] = React.useState('')
      
      const [pending, setPending] = React.useState([])
      
      const [imageMaxMb, setImageMaxMb] = React.useState(2)
      
      const [autoCompress, setAutoCompress] = React.useState(true)
      
      const [typing, setTyping] = React.useState(false)
      const [hasMore, setHasMore] = React.useState(false)
      const [loadingMore, setLoadingMore] = React.useState(false)
      const [historyLoaded, setHistoryLoaded] = React.useState(false)
      
      const [unread, setUnread] = React.useState(false)
      
      const [toasts, setToasts] = React.useState([])
      
      const [menu, setMenu] = React.useState({ open: false, error: '' })
      
      const [menuSize, setMenuSize] = React.useState({ w: 0, h: 0 })
      
      const look = useAtlasLook()
      
      const lastSeenRef = React.useRef(
        typeof readDockPrefs().lastSeenId === 'string' ? readDockPrefs().lastSeenId : '',
      )
      
      const toastedRef = React.useRef(new Set())
      
      const baselineDoneRef = React.useRef(false)
      const logRef = React.useRef(null)
      const rootRef = React.useRef(null)
      
      const menuRef = React.useRef(null)
      const fileRef = React.useRef(null)
      
      const flightRef = React.useRef(0)
      
      const typingSentRef = React.useRef(false)
      const dragRef = React.useRef(null)
      
      const boxRef = React.useRef(null)
      
      const viewPos = dockClampPos(pos.x, pos.y)
      const posRef = React.useRef(viewPos)
      posRef.current = viewPos

      
      const stickRef = React.useRef(true)
      
      const liveRef = React.useRef('')
      
      
      const [viewer, setViewer] = React.useState(null)
      
      const retryRef = React.useRef(null)
      React.useLayoutEffect(() => {
        const node = logRef.current
        if (node !== null && stickRef.current) node.scrollTop = node.scrollHeight
      }, [messages, open])

      
      React.useEffect(() => {
        if (!open) return undefined
        let alive = true
        stickRef.current = true
        setHistoryLoaded(false)
        
        
        fetch(`${API}/capabilities`,{credentials:'same-origin'}).then(r=>r.json()).then(d=>{
          if(alive&&d&&d.ok===true){
            if (typeof d.imageMaxMb === 'number' && d.imageMaxMb > 0) setImageMaxMb(d.imageMaxMb)
            setAutoCompress(d.autoCompress!==false)
          }
        }).catch(()=>{})
        fetch(`${API}/dock/history?limit=30`, { credentials: 'same-origin' })
          .then((response) => response.json())
          .then((data) => {
            if (!alive) return
            if (data && data.ok === true) {
              setMessages((previous) => mergeDockMessages(previous, (data.messages || []).map((message) => dockMessageOf(message))))
              const newest = (data.messages || []).filter((m) => m !== null && typeof m.id === 'string')
              liveRef.current = newest.length === 0 ? '' : newest[newest.length - 1].id
              setHasMore(data.hasMore === true)
            }
            setHistoryLoaded(true)
          })
          .catch(() => {
            if (alive) setHistoryLoaded(true)
          })
        return () => {
          alive = false
        }
      }, [open])

      
      const prevOpenRef = React.useRef(false)
      
      React.useEffect(() => {
        const was = prevOpenRef.current
        prevOpenRef.current = open
        if (!open && !was) return
        setUnread(false)
        setToasts([])
        if (open) return
        fetch(`${API}/dock/history?limit=1`, { credentials: 'same-origin' })
          .then((response) => response.json())
          .then((data) => {
            const latest = data && data.ok === true && Array.isArray(data.messages) ? data.messages[0] : undefined
            if (latest !== undefined && latest !== null && typeof latest.id === 'string') {
              lastSeenRef.current = latest.id
              writeDockPrefs({ lastSeenId: latest.id })
            }
          })
          .catch(() => {
            
          })
      }, [open])

      
      
      React.useEffect(() => {
        let alive = true
        const check = () => {
          
          if (open) {
            const after = liveRef.current
            const query = after === ''
              ? `${API}/dock/history?limit=30`
              : `${API}/dock/history?limit=50&after=${encodeURIComponent(after)}`
            fetch(query, { credentials: 'same-origin' })
              .then((response) => response.json())
              .then((data) => {
                if (!alive || !data || data.ok !== true) return
                const fresh = (data.messages || []).filter((m) => m !== null && typeof m.id === 'string')
                if (fresh.length === 0) return
                const latest = fresh[fresh.length - 1]
                const node = logRef.current
                
                const atBottom = node === null || node.scrollHeight - node.scrollTop - node.clientHeight < 48
                stickRef.current = atBottom
                setMessages((previous) => mergeDockMessages(previous, fresh.map((m) => dockMessageOf(m))))
                liveRef.current = latest.id
                lastSeenRef.current = latest.id
                writeDockPrefs({ lastSeenId: latest.id })
              })
              .catch(() => {
                
              })
            return
          }
          
          fetch(`${API}/dock/history?limit=8`, { credentials: 'same-origin' })
            .then((response) => response.json())
            .then((data) => {
              if (!alive || !data || data.ok !== true) return
              
              const first = !baselineDoneRef.current
              baselineDoneRef.current = true
              
              
              const list = (data.messages || []).filter((m) => m !== null && typeof m.id === 'string')
              if (list.length === 0) return
              const latest = list[list.length - 1]
              
              const mark = list.findIndex((m) => m.id === lastSeenRef.current)
              const newer = mark >= 0 ? list.slice(mark + 1) : list
              
              const fresh = newer.filter((m) => m.role === 'persona')
              
              if (first && lastSeenRef.current === '') {
                
                writeDockPrefs({ lastSeenId: latest.id })
                for (const m of fresh) toastedRef.current.add(m.id)
                return
              }
              
              if (fresh.length === 0) return
              setUnread(true)
              const unseen = fresh.filter((m) => !toastedRef.current.has(m.id))
              for (const m of unseen) toastedRef.current.add(m.id)
              if (unseen.length > 0) {
                
                setToasts((previous) => [...previous, ...unseen.map((m) => ({
                  id: m.id,
                  text: typeof m.text === 'string' ? m.text : '',
                }))].slice(-8))
              }
            })
            .catch(() => {
              
            })
        }
        check()
        
        
        
        const timer = setInterval(check, open ? 1000 : 10000)
        return () => {
          alive = false
          clearInterval(timer)
        }
      }, [open])

      const loadOlder = async () => {
        if (loadingMore || hasMore !== true) return
        const oldest = messages[0]
        if (oldest === undefined || oldest.id === undefined) return
        const node = logRef.current
        const anchor = node === null ? 0 : node.scrollHeight - node.scrollTop
        setLoadingMore(true)
        try {
          const response = await fetch(
            `${API}/dock/history?limit=50&before=${encodeURIComponent(oldest.id)}`,
            { credentials: 'same-origin' },
          )
          const data = await response.json()
          if (data && data.ok === true) {
            stickRef.current = false
            setMessages((previous) => mergeDockMessages(previous, (data.messages || []).map((message) => dockMessageOf(message))))
            setHasMore(data.hasMore === true)
            requestAnimationFrame(() => {
              const target = logRef.current
              if (target !== null) target.scrollTop = target.scrollHeight - anchor
              stickRef.current = true
            })
          }
        } catch {
          
        } finally {
          setLoadingMore(false)
        }
      }

      const onLogScroll = (event) => {
        const node = event.currentTarget
        
        stickRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48
        if (node.scrollTop < 40) void loadOlder()
      }

      
      React.useEffect(() => {
        if (!open || pinned) return undefined
        const handler = (event) => {
          const root = rootRef.current
          if (root !== null && event.target instanceof Node && !root.contains(event.target)) setOpen(false)
        }
        document.addEventListener('pointerdown', handler, true)
        return () => document.removeEventListener('pointerdown', handler, true)
      }, [open, pinned])

      React.useEffect(() => {
        const handler = (event) => {
          if (event.key === 'Escape') setOpen(false)
        }
        document.addEventListener('keydown', handler)
        return () => document.removeEventListener('keydown', handler)
      }, [])

      
      React.useEffect(() => {
        if (viewer === null) return undefined
        const onKey = (event) => {
          if (event.key !== 'Escape') return
          
          if (typeof event.stopPropagation === 'function') event.stopPropagation()
          setViewer(null)
        }
        document.addEventListener('keydown', onKey, true)
        return () => document.removeEventListener('keydown', onKey, true)
      }, [viewer])

      
      React.useEffect(() => {
        if (!menu.open) return undefined
        const onDown = (event) => {
          const node = menuRef.current
          if (node === null || event.target === null || event.target === undefined) return
          if (typeof node.contains === 'function' && node.contains(event.target)) return
          setMenu({ open: false, error: '' })
        }
        const onKey = (event) => { if (event.key === 'Escape') setMenu({ open: false, error: '' }) }
        document.addEventListener('pointerdown', onDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [menu.open])

      
      React.useLayoutEffect(() => {
        if (!menu.open) return undefined
        const node = menuRef.current
        if (node === null || node === undefined) return undefined
        const w = node.offsetWidth
        const h = node.offsetHeight
        if (typeof w !== 'number' || typeof h !== 'number' || w <= 0 || h <= 0) return undefined
        setMenuSize((previous) => (previous.w === w && previous.h === h ? previous : { w, h }))
        return undefined
      }, [menu.open, menu.error, viewPos.x, viewPos.y])

      
      React.useEffect(() => {
        const handler = () => {
          setPos((previous) => dockClampPos(previous.x, previous.y))
          setRect((previous) => dockClampRect(previous))
        }
        window.addEventListener('resize', handler)
        return () => window.removeEventListener('resize', handler)
      }, [])

      const onBallPointerDown = (event) => {
        if (event.button !== 0) return
        event.preventDefault()
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {
          
        }
        dragRef.current = {
          startX: event.clientX,
          startY: event.clientY,
          origin: posRef.current,
          moved: false,
        }
      }

      const onBallPointerMove = (event) => {
        const drag = dragRef.current
        if (drag === null) return
        const dx = event.clientX - drag.startX
        const dy = event.clientY - drag.startY
        if (drag.moved === false && Math.abs(dx) < 4 && Math.abs(dy) < 4) return
        drag.moved = true
        setPos(dockClampPos(drag.origin.x + dx, drag.origin.y + dy))
      }

      const onBallPointerUp = () => {
        const drag = dragRef.current
        dragRef.current = null
        if (drag === null) return
        if (drag.moved === false) {
          setOpen((value) => !value)
          return
        }
        const snapped = dockSnap(posRef.current.x, posRef.current.y)
        setPos(snapped)
        writeDockPrefs({ pos: snapped })
      }

      
      const onBallContextMenu = (event) => {
        event.preventDefault()
        event.stopPropagation()
        setMenu({ open: true, error: '' })
      }

      
      const openAtlasPage = () => {
        fetch(`${API}/window/open`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: '{}',
        })
          .then((response) => response.json().then((data) => ({ ok: response.ok, data })))
          .then((result) => {
            if (result.ok && result.data && result.data.ok === true) {
              setMenu({ open: false, error: '' })
              return
            }
            const detail = result.data && result.data.error && result.data.error.message
            setMenu({ open: true, error: typeof detail === 'string' && detail !== '' ? detail : '打开默认浏览器失败' })
          })
          .catch(() => setMenu({ open: true, error: '打开默认浏览器失败' }))
      }

      
      const dockRect = rect === null ? dockClampRect(dockInitialRect(viewPos)) : dockClampRect(rect)

      
      const onBoxDown = (event, kind) => {
        if (event.button !== 0) return
        const target = event.target
        if (target && typeof target.closest === 'function' && target.closest('button') !== null) return
        event.preventDefault()
        event.stopPropagation()
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {
          
        }
        boxRef.current = { kind, startX: event.clientX, startY: event.clientY, origin: dockRect, latest: dockRect }
      }

      const onBoxMove = (event) => {
        const box = boxRef.current
        if (box === null) return
        const dx = event.clientX - box.startX
        const dy = event.clientY - box.startY
        
        const next = box.kind === 'move'
          ? dockClampRect({ ...box.origin, x: box.origin.x + dx, y: box.origin.y + dy })
          : dockClampRect(dockResize(box.origin, box.kind, dx, dy))
        box.latest = next
        setRect(next)
      }

      const onBoxUp = () => {
        const box = boxRef.current
        boxRef.current = null
        if (box !== null) writeDockPrefs({ rect: box.latest })
      }

      
      
      
      
      const imageSrcOf = (item) => item.url || item.dataUrl || (item.id ? `${API}/files/${item.id}` : '')
      const attachmentView = (item, i, editable) => h('div', { key: i, className: 'dsh-dock-chip' },
        item.kind === 'image'
          ? h('button', {
              type: 'button',
              className: 'dsh-dock-thumbbtn',
              title: `${item.name ? `${item.name} · ` : ''}点击看大图`,
              'aria-label': `查看大图：${item.name || '图片'}`,
              onClick: () => setViewer({ src: imageSrcOf(item), name: item.name }),
            }, h('img', { src: imageSrcOf(item), alt: item.name, className: 'dsh-dock-thumb' }))
          : h('div', { className: 'dsh-dock-file', title: item.name },
            
            h('svg', { viewBox: '0 0 24 24', width: 12, height: 12, 'aria-hidden': true, style: { display: 'block', flex: '0 0 auto' } },
              h('path', {
                d: 'M6.5 3.5h7.2l3.8 3.8v13.2H6.5Z',
                fill: 'none',
                stroke: 'currentColor',
                strokeWidth: 1.6,
                strokeLinejoin: 'round',
              }),
              h('path', { d: 'M13.4 3.6v4h3.9', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round' }),
            ),
            h('span', { className: 'dsh-dock-filename' }, item.name),
          ),
        editable ? h('button', { type: 'button', className: 'dsh-dock-chipdel', 'aria-label': '移除附件', onClick: () => setPending((prev) => prev.filter((_, j) => j !== i)) }, '×') : null,
      )

      
      
      
      const uploadOriginal = async (file) => {
        try {
          const b64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))
          const res = await fetch(`${API}/files/upload`, {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/octet-stream', 'x-file-name': b64(file.name), 'x-file-mime': b64(file.type || 'application/octet-stream') },
            body: file,
          })
          const data = await res.json()
          return data && data.ok ? data.attachment : null
        } catch {
          return null
        }
      }
      
      const withSaved = (item, saved) => (saved ? { ...item, fileId: saved.id, url: saved.url } : item)

      const pickFiles = (event) => {
        const files = Array.from(event.target.files || [])
        event.target.value = '' 
        const maxBytes = Math.round(imageMaxMb * 1024 * 1024)
        const pushNote = (text) => setMessages((prev) => [...prev, { id: `note-${Date.now()}`, role: 'persona', text, at: new Date().toISOString() }])
        files.slice(0, Math.max(0, 4 - pending.length)).forEach((file) => {
          const image = file.type.indexOf('image/') === 0
          if (image) {
            
            
            const saving = uploadOriginal(file)
            const reader = new FileReader()
            reader.onload = () => {
              const dataUrl = String(reader.result)
              if (dataUrlBytes(dataUrl) > maxBytes) {
                if (autoCompress) {
                  compressImageToDataUrl(file, maxBytes)
                    .then(async (compressed) => {
                      const saved = await saving
                      setPending((prev) => prev.length >= 4 ? prev : [...prev, withSaved({ kind: 'image', mime: 'image/jpeg', dataUrl: compressed, name: file.name, compressed: true }, saved)])
                    })
                    .catch(() => pushNote(`图片「${file.name}」压缩失败，已跳过；可手动缩小后重试。`))
                  return
                }
                pushNote(`图片「${file.name}」约 ${(dataUrlBytes(dataUrl) / 1048576).toFixed(1)}MB，超过 ${imageMaxMb}MB 上限且未开启自动压缩，已跳过。可在设置里打开「自动压缩」或换更小的图。`)
                return
              }
              saving.then((saved) => setPending((prev) => prev.length >= 4 ? prev : [...prev, withSaved({ kind: 'image', mime: file.type, dataUrl, name: file.name }, saved)]))
            }
            reader.readAsDataURL(file)
            return
          }
          const saving = uploadOriginal(file)
          const reader = new FileReader()
          reader.onload = () => {
            saving.then((saved) => setPending((prev) => prev.length >= 4 ? prev : [...prev, withSaved({ kind: 'text', mime: file.type || 'text/plain', text: String(reader.result), name: file.name }, saved)]))
          }
          reader.readAsText(file)
        })
      }

      
      const reportTyping = (nowTyping) => {
        if (typingSentRef.current === nowTyping) return
        typingSentRef.current = nowTyping
        fetch(`${API}/typing`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin',
          body: JSON.stringify({ typing: nowTyping }),
        }).catch(() => {})
      }

      
      const send = async (action) => {
        
        const retry = action !== null && typeof action === 'object' && action.retry === true ? retryRef.current : null
        const text = retry === null ? input.trim() : retry.text
        const attachments = retry === null ? pending : retry.attachments
        if (text === '' && attachments.length === 0) return
        setTyping(true)
        stickRef.current = true
        const stamp = Date.now()
        
        let askId = retry === null ? `local-${stamp}-u` : retry.id
        if (retry === null) {
          setMessages((prev) => [...prev, { id: askId, role: 'user', text, attachments, at: new Date(stamp).toISOString(), source: 'panel' }])
          setPending([])
          setInput('')
          
          reportTyping(false)
        } else {
          
          setMessages((prev) => prev.map((item) => (item.id === askId ? { ...item, retry: false, error: undefined } : item)))
        }
        flightRef.current += 1

        
        const adoptUserId = (realId, at) => {
          if (typeof realId !== 'string' || realId === '' || realId === askId) return
          const from = askId
          askId = realId
          
          
          setMessages((prev) => {
            const exists = prev.some((item) => item.id === realId)
            if (exists) {
              return prev
                .filter((item) => item.id !== from)
                .map((item) => (item.id === realId
                  ? { ...item, ...(typeof at === 'string' && at !== '' ? { at } : {}) }
                  : item))
            }
            return prev.map((item) => (item.id === from
              ? { ...item, id: realId, ...(typeof at === 'string' && at !== '' ? { at } : {}) }
              : item))
          })
        }

        
        let received = 0
        const pushPersona = (body, realId) => {
          received += 1
          setTyping(false)
          const id = typeof realId === 'string' && realId !== '' ? realId : `local-${stamp}-p${received}`
          
          setMessages((prev) => mergeDockMessages(prev, [{
            id,
            role: 'persona',
            text: body,
            at: new Date().toISOString(),
            source: 'panel',
          }]))
        }
        
        const markMerged = () => setMessages((prev) => prev.map((item) => (item.id === askId ? { ...item, merged: true } : item)))
        
        let retryMarked = false
        const markRetry = (error) => {
          retryMarked = true
          setMessages((prev) => prev.map((item) => (item.id === askId
            ? { ...item, retry: true, ...(error ? { error } : {}) }
            : item)))
        }
        try {
          
          
          const fileIds = attachments.map((item) => item.fileId).filter(Boolean)
          const response = await fetch(`${API}/feed`, {
            method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({
              text,
              mentions: true,
              ...(attachments.length === 0 ? {} : { attachments }),
              ...(fileIds.length === 0 ? {} : { fileIds }),
              
              ...(retry !== null && !retry.id.startsWith('local-') ? { retryOf: retry.id } : {}),
            }),
          })
          const contentType = response.headers.get('content-type') || ''
          const readable = response.body && typeof response.body.getReader === 'function'
          let done = null
          if (contentType.indexOf('ndjson') >= 0 && readable) {
            
            const reader = response.body.getReader()
            const decoder = new TextDecoder()
            let buffer = ''
            const handleLine = (line) => {
              const trimmed = line.trim()
              if (trimmed === '') return
              let event = null
              try { event = JSON.parse(trimmed) } catch (parseError) { event = null }
              if (event && event.type === 'message' && typeof event.text === 'string') pushPersona(event.text, event.id)
              else if (event && event.type === 'record') adoptUserId(event.id, event.at)
              else if (event && event.type === 'done') done = event
              else if (event && event.type === 'error') markRetry(event.message || `出错：${event.code || 'unknown'}`)
            }
            for (;;) {
              const chunk = await reader.read()
              if (chunk.done) break
              buffer += decoder.decode(chunk.value, { stream: true })
              let cut = buffer.indexOf('\n')
              while (cut >= 0) {
                handleLine(buffer.slice(0, cut))
                buffer = buffer.slice(cut + 1)
                cut = buffer.indexOf('\n')
              }
            }
            
            
            buffer += decoder.decode()
            handleLine(buffer)
          } else {
            
            const data = await response.json()
            if (!data.ok) {
              
              
              const reason = (data.error && data.error.message) || `出错：${(data.error && data.error.code) || 'unknown'}`
              if (retry !== null) {
                
                markRetry(reason)
              } else {
                
                
                setMessages((prev) => [...prev.filter((item) => item.id !== askId), { id: `note-${stamp}`, role: 'persona', text: reason, at: new Date().toISOString() }])
                setInput(text)
                setPending(attachments)
                
                if (text !== '') reportTyping(true)
              }
            } else {
              
              
              
              
              if (data.planKind === 'speak') {
                const saved = Array.isArray(data.savedIds) ? data.savedIds : []
                let segmentIndex = 0
                for (const segment of data.segments || []) {
                  if (typeof segment === 'string' && segment.trim() !== '') {
                    const hit = saved[segmentIndex]
                    pushPersona(segment, hit !== undefined && typeof hit.id === 'string' ? hit.id : undefined)
                    segmentIndex += 1
                  }
                }
              }
              if (typeof data.recordId === 'string') adoptUserId(data.recordId, data.recordAt)
              done = data
            }
          }
          
          
          if (done !== null && done.skipped === true) markMerged()
          
          else if (done !== null && done.failure === true && received === 0 && !retryMarked) markRetry(done.reason || '')
          else if (done === null && received === 0 && !retryMarked) markRetry('没有收到回复')
        } catch (error) {
          markRetry(`请求失败：${String((error && error.message) || error)}`)
        } finally {
          
          
          flightRef.current = Math.max(0, flightRef.current - 1)
          if (flightRef.current === 0) setTyping(false)
        }
      }

      
      const retryMessage = (message) => {
        retryRef.current = {
          id: message.id,
          text: message.text,
          attachments: Array.isArray(message.attachments) ? message.attachments : [],
        }
        void send({ retry: true })
      }

      let panel = null
      if (open) {
        try {
          panel =           h('div', {
            className: 'dsh-dock-panel',
            style: { left: `${dockRect.x}px`, top: `${dockRect.y}px`, width: `${dockRect.w}px`, height: `${dockRect.h}px` },
            role: 'dialog',
            'aria-label': '鲸梦面板',
          },
            h('div', {
              className: 'dsh-dock-head',
              title: '拖动移动面板',
              onPointerDown: (event) => onBoxDown(event, 'move'),
              onPointerMove: onBoxMove,
              onPointerUp: onBoxUp,
              onPointerCancel: onBoxUp,
            },
              h('strong', { className: 'dsh-dock-title' }, '鲸梦'),
              h('div', { className: 'dsh-dock-actions' },
                h('button', {
                  type: 'button',
                  className: 'dsh-dock-icon',
                  title: pinned ? '失焦不收起：已开（点击恢复自动收起）' : '失焦时不自动收起',
                  'aria-label': '失焦不收起',
                  'aria-pressed': pinned,
                  onClick: () => {
                    const next = !pinned
                    setPinned(next)
                    writeDockPrefs({ pinned: next })
                  },
                },
                  h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, 'aria-hidden': true, style: { display: 'block' } },
                    h('path', { d: 'M9 3.5h6l-1.1 5.2 3.1 2.6v1.9H7v-1.9l3.1-2.6L9 3.5Z', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' }),
                    h('path', { d: 'M12 13.2V20.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
                  ),
                ),
                h('button', { type: 'button', className: 'dsh-dock-icon', 'aria-label': '关闭', onClick: () => setOpen(false) }, '×'),
              ),
            ),
            h('div', { ref: logRef, className: 'dsh-dock-log', onScroll: onLogScroll },
              loadingMore ? h('div', { className: 'dsh-dock-note' }, '加载更早的消息…') : null,
              messages.length === 0
                ? h('div', { className: 'dsh-dock-note' }, historyLoaded ? '还没有历史记录。说一句话，之后就会出现在这里。' : '正在读取历史…')
                : messages.map((message, index) => {
                    const isUser = message.role === 'user'
                    const timeText = formatDockTime(message.at)
                    const sourceName = dockSourceName(isUser ? message.source : (message.targets ?? message.source))
                    const unsentText = !isUser && typeof message.unsent === 'string' && message.unsent !== '' ? message.unsent : undefined
                    return h('div', {
                      key: message.id === undefined ? `local-${index}` : message.id,
                      className: `dsh-dock-msg ${isUser ? 'me' : 'her'}`,
                    },
                      timeText || sourceName || unsentText
                        ? h('div', { className: 'dsh-dock-meta' },
                            timeText ? h('span', { className: 'dsh-dock-time' }, timeText) : null,
                            sourceName
                              ? h('span', { className: 'dsh-dock-source' }, `${isUser ? '来自' : '发往'} ${sourceName}`)
                              : null,
                            
                            unsentText ? h('span', { className: 'dsh-dock-unsent' }, `未发出 · ${unsentText}`) : null,
                          )
                        : null,
                      h('div', { className: 'dsh-dock-bubble' },
                        ...(message.attachments && message.attachments.length ? [h('div', { key: 'att', className: 'dsh-dock-attachbar' }, message.attachments.map((a, i) => attachmentView(a, i, false)))] : []),
                        message.text,
                      ),
                      
                      
                      message.merged === true
                        ? h('div', { className: 'dsh-dock-merged' }, '（连同后一条一起答了）')
                        : null,
                      
                      message.retry === true
                        ? h('div', { className: 'dsh-dock-retryrow' },
                            message.error ? h('span', { className: 'dsh-dock-retryerr' }, message.error) : null,
                            h('button', {
                              type: 'button',
                              className: 'dsh-dock-retry',
                              onClick: () => retryMessage(message),
                            }, '重试'),
                          )
                        : null,
                    )
                  }),
              
              typing ? h('div', { className: 'dsh-dock-msg her' },
                h('div', { className: 'dsh-dock-time' }, '正在输入'),
                h('div', { className: 'dsh-dock-typing' },
                  h('span', { className: 'dsh-dock-dot' }),
                  h('span', { className: 'dsh-dock-dot' }),
                  h('span', { className: 'dsh-dock-dot' }),
                ),
              ) : null,
            ),
            ...(pending.length ? [h('div', { key: 'attachbar', className: 'dsh-dock-attachbar' }, pending.map((a, i) => attachmentView(a, i, true)))] : []),
            h('div', { className: 'dsh-dock-inputrow' },
              h('input', { ref: fileRef, type: 'file', multiple: true, accept: 'image/*,.txt,.md,.json,.jsonl,.csv,.log,.xml,.yaml,.yml,.js,.ts,.py,.go,.rs,.java,.c,.cpp,.css,.html,.sql,.sh,.toml,.ini', style: { display: 'none' }, onChange: pickFiles }),
              h('button', {
                type: 'button',
                title: `发照片或文件（最多 4 个，单图 ≤${imageMaxMb}MB${autoCompress ? '，超了自动压缩' : ''}）`,
                'aria-label': '添加附件', className: 'dsh-dock-attach', onClick: () => fileRef.current && fileRef.current.click(),
              },
                
                
                h('svg', { viewBox: '0 0 24 24', width: 16, height: 16, 'aria-hidden': true, style: { display: 'block' } },
                  h('path', {
                    d: 'M16.5 7.2v7.6a4.1 4.1 0 0 1-8.2 0V6.4a2.7 2.7 0 0 1 5.4 0v7.9a1.4 1.4 0 0 1-2.8 0V7.6',
                    fill: 'none',
                    stroke: 'currentColor',
                    strokeWidth: 1.6,
                    strokeLinecap: 'round',
                  }),
                ),
              ),
              h('input', {
                value: input,
                placeholder: '对Ta说点什么…',
                'aria-label': '输入',
                className: 'dsh-dock-input',
                onChange: (event) => {
                  const next = event.target.value
                  setInput(next)
                  
                  reportTyping(next !== '')
                },
                onKeyDown: (event) => { if (event.key === 'Enter') send() },
              }),
              
              
              h('button', {
                type: 'button',
                title: '发送（可以连着发，一并作答）',
                className: 'dsh-dock-send',
                onClick: send,
              }, '发送'),
            ),
            ...DOCK_HANDLES.map((handle) => h('span', {
              key: handle.id,
              className: `dsh-dock-grip dsh-dock-grip-${handle.id}`,
              style: { ...handle.style, cursor: handle.cursor },
              title: '拖动改变面板大小',
              onPointerDown: (event) => onBoxDown(event, handle.id),
              onPointerMove: onBoxMove,
              onPointerUp: onBoxUp,
              onPointerCancel: onBoxUp,
            })),
          )
        } catch (error) {
          panel = h('div', { className: 'dsh-dock-panel dsh-dock-error' }, `面板渲染失败：${String((error && error.message) || error)}`)
        }
      }

      
      
      
      return h('div', {
        ref: rootRef,
        className: 'dsh-dock-root',
        'data-persona-scope': '',
        'data-theme': look.theme,
        style: { '--ui-font-scale': look.scale, pointerEvents: 'none' },
      },
        h('button', {
          type: 'button',
          'aria-label': open ? '关闭人格面板' : '打开人格面板',
          'aria-expanded': open,
          title: '拖动移动，点击展开',
          className: 'dsh-dock-ball',
          style: { left: `${viewPos.x}px`, top: `${viewPos.y}px` },
          onPointerDown: onBallPointerDown,
          onPointerMove: onBallPointerMove,
          onPointerUp: onBallPointerUp,
          onPointerCancel: onBallPointerUp,
          onContextMenu: onBallContextMenu,
        },
          unread && !open
            ? h('span', { className: 'dsh-dock-unread', 'aria-label': '未读留言' })
            : null,
          h('svg', { viewBox: '0 0 64 64', width: 24, height: 24, 'aria-hidden': true, style: { display: 'block', pointerEvents: 'none' } },
            h('circle', { cx: 32, cy: 32, r: 26, fill: 'none', stroke: 'currentColor', strokeWidth: 3, opacity: 0.85 }),
            h('circle', { cx: 32, cy: 32, r: 9, fill: 'currentColor' }),
            h('circle', { cx: 32, cy: 9, r: 3, fill: 'currentColor', opacity: 0.75 }),
            h('circle', { cx: 52, cy: 44, r: 3, fill: 'currentColor', opacity: 0.75 }),
            h('circle', { cx: 12, cy: 44, r: 3, fill: 'currentColor', opacity: 0.75 }),
          ),
        ),
        
        menu.open
          ? h('div', { ref: menuRef, className: 'dsh-dock-menu', style: dockMenuPos(viewPos, menuSize), role: 'menu' },
            h('button', {
              type: 'button',
              role: 'menuitem',
              className: 'dsh-dock-menu-item',
              onClick: () => { setMenu({ open: false, error: '' }); openAtlas() },
            }, '鲸梦面板'),
            h('button', {
              type: 'button',
              role: 'menuitem',
              className: 'dsh-dock-menu-item',
              title: '在系统浏览器里打开星图与设置',
              onClick: openAtlasPage,
            }, '鲸梦网页'),
            menu.error === ''
              ? null
              : h('div', { className: 'dsh-dock-menu-note' }, menu.error),
          )
          : null,
        
        
        
        open || toasts.length === 0
          ? null
          : h('div', { className: 'dsh-dock-toasts', style: dockToastStack(viewPos) },
            toasts.map((toast) => h('button', {
              key: toast.id,
              type: 'button',
              className: 'dsh-dock-toast',
              title: '点击展开对话',
              onClick: () => { setToasts([]); setOpen(true) },
            }, toast.text)),
          ),
        panel,
        
        viewer === null
          ? null
          : h('div', {
              className: 'dsh-dock-viewer',
              onClick: (event) => { if (event.target === event.currentTarget) setViewer(null) },
            },
              h('div', {
                className: 'dsh-dock-viewer-box',
                role: 'dialog',
                'aria-modal': 'true',
                'aria-label': '图片预览',
              },
                h('div', { className: 'dsh-dock-viewer-head' },
                  h('span', { className: 'dsh-dock-viewer-name' }, viewer.name || '图片'),
                  h('button', {
                    type: 'button',
                    className: 'dsh-dock-icon',
                    'aria-label': '关闭预览',
                    onClick: () => setViewer(null),
                  }, '×'),
                ),
                h('img', { className: 'dsh-dock-viewer-img', src: viewer.src, alt: viewer.name || '' }),
              ),
            ),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        
        
        injectShellStyles()
        loadAtlasLook()
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-persona',
          order: 30,
          label: () => '鲸梦',
        }, AtlasLauncher))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-persona-dock',
          order: 60,
        }, PersonaDock))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-persona-atlas',
          order: 61,
        }, AtlasShell))
      },
    }
  },
})
