import type { WorldId } from '../types';

/** Top-level navigation targets. */
export type Route =
  | { readonly name: 'map' }
  | { readonly name: 'world'; readonly world: WorldId }
  | { readonly name: 'level'; readonly levelId: string }
  | { readonly name: 'practice' }
  | { readonly name: 'settings'; readonly from?: Route };
