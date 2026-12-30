import { boardZoomTemplate } from './board-zoom.js'
import { mineCounterTemplate } from './mine-counter.js'
import { RANKED_DIFFICULTIES } from '../game/difficulty.js'
import { message, translations } from '../i18n.js'
import { icon } from '../icons.js'
import type { RankedDifficulty } from '../types/game.js'
import type { Language } from '../types/localization.js'
import type { Survey, SurveyRecord } from '../types/survey.js'
import { siteHeaderTemplate } from './templates.js'
import { SURVEY_PRESETS } from '../game/survey.js'
import { gameplayStyles } from './gameplay-styles.js'
import { guidanceStyles } from './guidance-styles.js'
import { sharedStyles } from './shared-styles.js'

/** Independent preset tabs use familiar localized names without changing Classic preferences. */
export function surveyDifficulties(
  language: Language,
  selected: RankedDifficulty,
  records = false,
): string {
  const t = translations[language]
  return `<div class="difficulty-tabs ${sharedStyles['difficulty-tabs']}" aria-label="${records ? t.records : t.difficulty}">${RANKED_DIFFICULTIES.map((difficulty) => `<button class="${selected === difficulty ? 'selected' : ''}" data-survey-${records ? 'record' : 'difficulty'}="${difficulty}" aria-pressed="${selected === difficulty}">${t[difficulty]}<span>${SURVEY_PRESETS[difficulty].width} × ${SURVEY_PRESETS[difficulty].height}</span></button>`).join('')}</div>`
}

/** Mount a quiet field-notebook layout with sticky constraints inside the board's own scroll host. */
export function surveyTemplate(language: Language, state: Survey): string {
  const t = translations[language]
  return `${siteHeaderTemplate(language, 'data-control', 'survey')}
    <main class="survey-main free-stage">
      <p class="survey-storage" role="status"></p>${surveyDifficulties(language, state.difficulty)}
      <div class="survey-layout">
        <section class="survey-board-panel"><div class="board-frame-heading"><span id="survey-legend">${message(language, 'survey.legend')}</span>${mineCounterTemplate(language, state.game)}${boardZoomTemplate(message(language, 'survey.zoom'))}</div>
          <div class="survey-board-surface tw:relative"><div class="board-viewport survey-viewport"><div class="survey-grid"><div class="survey-corner" aria-hidden="true">↘</div><div class="survey-column-heads"></div><div class="survey-row-heads"></div><div class="board" role="grid" aria-label="${message(language, 'survey.title')}" aria-describedby="survey-legend"></div></div></div>
          <div class="survey-pause tw:absolute tw:inset-0 tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-4 tw:bg-surface" hidden><p>${t.paused}</p><button class="primary-button ${sharedStyles['primary-button']}" data-control="pause">${t.resume}</button></div></div>
        </section>
        <aside class="survey-sidebar"><div class="survey-counters free-stats"></div><div class="survey-focus" role="status"></div><p class="survey-status" role="status"></p><button class="free-reset" data-control="new" aria-label="${t.restart}" title="${t.restart}">${icon('reset')}<span>${t.restart}</span></button></aside>
      </div>
    </main><div class="action-dock ${gameplayStyles['action-dock']} survey-dock"><div class="survey-mode"></div><p class="survey-mode-hint ${gameplayStyles['sonar-target-hint']}"></p></div>
    <dialog class="survey-dialog ${guidanceStyles['sonar-dialog']}" aria-labelledby="survey-dialog-title"><div class="survey-dialog-content ${guidanceStyles['sonar-dialog-content']}"></div></dialog>`
}

/** Rank completed surveys independently; dates are formatted only after persistence validation. */
export function surveyRecordsTemplate(
  language: Language,
  difficulty: RankedDifficulty,
  records: readonly SurveyRecord[],
): string {
  const t = translations[language]
  const entries = records.filter((record) => record.difficulty === difficulty)

  return `<h2 id="survey-dialog-title" tabindex="-1">${message(language, 'survey.title')} · ${t.records}</h2>${surveyDifficulties(language, difficulty, true)}<p>${message(language, 'survey.rank-hint')}</p>${entries.length ? `<ol class="tw:my-5 tw:grid tw:gap-3 tw:list-none tw:p-0">${entries.map((record) => `<li class="tw:flex tw:justify-between tw:gap-4"><time>${new Date(record.date).toLocaleDateString(language === 'zh' ? 'zh-CN' : language)}</time><span>${message(language, 'survey.moves')} <strong>${record.moves.toLocaleString(language)}</strong></span></li>`).join('')}</ol>` : `<p>${message(language, 'survey.no-records')}</p>`}<button class="primary-button ${sharedStyles['primary-button']}" data-control="close">${t.close}</button>`
}
