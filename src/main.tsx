import { createRoot } from 'react-dom/client'
import './lib/pwaInstall'
import App from './App.tsx'
import './index.css'
import { registerAppServiceWorker } from './lib/pwa'

registerAppServiceWorker()
createRoot(document.getElementById("root")!).render(<App />);
