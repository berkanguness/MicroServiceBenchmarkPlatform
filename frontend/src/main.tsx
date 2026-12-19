import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { kayitliTema, temaUygula } from './tema'

// Kaydedilmiş tema ilk çizimden önce uygulanır, ekran bir an koyu görünüp sonra değişmesin.
temaUygula(kayitliTema())

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>,
)