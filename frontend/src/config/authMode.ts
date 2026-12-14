/**
 * Local development can talk to Foundry with the Azure CLI credential
 * and skip the Entra SPA. Production builds leave this unset.
 */
export const localDevNoAuth = import.meta.env.VITE_LOCAL_DEV_NO_AUTH === 'true';
