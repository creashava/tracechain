import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'

function ensureFavicon() {
  const icon = document.querySelector("link[rel='icon']") ?? document.createElement('link')
  icon.setAttribute('rel', 'icon')
  icon.setAttribute(
    'href',
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ctext y='52' font-size='52'%3E🌿%3C/text%3E%3C/svg%3E",
  )

  if (!document.querySelector("link[rel='icon']")) {
    document.head.appendChild(icon)
  }
}

ensureFavicon()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
