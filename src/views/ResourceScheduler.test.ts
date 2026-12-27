// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import type { ScheduleJob } from '../services/SchedulerService'
import { setTenantTimeZone } from '../utils/timeZone'
import ResourceScheduler from './ResourceScheduler.vue'

const api = vi.hoisted(() => ({
  weekly: vi.fn(), unscheduled: vi.fn(), userTypes: vi.fn(), moveJob: vi.fn(), unscheduleJob: vi.fn(),
}))
vi.mock('../services/SchedulerService', () => ({ schedulerService: api }))
vi.mock('../session', () => ({ loadSession: () => Promise.resolve({ roles: [] }) }))
const empty = vi.hoisted(() => ({ default: { render: () => null } }))
vi.mock('../components/AppHeader.vue', () => empty)
vi.mock('../components/UserDetail.vue', () => empty)
vi.mock('../components/WorkOrderDrawer.vue', () => empty)
vi.mock('../components/SendScheduleDialog.vue', () => empty)

/** December 2026 in New York is UTC-5. Monday is the 28th. */
const monday = (hour: number, minute = 0) => new Date(Date.UTC(2026, 11, 28, hour + 5, minute)).toISOString()

function job(id: string, scheduled: string, over: Partial<ScheduleJob> = {}): ScheduleJob {
  return {
    id, num: id, scheduled, status: 'Confirmed', priority: 0, purchaseOrder: null, dispatched: true, alert: false,
    techUpdated: false, serviceItem: null,
    workOrder: { id: `order-${id}`, num: id, unit: null, status: null, property: { id, name: id } },
    ...over,
  }
}

const stubs = {
  Button: defineComponent({ props: { label: String }, setup: (props) => () => h('button', props.label) }),
  // shows its content only while open, without PrimeVue's overlay
  Dialog: defineComponent({ props: { visible: Boolean }, setup: (props, { slots }) => () => (props.visible ? h('div', slots.default?.()) : null) }),
  InputText: defineComponent({
    props: { modelValue: String },
    emits: ['update:modelValue'],
    setup: (props, { emit }) => () => h('input', { value: props.modelValue, onInput: (event: Event) => emit('update:modelValue', (event.target as HTMLInputElement).value) }),
  }),
  Drawer: true, Message: true, MultiSelect: true, ProgressSpinner: true, Select: true, Tag: true, Textarea: true,
  ToggleSwitch: true, RouterLink: true,
}

let wrapper: VueWrapper

async function open(jobs: ScheduleJob[]) {
  api.weekly.mockResolvedValue([{ id: 'tech', email: null, firstName: 'Tess', lastName: 'Tech', image: null, roles: [], workOrderJobs: jobs, schedulerEvents: [] }])
  wrapper = mount(ResourceScheduler, { global: { stubs } })
  await flushPromises()
}

const cards = () => wrapper.findAll('button[draggable="true"]')
const card = (name: string) => cards().find((candidate) => candidate.text().includes(name))!
const names = () => cards().map((candidate) => candidate.attributes('title')!.split('\n')[0])
/** The team member's cell for Monday, the first day shown (Sunday is hidden). */
const mondayCell = () => wrapper.findAll('div.min-h-28:not(.sticky)')[0]!

async function drag(name: string, onto: ReturnType<typeof card>) {
  await card(name).trigger('dragstart')
  await onto.trigger('drop')
  await flushPromises()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-28T15:00:00Z'))
  // Node has a localStorage of its own that hides the browser one and does not work without a file
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => { stored.set(key, value) },
    removeItem: (key: string) => { stored.delete(key) },
  })
  setTenantTimeZone('America/New_York')
  api.unscheduled.mockResolvedValue([])
  api.userTypes.mockResolvedValue([])
  api.moveJob.mockImplementation((jobId: string, move: { scheduled: Date; priority: number }) => Promise.resolve({
    jobId, assignedTo: 'tech', scheduled: move.scheduled.getTime(), priority: move.priority, dispatched: false, dayOrder: [],
  }))
})

afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('scheduler', () => {
  it('lists a day by scheduled time, not by priority, and shows the time on hover', async () => {
    await open([job('Later', monday(13), { priority: 0 }), job('Early', monday(9, 30), { priority: 1 })])

    expect(names()).toEqual(['Early', 'Later'])
    expect(card('Early').attributes('title')).toContain('Time: 9:30 AM')
  })

  it('retimes a job dropped below another, and marks it to be confirmed and sent again', async () => {
    await open([job('A', monday(9)), job('B', monday(13))])

    await drag('A', mondayCell())

    expect(api.moveJob).toHaveBeenCalledWith('A', { assignedTo: 'tech', scheduled: new Date(monday(14)), priority: 1 })
    expect(names()).toEqual(['B', 'A'])
    expect(card('A').attributes('title')).toContain('Status: Assigned')
    expect(card('A').find('[aria-label="Dispatched"]').exists()).toBe(false)
    expect(wrapper.find('[role="status"]').text()).toContain('A is now set for 2:00 PM.')
  })

  it('leaves the time, status and dispatch of jobs at one time alone when they are reordered', async () => {
    await open([job('A', monday(9), { priority: 0 }), job('B', monday(9), { priority: 1 })])

    await drag('B', card('A'))

    expect(api.moveJob).toHaveBeenCalledWith('B', { assignedTo: 'tech', scheduled: new Date(monday(9)), priority: 0 })
    expect(names()).toEqual(['B', 'A'])
    expect(card('B').attributes('title')).toContain('Status: Confirmed')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('does nothing when a card is dropped on itself', async () => {
    await open([job('A', monday(9)), job('B', monday(13))])

    await drag('A', card('A'))

    expect(api.moveJob).not.toHaveBeenCalled()
  })

  it('keeps a finished job’s status when its time changes', async () => {
    await open([job('Done', monday(9), { status: 'Serviced' }), job('B', monday(13))])

    await drag('Done', mondayCell())

    expect(card('Done').attributes('title')).toContain('Status: Serviced')
  })

  it('puts the card back as it was when the save fails', async () => {
    api.moveJob.mockRejectedValue(new Error('Server said no'))
    await open([job('A', monday(9)), job('B', monday(13))])

    await drag('A', mondayCell())

    expect(names()).toEqual(['A', 'B'])
    expect(card('A').attributes('title')).toContain('Time: 9:00 AM')
    expect(card('A').attributes('title')).toContain('Status: Confirmed')
    expect(card('A').find('[aria-label="Dispatched"]').exists()).toBe(true)
    expect(wrapper.find('[role="status"]').text()).toContain('Server said no')
  })

  it('saves the time entered through Change, in the place it sorts to', async () => {
    await open([job('A', monday(9)), job('B', monday(13))])
    await drag('A', mondayCell())

    await wrapper.find('[role="status"] button').trigger('click')
    const input = wrapper.find('input')
    expect((input.element as HTMLInputElement).value).toBe('14:00')
    await input.setValue('10:15')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(api.moveJob).toHaveBeenLastCalledWith('A', { assignedTo: 'tech', scheduled: new Date(monday(10, 15)), priority: 0 })
    expect(names()).toEqual(['A', 'B'])
  })
})
