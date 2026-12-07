import { ref } from 'vue'

/**
 * A request, from the inbox, to show a work order. The scheduler and the work orders page watch it and open their own
 * drawer, so the dispatcher stays where they are; anywhere else the inbox navigates to the work orders page instead.
 * `at` changes on every request, so asking for the same work order twice still counts. `jobId` and `noteId`, when given,
 * take the drawer to that job's notes and highlight the note.
 */
export interface OrderFocus { jobId?: string | null; noteId?: string | null }

export const orderRequest = ref<({ id: string; at: number } & OrderFocus) | null>(null)

export function requestOrder(id: string, focus: OrderFocus = {}) {
  orderRequest.value = { id, at: Date.now(), ...focus }
}
