import { inject, provide, type InjectionKey } from "vue"
import type { DeckRecommendForm } from "./useDeckRecommendForm"

const deckRecommendFormContextKey: InjectionKey<DeckRecommendForm> = Symbol("deck-recommend-form-context")

/** Hands the page's form to its sections, which read the refs and call the update functions. */
export function provideDeckRecommendFormContext(form: DeckRecommendForm): void {
  provide(deckRecommendFormContextKey, form)
}

export function useDeckRecommendFormContext(): DeckRecommendForm {
  const form = inject(deckRecommendFormContextKey, null)
  if (form == null) {
    throw new Error("DeckRecommend form context is not provided")
  }

  return form
}
