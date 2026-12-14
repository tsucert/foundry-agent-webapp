import type { Configuration } from "@azure/msal-browser";
import { LogLevel } from "@azure/msal-browser";
import { localDevNoAuth } from "./authMode";

// Environment variables (must be set during build or deployment, unless local dev skips Entra)
const clientId = import.meta.env.VITE_ENTRA_SPA_CLIENT_ID;

if (!localDevNoAuth && !clientId) {
  throw new Error(
    "VITE_ENTRA_SPA_CLIENT_ID is not set. This must be provided during build time. " +
    "For local dev, ensure azd environment is configured and run preprovision hook. " +
    "To call Foundry with az login and skip the Entra app, set VITE_LOCAL_DEV_NO_AUTH=true."
  );
}

// When OBO is enabled, scopes target the backend API app instead of the SPA
const scopeClientId = import.meta.env.VITE_ENTRA_BACKEND_CLIENT_ID || clientId;

const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID;

if (!localDevNoAuth && !tenantId) {
  throw new Error(
    "VITE_ENTRA_TENANT_ID is not set. This must be provided during build time. " +
    "For local dev, run setup-local-dev.ps1 to configure from azd environment. " +
    "To call Foundry with az login and skip the Entra app, set VITE_LOCAL_DEV_NO_AUTH=true."
  );
}

export const msalConfig: Configuration = {
  auth: {
    clientId: clientId || "local-dev",
    authority: `https://login.microsoftonline.com/${tenantId || "common"}`,
    redirectUri: window.location.origin, // Will be https://<container-app-url> in production
    postLogoutRedirectUri: window.location.origin,
    navigateToLoginRequestUrl: false, // Avoid redirect loops
  },
  cache: {
    cacheLocation: "localStorage", // Use localStorage for token caching
    storeAuthStateInCookie: false, // Set to true if IE11 support needed
  },
  system: {
    loggerOptions: {
      logLevel: import.meta.env.DEV ? LogLevel.Info : LogLevel.Warning,
      loggerCallback: (level, message, containsPii) => {
        if (containsPii) return;
        switch (level) {
          case LogLevel.Error:
            console.error(message);
            break;
          case LogLevel.Warning:
            console.warn(message);
            break;
          case LogLevel.Info:
            console.info(message);
            break;
          case LogLevel.Verbose:
            console.debug(message);
            break;
        }
      },
    },
  },
};

// API permission scope (will match app registration in Step 08)
export const loginRequest = {
  scopes: localDevNoAuth || !scopeClientId ? [] : [`api://${scopeClientId}/Chat.ReadWrite`],
};

export const tokenRequest = {
  scopes: localDevNoAuth || !scopeClientId ? [] : [`api://${scopeClientId}/Chat.ReadWrite`],
  forceRefresh: false, // Use cached token if valid
};
