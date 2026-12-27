import { describe, expect, it } from 'vitest'
import { dropMinutes } from './dropTime'

const at = (hour: number, minute = 0) => hour * 60 + minute

describe('dropMinutes', () => {
  it.each([
    ['an empty day, no time yet: 8:00', null, null, null, at(8)],
    ['an empty day: keeps its time', at(14), null, null, at(14)],
    ['below the last job: an hour after it', at(9), at(13), null, at(14)],
    ['below the last job, already later: keeps its time', at(15), at(13), null, at(15)],
    ['above the first job: an hour before it', at(15), null, at(9), at(8)],
    ['between two jobs: halfway', null, at(9), at(12), at(10, 30)],
    ['halfway rounds to a quarter hour', null, at(9), at(10, 45), at(10)],
    ['rounding never leaves the gap', at(8), at(9, 5), at(9, 10), at(9, 10)],
    ['between two jobs at one time: that time', null, at(9), at(9), at(9)],
    ['the same time as a neighbor already fits', at(9), at(9), at(12), at(9)],
    ['never before midnight', null, null, at(0, 30), 0],
    ['never into the next day', null, at(23, 30), null, at(23, 45)],
    ['never earlier than the job above', null, at(23, 50), null, at(23, 50)],
  ])('%s', (_name, own, before, after, expected) => {
    expect(dropMinutes(own, before, after)).toBe(expected)
  })
})
