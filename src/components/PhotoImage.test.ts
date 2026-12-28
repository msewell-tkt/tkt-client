// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PhotoImage from './PhotoImage.vue'

/** jsdom has no `decode`; this one finishes when the test says so. */
function controlDecode(image: Element) {
  let resolve!: () => void
  let reject!: (reason: Error) => void
  const decoded = new Promise<void>((ok, fail) => { resolve = ok; reject = fail })
  ;(image as HTMLImageElement).decode = () => decoded
  return { resolve, reject }
}

describe('PhotoImage', () => {
  it('says it is loading until the photo is decoded, not just downloaded', async () => {
    const photo = mount(PhotoImage, { props: { src: '/a.jpg', alt: 'Job attachment' } })
    const decode = controlDecode(photo.get('img').element)

    await photo.get('img').trigger('load')
    expect(photo.text()).toContain('Loading photo')

    decode.resolve()
    await flushPromises()
    expect(photo.text()).toBe('')
  })

  it('still shows a downloaded photo when decoding ahead of time is refused', async () => {
    const photo = mount(PhotoImage, { props: { src: '/a.jpg', alt: 'Job attachment' } })
    const decode = controlDecode(photo.get('img').element)
    await photo.get('img').trigger('load')
    decode.reject(new Error('EncodingError'))
    await flushPromises()
    expect(photo.text()).toBe('')
    expect(photo.find('img').exists()).toBe(true)
  })

  it('keeps the loading text behind a photo too big to be decoded ahead of time', async () => {
    const photo = mount(PhotoImage, { props: { src: '/huge.jpg', alt: 'Job attachment' } })
    const image = photo.get('img').element
    controlDecode(image).resolve()
    Object.defineProperties(image, { naturalWidth: { value: 9072 }, naturalHeight: { value: 12096 } })
    await photo.get('img').trigger('load')
    await flushPromises()
    expect(photo.text()).toContain('Loading photo')
  })

  it('says when a photo cannot be loaded, and tries again for a new one', async () => {
    const photo = mount(PhotoImage, { props: { src: '/gone.jpg', alt: 'Job attachment' } })
    await photo.get('img').trigger('error')
    expect(photo.text()).toContain('couldn’t be loaded')

    await photo.setProps({ src: '/b.jpg' })
    expect(photo.get('img').attributes('src')).toBe('/b.jpg')
    expect(photo.text()).toContain('Loading photo')
  })
})
