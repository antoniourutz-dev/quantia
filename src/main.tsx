// DEV-ONLY branch: standalone visual review, no Supabase or service worker.
import React from 'react';
import ReactDOM from 'react-dom/client';
import AtlasPreview from './features/studyTopics/AtlasPreview';
import './index.css';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><AtlasPreview /></React.StrictMode>);
