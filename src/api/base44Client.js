import { createClient } from '@base44/sdk';
// import { getAccessToken } from '@base44/sdk/utils/auth-utils';

// Create a client with authentication required
export const base44 = createClient({
  appId: "690b43aafd1edc069e6a12f0", 
  requiresAuth: true // Ensure authentication is required for all operations
});
