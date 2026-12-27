import './refresh';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import './index.css';
import App from './App';

history.scrollRestoration = 'manual';
createRoot(document.getElementById('root')).render(<App />);
