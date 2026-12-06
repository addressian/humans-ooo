import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { StaticJsonDataSource } from './data/StaticJsonDataSource'
import './styles.css'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('找不到 #root')

const source = new StaticJsonDataSource()

createRoot(rootElement).render(
  <StrictMode>
    <App source={source} />
  </StrictMode>,
)
