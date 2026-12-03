import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ModalNoticeProvider } from './components/ui/ModalNoticeProvider'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><ModalNoticeProvider><App /></ModalNoticeProvider></React.StrictMode>,
)
