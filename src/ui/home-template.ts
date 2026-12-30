import { message, translations } from '../i18n.js'
import { icon } from '../icons.js'
import type { Language } from '../types/localization.js'
import type { FreeMode, MenuPage } from '../types/navigation.js'
import { FREE_MODES, routeHref } from './navigation.js'
import { sharedStyles } from './shared-styles.js'
import { brandTemplate, languageMenuTemplate } from './templates.js'
import { variantCopy } from './variant-copy.js'

/** Keep mode names identical in the directory and their game screens. */
export function freeModeName(language: Language, mode: FreeMode): string {
  if (mode === 'sonar') return message(language, 'sonar-copy.sonar')

  if (mode === 'survey') return message(language, 'survey.title')

  return variantCopy(language)[mode]
}

/** Keep each rule description on a literal, checked localization key. */
function freeModeNote(language: Language, mode: FreeMode): string {
  switch (mode) {
    case 'classic':
      return message(language, 'home.classic-note')
    case 'twin':
      return message(language, 'home.twin-note')
    case 'sonar':
      return message(language, 'home.sonar-note')
    case 'survey':
      return message(language, 'home.survey-note')
  }
}

const sliders =
  '<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7"><path d="M3 6h5m4 0h9M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="10" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/></svg>'

/** Adventuring starts only after the player chooses a destination for the checkpoint. */
function homeCards(l: Language): string {
  const arrow = `<span class="destination-arrow" aria-hidden="true">${icon('arrow')}</span>`
  return `<div class="home-destinations">
   <button class="destination-card" data-adventure="new"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"/></svg>${message(l, 'field.newGame')}${arrow}</button>
   <button class="destination-card" data-adventure="continue"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7c-2.7-2.4-6.4-2.6-10-2v14c3.6-.6 7.3-.4 10 2 2.7-2.4 6.4-2.6 10-2V5c-3.6-.6-7.3-.4-10 2Zm0 0v14M16 4v7l1.5-1.4L19 11V4"/></svg>${message(l, 'field.continueGame')}${arrow}</button>
   <a class="destination-card destination-free" data-route href="${routeHref({ page: 'free' }, l)}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="m17.5 2 4 4-4 4-4-4z"/></svg>${message(l, 'home.free')}${arrow}</a>
   <button class="destination-card" data-display>${sliders}${message(l, 'field.settings')}${arrow}</button>
 </div>`
}

/** Give every free mode a stable link, short rule description and distinct board motif. */
function freeCards(language: Language): string {
  return `<div class="free-destinations">${FREE_MODES.map((mode, index) => `<a class="free-mode-card" data-route href="${routeHref({ page: 'game', mode }, language)}"><span class="destination-index" aria-hidden="true">0${index + 1}</span><h2>${freeModeName(language, mode)}</h2><p>${freeModeNote(language, mode)}</p><span class="destination-enter">${translations[language].start}<span class="destination-arrow">${icon('arrow')}</span></span></a>`).join('')}</div>`
}

/** Render menu-only chrome with the same language and sound controls as the game. */
export function homeTemplate(page: MenuPage, language: Language, sound: boolean): string {
  const t = translations[language]
  return `<header class="site-header ${sharedStyles['site-header']}"><div class="header-identity">${page === 'free' ? brandTemplate(language) : ''}${page === 'free' ? `<a class="route-back" data-route href="${routeHref({ page: 'home' }, language)}">${icon('arrow')}<span>${message(language, 'home.back')}</span></a>` : ''}</div><nav aria-label="${message(language, 'home.settings')}">${page === 'free' ? `<button class="icon-button" data-display aria-label="${message(language, 'field.settings')}">${sliders}</button>` : ''}<button class="icon-button ${sharedStyles['icon-button']}" data-home-sound aria-label="${sound ? t.soundOn : t.soundOff}" aria-pressed="${sound}">${icon(sound ? 'volume' : 'volumeOff')}</button>${languageMenuTemplate(language)}</nav></header>
    <main class="home-main" data-menu="${page}"><div class="home-heading"><canvas class="compass" aria-hidden="true"></canvas><h1 tabindex="-1" data-route-heading>${page === 'home' ? 'Minefarer' : message(language, 'home.free')}</h1>${page === 'free' ? `<p>${message(language, 'home.directory-note')}</p>` : ''}</div>${page === 'home' ? homeCards(language) : freeCards(language)}</main>
    <footer class="home-footer"><span>${message(language, 'home.saved')}</span><a href="https://github.com/shipiyouniao/minefarer" target="_blank" rel="noopener noreferrer">${t.source} ↗</a></footer>`
}
