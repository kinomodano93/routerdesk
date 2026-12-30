if (window.isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    .catch(error => console.warn('RouterDesk offline screen could not be registered.', error));
}
