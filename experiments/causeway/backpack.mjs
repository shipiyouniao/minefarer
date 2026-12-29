import { equipmentCopy, professionCopy, relicCopy } from '../../.native/app/ui/variant-copy.js'
import { relicSprite } from '../../.native/app/ui/relic-presentation.js'
import { professionSkillCopy } from '../../.native/app/ui/profession-skill-copy.js'
import { professionSkillSprite } from '../../.native/app/ui/profession-presentation.js'
import { combatSprite } from '../../.native/app/ui/combat-build-copy.js'
import { loadoutCopy } from '../../.native/app/ui/loadout-copy.js'

function icon(id) {
  return (
    '<img alt="" src="' + (import.meta.env?.BASE_URL ?? '/') + 'assets/dungeon/' + id + '.png">'
  )
}
function tool(mode, image, name, detail, count, disabled = false) {
  return `<button class="packItem" data-tool="${mode}" ${disabled ? 'disabled' : ''}>
  <span class="itemImage">${image}</span>
  <span class="itemCopy"><strong>${name}</strong><span>${detail}</span></span>
  <span class="qty">${count}</span>
 </button>`
}
function passive(image, name, detail) {
  return `<div class="passive"><span class="itemImage">${image}</span>
 <span class="itemCopy"><strong>${name}</strong><span>${detail}</span></span></div>`
}

export function backpack(run, view, busy) {
  const { profession, equipment } = run.departure
  const skill = professionSkillCopy('zh', profession)
  const board = run.causeway.planks[view.held]
  const gear = equipment.map((id) =>
    passive(
      icon(combatSprite(id)),
      equipmentCopy('zh', id).name,
      loadoutCopy('zh', id).effects.join('、'),
    ),
  )
  const relics = run.relics.map((id) => {
    const entry = relicCopy('zh', id)
    return passive(icon(relicSprite(id)), entry.name, entry.note)
  })
  return `<section class="travelerCard" aria-label="旅人状态">
   <div class="identity"><h3>蓝帽旅人</h3><span>${professionCopy('zh', profession).name}</span></div>
   <div id="modelSlot"></div>
   <div class="turntable">
     <button data-turn="-1" aria-label="向左旋转旅人">‹</button>
     <button data-turn="0" aria-label="重置旅人视角" title="重置旅人视角"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6v5h5M5 11a7.4 7.4 0 1 1 2 6"/></svg></button>
     <button data-turn="1" aria-label="向右旋转旅人">›</button>
   </div>
   <div class="packStats"><span><i>♥</i>生命 <b>${run.health} / ${run.maxHealth}</b></span><span>${icon('shield')}护盾 <b>${run.shields}</b></span></div>
  </section>
  <div class="inventory">
   <section><h3>随身工具</h3>
   ${tool('probe', icon('probe'), '探针', '探查指定位置周围的九格', '× ' + run.probes, busy || !run.probes)}
   ${tool('sweep', icon('scanner'), '扫描仪', '扫描选中格所在的整行', '× ' + run.scans, busy || !run.scans)}
   ${board ? tool('bridge', '<span class="timber"></span>', view.held === 0 ? '短桥板' : '长桥板', '可跨过 ' + board.length + ' 格水面', '× 1', busy) : ''}
   </section>
   <section><h3>职业技能</h3>
   ${tool('skill', icon(professionSkillSprite(profession)), skill.name, view.skillStatus === 'no-information' ? '附近已探明，换个位置再试。' : skill.note, view.skill ? '可用' : run.skillUsed ? '已用' : '暂不可用', busy || !view.skill)}
   </section>
   <section><h3>出发装备</h3><div class="equipments">${gear.join('')}</div></section>
   <section><h3>本局遗物</h3>${relics.join('') || '<div class="emptyRelics">尚未获得遗物</div>'}</section>
  </div>`
}

export function packTotals(run) {
  return `<div id="packTotals"><span>${icon('treasure')} 宝箱 <b>${run.collected.length} / ${run.treasures.length}</b></span>
 <span>本局物资 <b>${run.loot.toLocaleString('zh-CN')}</b></span></div>`
}
