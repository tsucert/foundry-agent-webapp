import React from "react";
import ReactDOM from "react-dom/client";
import { PublicClientApplication, EventType, type AuthenticationResult } from "@azure/msal-browser";
import { MsalProvider } from "@azure/msal-react";
import App from "./App";
import { msalConfig } from "./config/authConfig";
import { localDevNoAuth } from "./config/authMode";
import "./index.css";
import { AppProvider } from './contexts/AppContext';
import { ThemeProvider } from './components/ThemeProvider';
import { initTelemetry } from './services/telemetry';
import { captureConversationIdFromLocation } from './utils/conversationLink';

// Keep ?conversation= across the Entra redirect. MSAL returns to the origin and drops the query.
captureConversationIdFromLocation(window.location.search, sessionStorage);

initTelemetry();

const rootElement = document.getElementById("root");

if (!rootElement) {
  console.error('Failed to find the root element');
} else if (localDevNoAuth) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <AppProvider>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </AppProvider>
    </React.StrictMode>
  );
} else {
  startWithEntra(rootElement);
}

function startWithEntra(root: HTMLElement) {
// Initialize MSAL instance
const msalInstance = new PublicClientApplication(msalConfig);

// Handle redirect promise (required for PKCE flow)
msalInstance.initialize().then(() => {
  // Account selection logic (optional, handles multiple accounts)
  const accounts = msalInstance.getAllAccounts();
  if (accounts.length > 0) {
    msalInstance.setActiveAccount(accounts[0]);
  }

  msalInstance.addEventCallback((event) => {
    if (event.eventType === EventType.LOGIN_SUCCESS && event.payload) {
      const payload = event.payload as AuthenticationResult;
      const account = payload.account;
      msalInstance.setActiveAccount(account);
    }
  });

  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <MsalProvider instance={msalInstance}>
        <AppProvider>
          <ThemeProvider>
            <App />
          </ThemeProvider>
        </AppProvider>
      </MsalProvider>
    </React.StrictMode>
  );
});
}
