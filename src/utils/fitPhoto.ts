/**
 * The largest photo sent as it is. The API takes images up to 8 MB in requests up to 10 MB, and a photo sent inside
 * JSON (as a data URL) grows by a third on the way.
 */
export const MAX_PHOTO_BYTES = 7 * 1024 * 1024
/** The longest side of a shrunk photo, the same as the API shrinks JPEGs to. */
const MAX_SIDE = 4096

/**
 * The photo, or a smaller JPEG of it when the file is too large to upload. GIFs are left alone, since drawing one
 * would lose its animation.
 */
export async function fitPhoto(file: File): Promise<File> {
  if (file.size <= MAX_PHOTO_BYTES || file.type === 'image/gif') return file
  const failed = () => new Error(`${file.name} is too large to upload and couldn’t be made smaller.`)
  const bitmap = await createImageBitmap(file).catch(() => { throw failed() })
  try {
    for (let side = MAX_SIDE; side >= 1024; side /= 2) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      const context = canvas.getContext('2d')
      if (!context) break
      // JPEG has no transparency: without this, clear areas of a PNG turn black
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
      if (blob && blob.size <= MAX_PHOTO_BYTES) {
        return new File([blob], `${file.name.replace(/\.[^.]*$/, '')}.jpg`, { type: 'image/jpeg' })
      }
    }
  } finally {
    bitmap.close()
  }
  throw failed()
}
