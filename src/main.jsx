import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

import { GoogleOAuthProvider } from '@react-oauth/google';
import { DatabaseProvider } from './contexts/DatabaseContext.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <GoogleOAuthProvider clientId="429751904718-71lmiji9m3iveijp7aulbf12kcf3suve.apps.googleusercontent.com">
            <DatabaseProvider>
                <App />
            </DatabaseProvider>
        </GoogleOAuthProvider>
    </React.StrictMode>,
)
