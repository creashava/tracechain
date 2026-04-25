export default function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="spinner-wrap" aria-live="polite">
      <span className="spinner" aria-hidden="true"></span>
      <span>{label}</span>
    </div>
  )
}
