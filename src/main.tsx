import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// نقطه ورود اصلی اپلیکیشن و اتصال ریشه React به المان #root در DOM
createRoot(document.getElementById('root')!).render(<App />);
