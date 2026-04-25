import { Link, useParams } from 'react-router-dom'
import BatchJourney from '../components/BatchJourney.jsx'
import PageTitle from '../components/PageTitle.jsx'
import { useTraceChain } from '../context/TraceChainContext.jsx'

export default function TrackPage() {
  const { batchId } = useParams()
  const { getBatchChain } = useTraceChain()
  const chain = getBatchChain(batchId)

  return (
    <div className="page-shell">
      <PageTitle title={`Track ${batchId}`} />
      <main className="app-content">
        <header className="page-header">
          <div>
            <div className="eyebrow">Public Batch Tracker</div>
            <h1 className="page-title">{batchId}</h1>
            <p className="page-subtitle">Technical trace view with raw chain context suitable for regulators and judges.</p>
          </div>
          <Link className="ghost-button" to={`/consumer?batch=${batchId}`}>
            Open Consumer View
          </Link>
        </header>
        <BatchJourney chain={chain} technical />
      </main>
    </div>
  )
}
