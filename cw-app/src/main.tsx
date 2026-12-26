import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import RouterConfig from './config/RouterConfig'
import "./index.css";

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterConfig/>
  </StrictMode>,
)
