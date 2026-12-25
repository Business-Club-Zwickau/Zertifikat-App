import { splitLinks } from './links'

/** Text as typed in, with addresses that can be tapped. */
export function LinkedText({ children }: { children: string }) {
  return (
    <p className="text">
      {splitLinks(children).map(({ text, href }, index) =>
        href ? (
          <a key={index} href={href} target="_blank" rel="noreferrer">
            {text}
          </a>
        ) : (
          text
        ),
      )}
    </p>
  )
}
