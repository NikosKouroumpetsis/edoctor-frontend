export { default } from './page/index.svelte';
// 🔴 D-W64-68: 96's section «Θέλουν προσοχή» — the first two cards of 135, ONE set of words and buttons for both.
export { default as TillAttentionSection } from './page/section.svelte';
// 🔴 D-W64-74 (screen 136): the same way to a payment for the doctor's notifications (a card or a refund by its id).
export { useTillAttentionActions, type TillAttentionActions } from './hooks/use-actions.svelte';
export type { TillAttentionLinks, TillAttentionProps, TillAttentionSectionProps } from './types';
