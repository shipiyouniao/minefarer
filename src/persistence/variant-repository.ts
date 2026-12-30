import { AdventureStorage } from '../platform/adventure-storage.js'
import type { ExpeditionSave, TwinSave, VariantSave } from '../types/variants.js'
import type { StorageLike } from '../types/storage.js'
import { loadExpeditionSave, decodeTwinSave } from './variant-decoders.js'
import { encodeStory, storyEnvelopeStatus } from './story-encoder.js'
import { campaignProgress, updateCampaign } from '../game/campaign-catalog.js'
import type { CampaignStageId } from '../types/campaign.js'

/** Owns mode-specific storage, containing browser quota/privacy failures at one boundary. */
export class VariantRepository {
  readonly campaignMode: boolean
  readonly campaignStage: CampaignStageId
  private readonly storage: StorageLike
  private expeditionCache: ExpeditionSave | null = null
  // Only a clean decode is reusable. The slot is consulted on each read so saves from other tabs win.
  private decodedText: string | undefined
  available = true
  recovered = false
  migrated = false
  returnedSupplies: number | null = null
  storyReadOnly = false

  /** Accept the same storage port used by classic mode and test adapters. */
  constructor(
    storage: StorageLike,
    campaignMode = false,
    stage: CampaignStageId = 'tower-galleries',
  ) {
    this.campaignMode = campaignMode
    this.campaignStage = stage
    this.storage = storage
  }

  /** Offer other adventures only through an explicitly scoped storage adapter. */
  get slots(): AdventureStorage | null {
    return this.storage instanceof AdventureStorage ? this.storage : null
  }

  /** Load the camp and expedition envelope without accessing any classic slot. */
  expedition(): ExpeditionSave | null {
    if (!this.available && this.expeditionCache) return this.project()

    let text = this.read('expedition')
    if (text === this.decodedText && this.expeditionCache) {
      // Another mode may have set the shared recovery indicator since this decode.
      this.recovered = false
      return this.project()
    }
    this.decodedText = undefined
    const status = storyEnvelopeStatus(text)
    let restored = false
    if (status === 'unsupported') {
      this.storyReadOnly = true
      this.available = false
    }

    if (status === 'invalid') {
      const backup = this.read('expedition.backup')
      if (backup && storyEnvelopeStatus(backup) === 'supported' && loadExpeditionSave(backup)) {
        text = backup
        restored = true
      } else {
        this.storyReadOnly = true
        this.available = false
      }
    }

    if (!this.available && this.expeditionCache) return this.project()

    const loaded = loadExpeditionSave(text)

    this.migrated = loaded?.migrated ?? false
    this.returnedSupplies = loaded?.returnedSupplies ?? null
    this.recovered = restored || (loaded?.recovered ?? text !== null)
    this.expeditionCache = loaded?.save ?? null
    if (text && loaded && status === 'supported' && !this.recovered && !this.migrated)
      this.decodedText = text

    return this.project()
  }

  /** Storage failures retain the selected stage projection instead of exposing a roguelite journal. */
  private project(): ExpeditionSave | null {
    return this.campaignMode && this.expeditionCache
      ? {
          ...this.expeditionCache,
          journal: campaignProgress(this.expeditionCache.campaign, this.campaignStage).journal,
          records: campaignProgress(this.expeditionCache.campaign, this.campaignStage).records,
          difficulty: 'relaxed',
        }
      : this.expeditionCache
  }

  /** Project only the campaign attempt while retaining one atomic shared camp envelope. */
  forCampaign(stage: CampaignStageId = 'tower-galleries'): VariantRepository {
    return new VariantRepository(this.storage, true, stage)
  }

  /** Load the paired-board envelope using its own schema decoder. */
  twin(): TwinSave | null {
    const text = this.read('twin')
    const save = decodeTwinSave(text)
    if (text !== null && !save) this.recovered = true

    return save
  }

  /** Commit camp and expedition settlement through their typed namespace. */
  saveExpedition(value: ExpeditionSave): void {
    if (this.campaignMode) {
      this.decodedText = undefined
      const shared = new VariantRepository(this.storage)
      const latest = shared.expedition() ?? value
      const campaign = updateCampaign(latest.campaign, {
        ...campaignProgress(value.campaign, this.campaignStage),
        journal: value.journal,
        records: value.records,
      })

      shared.saveExpedition({
        ...latest,
        camp: value.camp,
        ...(value.story ? { story: value.story } : {}),
        ...(value.loadout ? { loadout: value.loadout } : {}),
        campaign,
      })
      this.expeditionCache = {
        ...value,
        campaign,
      }
      this.available = shared.available

      return
    }
    // Keep the active tab usable after a quota/privacy error, including its camp transition.

    this.expeditionCache = value
    this.write('expedition', value)
    this.decodedText = undefined
  }

  /** Commit paired progress and results through their own typed namespace. */
  saveTwin(value: TwinSave): void {
    this.write('twin', value)
  }

  /** Replace one complete envelope so a refresh cannot split currency and settlement. */
  private write(mode: 'expedition' | 'twin', value: VariantSave): void {
    try {
      if (mode === 'expedition') {
        const previous = this.storage.getItem('minesweeper.variants.v1.expedition')
        const verified = previous === this.decodedText
        const status = verified ? 'supported' : storyEnvelopeStatus(previous)
        if (this.storyReadOnly || status === 'unsupported') {
          this.storyReadOnly = true
          this.available = false

          return
        }

        if (previous && status === 'supported' && (verified || loadExpeditionSave(previous))) {
          this.storage.setItem('minesweeper.variants.v1.expedition.backup', previous)
          if (
            !previous.includes('"schemaVersion"') &&
            !this.storage.getItem('minesweeper.variants.v1.expedition.story-v1-backup')
          )
            this.storage.setItem('minesweeper.variants.v1.expedition.story-v1-backup', previous)
        }
      }

      const encoded =
        'camp' in value && value.story ? { ...value, story: encodeStory(value.story) } : value

      this.storage.setItem(`minesweeper.variants.v1.${mode}`, JSON.stringify(encoded))
    } catch {
      this.available = false
    }
  }

  /** Read only the requested mode, marking unavailable storage for the UI. */
  private read(mode: 'expedition' | 'twin' | 'expedition.backup'): string | null {
    try {
      return this.storage.getItem(`minesweeper.variants.v1.${mode}`)
    } catch {
      this.available = false
      return null
    }
  }
}
