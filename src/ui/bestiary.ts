import { tradeFolio } from './trade-folio.js'
import { surveyXP } from '../game/adventurer.js'
import { message, translations } from '../i18n.js'
import { beastHealth, species as roster } from '../game/ecology.js'
import type { Adventurer } from '../types/adventurer.js'
import type { Language } from '../types/localization.js'
import type { Beast, Specimen } from '../types/wildlife.js'
import { showFieldSheet, type AdventureField } from './adventure-field.js'
import { speciesName } from './wildlife.js'
import { worldSceneName } from './world-copy.js'
import type { MilestoneProgress } from '../types/milestones.js'
import type { EncounterKind } from '../types/tactical.js'
import { bossScript } from './boss-scripts.js'
import { tacticalCopy } from './tactical-copy.js'
import { encounterTier } from '../game/encounter-tiers.js'

/** Notes stay out of combat and are only composed for a recorded species. */
function notes(l: Language, b: Beast): readonly string[] {
  switch (b) {
    case 'hare':
      return [message(l, 'field.beastHare'), message(l, 'field.patternHare')]
    case 'owl':
      return [message(l, 'field.beastOwl'), message(l, 'field.patternOwl')]
    case 'heron':
      return [message(l, 'field.beastHeron'), message(l, 'field.patternHeron')]
    case 'crab':
      return [message(l, 'field.beastCrab'), message(l, 'field.patternCrab')]
    case 'fox':
      return [message(l, 'field.beastFox'), message(l, 'field.patternFox')]
    case 'stag':
      return [message(l, 'field.beastStag'), message(l, 'field.patternStag')]
    case 'ray':
      return [message(l, 'field.beastRay'), message(l, 'field.patternRay')]
    case 'moth':
      return [message(l, 'field.beastMoth'), message(l, 'field.patternMoth')]
  }
}

const chapters: readonly (readonly Specimen[])[] = [
  [
    'stag',
    'fox',
    'hare',
    'owl',
    'hatchling',
    'bastion',
    'brood',
    'mirror',
    'magnetic',
    'clock',
    'echo',
    'matrix',
  ],
  ['ray', 'moth', 'crab', 'heron', 'tide', 'keelcrab'],
]

/** Use an exact journal category so a guardian never reveals an undiscovered creature. */
function animal(kind: Specimen): kind is Beast {
  return roster.some((s) => s.beast === kind)
}

/** Standard encounter values, showing the two separate health pools for the twins. */
function referenceHp(kind: EncounterKind): string {
  const tier = encounterTier().health
  if (kind === 'mirror') return 10 + tier + ' × 2'
  if (kind === 'keelcrab') return '30'
  if (kind === 'matrix') return String(18 + 3 * tier)
  return String((kind === 'echo' ? 18 : 20) + 2 * tier)
}

/** Both preview pages and completion totals are derived from the same list of species. */
export function recorded(
  specimen: Specimen,
  hero: Adventurer | undefined,
  history: MilestoneProgress | undefined,
): boolean {
  if (animal(specimen))
    return roster.some((d) => d.beast === specimen && hero?.bestiary?.includes(d.id))
  return specimen === 'hatchling' ? !!history?.hatchling : !!history?.bossKinds.includes(specimen)
}

/** One turntable for the whole book. Closing restores the previous world camera. */
export function bestiary(
  root: HTMLElement,
  l: Language,
  hero: Adventurer | undefined,
  field: AdventureField,
  history?: MilestoneProgress,
): void {
  const all = chapters.flat()
  const seen = all.filter((k) => recorded(k, hero, history))
  const book = document.createElement('dialog')
  book.className = 'field-bestiary'
  book.setAttribute('aria-labelledby', 'bestiary-heading')
  const chapterNames = [message(l, 'story.atlas-woodland'), message(l, 'story.atlas-reedbank')]
  const headings = [message(l, 'field.wildChapter'), message(l, 'field.riverChapter')]
  const missing = message(l, 'field.silhouette')
  book.innerHTML = `<form method="dialog">
 <header><h2 id="bestiary-heading">${message(l, 'field.codex')}</h2><select aria-label="${message(l, 'field.codex')}"><option>${message(l, 'field.bestiary')}</option><option>${message(l, 'field.chores')}</option><option>${message(l, 'field.fishing')}</option><option>${message(l, 'field.cookbook')}</option></select><span>${message(l, 'field.catalogue')} <b data-total>${seen.length} / ${all.length}</b></span><button aria-label="${translations[l].close}">×</button></header>
 <div class="pages"><div class="folio"><nav aria-label="${message(l, 'field.bestiary')}"></nav><div class="contents"></div></div>
 <article class="folio"><div class="specimen-model"><button type="button" aria-label="${message(l, 'field.turnLeft')}">↶</button><button type="button" aria-label="${message(l, 'field.turnRight')}">↷</button></div><section aria-live="polite"></section></article></div>
 </form>`
  const tabs = book.querySelector('nav')!,
    list = book.querySelector<HTMLElement>('.contents')!,
    entry = book.querySelector('section')!,
    slot = book.querySelector<HTMLElement>('.specimen-model')!
  const controls = slot.querySelectorAll('button')
  controls.forEach((b, i) => {
    b.onclick = () => field.turnPortrait(i ? 1 : -1)
    b.hidden = !field.active
  })
  const memo = new Map<number, Specimen>()
  /** Label a known entry only after a recorded defeat. */
  const name = (k: Specimen): string =>
    animal(k)
      ? speciesName(l, k)
      : k === 'hatchling'
        ? message(l, 'field.larva')
        : bossScript(k, l).title
  /** Render notes and the projected specimen without replacing the dialogue element or camera. */
  const show = (chapter: number, k: Specimen): void => {
    memo.set(chapter, k)
    const id = all.indexOf(k),
      known = seen.includes(k)
    for (const row of list.querySelectorAll('button'))
      row.setAttribute('aria-pressed', String(Number(row.dataset['folio']) === id))
    slot.classList.toggle('silhouette', !known)
    const label = String(id + 1).padStart(2, '0')
    const head = `<small>№ ${label}　·　${chapterNames[chapter]}</small><h3>${known ? name(k) : missing}</h3>`
    if (!known) entry.innerHTML = head + '<p>―　✧　―</p>'
    else {
      const cards = animal(k)
        ? roster
            .filter((d) => d.beast === k && hero?.bestiary?.includes(d.id))
            .filter(
              (d, i, arr) => arr.findIndex((o) => o.area === d.area && o.level === d.level) === i,
            )
        : []
      const stat = animal(k)
        ? `<ul>${cards.map((d) => `<li>${worldSceneName(l, d.area)} <span>${message(l, 'field.rank', { n: d.level })}</span> <b>${message(l, 'field.beastHp')} ${beastHealth(d)}</b></li>`).join('')}</ul>`
        : k === 'hatchling'
          ? ''
          : `<b>${message(l, 'field.codexHp')}　${referenceHp(k)}</b>`
      const [intro, attack] = animal(k)
        ? notes(l, k)
        : k === 'hatchling'
          ? [message(l, 'field.larvaNote'), message(l, 'field.larvaAttack')]
          : [
              bossScript(k, l).subtitle,
              k === 'keelcrab' ? message(l, 'field.guardianStance') : tacticalCopy(l, k).hint,
            ]
      entry.innerHTML =
        head +
        stat +
        (animal(k) ? `<b>${message(l, 'field.entryBonus', { n: surveyXP })}</b>` : '') +
        `<p>${intro}</p><h4>${message(l, 'field.attackStyle')}</h4><p>${attack}</p>`
    }
    entry.scrollTop = 0
    if (field.active) field.portrait(slot, hero?.worn ?? [], k)
    else slot.textContent = known ? '✧' : '?'
  }
  /** Keep the selection per chapter. The first unlocked entry is the default landing. */
  const chapter = (i: number): void => {
    const pages = chapters[i]!
    last = i
    for (const [j, tab] of tabs.querySelectorAll('button').entries())
      tab.setAttribute('aria-pressed', String(i === j))
    list.replaceChildren()
    let section = ''
    for (const k of pages) {
      const title = animal(k)
        ? message(l, 'field.wildGroup')
        : k === 'hatchling'
          ? message(l, 'field.roomGroup')
          : message(l, 'field.guardianGroup')
      if (section !== title) {
        section = title
        const heading = document.createElement('h3')
        heading.textContent = section
        list.append(heading)
      }
      const row = document.createElement('button'),
        id = all.indexOf(k),
        known = seen.includes(k)
      row.type = 'button'
      row.dataset['folio'] = String(id)
      if (known) row.dataset['species'] = k
      row.innerHTML = `<small>${String(id + 1).padStart(2, '0')}</small><strong>${known ? name(k) : '？？？'}</strong><span aria-hidden="true">${known ? '✦' : '◇'}</span>`
      if (!known) row.setAttribute('aria-label', missing + ' ' + (id + 1))
      row.onclick = () => show(i, k)
      list.append(row)
    }
    show(i, memo.get(i) ?? pages.find((k) => seen.includes(k)) ?? pages[0]!)
    list.scrollTop = 0
    list.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }
  for (const [i, items] of chapters.entries()) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset['chapter'] = String(i + 1)
    button.setAttribute('aria-label', headings[i] + ' · ' + chapterNames[i])
    button.innerHTML = `<strong>${chapterNames[i]}</strong><small>${items.filter((k) => seen.includes(k)).length} / ${items.length}</small>`
    button.onclick = () => chapter(i)
    tabs.append(button)
  }
  const category = book.querySelector('select')!
  let last = 0
  category.onchange = () => {
    const kind = category.selectedIndex
    book.classList.toggle('trade-folio', !!kind)
    if (!kind) {
      book.querySelector('[data-total]')!.textContent = seen.length + ' / ' + all.length
      chapter(last)
      return
    }
    if (field.active) field.portrait(null, hero?.worn ?? [])
    tradeFolio(book, l, kind, hero?.pastimes)
  }
  root.append(book)
  showFieldSheet(book, () => {
    if (book.isConnected && field.active) field.portrait(null, hero?.worn ?? [])
    book.remove()
  })
  chapter(
    Math.max(
      0,
      chapters.findIndex((items) => items.some((k) => seen.includes(k))),
    ),
  )
}
