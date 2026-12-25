import { InputError } from './errors'

/** What images are used for: width to height, and the longest side that is stored. */
export const SHAPES = {
  event: { ratio: 4 / 3, maxSide: 1600 },
  portrait: { ratio: 1, maxSide: 480 },
}
export type Shape = keyof typeof SHAPES
export type Size = { width: number; height: number }
export type Part = Size & { x: number; y: number }

export const MAX_ZOOM = 4
const MAX_BYTES = 400 * 1024

/** Size with the longest side at most "max"; small images stay as they are. */
export function fitInto(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** The largest part with this ratio, rather from the top, where the faces are. */
export function startPart(image: Size, ratio: number): Part {
  const width = Math.min(image.width, image.height * ratio)
  const height = width / ratio
  return { x: (image.width - width) / 2, y: (image.height - height) / 4, width, height }
}

/** Zooms by "factor" around the middle and moves, but never beyond the edge of the image. */
export function zoomedPart(image: Size, ratio: number, part: Part, factor: number, move = { x: 0, y: 0 }): Part {
  const largest = startPart(image, ratio).width
  const width = Math.min(largest, Math.max(largest / MAX_ZOOM, part.width / factor))
  const height = width / ratio
  const place = (start: number, room: number) => Math.min(Math.max(start, 0), Math.max(room, 0))
  return {
    x: place(part.x + (part.width - width) / 2 + move.x, image.width - width),
    y: place(part.y + (part.height - height) / 2 + move.y, image.height - height),
    width,
    height,
  }
}

const open = (file: File) =>
  createImageBitmap(file).catch(() => {
    throw new InputError('Dieses Bild lässt sich nicht öffnen. Bitte nimm ein JPG oder PNG.')
  })

const SCAN_SIDE = 2480 // A4 with about 210 dots per inch, sharp enough to print

/** A photographed page, drawn anew for the same reason as in "cutImage" below. */
export async function withoutDetails(file: File): Promise<Blob> {
  const image = await open(file)
  const canvas = document.createElement('canvas')
  Object.assign(canvas, fitInto(image.width, image.height, SCAN_SIDE))
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
  }
  image.close()
  const blob = context && (await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9)))
  if (!blob) throw new InputError('Dein Browser kann das Bild nicht verarbeiten. Nimm eine PDF.')
  return blob
}

export async function imageSize(file: File): Promise<Size> {
  const image = await open(file)
  const { width, height } = image
  image.close()
  return { width, height }
}

/**
 * Draws a part of the image anew as a small JPG. Only the pixels survive, so
 * the place and all other details stored in the photo are gone.
 */
export async function cutImage(file: File, part: Part, shape: Shape): Promise<Blob> {
  const image = await open(file)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new InputError('Dein Browser kann das Bild nicht verkleinern. Versuch es mit einem anderen.')

  try {
    for (let side = SHAPES[shape].maxSide; ; side *= 0.8) {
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
