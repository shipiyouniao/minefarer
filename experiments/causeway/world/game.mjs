import { Overworld } from './land.mjs'
import { siteLabel } from './sites.mjs'
import { WorldView } from '../../../rendering/world/view.mjs'
import { maps } from './chart.mjs'
import { readSettings, FieldAudio, fieldPreferences } from '../settings.mjs'
import { CameraGesture } from '../../../rendering/gesture.mjs'
import { clamp } from '../model.mjs'

const el = (id) => document.getElementById(id),
  sheet = el('sheet'),
  canvas = el('scene')
const settings = readSettings(),
  sound = new FieldAudio(settings)
const land = new Overworld()
const treasureTotal = land.chests.size + land.sites.length
let timer,
  hold,
  drag,
  pinch,
  mark = false,
  goal = null
const contacts = new Map()
const perf = el('perf')
perf.hidden = !new URLSearchParams(location.search).has('stats')
let view
try {
  view = new WorldView(canvas, el('labels'), land, refresh)
} catch (error) {
  el('loading').innerHTML =
    '<div>无法打开立体场景。请使用支持 WebGL 2 的浏览器。<br><a style="color:inherit" href="../../../?page=story&lang=zh">返回剧情模式</a></div>'
  throw error
}
const { show, redrawMini } = maps(land, view, settings)
let nearby
function trialInfo() {
  if (!nearby) return
  panel(
    nearby.name,
    '<p>' +
      nearby.description +
      '</p><p><b>' +
      siteLabel(nearby) +
      '</b></p><div class="row"><button class="primary" id="resume">返回地面</button></div>',
    'help',
  )
  el('resume').onclick = close
}
el('trial').onclick = trialInfo

function toast(line) {
  el('message').textContent = line
  el('message').classList.add('on')
  clearTimeout(timer)
  timer = setTimeout(() => el('message').classList.remove('on'), 1950)
}
function refresh() {
  const t = land.tiles[land.player],
    p = t.place
  nearby = land.sites.find((s) => {
    const x = s.center % land.width,
      z = Math.floor(s.center / land.width)
    return Math.abs(view.focus.x - x) < 8 && Math.abs(view.focus.z - z) < (s.id === 'ferry' ? 9 : 6)
  })
  el('trial').hidden = !nearby
  if (nearby) el('trial').textContent = nearby.name + '　?\n' + siteLabel(nearby)
  el('title').textContent = p.name
  el('region').textContent = p.region === 'reedbank' ? '芦岸河谷' : '灯栖林地'
  const nearest = [...land.places.values()].find(
    (site) =>
      Math.abs(site.x - view.focus.x) <= site.w / 2 &&
      Math.abs(site.z - view.focus.z) <= site.h / 2,
  )
  el('goal').hidden = !nearest || nearest === p
  if (!el('goal').hidden) el('goal').textContent = '远眺 · ' + nearest.name
  el('health').textContent = land.health + ' / 3'
  el('hp').value = land.health
  el('treasure').textContent = land.taken.size + ' / ' + treasureTotal
  el('top').setAttribute('aria-pressed', view.top)
  el('follow').setAttribute('aria-pressed', view.follow)
  el('mark').setAttribute('aria-pressed', mark)
  el('journey').hidden = !(goal != null && view.motion)
  if (!el('journey').hidden)
    el('destination').textContent =
      land.tiles[goal].place.name + '　' + (view.route.length + 1) + ' 步'
  if (!perf.hidden) {
    const s = view.stream
    perf.textContent = '可见 ' + s.visible.size + '　驻留 ' + s.cache.size + '　复用 ' + s.reused
  }
  redrawMini()
}
function onStep(a, b, found) {
  if (found) {
    sound.play('confirm')
    toast('找到了宝箱　' + land.taken.size + ' / ' + treasureTotal)
  } else if (a.place !== b.place && view.follow) toast(b.place.name)
}
view.onStep = onStep
function pauseInput() {
  view.panKeys.clear()
  drag = null
  pinch = null
  contacts.clear()
  clearTimeout(hold)
  canvas.classList.remove('dragging')
  view.hover = null
  el('tip').hidden = true
}
function panel(title, html, id) {
  pauseInput()
  sheet.className = id
  el('sheetTitle').textContent = title
  el('content').innerHTML = html
  view.blocked = true
  if (!sheet.open) sheet.showModal()
}
function close() {
  sheet.close()
  view.mapPreview = false
  view.blocked = false
  view.dirty = true
  view.last = performance.now()
  canvas.focus({ preventScroll: true })
}
function stop() {
  view.done = null
  view.route = []
  view.motion = null
  view.panKeys.clear()
  goal = null
  const t = land.tiles[land.player]
  view.hero.position.set(t.x, 0.06, t.z)
  view.dirty = true
}
function feedback(t, type, damage) {
  if (damage) {
    sound.play('damage')
    if (!land.health) {
      stop()
      land.player = land.respawn
      land.health = 3
      view.lookAtPlayer()
      toast('在营地醒来了。标记和宝箱都还在。')
    } else toast('踩到了魔结　−' + damage + ' 生命')
  } else sound.play(type === 'flag' ? 'flag' : type === 'mark-safe' ? 'unflag' : 'reveal')
  if (t.site?.done && t.site.id === 'quarry' && land.effects.includes(land.tiles[t.site.reward]))
    toast('矿床清理完毕，宝箱就在东侧。')
}
function walk(i, secondary, navigation = false) {
  const t = land.tiles[i]
  if (!t || view.motion) return
  const alt = !navigation && (secondary || mark)
  view.hover = null
  el('tip').hidden = true
  if (alt) {
    const type = land.secondary(i)
    if (!type) return
    if (type !== 'chord') {
      view.apply(i, type, feedback)
      return
    }
    const targets = land.targets(i)
    if (!targets.length) {
      sound.play('blocked')
      toast('先核对周围的旗子和未翻开的格子。')
      return
    }
    goal = i
    view.reveal(targets, feedback)
    return
  }
  if (t.kind === 'flag') return
  const path = land.path(i)
  if (!path) {
    toast('还没有安全的路通到这里。')
    return
  }
  goal = path.length > 3 ? i : null
  if (t.kind === 'closed') {
    view.reveal([i], feedback)
  } else {
    view.queue(path, () => {
      if (t.station == null || t.site.done) return
      const changes = land.operate(i)
      view.stream.invalidate(changes)
      view.dirty = true
      sound.play(t.site.done ? 'win' : 'power-switch')
      toast(
        t.site.done
          ? t.site.id === 'lights'
            ? '五盏灯都亮了，宝箱在灯阵中央。'
            : '吊桥升起来了，南岸有个宝箱。'
          : siteLabel(t.site),
      )
    })
  }
  view.dirty = true
}
function openMap() {
  show(panel, close, walk, stop)
}
function controls() {
  const label = settings.leftPan ? '左键拖动平移，右键拖动旋转' : '左键拖动旋转，右键拖动平移'
  canvas.setAttribute(
    'aria-label',
    '无缝大世界，点按行走或探索，' + label + '，WASD 平移镜头，M 打开地图',
  )
  return label
}
function preferences() {
  fieldPreferences({
    panel,
    content: el('content'),
    settings,
    sound,
    updateMouseLabel: controls,
    redrawMini,
    close,
    extra: '<button id="guide">操作</button><button id="stats">分块统计</button>',
  })
  const stats = el('stats')
  stats.setAttribute('aria-pressed', !perf.hidden)
  stats.onclick = () => {
    perf.hidden = !perf.hidden
    stats.setAttribute('aria-pressed', !perf.hidden)
  }
  el('guide').onclick = () =>
    panel(
      '沿河而行',
      '<p>点已探索的格子可以走过去，WASD 平移镜头。高起的蓝石板下面可能有魔结，点亮角的石板可以探查。</p><p>右键或长按插旗。数字旁旗子够了，右击数字可快速开格。走到宝箱上收取，走到营地金色菱标处恢复生命。</p><p>' +
        controls() +
        '。触屏单指旋转，双指平移或缩放。V 俯视，F 回到旅人，M 打开地图。</p><p>两章道路已开放。试玩不读写剧情存档，刷新后重新开始。</p>',
      'help',
    )
}
function point(e) {
  return { x: e.clientX, y: e.clientY }
}
function gesture() {
  const [a, b] = contacts.values()
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
  }
}
function hover(e) {
  const sign = view.signAt(e.clientX, e.clientY)
  if (sign?.destination !== view.signHover) {
    view.signHover = sign?.destination
    view.dirty = true
  }
  const i = view.pick(e.clientX, e.clientY),
    t = land.tiles[i],
    tip = el('tip')
  if (i !== view.hover) {
    view.hover = i
    view.preview =
      t && !sign && (t.frontier || land.safe(i) || t.station != null) ? land.path(i) : null
    view.dirty = true
  }
  tip.hidden = !!sign || !t || (!t.icon && !t.stop && !t.bridge && !t.site && !t.chute)
  if (tip.hidden) return
  tip.textContent = t.icon
    ? '宝箱'
    : t.station != null
      ? t.site.id === 'lights'
        ? '夜灯 · 点击切换'
        : '绞盘 · 点击拉索'
      : t.site
        ? t.site.name
        : t.stop
          ? t.place.name
          : t.bridge
            ? '栈桥'
            : '单向滑道'
  tip.style.left = clamp(e.clientX + 12, 6, view.w - tip.offsetWidth - 6) + 'px'
  tip.style.top = Math.max(5, e.clientY - tip.offsetHeight - 12) + 'px'
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  canvas.focus({ preventScroll: true })
  canvas.setPointerCapture(e.pointerId)
  contacts.set(e.pointerId, point(e))
  clearTimeout(hold)
  el('tip').hidden = true
  view.hover = null
  view.dirty = true
  if (contacts.size > 1) {
    drag = null
    pinch = gesture()
    return
  }
  const i = view.pick(e.clientX, e.clientY)
  drag = new CameraGesture(e, i, settings.leftPan)
  drag.sign = view.signAt(e.clientX, e.clientY)
  view.signHover = null
  if (!drag.sign && i != null && e.pointerType !== 'mouse')
    hold = setTimeout(() => {
      if (drag && !drag.used) {
        drag.used = true
        walk(i, true)
      }
    }, 480)
}
canvas.onpointermove = (e) => {
  if (!contacts.has(e.pointerId)) {
    if (e.pointerType === 'mouse' && !contacts.size && !view.motion && !sheet.open) hover(e)
    return
  }
  const prev = contacts.get(e.pointerId)
  contacts.set(e.pointerId, point(e))
  if (contacts.size === 2 && pinch) {
    const g = gesture()
    view.zoom(Math.log(pinch.d / g.d))
    view.pan(pinch, g)
    pinch = g
  } else if (drag) {
    drag.move(view, prev, point(e))
    if (drag.used) {
      clearTimeout(hold)
      canvas.classList.add('dragging')
    }
  }
}
canvas.onpointerup = (e) => {
  clearTimeout(hold)
  contacts.delete(e.pointerId)
  if (drag?.isTap(e)) {
    if (drag.sign) {
      if (e.button === 0) {
        view.lookAtPlayer()
        walk(drag.i, false, true)
      }
    } else walk(drag.i, e.button === 2)
  }
  drag = null
  pinch = null
  canvas.classList.remove('dragging')
}
canvas.onlostpointercapture = (e) => {
  if (contacts.has(e.pointerId)) pauseInput()
}
canvas.onpointercancel = pauseInput
canvas.onpointerleave = () => {
  view.hover = null
  view.signHover = null
  el('tip').hidden = true
  view.dirty = true
}
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    view.zoom(clamp(e.deltaY * 0.0016, -0.22, 0.22))
    view.hover = null
    el('tip').hidden = true
  },
  { passive: false },
)
el('mapOpen').onclick = openMap
el('menu').onclick = preferences
el('close').onclick = close
el('follow').onclick = () => view.lookAtPlayer()
el('top').onclick = () => view.overview()
el('mark').onclick = () => {
  mark = !mark
  view.dirty = true
}
el('plus').onclick = () => view.zoom(-0.2)
el('minus').onclick = () => view.zoom(0.2)
el('cancelWalk').onclick = stop
sheet.oncancel = (e) => {
  e.preventDefault()
  close()
}
document.addEventListener('pointerdown', () => sound.unlock(), true)
document.addEventListener('visibilitychange', () => {
  pauseInput()
  sound.visibility()
})
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  sound.unlock()
  if (sheet.open) {
    if (e.code === 'KeyM' && sheet.className === 'map' && !e.repeat) close()
    return
  }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
    e.preventDefault()
    if (!e.repeat) {
      view.hover = null
      view.signHover = null
      el('tip').hidden = true
      view.panKeys.add(e.code)
      view.dirty = true
    }
    return
  }
  if (e.repeat) return
  switch (e.code) {
    case 'KeyM':
      openMap()
      break
    case 'KeyV':
      view.overview()
      break
    case 'KeyF':
      view.lookAtPlayer()
      break
    case 'KeyQ':
    case 'KeyE':
      view.yaw += ((e.code === 'KeyE' ? 1 : -1) * Math.PI) / 2
      view.dirty = true
      break
    case 'Escape':
      if (view.motion) stop()
      else preferences()
      break
  }
})
window.addEventListener('keyup', (e) => {
  view.panKeys.delete(e.code)
})
window.addEventListener('blur', pauseInput)
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) {
    sound.dispose()
    view.dispose()
  }
})
canvas.onwebglcontextlost = (e) => {
  e.preventDefault()
  view.blocked = true
  el('loading').textContent = '正在恢复画面…'
  el('loading').hidden = false
}
canvas.onwebglcontextrestored = () => {
  view.blocked = sheet.open
  view.dirty = true
  view.renderer.shadowMap.needsUpdate = true
  el('loading').hidden = true
}
controls()
el('loading').hidden = true
