import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  cutImage,
  imageSize,
  MAX_ZOOM,
  SHAPES,
  startPart,
  zoomedPart,
  type Part,
  type Shape,
  type Size,
} from './images'
import { UploadButton } from './UploadButton'

type Photo = { url: string; size: Size; answer: (part?: Part) => void }

type ImageButtonProps = { label: string; shape: Shape; onImage: (image: Blob) => Promise<void> }

/** Choose a photo, pick the part to be seen, get it as a small JPG. */
export function ImageButton({ label, shape, onImage }: ImageButtonProps) {
  const [photo, setPhoto] = useState<Photo>()

  async function choosePart(file: File) {
    const size = await imageSize(file)
    const url = URL.createObjectURL(file)
    const part = await new Promise<Part | undefined>((answer) => setPhoto({ url, size, answer }))
    setPhoto(undefined)
    URL.revokeObjectURL(url)
    if (part) await onImage(await cutImage(file, part, shape))
  }

  return (
    <>
      <UploadButton label={label} accept="image/*" onFile={choosePart} />
      {/* Outside of any form, so that the Enter key does not submit it. */}
      {photo && createPortal(<CropDialog photo={photo} shape={shape} />, document.body)}
    </>
  )
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [0.05, 0],
  ArrowRight: [-0.05, 0],
  ArrowUp: [0, 0.05],
  ArrowDown: [0, -0.05],
}

function CropDialog({ photo: { url, size, answer }, shape }: { photo: Photo; shape: Shape }) {
  const { ratio } = SHAPES[shape]
  const [part, setPart] = useState(() => startPart(size, ratio))
  const dialog = useRef<HTMLDialogElement>(null)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const zoom = startPart(size, ratio).width / part.width

  useEffect(() => dialog.current?.showModal(), [])

  /** Moves by a share of the frame and zooms by a factor. */
  const change = (right: number, down: number, factor = 1) =>
    setPart((old) => zoomedPart(size, ratio, old, factor, { x: -right * old.width, y: -down * old.height }))

  function drag(event: PointerEvent<HTMLDivElement>) {
    const before = fingers.current.get(event.pointerId)
    if (!before) return
    const now = { x: event.clientX, y: event.clientY }
    fingers.current.set(event.pointerId, now)
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1]
    const distance = (point: typeof now) => (other ? Math.hypot(point.x - other.x, point.y - other.y) : 1)
    const share = 1 / fingers.current.size // two fingers move the image half each
    const { width, height } = event.currentTarget.getBoundingClientRect()
    change(
      ((now.x - before.x) / width) * share,
      ((now.y - before.y) / height) * share,
      distance(now) / Math.max(distance(before), 1),
    )
  }
  const release = (event: PointerEvent) => fingers.current.delete(event.pointerId)

  function move(event: KeyboardEvent) {
    const arrow = ARROWS[event.key]
    if (!arrow) return
    event.preventDefault()
    change(...arrow)
  }

  const percent = (value: number) => `${value * 100}%`
  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="crop-title" onClose={() => answer()}>
      <h2 id="crop-title">Ausschnitt wählen</h2>
      <p className="hint">Verschiebe das Bild, bis der Ausschnitt passt.</p>
      <div
        className={shape === 'portrait' ? 'crop-frame round' : 'crop-frame'}
        style={{ aspectRatio: ratio, maxWidth: `${50 * ratio}vh` }}
        tabIndex={0}
        role="group"
        aria-label="Ausschnitt, mit den Pfeiltasten verschieben"
        onKeyDown={move}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
        }}
        onPointerMove={drag}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <img
          src={url}
          alt=""
          draggable={false}
          style={{
            width: percent(size.width / part.width),
            height: percent(size.height / part.height),
            left: percent(-part.x / part.width),
            top: percent(-part.y / part.height),
          }}
        />
      </div>
      <label htmlFor="crop-zoom">Größe</label>
      <input
        id="crop-zoom"
        type="range"
        min={1}
        max={MAX_ZOOM}
        step={0.01}
        value={zoom}
        onChange={(event) => change(0, 0, Number(event.target.value) / zoom)}
      />
      <button type="button" onClick={() => answer(part)}>
        Übernehmen
      </button>
      <button type="button" className="secondary" onClick={() => answer()}>
        Abbrechen
      </button>
    </dialog>
  )
}
