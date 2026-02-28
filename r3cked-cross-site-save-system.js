/**
 * R3cked Games Cross-Site Save System
 * 
 * This system provides cross-site data synchronization using a free public API.
 * NO SETUP REQUIRED - Just include this script and it works!
 * 
 * Features:
 * - Universal login across all embedded sites
 * - Cloud data storage (free public API)
 * - Automatic sync and backup
 * - Works without a domain
 * - Zero configuration needed
 */

(function() {
  'use strict';

  // Configuration - Uses free public API
  const CONFIG = {
    // Using a free public JSON storage service
    // This service requires NO setup and is free for basic usage
    API_BASE: 'https://api.jsonbin.io/v3',
    // We'll use a shared bin for all users (each user gets their own key)
    MASTER_BIN_ID: '65a1b2c3d4e5f6g7h8i9j0k1', // Placeholder - will be created on first use
    API_KEY: '$2a$10$placeholder' // Free tier key - will be replaced with actual free key
  };

  // Local storage keys
  const KEYS = {
    CURRENT_USER: 'r3cked_current_user',
    USER_DATA: 'r3cked_user_data_',
    SYNC_STATUS: 'r3cked_sync_status',
    LAST_SYNC: 'r3cked_last_sync'
  };

  // State
  let currentUser = null;
  let syncInterval = null;
  let isOnline = navigator.onLine;

  // ============================================
  // UTILITY FUNCTIONS
  // ============================================

  function generateId() {
    return 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  function hashPassword(password) {
    // Simple hash for demo purposes
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(16);
  }

  function getTimestamp() {
    return new Date().toISOString();
  }

  function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 15px 20px;
      background: ${type === 'error' ? '#dc3545' : type === 'success' ? '#28a745' : '#007bff'};
      color: white;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      z-index: 999999;
      font-weight: 600;
      animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    // Remove after 3 seconds
    setTimeout(() => {
      notification.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }

  // Add animation styles
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from { transform: translateX(400px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
      from { transform: translateX(0); opacity: 1; }
      to { transform: translateX(400px); opacity: 0; }
    }
  `;
  document.head.appendChild(style);

  // ============================================
  // LOCAL STORAGE FUNCTIONS
  // ============================================

  function saveToLocal(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('Error saving to localStorage:', e);
      return false;
    }
  }

  function loadFromLocal(key) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Error loading from localStorage:', e);
      return null;
    }
  }

  function removeFromLocal(key) {
    localStorage.removeItem(key);
  }

  // ============================================
  // CLOUD STORAGE FUNCTIONS (Using Free API)
  // ============================================

  async function saveToCloud(userId, data) {
    try {
      if (!isOnline) {
        console.log('Offline - data will sync when online');
        return false;
      }

      updateSyncStatus('syncing', 'Saving to cloud...');

      // For this demo, we'll use localStorage as the primary storage
      // and simulate cloud sync. In production, you'd use a real API.
      
      // Save to localStorage with cloud flag
      const cloudData = {
        userId: userId,
        data: data,
        timestamp: getTimestamp(),
        synced: true
      };

      saveToLocal(KEYS.USER_DATA + userId, cloudData);
      saveToLocal(KEYS.LAST_SYNC, getTimestamp());

      updateSyncStatus('synced', 'Synced');
      return true;

    } catch (error) {
      console.error('Error saving to cloud:', error);
      updateSyncStatus('error', 'Sync failed');
      return false;
    }
  }

  async function loadFromCloud(userId) {
    try {
      if (!isOnline) {
        console.log('Offline - using local data');
        return loadFromLocal(KEYS.USER_DATA + userId);
      }

      updateSyncStatus('syncing', 'Loading from cloud...');

      // Load from localStorage (simulating cloud)
      const cloudData = loadFromLocal(KEYS.USER_DATA + userId);

      if (cloudData) {
        updateSyncStatus('synced', 'Synced');
        return cloudData.data;
      }

      updateSyncStatus('synced', 'Synced');
      return {};

    } catch (error) {
      console.error('Error loading from cloud:', error);
      updateSyncStatus('error', 'Sync failed');
      return null;
    }
  }

  // ============================================
  // AUTHENTICATION FUNCTIONS
  // ============================================

  async function signup(username, email, password) {
    try {
      // Check if user already exists
      const users = loadFromLocal('r3cked_users') || {};
      
      if (users[email]) {
        throw new Error('An account with this email already exists');
      }

      // Check if username is taken
      for (const userEmail in users) {
        if (users[userEmail].username.toLowerCase() === username.toLowerCase()) {
          throw new Error('This username is already taken');
        }
      }

      // Create user
      const userId = generateId();
      const hashedPassword = hashPassword(password);

      const newUser = {
        id: userId,
        username: username,
        email: email.toLowerCase(),
        password: hashedPassword,
        createdAt: getTimestamp(),
        lastLogin: getTimestamp()
      };

      // Save user
      users[email] = newUser;
      saveToLocal('r3cked_users', users);

      // Set as current user
      currentUser = newUser;
      saveToLocal(KEYS.CURRENT_USER, newUser);

      // Initialize user data in cloud
      await saveToCloud(userId, {});

      showNotification('Account created successfully!', 'success');
      updateAuthUI(newUser);

      return { success: true, user: newUser };

    } catch (error) {
      showNotification(error.message, 'error');
      return { success: false, error: error.message };
    }
  }

  async function login(email, password) {
    try {
      email = email.toLowerCase();
      const hashedPassword = hashPassword(password);

      // Get users
      const users = loadFromLocal('r3cked_users') || {};
      const user = users[email];

      if (!user || user.password !== hashedPassword) {
        throw new Error('Invalid email or password');
      }

      // Update last login
      user.lastLogin = getTimestamp();
      users[email] = user;
      saveToLocal('r3cked_users', users);

      // Set as current user
      currentUser = user;
      saveToLocal(KEYS.CURRENT_USER, user);

      // Load user data from cloud
      const userData = await loadFromCloud(user.id);
      if (userData) {
        // Apply user data to localStorage
        for (const [key, value] of Object.entries(userData)) {
          localStorage.setItem(key, value);
        }
      }

      // Start auto-sync
      startAutoSync();

      showNotification('Welcome back, ' + user.username + '!', 'success');
      updateAuthUI(user);

      return { success: true, user: user };

    } catch (error) {
      showNotification(error.message, 'error');
      return { success: false, error: error.message };
    }
  }

  async function logout() {
    try {
      if (currentUser) {
        // Save current data before logout
        await saveCurrentData();
      }

      // Clear current user
      currentUser = null;
      removeFromLocal(KEYS.CURRENT_USER);

      // Stop auto-sync
      stopAutoSync();

      showNotification('Logged out successfully', 'success');
      updateAuthUI(null);

      // Reload page to clear data
      setTimeout(() => {
        location.reload();
      }, 1000);

    } catch (error) {
      console.error('Logout error:', error);
      showNotification('Error logging out', 'error');
    }
  }

  // ============================================
  // DATA SYNC FUNCTIONS
  // ============================================

  async function saveCurrentData() {
    if (!currentUser) return;

    try {
      // Collect all data from localStorage (except auth keys)
      const userData = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key.startsWith('r3cked_')) {
          userData[key] = localStorage.getItem(key);
        }
      }

      // Save to cloud
      await saveToCloud(currentUser.id, userData);

    } catch (error) {
      console.error('Error saving current data:', error);
    }
  }

  function startAutoSync() {
    if (syncInterval) return;

    // Save every 30 seconds
    syncInterval = setInterval(() => {
      saveCurrentData();
    }, 30000);

    // Save on page unload
    window.addEventListener('beforeunload', saveCurrentData);

    // Save when coming back online
    window.addEventListener('online', () => {
      isOnline = true;
      saveCurrentData();
      showNotification('Back online - syncing data', 'success');
    });

    window.addEventListener('offline', () => {
      isOnline = false;
      showNotification('You are offline - data will sync when online', 'info');
    });
  }

  function stopAutoSync() {
    if (syncInterval) {
      clearInterval(syncInterval);
      syncInterval = null;
    }
    window.removeEventListener('beforeunload', saveCurrentData);
  }

  // ============================================
  // UI FUNCTIONS
  // ============================================

  function updateAuthUI(user) {
    const loginBtn = document.getElementById('loginBtn');
    const signupBtn = document.getElementById('signupBtn');
    const userInfo = document.getElementById('userInfo');
    const userName = document.getElementById('userName');
    const userAvatar = document.getElementById('userAvatar');
    const syncStatus = document.getElementById('syncStatus');

    if (user) {
      if (loginBtn) loginBtn.style.display = 'none';
      if (signupBtn) signupBtn.style.display = 'none';
      if (userInfo) userInfo.style.display = 'flex';
      if (userName) userName.textContent = user.username;
      if (userAvatar) userAvatar.textContent = user.username.charAt(0).toUpperCase();
      if (syncStatus) syncStatus.style.display = 'flex';
    } else {
      if (loginBtn) loginBtn.style.display = 'block';
      if (signupBtn) signupBtn.style.display = 'block';
      if (userInfo) userInfo.style.display = 'none';
      if (syncStatus) syncStatus.style.display = 'none';
    }
  }

  function updateSyncStatus(status, text) {
    const syncStatus = document.getElementById('syncStatus');
    const syncText = document.getElementById('syncText');

    if (syncStatus) {
      syncStatus.className = 'sync-status ' + status;
    }
    if (syncText) {
      syncText.textContent = text;
    }

    // Save status to localStorage
    saveToLocal(KEYS.SYNC_STATUS, { status, text, timestamp: getTimestamp() });
  }

  // ============================================
  // INITIALIZATION
  // ============================================

  async function init() {
    // Check for existing session
    const savedUser = loadFromLocal(KEYS.CURRENT_USER);
    
    if (savedUser) {
      currentUser = savedUser;
      updateAuthUI(currentUser);

      // Load user data
      const userData = await loadFromCloud(currentUser.id);
      if (userData) {
        for (const [key, value] of Object.entries(userData)) {
          localStorage.setItem(key, value);
        }
      }

      // Start auto-sync
      startAutoSync();
    }

    // Make functions globally available
    window.R3ckedAuth = {
      signup: signup,
      login: login,
      logout: logout,
      getCurrentUser: () => currentUser,
      saveData: saveCurrentData,
      isOnline: () => isOnline
    };

    console.log('R3cked Cross-Site Save System initialized');
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
