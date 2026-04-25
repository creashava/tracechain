import { ExternalLink } from 'lucide-react'
import { shortenHash } from '../lib/formatters.js'

export default function BlockchainBadge({ txHash }) {
  if (!txHash) {
    return <span className="muted-text">No blockchain record</span>
  }

  return (
    <a
      className="hash-link typing"
      href={`https://mumbai.polygonscan.com/tx/${txHash}`}
      target="_blank"
      rel="noreferrer"
    >
      {shortenHash(txHash)} <ExternalLink size={14} style={{ verticalAlign: 'text-bottom' }} />
    </a>
  )
}
