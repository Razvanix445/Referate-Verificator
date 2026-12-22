import { createRoot } from 'react-dom/client';
import './api';
import { App } from './ui/App';
import './ui/app.css';
import './ui/document.css';

createRoot(document.getElementById('root')!).render(<App />);
