import { useEffect } from 'react'

export default function PageTitle({ title }) {
  useEffect(() => {
    document.title = `TraceChain | ${title}`
  }, [title])

  return null
}
