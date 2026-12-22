import { ExternalLink } from 'lucide-react'

export function NotebookUrlLink({ url }: { url: string }) {
  if (!url) {
    return 'No URL'
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="break-all underline underline-offset-2"
    >
      {url}
      <ExternalLink
        className="ml-1 inline-block h-3.5 w-3.5"
        aria-hidden="true"
      />
      <span className="sr-only"> (opens in new tab)</span>
    </a>
  )
}
