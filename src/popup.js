// =============================================================
// PaySecure v10 - popup.js
// Lógica del panel de la extensión
// =============================================================

document.addEventListener('DOMContentLoaded', async () => {
  const enableToggle = document.getElementById('enable-extension');
  const autoCleanToggle = document.getElementById('auto-clean');
  const statusText = document.getElementById('status-text');
  
  // Estado actual
  let state = {
    enabled: true,
    autoCookieCleaning: true
  };
  
  // Cargar estado
  const response = await chrome.runtime.sendMessage({ action: 'getStatus' });
  state = response;
  
  // Actualizar UI
  enableToggle.checked = state.enabled;
  autoCleanToggle.checked = state.autoCookieCleaning;
  statusText.textContent = state.enabled ? 'Activado' : 'Desactivado';
  
  // Eventos
  enableToggle.addEventListener('change', async () => {
    state.enabled = enableToggle.checked;
    statusText.textContent = state.enabled ? 'Activado' : 'Desactivado';
    
    await chrome.runtime.sendMessage({ 
      action: 'setStatus', 
      status: state 
    });
  });
  
  autoCleanToggle.addEventListener('change', async () => {
    state.autoCookieCleaning = autoCleanToggle.checked;
    await chrome.runtime.sendMessage({ 
      action: 'setStatus', 
      status: state 
    });
  });
  
  // Obtener versión
  const configResponse = await chrome.runtime.sendMessage({ action: 'getConfig' });
  document.getElementById('version').textContent = configResponse.version;
});