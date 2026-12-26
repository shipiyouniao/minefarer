import { boardZoomTemplate } from './board-zoom.js'
import { variantCopy } from './variant-copy.js'
import { sharedStyles } from './shared-styles.js'
import { gameplayStyles } from './gameplay-styles.js'
import { DIFFICULTIES, RANKED_DIFFICULTIES } from '../game/difficulty.js'
import { PRESETS } from '../game/engine.js'
import { languageName, message, translations } from '../i18n.js'
import { icon } from '../icons.js'
import type { Config, Difficulty, RankedDifficulty } from '../types/game.js'
import type { Language, Messages } from '../types/localization.js'
import type { SessionState } from '../types/session.js'
import type { Score } from '../types/storage.js'
import type { BoardInputMode, HelpStep } from '../types/ui.js'
import { boardControlsTemplate } from './board-controls.js'
import { boardHelpTemplate } from './board-help.js'
import { escapeHtml, formatTime } from './presentation.js'
import { routeHref } from './navigation.js'
import type { Ruleset } from '../types/variants.js'

/** The brand always returns home, preserving locale and allowing native link gestures. */
export function brandTemplate(language: Language): string {
  return `<a class="brand ${sharedStyles['brand']}" data-route href="${routeHref({ page: 'home' }, language)}" aria-label="Minefarer · ${message(language, 'home.back')}"><span class="brand-mark ${sharedStyles['brand-mark']}">${icon('flag')}</span><span>Minefarer</span></a>`
}

/** Render one radio-style menu option with a visible selected indicator. */
function languageOption(language: Language, selected: Language): string {
  return /* HTML */ `
    <button
      type="button"
      class="language-option ${sharedStyles['language-option']}"
      role="menuitemradio"
      lang="${language === 'zh' ? 'zh-CN' : language}"
      data-language="${language}"
      aria-checked="${language === selected}"
      tabindex="-1"
    >
      <span>${languageName(language)}</span>
      ${icon('check')}
    </button>
  `
}

/** Render an original flyout inspired by VitePress's compact translation control. */
export function languageMenuTemplate(language: Language): string {
  const label = translations[language].language

  return /* HTML */ `
    <div class="language-picker ${sharedStyles['language-picker']}">
      <button
        type="button"
        class="language-trigger ${sharedStyles['language-trigger']}"
        aria-label="${label}"
        aria-haspopup="menu"
        aria-expanded="false"
        aria-controls="language-menu"
      >
        ${icon('globe')}
        <span class="language-current ${sharedStyles['language-current']}">
          ${languageName(language)}
        </span>
        ${icon('chevron')}
      </button>
      <div
        id="language-menu"
        class="language-menu ${sharedStyles['language-menu']}"
        role="menu"
        aria-label="${label}"
        hidden
      >
        ${languageOption('zh', language)}${languageOption('en', language)}${languageOption('ja', language)}
      </div>
    </div>
  `
}

/** Share the same header structure across classic and special-mode controllers. */
export function siteHeaderTemplate(
  language: Language,
  attribute: 'data-action' | 'data-control' = 'data-action',
  mode: Ruleset = 'classic',
): string {
  const t = translations[language]
  return /* HTML */ `
    <header class="site-header ${sharedStyles['site-header']}">
      <div class="header-identity">
        ${brandTemplate(language)}
        <a
          class="route-back"
          data-route
          href="${routeHref({ page: mode === 'expedition' ? 'home' : 'free' }, language)}"
        >
          ${icon('arrow')}
          <span>
            ${mode === 'expedition' ? message(language, 'home.back') : message(language, 'home.free')}
          </span>
        </a>
      </div>
      <nav aria-label="${t.play}">
        <button
          class="text-button ${sharedStyles['text-button']} tutorial-entry ${sharedStyles['tutorial-entry']}"
          ${attribute}="tutorial"
        >
          ${message(language, 'templates.learn-to-play')}
        </button>
        <button class="text-button ${sharedStyles['text-button']}" ${attribute}="records">
          ${t.records}
        </button>
        ${languageMenuTemplate(language)}
      </nav>
    </header>
  `
}

/** Render the static application shell from state; event binding belongs to the view. */
export function appTemplate(
  state: SessionState,
  language: Language,
  inputMode: BoardInputMode,
): string {
  const t = translations[language]
  const { game, mode } = state

  return /* HTML */ `
    ${siteHeaderTemplate(language)}
    <main class="layout ${sharedStyles['layout']}">
      <section class="introduction ${sharedStyles['introduction']}" aria-labelledby="intro-title">
        <p class="eyebrow ${sharedStyles['eyebrow']}">
          <span></span>
          THE CLASSIC, REIMAGINED
        </p>
        <h1 id="intro-title">${t.tagline}</h1>
        <p class="intro-copy ${sharedStyles['intro-copy']}">${t.intro}</p>
        <img
          class="hero-art ${sharedStyles['hero-art']}"
          src="${import.meta.env.BASE_URL}assets/quiet-board.png"
          alt=""
          width="1254"
          height="1254"
          fetchpriority="low"
        />
        <div class="intro-bottom ${sharedStyles['intro-bottom']}">
          <span class="tiny-rule ${sharedStyles['tiny-rule']}"></span>
          <p>${t.edition}</p>
        </div>
      </section>
      <section class="game-section ${sharedStyles['game-section']}" aria-label="${t.title}">
        <div class="game-heading ${sharedStyles['game-heading']}">
          <h2>${t.title}</h2>
          <div class="game-heading-actions ${sharedStyles['game-heading-actions']}">
            <button
              id="sound-button"
              class="icon-button ${sharedStyles['icon-button']}"
              data-action="toggle-sound"
              aria-label="${t.sound}"
              aria-pressed="true"
            >
              ${icon('volume')}
            </button>
          </div>
        </div>
        <div
          class="difficulty-tabs ${sharedStyles['difficulty-tabs']}"
          role="group"
          aria-label="${t.difficulty}"
        >
          ${DIFFICULTIES.map((key) => difficultyButton(key, mode, t)).join('')}
        </div>
        <div class="game-card ${sharedStyles['game-card']}">
          <div class="score-strip ${sharedStyles['score-strip']}">
            <div>
              <span>${icon('flag')}${t.mines}</span>
              <strong id="mine-count">010</strong>
            </div>
            <div>
              <span>${icon('clock')}${t.time}</span>
              <strong id="timer">00:00</strong>
            </div>
            <div>
              <span>${icon('trophy')}${t.best}</span>
              <strong id="best">—</strong>
            </div>
          </div>
          <div class="classic-zoom">${boardZoomTemplate(variantCopy(language).zoom)}</div>
          <div class="board-play-area">
            <div
              class="action-dock ${gameplayStyles['action-dock']} compact-dock ${gameplayStyles['compact-dock']}"
            >
              ${boardControlsTemplate(language, inputMode, 'data-action')}
            </div>
            <div class="board-shell">
              <div class="board-viewport" tabindex="-1">
                <div
                  id="board"
                  class="board"
                  role="grid"
                  aria-label="${t.board}"
                  aria-rowcount="${game.config.height}"
                  aria-colcount="${game.config.width}"
                ></div>
              </div>
              <div id="pause-cover" class="pause-cover ${sharedStyles['pause-cover']}" hidden>
                <span class="pause-art ${sharedStyles['pause-art']}">${icon('leaf')}</span>
                <h3>${t.paused}</h3>
                <p>${t.pausedNote}</p>
                <button
                  class="primary-button ${sharedStyles['primary-button']}"
                  data-action="pause"
                >
                  ${icon('play')}${t.resume}
                </button>
              </div>
            </div>
          </div>
          <div class="status-line ${sharedStyles['status-line']}" role="status" aria-live="polite">
            <span id="status-dot" class="status-dot ${sharedStyles['status-dot']}"></span>
            <span id="status"></span>
            <span id="progress"></span>
          </div>
          <div class="game-toolbar ${sharedStyles['game-toolbar']}">
            <div class="toolbar-right ${sharedStyles['toolbar-right']}">
              <button
                id="pause-button"
                class="icon-button ${sharedStyles['icon-button']}"
                data-action="pause"
                aria-label="${t.pause}"
              >
                ${icon('pause')}
              </button>
              <button class="new-button ${sharedStyles['new-button']}" data-action="new">
                ${icon('reset')}
                <span>${t.restart}</span>
              </button>
            </div>
          </div>
        </div>
        <div class="under-board ${sharedStyles['under-board']}">
          <p class="desktop-hint ${sharedStyles['desktop-hint']}">${t.helpMouse}</p>
          <p class="touch-hint ${sharedStyles['touch-hint']}">${t.helpTouch}</p>
          <p>${t.helpChord}</p>
        </div>
        <p
          class="scroll-hint ${sharedStyles['scroll-hint']}"
          ${game.config.width <= 9 ? 'hidden' : ''}
        >
          ${t.scrollHint}
        </p>
        <p id="storage-note" class="storage-note ${sharedStyles['storage-note']}" hidden>
          ${t.storageOff}
        </p>
      </section>
    </main>
    <footer class="site-footer ${sharedStyles['site-footer']}">
      <span>${t.footer}</span>
      <div>
        <span>${icon('check')}${t.firstSafe}</span>
        <span>${icon('check')}${t.autoSave}</span>
        <a
          href="https://github.com/shipiyouniao/minefarer"
          target="_blank"
          rel="noopener noreferrer"
        >
          ${t.source} ↗
        </a>
      </div>
    </footer>
    <dialog id="dialog" aria-labelledby="dialog-title">
      <button
        class="dialog-close ${sharedStyles['dialog-close']} icon-button ${sharedStyles['icon-button']}"
        data-action="close"
        aria-label="${t.close}"
      >
        ${icon('close')}
      </button>
      <div id="dialog-content"></div>
    </dialog>
  `
}

/** Explain the rules using the currently selected translation. */
export function helpTemplate(language: Language): string {
  const t = translations[language]
  const steps: readonly HelpStep[] = [
    { title: t.stepOne, note: t.stepOneNote },
    { title: t.stepTwo, note: t.stepTwoNote },
    { title: t.stepThree, note: t.stepThreeNote },
    { title: t.stepFour, note: t.stepFourNote },
  ]

  return /* HTML */ `
    <p class="eyebrow ${sharedStyles['eyebrow']}">HOW TO PLAY</p>
    <h2 id="dialog-title">${t.howTitle}</h2>
    <p class="dialog-intro ${sharedStyles['dialog-intro']}">${t.howIntro}</p>
    <ol class="help-list ${sharedStyles['help-list']}">
      ${steps.map((step, index) => helpStep(step, index)).join('')}
    </ol>
    ${boardHelpTemplate(language)}
    <p class="safe-note ${sharedStyles['safe-note']}">${icon('check')}${t.readyNote}</p>
  `
}

/** Render local records with escaped player names and locale-aware dates. */
export function recordsTemplate(
  language: Language,
  recordMode: RankedDifficulty,
  records: readonly Score[],
): string {
  const t = translations[language]

  return /* HTML */ `
    <p class="eyebrow ${sharedStyles['eyebrow']}">PERSONAL RECORDS</p>
    <h2 id="dialog-title">${t.records}</h2>
    <p class="dialog-intro ${sharedStyles['dialog-intro']}">${t.recordsNote}</p>
    <div class="record-tabs ${sharedStyles['record-tabs']}">
      ${RANKED_DIFFICULTIES.map((key) => recordTab(key, recordMode, t)).join('')}
    </div>
    ${recordsTable(language, records, t)}
  `
}

/** Render a practice-board form; the controller validates its submitted values. */
export function customTemplate(language: Language, config: Config): string {
  const t = translations[language]

  return /* HTML */ `
    <p class="eyebrow ${sharedStyles['eyebrow']}">YOUR OWN LITTLE FIELD</p>
    <h2 id="dialog-title">${t.custom}</h2>
    <p class="dialog-intro ${sharedStyles['dialog-intro']}">${t.customHint}</p>
    <form id="custom-form">
      <div class="custom-fields ${sharedStyles['custom-fields']}">
        <label>
          ${t.width}
          <input
            name="width"
            type="number"
            min="5"
            max="40"
            step="1"
            value="${config.width}"
            required
          />
        </label>
        <label>
          ${t.height}
          <input
            name="height"
            type="number"
            min="5"
            max="30"
            step="1"
            value="${config.height}"
            required
          />
        </label>
        <label>
          ${t.mineCount}
          <input
            name="mines"
            type="number"
            min="1"
            max="1191"
            step="1"
            value="${config.mines}"
            required
          />
        </label>
      </div>
      <p id="custom-error" class="form-error ${sharedStyles['form-error']}" role="alert"></p>
      <button class="primary-button ${sharedStyles['primary-button']}" type="submit">
        ${t.start}${icon('arrow')}
      </button>
    </form>
  `
}

/** Render a completed game's outcome and optional editable leaderboard entry. */
export function resultTemplate(language: Language, state: SessionState): string {
  const t = translations[language]
  const { game, elapsed, currentScore } = state
  const won = game.phase === 'won'

  return /* HTML */ `
    <div class="result-symbol ${sharedStyles['result-symbol']} ${won ? 'win' : ''}">
      ${icon(won ? 'flag' : 'mine')}
    </div>
    <h2 id="dialog-title">${won ? t.won : t.lost}</h2>
    <p class="dialog-intro ${sharedStyles['dialog-intro']}">${won ? t.wonNote : t.lostNote}</p>
    <p class="result-time ${sharedStyles['result-time']}">
      ${formatTime(elapsed, true)}
      <span>${t.time}</span>
    </p>
    ${won && currentScore ? nameForm(currentScore, t) : ''}
    <button
      class="primary-button ${sharedStyles['primary-button']} result-restart ${sharedStyles['result-restart']}"
      data-action="restart-confirmed"
    >
      ${icon('reset')}${t.restart}
    </button>
  `
}

/** Ask before replacing an unfinished game at the current difficulty. */
export function restartTemplate(language: Language): string {
  const t = translations[language]

  return /* HTML */ `
    <h2 id="dialog-title">${t.confirmTitle}</h2>
    <p class="dialog-intro ${sharedStyles['dialog-intro']}">${t.confirmNote}</p>
    <div class="dialog-actions ${sharedStyles['dialog-actions']}">
      <button class="secondary-button ${sharedStyles['secondary-button']}" data-action="close">
        ${t.cancel}
      </button>
      <button
        class="primary-button ${sharedStyles['primary-button']}"
        data-action="restart-confirmed"
      >
        ${t.restart}
      </button>
    </div>
  `
}

/** Render one difficulty choice while keeping preset dimensions out of custom mode. */
function difficultyButton(key: Difficulty, selected: Difficulty, messages: Messages): string {
  const dimensions = key === 'custom' ? '＋' : `${PRESETS[key].width} × ${PRESETS[key].height}`

  return /* HTML */ `
    <button
      data-mode="${key}"
      aria-pressed="${selected === key}"
      class="${selected === key ? 'selected' : ''}"
    >
      ${messages[key]}
      <span>${dimensions}</span>
    </button>
  `
}

/** Render one numbered help item from explicit translated content. */
function helpStep(step: HelpStep, index: number): string {
  return /* HTML */ `
    <li>
      <span>${String(index + 1).padStart(2, '0')}</span>
      <div>
        <h3>${step.title}</h3>
        <p>${step.note}</p>
      </div>
    </li>
  `
}

/** Render one local-records tab without changing the active board's difficulty. */
function recordTab(key: RankedDifficulty, selected: Difficulty, messages: Messages): string {
  return /* HTML */ `
    <button data-record-mode="${key}" aria-pressed="${selected === key}">${messages[key]}</button>
  `
}

/** Render an empty state or a complete table from already validated records. */
function recordsTable(language: Language, records: readonly Score[], messages: Messages): string {
  if (records.length === 0) {
    return /* HTML */ `
      <div class="empty-records ${sharedStyles['empty-records']}">
        ${icon('trophy')}
        <p>${messages.noRecords}</p>
      </div>
    `
  }

  return /* HTML */ `
    <table class="records-table ${sharedStyles['records-table']}">
      <thead>
        <tr>
          <th>#</th>
          <th>${messages.player}</th>
          <th>${messages.time}</th>
          <th>${messages.date}</th>
        </tr>
      </thead>
      <tbody>${records.map((score, index) => recordRow(language, score, index)).join('')}</tbody>
    </table>
  `
}

/** Escape the player name and omit unavailable dates for imported legacy records. */
function recordRow(language: Language, score: Score, index: number): string {
  const date = score.id.startsWith('legacy-')
    ? '—'
    : new Intl.DateTimeFormat(language, {
        month: 'short',
        day: 'numeric',
      }).format(new Date(score.date))

  return /* HTML */ `
    <tr>
      <td>${String(index + 1).padStart(2, '0')}</td>
      <td>${escapeHtml(score.name)}</td>
      <td>${formatTime(score.milliseconds, true)}</td>
      <td>${date}</td>
    </tr>
  `
}

/** Render the editable name of the already-saved result, escaping its attribute value. */
function nameForm(score: Score, messages: Messages): string {
  return /* HTML */ `
    <p class="saved-label ${sharedStyles['saved-label']}">
      ${icon('check')}${messages.recordSaved}
    </p>
    <form id="name-form">
      <label for="player-name">${messages.name}</label>
      <div class="name-field ${sharedStyles['name-field']}">
        <input
          id="player-name"
          name="name"
          maxlength="32"
          value="${escapeHtml(score.name)}"
          autocomplete="nickname"
        />
        <button class="secondary-button ${sharedStyles['secondary-button']}">
          ${messages.save}
        </button>
      </div>
    </form>
  `
}
