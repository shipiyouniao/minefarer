import { readSettings, saveSettings, FieldAudio } from './settings.mjs'
import { backpack, packTotals } from './backpack.mjs'
import { Valley } from './valley.mjs'
import { CameraGesture } from './gesture.mjs'
import {
  survey,
  intent,
  objectChoices,
  transition,
  start,
  titles,
  stepIndex,
  clamp,
} from './model.mjs'
import { approachPath } from '../../.native/app/game/dungeon-path.js'
import { probeArea } from '../../.native/app/game/dungeon-discovery.js'
import { relicCopy } from '../../.native/app/ui/variant-copy.js'
import { drawChart, geographicChart } from './charts.mjs'

const el = (id) => document.getElementById(id)
const canvas = el('scene'),
  sheet = el('sheet'),
  content = el('content')
const settings = readSettings(),
  sound = new FieldAudio(settings),
  choices = el('objectChoices')
const modes = [...document.querySelectorAll('[data-mode]')]
let mode = 'explore',
  run,
  floorEntry,
  view,
  world,
  activeTile = null,
  cursor = null,
  hover = null,
  screen = '',
  toastTimer,
  finishTimer
let lastWalk = 0,
  pressed = '',
  walkFrame = 0

function toast(line, ms = 2100) {
  clearTimeout(toastTimer)
  el('message').textContent = line
  el('message').classList.toggle('on', !!line)
  toastTimer = setTimeout(() => el('message').classList.remove('on'), ms)
}
function panel(title, html, id) {
  clearCursor()
  dismissChoices()
  screen = id
  pressed = ''
  world.blocked = true
  el('tip').hidden = true
  el('sheetTitle').textContent = title
  content.innerHTML = html
  sheet.className = id === 'map' || id === 'pack' ? id : ''
  if (!sheet.open) sheet.showModal()
  sheet.scrollTop = 0
}
function close() {
  if (!sheet.open) return
  if (screen === 'pack') {
    stop()
    world.previewIn(null)
    updateMouseLabel()
    el('packTotals')?.remove()
    content.replaceChildren()
  }
  sheet.close()
  screen = ''
  world.blocked = false
  world.dirty = true
  canvas.focus({ preventScroll: true })
}
el('close').onclick = close
sheet.addEventListener('cancel', (e) => {
  e.preventDefault()
  close()
})
sheet.addEventListener('click', (e) => {
  if (e.target === sheet) {
    const b = sheet.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      close()
  }
})
function redrawMini() {
  if (!world || !view) return
  positionChoices()
  positionCursor()
  drawChart(el('mini'), view, world, settings.north)
  el('follow').setAttribute('aria-pressed', String(world.follow))
  el('top').setAttribute('aria-pressed', String(world.top))
}
function hud() {
  const finished = run.phase !== 'exploring'
  el('result').hidden = !finished
  el('actions').hidden = finished
  el('pack').disabled = finished
  el('mapOpen').disabled = finished
  el('title').textContent = ['一', '二', '三'][run.floor - 1] + '层 · ' + titles[run.floor - 1]
  el('health').textContent =
    run.health + '/' + run.maxHealth + (run.shields ? '  ◇' + run.shields : '')
  el('hp').max = run.maxHealth
  el('hp').value = run.health
  el('treasure').textContent = run.collected.length + '/' + run.treasures.length
  el('probes').textContent = run.probes
  el('scans').textContent = run.scans
  el('skill').disabled = !view.skill
  el('skill').title = run.skillUsed
    ? '本层已使用'
    : view.skill
      ? '查明周围九格，每层一次'
      : '附近已探明，换个位置再试'
  for (const b of modes) {
    b.setAttribute('aria-pressed', String(mode === b.dataset.mode))
    b.disabled =
      (b.dataset.mode === 'probe' && !run.probes) || (b.dataset.mode === 'sweep' && !run.scans)
  }
  el('timberLabel').textContent = view.held < 0 ? '收桥' : view.held === 0 ? '短桥板' : '长桥板'
  const goals = {
    explore: '跨过河洲，找到对岸的出口',
    flag: '右击数字快速开启周围格子',
    probe: '选择格子，查明周围九格',
    sweep: '选择格子，查明东西向整行',
    bridge: view.held < 0 ? '点木桥收回桥板' : '点对岸金环架桥',
  }
  el('goal').textContent = finished
    ? run.phase === 'lost'
      ? '探索中止'
      : '已到达出口'
    : goals[mode]
  el('goal').title =
    '第 ' +
    (Math.floor(run.player / view.width) + 1) +
    ' 行，第 ' +
    ((run.player % view.width) + 1) +
    ' 列'
  canvas.setAttribute('aria-description', el('goal').title + '。' + el('goal').textContent + '。')
}
function refresh(same = true) {
  clearCursor()
  view = survey(run)
  hover = null
  el('tip').hidden = true
  world.draw(view, same)
  hud()
  clearTimeout(finishTimer)
  if (mode === 'bridge') preview(null)
  if (run.phase !== 'exploring') finishTimer = setTimeout(finish, 330)
}
function begin(n, example = false, entry = start(n)) {
  clearTimeout(finishTimer)
  if (sheet.open) sheet.close()
  screen = ''
  world.blocked = false
  mode = 'explore'
  pressed = ''
  floorEntry = entry
  run = entry
  if (example) {
    // Open a playable checkpoint via real actions. No solution files or saved game data.
    for (const action of [
      { type: 'flag', index: 188 },
      { type: 'reveal', index: 190 },
      { type: 'reveal', index: 240 },
      { type: 'reveal', index: 241 },
      { type: 'reveal', index: 239 },
      { type: 'bridge', from: 155, to: 104 },
      { type: 'flag', index: 173 },
      { type: 'reveal', index: 87 },
      { type: 'flag', index: 36 },
      { type: 'move', index: 155 },
    ])
      run = transition(run, action).next
  }
  refresh(false)
  if (example) {
    world.yaw = 0.44
    world.pitch = 51
    world.hero.rotation.y = 0.94
  }
  toast('')
  canvas.focus({ preventScroll: true })
}
function describe(t) {
  if (t.kind === 'rock') return '岩岸'
  if (t.kind === 'water') return '河水'
  if (t.mark === 'triggered') return '已触发的魔结'
  if (t.mark === 'mine') return '已确认魔结'
  if (t.kind === 'flag') return '已插旗 · 右击改为推测安全'
  if (t.kind === 'bridge') return '木桥 · 周围有 ' + t.number + ' 个魔结'
  let lead =
    t.icon === 'exit'
      ? '出口 · '
      : t.icon === 'treasure'
        ? '宝箱 · '
        : t.loose >= 0
          ? '桥板 · '
          : ''
  if (t.kind === 'closed') {
    if (t.mark === 'safe') lead += '已探明安全 · '
    if (t.mark === 'note') lead += '推测安全，尚未确认 · '
    return lead + (t.frontier ? '可以探查' : '未翻开 · 先靠近')
  }
  return (
    lead +
    (t.number ? '周围有 ' + t.number + ' 个魔结' : '已翻开') +
    (t.accessible ? '' : ' · 还没有通路')
  )
}
function bridgeSpots() {
  if (mode !== 'bridge') return []
  const spots = new Set(view.spans.map((s) => s.to))
  for (const tile of view.tiles) {
    const board = tile.bridge?.board ?? tile.loose
    if (board >= 0 && view.pickups[board]) spots.add(tile.i)
  }
  return [...spots]
}
function targetDescription(i) {
  const labels = objectChoices(view, i, mode).map((o) => o.label)
  return [describe(view.tiles[i]), ...labels].join(' · ')
}
function preview(i, option = null) {
  const t = view.tiles[i]
  const tool = mode === 'probe' || mode === 'sweep' ? intent(run, view, i, mode) : null
  let highlights = []
  if (tool?.type === 'probe')
    highlights = probeArea(run.game.config, i).filter((j) => !run.walls.includes(j))
  if (tool?.type === 'sweep')
    highlights = view.tiles.filter((c) => c.z === t.z && !run.walls.includes(c.i)).map((c) => c.i)
  const choice = option ?? objectChoices(view, i, mode)[0]
  if (choice?.water) highlights = choice.water
  const path =
    choice?.path ??
    (t && mode === 'explore' && (t.frontier || t.accessible) ? approachPath(run, i) : [])
  world.highlight(
    i,
    path || [],
    bridgeSpots(),
    highlights,
    t && mode === 'explore' && !t.accessible && !t.frontier ? '#fd9368' : '#ffe078',
  )
}
function changeMode(next) {
  dismissChoices()
  mode = mode === next ? 'explore' : next
  hover = null
  el('tip').hidden = true
  hud()
  preview(null)
  toast(mode === 'bridge' && !bridgeSpots().length ? '附近没有可用的桥头或桥板' : '')
}

function dismissChoices() {
  if (activeTile == null) return
  activeTile = null
  choices.hidden = true
  choices.replaceChildren()
  hover = null
  preview(null)
}
function positionChoices() {
  if (activeTile == null) return
  const { x, y, visible } = world.tileAnchor(activeTile)
  if (!visible || x < 0 || y < 0 || x > innerWidth || y > innerHeight) {
    dismissChoices()
    return
  }
  const w = choices.offsetWidth,
    h = choices.offsetHeight
  const left = clamp(x - w / 2, 8, innerWidth - w - 8)
  const above = y > h + 48
  choices.style.left = left + 'px'
  choices.style.top = clamp(above ? y - h - 35 : y + 35, 8, innerHeight - h - 8) + 'px'
  choices.style.setProperty('--arrow', clamp(x - left, 15, w - 15) + 'px')
  choices.classList.toggle('above', above)
}
function showChoices(i, options) {
  clearCursor()
  activeTile = i
  el('tip').hidden = true
  choices.replaceChildren()
  for (const option of options) {
    const button = document.createElement('button')
    button.textContent = option.label
    button.onfocus = button.onpointerenter = () => preview(i, option)
    button.onclick = () => {
      dismissChoices()
      canvas.focus({ preventScroll: true })
      dispatch(option.action)
    }
    choices.append(button)
  }
  choices.hidden = false
  positionChoices()
  choices.firstElementChild?.focus({ preventScroll: true })
}
function dispatch(action) {
  if (!action || sheet.open || world.motion || run.phase !== 'exploring') return
  dismissChoices()
  const result = transition(run, action)
  if (!result) {
    sound.play('blocked')
    toast(action.type === 'chord' ? '先核对周围的旗数与可达格' : '当前无法执行这个操作')
    return
  }
  clearCursor()
  hover = null
  el('tip').hidden = true
  world.highlight(null, [], [])
  if (['bridge', 'bridge-pick', 'bridge-reset', 'probe', 'sweep', 'skill'].includes(action.type)) {
    mode = 'explore'
    hud()
  }
  if (
    action.type === 'bridge-reset' ||
    (!world.top &&
      action.type !== 'bridge' &&
      action.type !== 'bridge-pick' &&
      result.arrivals.some(({ path }) => path.length > 1))
  )
    world.track()
  function play(index) {
    const leg = result.arrivals[index]
    world.walk(leg.path, () => {
      const before = run
      run = leg.next
      refresh()
      feedback(before, action.type)
      if (index + 1 < result.arrivals.length) play(index + 1)
    })
  }
  toast('')
  play(0)
}
function actionCue(before, type) {
  if (run.phase === 'lost') return 'loss'
  if (run.phase === 'won' || run.phase === 'reward') return 'win'
  if (run.health < before.health) return 'damage'
  if (run.shields < before.shields) return 'shield'
  if (run.collected.length > before.collected.length) return 'confirm'
  if (type === 'flag') return 'flag'
  if (type === 'mark-safe') return 'unflag'
  if (type === 'reveal' || type === 'chord') return 'reveal'
  if (['probe', 'sweep', 'skill'].includes(type)) return 'sonar-pulse'
  if (type === 'bridge' || type === 'bridge-pick') return 'power-switch'
  return 'navigate'
}
function feedback(before, type) {
  sound.play(actionCue(before, type))
  const intel = run.confirmedMines.length - before.confirmedMines.length
  if (run.health < before.health) toast('触发魔结　−' + (before.health - run.health) + ' 生命')
  else if (run.shields < before.shields) toast('护盾挡住了魔结')
  else if (['skill', 'probe', 'sweep'].includes(type))
    toast('探明 ' + intel + ' 处新魔结，绿点表示确认安全')
  else if (before.collected.length < run.collected.length)
    toast('拾取宝箱　+' + (run.loot - before.loot) + ' 物资')
  else if (type === 'bridge') toast('桥已铺好，落脚点仍需排雷')
  else if (type === 'bridge-pick') toast('已拿回桥板')
}
function activate(i, alt = false) {
  if (sheet.open || world.motion || run.phase !== 'exploring') return
  if (i == null) return
  if (!alt) {
    const options = objectChoices(view, i, mode)
    if (options.length === 1) {
      dispatch(options[0].action)
      return
    }
    if (options.length > 1) {
      showChoices(i, options)
      return
    }
    if (mode === 'bridge') {
      toast(view.held < 0 ? '点亮起的木桥或桥板' : '点对岸的金色圆环')
      return
    }
  }
  const action = intent(run, view, i, alt ? 'flag' : mode)
  if (action?.type === 'move' && i === run.player && i !== run.exit) return
  if (action) dispatch(action)
  else if (i !== run.player) toast(describe(view.tiles[i]))
}
function finish() {
  if (sheet.open || run.phase === 'exploring') return
  clearTimeout(finishTimer)
  const reward = run.phase === 'reward',
    lost = run.phase === 'lost'
  panel(
    reward ? '到达下一段' : lost ? '探索中止' : '走出断桥汊',
    '<p>第 ' +
      run.floor +
      ' 层　·　宝箱 ' +
      run.collected.length +
      ' / ' +
      run.treasures.length +
      '　·　累计 ' +
      run.steps +
      ' 步</p>' +
      (reward
        ? '<p>选一件遗物，带到下一层。</p>' +
          run.offers
            .map((r, i) => {
              const c = relicCopy('zh', r)
              return (
                '<button class="choice" data-relic="' +
                i +
                '"><b>' +
                c.name +
                '</b><span>' +
                c.note +
                '</span></button>'
              )
            })
            .join('') +
          (run.offers.length ? '' : '<button id="descend">继续前进</button>')
        : '<p>独立试验场，物资和进度不会写入正式存档。</p>') +
      '<div class="row"><button id="retry">本层重来</button><button id="restart">从第一层开始</button></div>',
    'finish',
  )
  function descend(action) {
    dismissChoices()
    const result = transition(run, action)
    if (!result) return
    begin(result.next.floor, false, result.next)
  }
  for (const b of content.querySelectorAll('[data-relic]'))
    b.onclick = () => descend({ type: 'relic', relic: run.offers[Number(b.dataset.relic)] })
  if (el('descend')) el('descend').onclick = () => descend({ type: 'descend' })
  el('retry').onclick = () => begin(floorEntry.floor, false, floorEntry)
  el('restart').onclick = () => begin(1)
}
function updateMouseLabel() {
  const label = settings.leftPan ? '左键拖动平移，右键拖动旋转' : '左键拖动旋转，右键拖动平移'
  canvas.setAttribute(
    'aria-label',
    '冒险棋盘，点按行走或探索，' + label + '，WASD 走已知安全格，M 打开地图',
  )
  return label
}
function openSettings() {
  panel(
    '设置',
    `
    <section class="preferences">
      <h3>视角</h3>
      <div class="preference"><span>鼠标拖动</span>
       <div class="switches" role="group" aria-label="鼠标拖动">
        <button data-choice="leftPan" value="true">左键平移</button><button data-choice="leftPan" value="false">左键旋转</button>
       </div>
      </div>
      <div id="mouseSummary"></div>
      <div class="preference"><span>小地图朝向</span>
       <div class="switches" role="group" aria-label="小地图朝向">
        <button data-choice="north" value="true">北向固定</button><button data-choice="north" value="false">跟随视角</button>
       </div>
      </div>
      <h3>声音</h3>
      <label class="mix"><span>游戏音效</span><input id="effects" type="range" min="0" max="100" step="1" aria-label="游戏音效"><output for="effects"></output></label>
      <label class="mix"><span>背景音乐</span><input id="music" type="range" min="0" max="100" step="1" aria-label="背景音乐"><output for="music"></output></label>
      <div class="row"><button id="stages">选择关卡</button><button id="tutorial">新手教程</button><button class="primary" id="resume">继续探索</button></div>
    </section>`,
    'settings',
  )
  const buttons = content.querySelectorAll('[data-choice]')
  function sync() {
    for (const b of buttons)
      b.setAttribute(
        'aria-pressed',
        String(settings[b.dataset.choice]) === b.value ? 'true' : 'false',
      )
    el('mouseSummary').textContent = updateMouseLabel()
  }
  for (const b of buttons)
    b.onclick = () => {
      settings[b.dataset.choice] = b.value === 'true'
      saveSettings(settings)
      sync()
      redrawMini()
    }
  sync()
  for (const name of ['effects', 'music']) {
    const input = el(name)
    const output = input.nextElementSibling
    input.value = settings[name]
    function display() {
      output.value = input.value === '0' ? '静音' : input.value + '%'
      input.setAttribute('aria-valuetext', output.value)
      input.style.setProperty('--level', input.value + '%')
    }
    input.oninput = () => {
      sound.volume(name, input.valueAsNumber)
      saveSettings(settings)
      display()
    }
    if (name === 'effects') input.onchange = () => sound.play('confirm')
    display()
  }
  el('stages').onclick = openMenu
  el('tutorial').onclick = help
  el('resume').onclick = close
}
function openMenu() {
  panel(
    '断桥汊 · 试验场',
    '<p>可单独试玩每层，也可以从头连续挑战三层。切换起点会重开试玩，正式存档不受影响。</p><button class="choice" id="example">回到第一座桥旁</button>' +
      titles
        .map(
          (name, i) =>
            '<button class="choice" data-start="' +
            (i + 1) +
            '"><b>0' +
            (i + 1) +
            '</b>' +
            name +
            '</button>',
        )
        .join('') +
      '<div class="row"><button id="arrange">重摆桥板</button><button id="resume">继续当前探索</button></div>',
    'menu',
  )
  el('example').onclick = () => begin(1, true)
  for (const b of content.querySelectorAll('[data-start]'))
    b.onclick = () => begin(Number(b.dataset.start))
  el('arrange').disabled = !!world.motion
  if (run.phase !== 'exploring') el('arrange').hidden = true
  if (world.motion) el('arrange').textContent = '抵达后可重摆桥板'
  el('arrange').onclick = () => {
    close()
    dispatch({ type: 'bridge-reset' })
  }
  el('resume').onclick = close
}
function help() {
  panel(
    '新手教程',
    `
   <div class="lesson">
    <h3>看清脚下</h3>
    <p><i class="sample unknown"></i>蓝色石板还没翻开。<i class="sample edge"></i>亮起青色四角时可以点开，小心有雷。</p>
    <p><i class="sample revealed">2</i>浅色石面可以通行，数字表示周围八格有几颗雷。点已开的格子，旅人会自己走过去。</p>
    <h3>标记与探查</h3>
    <p>右击或长按暗格，依次切换旗帜、推测安全和空白。勾号只是推测，绿点才表示确认安全。旗数与数字相符时，右击数字快速开格。探路灯每层可以用一次。</p>
    <h3>搭桥过河</h3>
    <p>选中桥板，点对岸金环就能架桥。点已铺好的桥可以选择走上去或收回。点岸上的桥板可以拾取或换板。</p>
    <h3>镜头与移动</h3>
    <p>用方向键选格，回车或空格执行当前操作。按住 Shift 再按回车可插旗或快速开格。B 选择桥板，Tab 可在桥边的选项间切换。</p>
    <p>${settings.leftPan ? '左键拖动平移，右键拖动旋转' : '左键拖动旋转，右键拖动平移'}，滚轮缩放。触屏单指旋转，双指平移或缩放。</p>
    <p>WASD 沿已知安全格移动，Q / E 转向，F 跟随，V 俯视，M 打开地图，C 打开背包。</p>
    <button class="primary" id="gotIt">回到棋盘</button>
   </div>`,
    'help',
  )
  el('gotIt').onclick = close
}

function atlas(level = 'floor') {
  if (run.phase !== 'exploring') return
  const title =
    level === 'floor'
      ? '断桥汊 · 第 ' + run.floor + ' 层'
      : level === 'world'
        ? '世界地图'
        : level === 'woodland'
          ? '灯栖林地'
          : '芦岸河谷'
  panel(
    title,
    '<nav class="mapnav"><button data-level="floor">本层</button><button data-level="reedbank">区域</button><button data-level="world">世界</button></nav><div id="mapBody"></div>',
    'map',
  )
  for (const button of content.querySelectorAll('[data-level]')) {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.level === (level === 'woodland' ? 'reedbank' : level)),
    )
    button.onclick = () => atlas(button.dataset.level)
  }
  const box = el('mapBody')
  if (level !== 'floor') {
    geographicChart(box, level, run.phase === 'won', atlas)
    return
  }
  box.innerHTML =
    '<canvas id="chart" aria-label="本层地图，点选格子移动镜头"></canvas><div class="legendbox"><span>▲ 旅人</span><span>✦ 出口</span><span>◆ 宝箱</span><span>⚑ 旗帜</span><span>✓ 推测安全</span><span>● 确认安全</span><span>! 确认有雷</span><span>✹ 已触雷</span></div><p style="text-align:center;margin:3px 0">北向固定，点击地图移动镜头。按 F 回到角色。</p>'
  const hit = drawChart(el('chart'), view, world, true, true)
  el('chart').onclick = (e) => {
    const i = hit(e)
    if (i == null) return
    close()
    world.center(view.tiles[i].x, view.tiles[i].z)
    toast('镜头已移到这里，按 F 返回')
  }
}
function move(key) {
  if (!view || world.motion || sheet.open || run.phase !== 'exploring') return
  const i = stepIndex(run.player, view.width, view.height, key, world.yaw)
  const action = intent(run, view, i, 'walk')
  if (!action) {
    const t = view.tiles[i]
    if (t?.kind === 'closed' || t?.kind === 'flag') toast('前方尚未翻开，点选格子探查', 1100)
    pressed = ''
    return
  }
  if (mode !== 'explore') changeMode('explore')
  if (!world.top) world.track()
  dispatch(action)
}
function keepWalking() {
  if (!pressed) return
  if (performance.now() - lastWalk > 175 && !world.motion) {
    move(pressed)
    lastWalk = performance.now()
  }
  if (pressed) walkFrame = requestAnimationFrame(keepWalking)
}
const contacts = new Map()
let drag = null,
  pinch = null,
  hold
function stop() {
  clearTimeout(hold)
  contacts.clear()
  drag = null
  pinch = null
  pressed = ''
  cancelAnimationFrame(walkFrame)
  canvas.classList.remove('dragging')
}
function gesture() {
  const [a, b] = [...contacts.values()]
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
  }
}
function point(e) {
  return { x: e.clientX, y: e.clientY }
}
function hovering(e) {
  clearCursor()
  const i = world.pick(e.clientX, e.clientY)
  const tip = el('tip')
  if (activeTile != null) return
  if (i !== hover) {
    hover = i
    preview(i)
  }
  tip.hidden = i == null
  if (i != null) {
    tip.textContent = targetDescription(i)
    tip.style.left = clamp(e.clientX + 18, 6, innerWidth - tip.offsetWidth - 10) + 'px'
    tip.style.top = clamp(e.clientY - 49, 5, innerHeight - tip.offsetHeight - 10) + 'px'
  }
}
function openBackpack() {
  if (sheet.open || run.phase !== 'exploring') return
  stop()
  toast('')
  hover = null
  panel('背包', backpack(run, view, !!world.motion), 'pack')
  el('sheetTitle').insertAdjacentHTML('afterend', packTotals(run))
  world.previewIn(el('modelSlot'))
  canvas.setAttribute('aria-label', '蓝帽旅人，拖动或用左右方向键旋转，滚轮缩放')
  for (const b of content.querySelectorAll('[data-turn]')) {
    b.onclick = () => {
      const direction = Number(b.dataset.turn)
      if (direction) world.orbit(-direction * 65, 0)
      else world.resetPreview()
    }
  }
  for (const b of content.querySelectorAll('[data-tool]')) {
    b.onclick = () => {
      const tool = b.dataset.tool
      close()
      if (tool === 'skill') dispatch({ type: 'skill' })
      else if (mode !== tool) changeMode(tool)
    }
  }
}
function clearCursor() {
  if (cursor == null) return
  cursor = null
  el('cursor').hidden = true
  hover = null
  preview(null)
}
function positionCursor() {
  if (cursor == null) return
  const label = el('cursor')
  const tile = view.tiles[cursor]
  const line = tile.z + 1 + ' 行 ' + (tile.x + 1) + ' 列 · ' + targetDescription(cursor)
  if (label.textContent !== line) label.textContent = line
  const { x, y } = world.tileAnchor(cursor)
  label.style.left = clamp(x - label.offsetWidth / 2, 5, innerWidth - label.offsetWidth - 5) + 'px'
  label.style.top = clamp(y - 55, 5, innerHeight - label.offsetHeight - 5) + 'px'
}
function selectTarget(key) {
  const direction = { ArrowUp: 'KeyW', ArrowRight: 'KeyD', ArrowDown: 'KeyS', ArrowLeft: 'KeyA' }[
    key
  ]
  const start = cursor ?? view.player
  cursor = stepIndex(start, view.width, view.height, direction, world.yaw) ?? start
  const tile = view.tiles[cursor]
  canvas.focus({ preventScroll: true })
  el('tip').hidden = true
  el('cursor').hidden = false
  const p = world.tileAnchor(cursor)
  if (!p.visible || p.x < 70 || p.x > innerWidth - 70 || p.y < 150 || p.y > innerHeight - 120) {
    world.follow = false
    world.focus.set(tile.x, 0, tile.z)
  }
  positionCursor()
  preview(cursor)
}
function bind() {
  document.addEventListener(
    'pointerdown',
    (e) => {
      sound.unlock()
      clearCursor()
      if (!choices.contains(e.target)) dismissChoices()
    },
    { capture: true },
  )
  document.addEventListener('keydown', () => sound.unlock(), { capture: true })
  document.addEventListener('visibilitychange', () => sound.visibility())
  document.addEventListener('click', (e) => {
    if (e.target.closest('button') && !e.target.closest('#objectChoices,#skill')) sound.play('tap')
  })
  el('pack').onclick = openBackpack
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('pointerdown', (e) => {
    if (sheet.open && !world.portrait) return
    canvas.focus({ preventScroll: true })
    if (e.pointerType === 'mouse' && contacts.size) stop()
    canvas.setPointerCapture(e.pointerId)
    contacts.set(e.pointerId, point(e))
    clearTimeout(hold)
    el('tip').hidden = true
    if (contacts.size > 1) {
      drag = null
      pinch = gesture()
      return
    }
    const i = world.motion ? null : world.pick(e.clientX, e.clientY)
    drag = new CameraGesture(e, i, settings.leftPan)
    if (world.portrait) drag.pan = false
    if (i != null && e.pointerType !== 'mouse')
      hold = setTimeout(() => {
        if (drag && !drag.used) {
          drag.used = true
          activate(i, true)
        }
      }, 480)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !e.buttons && contacts.has(e.pointerId)) stop()
    if (!contacts.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && !world.portrait && !world.motion && !sheet.open) hovering(e)
      return
    }
    const before = contacts.get(e.pointerId)
    contacts.set(e.pointerId, point(e))
    if (contacts.size === 2 && pinch) {
      const g = gesture()
      world.zoom(Math.log(pinch.d / g.d))
      world.pan(pinch, g)
      pinch = g
      return
    }
    if (!drag) return
    const wasDragging = drag.used
    drag.move(world, before, point(e))
    if (!wasDragging && drag.used && !world.portrait) {
      clearTimeout(hold)
      canvas.classList.add('dragging')
      hover = null
      preview(null)
    }
  })
  canvas.addEventListener('pointerup', (e) => {
    clearTimeout(hold)
    contacts.delete(e.pointerId)
    if (!world.portrait && drag?.isTap(e)) activate(drag.i, e.button === 2)
    drag = null
    pinch = null
    canvas.classList.remove('dragging')
  })
  canvas.addEventListener('pointercancel', stop)
  canvas.addEventListener('lostpointercapture', (e) => {
    if (contacts.has(e.pointerId)) stop()
  })
  canvas.addEventListener('pointerleave', () => {
    if (!world.portrait && !contacts.size && activeTile == null && cursor == null) {
      el('tip').hidden = true
      hover = null
      preview(null)
    }
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      dismissChoices()
      world.zoom(clamp(e.deltaY * 0.0013, -0.24, 0.24))
      if (world.portrait) return
      clearCursor()
      el('tip').hidden = true
      hover = null
      preview(null)
    },
    { passive: false },
  )
  for (const b of modes)
    b.onclick = () => {
      if (!world.motion && run.phase === 'exploring') changeMode(b.dataset.mode)
    }
  el('result').onclick = finish
  el('skill').onclick = () => dispatch({ type: 'skill' })
  updateMouseLabel()
  el('menu').onclick = openSettings
  el('plus').onclick = () => world.zoom(-0.19)
  el('minus').onclick = () => world.zoom(0.19)
  el('follow').onclick = () => world.track()
  el('top').onclick = () => world.overview()
  el('mapOpen').onclick = () => atlas()
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    const key = e.code
    if (activeTile != null && key === 'Escape') {
      dismissChoices()
      canvas.focus({ preventScroll: true })
      return
    }
    if (key === 'KeyC' && !e.repeat) {
      if (screen === 'pack') close()
      else if (!sheet.open) openBackpack()
      return
    }
    if (screen === 'pack') {
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        e.preventDefault()
        world.orbit(key === 'ArrowLeft' ? 24 : -24, 0)
      }
      return
    }
    if (key === 'KeyM' && !e.repeat) {
      if (screen === 'map') close()
      else if (!sheet.open) atlas()
      return
    }
    if (sheet.open) return
    if (
      key.startsWith('Arrow') &&
      activeTile == null &&
      !world.motion &&
      run.phase === 'exploring'
    ) {
      e.preventDefault()
      selectTarget(key)
      return
    }
    if (
      ['Enter', 'Space', 'NumpadEnter'].includes(key) &&
      document.activeElement === canvas &&
      cursor != null
    ) {
      e.preventDefault()
      if (!e.repeat) activate(cursor, e.shiftKey)
      return
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(key)) {
      e.preventDefault()
      if (!e.repeat) {
        pressed = key
        cancelAnimationFrame(walkFrame)
        lastWalk = 0
        keepWalking()
      }
      return
    }
    if (e.repeat) return
    switch (key) {
      case 'KeyQ':
        world.orbit(-Math.PI / 0.016, 0)
        break
      case 'KeyE':
        world.orbit(Math.PI / 0.016, 0)
        break
      case 'KeyF':
        world.track()
        break
      case 'KeyV':
        world.overview()
        break
      case 'Escape':
        clearCursor()
        changeMode('explore')
        break
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
        modes[Number(key.slice(-1)) - 1]?.click()
        break
      case 'KeyB':
        modes[4].click()
        break
      case 'KeyL':
        el('skill').click()
        break
      case 'Equal':
        world.zoom(-0.2)
        break
      case 'Minus':
        world.zoom(0.2)
        break
      default:
        return
    }
    el('tip').hidden = true
    hover = null
    preview(cursor)
  })
  window.addEventListener('keyup', (event) => {
    if (event.code === pressed) pressed = ''
  })
  window.addEventListener('blur', stop)
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      sound.dispose()
      world.dispose()
    }
  })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    el('loading').hidden = false
    el('loading').textContent = '图形上下文已中断，等待恢复…'
  })
  canvas.addEventListener('webglcontextrestored', () => {
    el('loading').hidden = true
    world.dirty = true
    world.renderer.shadowMap.needsUpdate = true
  })
}
try {
  world = new Valley(canvas, el('labels'), redrawMini)
  const floor = Number(new URLSearchParams(location.search).get('floor'))
  begin([1, 2, 3].includes(floor) ? floor : 1, ![1, 2, 3].includes(floor))
  bind()
  el('loading').hidden = true
} catch (e) {
  el('loading').innerHTML =
    '<div>无法加载立体场景。请使用支持 WebGL 2 的浏览器。<br><a style="color:inherit" href="../../?page=story&lang=zh">返回普通剧情模式</a></div>'
  console.error(e)
}
