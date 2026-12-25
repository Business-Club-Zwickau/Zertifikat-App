import { InputError } from './errors'

const MAX_SIDE = 1600
const PORTRAIT_SIDE = 480
const MAX_BYTES = 400 * 1024

/** Size with the longest side at most "max"; small images stay as they are. */
export function fitInto(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** The part of a photo that becomes a portrait: a square, rather from the top, where the face is. */
export function portraitPart(width: number, height: number) {
  const side = Math.min(width, height)
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 4), side }
}

/**
 * Draws the image anew as a small JPG. Only the pixels survive, so the place
 * and all other details stored in the photo are gone.
 */
export const shrinkImage = (file: File) =>
  redraw(file, MAX_SIDE, ({ width, height }) => ({ x: 0, y: 0, width, height }))

export const cropPortrait = (file: File) =>
  redraw(file, PORTRAIT_SIDE, (image) => {
    const { x, y, side } = portraitPart(image.width, image.height)
    return { x, y, width: side, height: side }
  })

type Part = { x: number; y: number; width: number; height: number }

async function redraw(file: File, maxSide: number, choose: (image: ImageBitmap) => Part): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new InputError('Dieses Bild lässt sich nicht öffnen. Bitte nimm ein JPG oder PNG.')
  })
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new InputError('Dein Browser kann das Bild nicht verkleinern. Versuch es mit einem anderen.')

  const part = choose(image)
  try {
    for (let side = maxSide; ; side *= 0.8) {
      Object.assign(canvas, fitInto(part.width, part.height, side))
      context.fillStyle = '#fff' // instead of black where a PNG is transparent
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, part.x, part.y, part.width, part.height, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.85, 0.75, 0.65]) {
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality))
        if (!blob) throw new InputError('Das Bild lässt sich nicht verkleinern. Versuch es mit einem anderen.')
        if (blob.size <= MAX_BYTES) return blob
      }
    }
  } finally {
    image.close()
  }
}
