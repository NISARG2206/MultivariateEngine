// ========================================
// Authentication State Handler
// Bio-Surveillance Engine Dashboard
// ========================================

document.addEventListener('DOMContentLoaded', function () {
  checkAuthState();
  setupLogoutHandler();
});

/**
 * Check if user is authenticated and update UI accordingly
 */
function checkAuthState() {
  if (!localStorage.getItem('auth_token') && sessionStorage.getItem('auth_token')) {
    localStorage.setItem('auth_token', sessionStorage.getItem('auth_token'));
    localStorage.setItem('user_role', sessionStorage.getItem('user_role') || '');
    localStorage.setItem('user_name', sessionStorage.getItem('user_name') || '');
    localStorage.setItem('auth_persistence', 'session-bridge');
  }

  const authToken = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
  const userName = localStorage.getItem('user_name') || sessionStorage.getItem('user_name');

  const userInfo = document.getElementById('userInfo');
  const authButtons = document.getElementById('authButtons');

  if (authToken && userName) {
    // User is authenticated - show user info (if these elements exist on the page)
    showUserInfo(userName);
    if (userInfo) userInfo.style.display = 'flex';
    if (authButtons) authButtons.style.display = 'none';
  } else {
    // User is not authenticated - show login/signup buttons
    if (userInfo) userInfo.style.display = 'none';
    if (authButtons) authButtons.style.display = 'flex';
  }
}

/**
 * Display user information in the header
 */
function showUserInfo(name) {
  const userNameElement = document.getElementById('userName');
  const userEmailElement = document.getElementById('userEmail');

  if (userEmailElement) userEmailElement.textContent = '';

  if (userNameElement) {
    userNameElement.textContent = name;
  }
}

/**
 * Setup logout button handler
 */
function setupLogoutHandler() {
  const logoutBtn = document.getElementById('logoutBtn');

  if (logoutBtn) {
    logoutBtn.addEventListener('click', function () {
      logout();
    });
  }
}

/**
 * Logout user and redirect to login page
 */
function logout() {
  // Clear all authentication data
  localStorage.removeItem('auth_token');
  localStorage.removeItem('user_role');
  localStorage.removeItem('user_name');
  localStorage.removeItem('auth_persistence');
  sessionStorage.removeItem('auth_token');
  sessionStorage.removeItem('user_role');
  sessionStorage.removeItem('user_name');

  // Also clear legacy keys (older builds)
  localStorage.removeItem('authToken');
  localStorage.removeItem('userEmail');
  localStorage.removeItem('userName');
  sessionStorage.removeItem('authToken');
  sessionStorage.removeItem('userEmail');
  sessionStorage.removeItem('userName');

  // Redirect to login page
  window.location.href = 'login.html';
}

/**
 * Check if user is authenticated (for use in other scripts)
 */
function isAuthenticated() {
  const authToken = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
  return !!authToken;
}

/**
 * Get current user email (for use in other scripts)
 */
function getCurrentUserEmail() {
  return '';
}
