export const deployment = {
  peerOrigin: 'http://127.0.0.1:8080',
  partnerOrigin: 'http://127.0.0.1:8081',
  partnerPath: '/partner/',
  local: true,
  callerOrigins: ['http://127.0.0.1:8081', 'http://localhost:8081']
};

export function isDeploymentOrigin(location, origin) {
  if (location.origin === origin) return true;
  return deployment.local && location.origin.replace('://localhost:', '://127.0.0.1:') === origin;
}
