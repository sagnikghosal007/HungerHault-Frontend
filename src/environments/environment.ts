export const environment = {
  production: false,
  // MUST be empty string so Angular dev-server proxy handles all /api, /menu,
  // /restaurants calls internally — browser never makes cross-origin requests.
  // proxy.conf.json forwards them to http://localhost:9090 server-side (no CORS).
  apiUrl: ''
};
