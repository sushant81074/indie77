import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { openPhoneView } from '@/app/view/phone-view'
import { loadBrand } from '@/config/brand'
import { loadSite } from '@/config/site'

const root = document.getElementById('root')

if (openPhoneView(root)) {
  // A wide screen in phone view: this page only holds the phone column, and the site runs in it.
  loadBrand()
} else {
  // The brand (name, theme, logo) and the site's settings (notice, lobby order) come from the
  // panel, not the code. The app is loaded after them, so its game lists are built in the order
  // the admin set.
  Promise.allSettled([loadBrand(), loadSite()]).then(async () => {
    // A first visit learns the layout only now, when the brand isn't built in.
    if (openPhoneView(root)) return
    const { default: App } = await import('./App.jsx')
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
}
