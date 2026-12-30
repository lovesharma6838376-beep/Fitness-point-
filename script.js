/* ==========================================================================
   FITNESS POINT — MATHURA
   Interactive Features & Multi-Layer Notification System
   ========================================================================== */

/**
 * OWNER CONFIGURATION
 * Update these values before publishing the website publicly.
 * - gymEmail: Email where membership enquiries are sent (e.g. "fitnesspoint@gmail.com")
 * - whatsappNumber: Country code + number, digits only (e.g. "919876543210")
 * - formEndpoint: Optional HTTPS form endpoint (e.g. "https://formsubmit.co/ajax/your@email.com")
 *   so enquiries arrive silently in your email inbox with zero email-app popup.
 */
const SITE_CONFIG = {
  gymName: 'Fitness Point',
  location: 'Masani Bypass Link Road, Mathura',
  owner: 'Suhan Qurshi',
  gymEmail: 'lovesharma895451@gmail.com',
  whatsappNumber: '',
  formEndpoint: 'https://formsubmit.co/ajax/lovesharma895451@gmail.com'
};

const STORAGE_KEYS = {
  notifications: 'fp_notifications_v1',
  settings: 'fp_notif_settings_v1',
  announcementDismissed: 'fp_announcement_dismissed_v1',
  lastReminderDate: 'fp_last_reminder_date_v1',
  welcomed: 'fp_welcomed_v1'
};

const DEFAULT_SETTINGS = {
  soundEnabled: true,
  reminderEnabled: false,
  reminderTime: '07:00',
  reminderMessage: 'Time to train at Fitness Point, Mathura!'
};

const ICON_MAP = {
  success: '✓',
  info: 'i',
  reminder: '⏰',
  error: '!'
};

const DEFAULT_NOTIFICATIONS = [
  {
    id: 'welcome-1',
    type: 'info',
    title: 'Welcome to Fitness Point',
    message: 'Train with purpose at Masani Bypass Link Road, Mathura. Enable browser alerts for workout reminders.',
    timestamp: Date.now() - 1000 * 60 * 5,
    read: false
  },
  {
    id: 'tip-2',
    type: 'reminder',
    title: 'Set Your Daily Workout Alert',
    message: 'Pick a reminder time in the bell panel or BMI & Alerts section to stay consistent.',
    timestamp: Date.now() - 1000 * 60 * 35,
    read: false
  },
  {
    id: 'membership-3',
    type: 'success',
    title: 'Enquiry Confirmations Active',
    message: 'Select any membership plan or submit the enquiry form to receive instant notifications.',
    timestamp: Date.now() - 1000 * 60 * 120,
    read: false
  }
];

/* ==========================================================================
   Safe Storage Helpers
   ========================================================================== */
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

/* ==========================================================================
   Notification State
   ========================================================================== */
let notifications = loadJSON(STORAGE_KEYS.notifications, null);
if (!Array.isArray(notifications)) {
  notifications = DEFAULT_NOTIFICATIONS.slice();
  saveJSON(STORAGE_KEYS.notifications, notifications);
}

let settings = { ...DEFAULT_SETTINGS, ...loadJSON(STORAGE_KEYS.settings, {}) };
let audioCtx = null;
let swRegistration = null;
let deferredInstallPrompt = null;

/* ==========================================================================
   DOM References
   ========================================================================== */
const siteHeader = document.getElementById('siteHeader');
const announcementBar = document.getElementById('announcementBar');
const announcementEnableBtn = document.getElementById('announcementEnableBtn');
const announcementCloseBtn = document.getElementById('announcementCloseBtn');

const menuToggle = document.getElementById('menuToggle');
const primaryNav = document.getElementById('primaryNav');
const navLinks = Array.from(document.querySelectorAll('.nav-link'));

const notifWrapper = document.getElementById('notifWrapper');
const notifBellBtn = document.getElementById('notifBellBtn');
const notifBadge = document.getElementById('notifBadge');
const notifPanel = document.getElementById('notifPanel');
const notifList = document.getElementById('notifList');
const closeNotifPanelBtn = document.getElementById('closeNotifPanelBtn');
const markAllReadBtn = document.getElementById('markAllReadBtn');
const clearAllNotifBtn = document.getElementById('clearAllNotifBtn');
const toggleBrowserNotifBtn = document.getElementById('toggleBrowserNotifBtn');
const browserNotifDot = document.getElementById('browserNotifDot');
const browserNotifBtnText = document.getElementById('browserNotifBtnText');
const notifPermissionLabel = document.getElementById('notifPermissionLabel');
const testNotifBtn = document.getElementById('testNotifBtn');
const toggleSoundBtn = document.getElementById('toggleSoundBtn');
const quickReminderTime = document.getElementById('quickReminderTime');
const saveQuickReminderBtn = document.getElementById('saveQuickReminderBtn');
const notifManageLink = document.getElementById('notifManageLink');

const heroNotifBtn = document.getElementById('heroNotifBtn');
const toastContainer = document.getElementById('toastContainer');
const floatingTopBtn = document.getElementById('floatingTopBtn');

// Tools card controls
const cardStatusDot = document.getElementById('cardStatusDot');
const cardStatusTitle = document.getElementById('cardStatusTitle');
const cardStatusDesc = document.getElementById('cardStatusDesc');
const reminderTimeInput = document.getElementById('reminderTimeInput');
const reminderMessageInput = document.getElementById('reminderMessageInput');
const reminderEnabledToggle = document.getElementById('reminderEnabledToggle');
const soundEnabledToggle = document.getElementById('soundEnabledToggle');
const cardEnableAlertsBtn = document.getElementById('cardEnableAlertsBtn');
const cardTestAlertBtn = document.getElementById('cardTestAlertBtn');

// BMI & Form
const bmiForm = document.getElementById('bmiForm');
const unitCmBtn = document.getElementById('unitCmBtn');
const unitFtBtn = document.getElementById('unitFtBtn');
const heightCmRow = document.getElementById('heightCmRow');
const heightFtRow = document.getElementById('heightFtRow');
const bmiHeightInput = document.getElementById('bmiHeight');
const bmiFeetInput = document.getElementById('bmiFeet');
const bmiInchesInput = document.getElementById('bmiInches');
const bmiWeightInput = document.getElementById('bmiWeight');
const bmiError = document.getElementById('bmiError');
const bmiResultBox = document.getElementById('bmiResult');
let bmiUnit = 'cm';

const enquiryForm = document.getElementById('enquiryForm');
const whatsappEnquiryBtn = document.getElementById('whatsappEnquiryBtn');
const formNote = document.getElementById('formNote');
const formStatusBanner = document.getElementById('formStatusBanner');
const formStatusTitle = document.getElementById('formStatusTitle');
const formStatusMessage = document.getElementById('formStatusMessage');
const formStatusActions = document.getElementById('formStatusActions');

/* ==========================================================================
   Subtle Notification Chime (Web Audio API)
   ========================================================================== */
function playChime() {
  if (!settings.soundEnabled) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  } catch {
    // Autoplay blocked or audio unavailable — safe to ignore
  }
}

/* ==========================================================================
   Browser Notification API Helpers
   ========================================================================== */
function getBrowserPermission() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

function showBrowserNotification(title, message) {
  if (getBrowserPermission() !== 'granted') return false;
  const options = {
    body: message,
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: 'fitness-point-alert'
  };

  // Prefer Service Worker notification API (required for reliable mobile Android Chrome alerts)
  if (swRegistration && typeof swRegistration.showNotification === 'function') {
    swRegistration.showNotification(title, options).catch(() => {});
    return true;
  }

  try {
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}

function updatePermissionUI() {
  const perm = getBrowserPermission();

  if (perm === 'granted') {
    notifPermissionLabel.textContent = 'Browser alerts: Enabled';
    browserNotifDot.classList.add('on');
    browserNotifBtnText.textContent = 'Browser Alerts On';
    toggleBrowserNotifBtn.classList.add('granted');

    cardStatusDot.className = 'status-indicator granted';
    cardStatusTitle.textContent = 'Browser notifications are enabled';
    cardStatusDesc.textContent = 'You will receive popup alerts for test messages, enquiries, and daily reminders.';
    cardEnableAlertsBtn.textContent = 'Browser Alerts Enabled';
    if (announcementEnableBtn) announcementEnableBtn.textContent = 'Alerts On ✓';
  } else if (perm === 'denied') {
    notifPermissionLabel.textContent = 'Browser alerts: Blocked in browser';
    browserNotifDot.classList.remove('on');
    browserNotifBtnText.textContent = 'Alerts Blocked';
    toggleBrowserNotifBtn.classList.remove('granted');

    cardStatusDot.className = 'status-indicator denied';
    cardStatusTitle.textContent = 'Browser alerts are blocked';
    cardStatusDesc.textContent = 'Allow notifications in your browser site settings. In-app notifications still work!';
    cardEnableAlertsBtn.textContent = 'How to Unblock';
    if (announcementEnableBtn) announcementEnableBtn.textContent = 'Alert Info';
  } else if (perm === 'unsupported') {
    notifPermissionLabel.textContent = 'Browser alerts: Using in-app mode';
    browserNotifDot.classList.remove('on');
    browserNotifBtnText.textContent = 'In-App Alerts Only';
    toggleBrowserNotifBtn.classList.remove('granted');

    cardStatusDot.className = 'status-indicator';
    cardStatusTitle.textContent = 'In-app notification mode active';
    cardStatusDesc.textContent = 'This browser view does not support OS popup alerts, so all alerts show inside the website.';
    cardEnableAlertsBtn.textContent = 'Use In-App Alerts';
  } else {
    notifPermissionLabel.textContent = 'Browser alerts: Click to enable';
    browserNotifDot.classList.remove('on');
    browserNotifBtnText.textContent = 'Enable Browser Alerts';
    toggleBrowserNotifBtn.classList.remove('granted');

    cardStatusDot.className = 'status-indicator';
    cardStatusTitle.textContent = 'Ready to enable popup alerts';
    cardStatusDesc.textContent = 'Allow browser notifications to get real popup alerts alongside in-app toast messages.';
    cardEnableAlertsBtn.textContent = 'Enable Browser Alerts';
  }

  toggleSoundBtn.classList.toggle('muted', !settings.soundEnabled);
  soundEnabledToggle.checked = settings.soundEnabled;
  reminderEnabledToggle.checked = settings.reminderEnabled;
  reminderTimeInput.value = settings.reminderTime;
  quickReminderTime.value = settings.reminderTime;
  reminderMessageInput.value = settings.reminderMessage;
}

async function requestBrowserAlerts() {
  const perm = getBrowserPermission();

  if (perm === 'unsupported') {
    notify({
      type: 'info',
      title: 'In-App Alerts Active',
      message: 'OS popup alerts are not supported here, so you will receive stylish in-app toast notifications instead.',
      save: true,
      desktop: false
    });
    return;
  }

  if (perm === 'denied') {
    notify({
      type: 'error',
      title: 'Browser Permission Blocked',
      message: 'Open your browser lock/settings icon next to the address bar and set Notifications to Allow.',
      save: true,
      desktop: false
    });
    return;
  }

  if (perm === 'granted') {
    notify({
      type: 'success',
      title: 'Alerts Already Enabled',
      message: 'Fitness Point browser notifications are active and ready.',
      save: false,
      desktop: true
    });
    return;
  }

  try {
    const result = await Notification.requestPermission();
    updatePermissionUI();
    if (result === 'granted') {
      notify({
        type: 'success',
        title: 'Notifications Enabled!',
        message: 'You will now receive Fitness Point popup alerts and workout reminders.',
        save: true,
        desktop: true
      });
    } else if (result === 'denied') {
      notify({
        type: 'info',
        title: 'In-App Alerts Still Active',
        message: 'No problem — you will still see all updates inside the website notification bell.',
        save: true,
        desktop: false
      });
    }
  } catch {
    notify({
      type: 'info',
      title: 'Using In-App Notifications',
      message: 'Browser popup alerts require HTTPS or localhost. In-app alerts are working normally.',
      save: true,
      desktop: false
    });
  }
}

/* ==========================================================================
   Toast & Notification Center Engine
   ========================================================================== */
function formatRelativeTime(ts) {
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function ringBell() {
  notifBellBtn.classList.remove('ring');
  void notifBellBtn.offsetWidth;
  notifBellBtn.classList.add('ring');
}

function showToast({ type = 'info', title, message, duration = 4800 }) {
  // Keep at most 4 visible toasts
  while (toastContainer.children.length >= 4) {
    toastContainer.firstElementChild.remove();
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.setAttribute('role', 'status');

  const icon = document.createElement('div');
  icon.className = 'toast-icon';
  icon.textContent = ICON_MAP[type] || 'i';

  const body = document.createElement('div');
  body.className = 'toast-body';
  const strong = document.createElement('strong');
  strong.textContent = title;
  const desc = document.createElement('p');
  desc.textContent = message;
  body.append(strong, desc);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '×';

  const progress = document.createElement('div');
  progress.className = 'toast-progress';
  progress.style.animationDuration = `${duration}ms`;

  toast.append(icon, body, closeBtn, progress);
  toastContainer.appendChild(toast);

  let timer = setTimeout(dismiss, duration);

  function dismiss() {
    clearTimeout(timer);
    if (toast.classList.contains('leaving')) return;
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 240);
  }

  closeBtn.addEventListener('click', dismiss);
  toast.addEventListener('mouseenter', () => {
    clearTimeout(timer);
    progress.style.animationPlayState = 'paused';
  });
  toast.addEventListener('mouseleave', () => {
    progress.style.animationPlayState = 'running';
    timer = setTimeout(dismiss, 2200);
  });
}

function renderNotifications() {
  const unreadCount = notifications.filter(n => !n.read).length;
  notifBadge.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
  notifBadge.classList.toggle('empty', unreadCount === 0);
  notifBellBtn.setAttribute(
    'aria-label',
    unreadCount > 0 ? `Open notifications (${unreadCount} unread)` : 'Open notifications'
  );

  notifList.replaceChildren();

  if (notifications.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'notif-empty';
    empty.textContent = 'No notifications yet. Test an alert or calculate your BMI!';
    notifList.appendChild(empty);
    return;
  }

  notifications.forEach(item => {
    const li = document.createElement('li');
    li.className = `notif-item${item.read ? '' : ' unread'}`;

    const icon = document.createElement('div');
    icon.className = `notif-item-icon ${item.type}`;
    icon.textContent = ICON_MAP[item.type] || 'i';

    const body = document.createElement('div');
    body.className = 'notif-item-body';

    const head = document.createElement('div');
    head.className = 'notif-item-title';

    const titleEl = document.createElement('strong');
    titleEl.textContent = item.title;
    const timeEl = document.createElement('time');
    timeEl.textContent = formatRelativeTime(item.timestamp);

    head.append(titleEl, timeEl);

    const msgEl = document.createElement('p');
    msgEl.textContent = item.message;

    body.append(head, msgEl);
    li.append(icon, body);

    li.addEventListener('click', () => {
      if (!item.read) {
        item.read = true;
        saveJSON(STORAGE_KEYS.notifications, notifications);
        renderNotifications();
      }
    });

    notifList.appendChild(li);
  });
}

function notify({ type = 'info', title, message, save = true, desktop = true, sound = true, duration = 4800 }) {
  showToast({ type, title, message, duration });

  if (sound) playChime();
  ringBell();

  if (save) {
    notifications.unshift({
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      title,
      message,
      timestamp: Date.now(),
      read: false
    });
    notifications = notifications.slice(0, 25);
    saveJSON(STORAGE_KEYS.notifications, notifications);
    renderNotifications();
  }

  if (desktop) {
    showBrowserNotification(title, message);
  }
}

/* ==========================================================================
   Daily Workout Reminder Scheduler
   ========================================================================== */
function saveSettings() {
  saveJSON(STORAGE_KEYS.settings, settings);
  updatePermissionUI();
}

function checkDailyReminder() {
  if (!settings.reminderEnabled || !settings.reminderTime) return;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const currentTime = `${hh}:${mm}`;
  const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${settings.reminderTime}`;

  if (currentTime === settings.reminderTime && loadJSON(STORAGE_KEYS.lastReminderDate, '') !== todayKey) {
    saveJSON(STORAGE_KEYS.lastReminderDate, todayKey);
    notify({
      type: 'reminder',
      title: 'Workout Reminder — Fitness Point',
      message: settings.reminderMessage || DEFAULT_SETTINGS.reminderMessage,
      save: true,
      desktop: true,
      duration: 8000
    });
  }
}

setInterval(checkDailyReminder, 20000);

/* ==========================================================================
   Notification UI Wiring
   ========================================================================== */
function setNotifPanelOpen(open) {
  notifPanel.hidden = !open;
  notifBellBtn.setAttribute('aria-expanded', String(open));
  if (open) renderNotifications();
}

notifBellBtn.addEventListener('click', event => {
  event.stopPropagation();
  setNotifPanelOpen(notifPanel.hidden);
});

closeNotifPanelBtn.addEventListener('click', () => setNotifPanelOpen(false));
notifManageLink.addEventListener('click', () => setNotifPanelOpen(false));

document.addEventListener('click', event => {
  if (!notifPanel.hidden && !notifWrapper.contains(event.target)) {
    setNotifPanelOpen(false);
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    setNotifPanelOpen(false);
    closeMobileNav();
  }
});

markAllReadBtn.addEventListener('click', () => {
  notifications = notifications.map(n => ({ ...n, read: true }));
  saveJSON(STORAGE_KEYS.notifications, notifications);
  renderNotifications();
  showToast({ type: 'success', title: 'All caught up', message: 'Every notification has been marked as read.', duration: 2800 });
});

clearAllNotifBtn.addEventListener('click', () => {
  notifications = [];
  saveJSON(STORAGE_KEYS.notifications, notifications);
  renderNotifications();
  showToast({ type: 'info', title: 'History cleared', message: 'Your notification list is now empty.', duration: 2800 });
});

toggleBrowserNotifBtn.addEventListener('click', requestBrowserAlerts);
cardEnableAlertsBtn.addEventListener('click', requestBrowserAlerts);
heroNotifBtn.addEventListener('click', requestBrowserAlerts);

function sendTestAlert() {
  notify({
    type: 'success',
    title: 'Fitness Point Test Alert',
    message: 'Notifications are working! Show up, stay consistent, and keep moving forward.',
    save: true,
    desktop: true
  });
}

testNotifBtn.addEventListener('click', sendTestAlert);
cardTestAlertBtn.addEventListener('click', sendTestAlert);

toggleSoundBtn.addEventListener('click', () => {
  settings.soundEnabled = !settings.soundEnabled;
  saveSettings();
  showToast({
    type: 'info',
    title: settings.soundEnabled ? 'Sound Enabled' : 'Sound Muted',
    message: settings.soundEnabled ? 'A subtle chime will play with new alerts.' : 'Notifications will arrive silently.',
    duration: 2800
  });
});

soundEnabledToggle.addEventListener('change', () => {
  settings.soundEnabled = soundEnabledToggle.checked;
  saveSettings();
});

reminderEnabledToggle.addEventListener('change', () => {
  settings.reminderEnabled = reminderEnabledToggle.checked;
  settings.reminderTime = reminderTimeInput.value || '07:00';
  settings.reminderMessage = reminderMessageInput.value.trim() || DEFAULT_SETTINGS.reminderMessage;
  saveSettings();
  notify({
    type: settings.reminderEnabled ? 'reminder' : 'info',
    title: settings.reminderEnabled ? `Daily Reminder Set (${settings.reminderTime})` : 'Daily Reminder Paused',
    message: settings.reminderEnabled
      ? `We will remind you at ${settings.reminderTime}: "${settings.reminderMessage}"`
      : 'You can turn your daily workout reminder back on anytime.',
    save: true,
    desktop: false
  });
});

reminderTimeInput.addEventListener('change', () => {
  settings.reminderTime = reminderTimeInput.value || '07:00';
  saveSettings();
});

reminderMessageInput.addEventListener('change', () => {
  settings.reminderMessage = reminderMessageInput.value.trim() || DEFAULT_SETTINGS.reminderMessage;
  saveSettings();
});

saveQuickReminderBtn.addEventListener('click', () => {
  settings.reminderTime = quickReminderTime.value || '07:00';
  settings.reminderEnabled = true;
  saveSettings();
  notify({
    type: 'reminder',
    title: `Workout Reminder Set: ${settings.reminderTime}`,
    message: 'Daily alert enabled while this page stays open. Enable browser alerts for popup notices.',
    save: true,
    desktop: false
  });
});

/* Announcement Bar */
if (loadJSON(STORAGE_KEYS.announcementDismissed, false)) {
  announcementBar.classList.add('hidden');
}

announcementEnableBtn.addEventListener('click', requestBrowserAlerts);
announcementCloseBtn.addEventListener('click', () => {
  announcementBar.classList.add('hidden');
  saveJSON(STORAGE_KEYS.announcementDismissed, true);
});

/* ==========================================================================
   Navigation, Header Scroll & Back to Top
   ========================================================================== */
function closeMobileNav() {
  primaryNav.classList.remove('open');
  menuToggle.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
}

menuToggle.addEventListener('click', () => {
  const isOpen = primaryNav.classList.toggle('open');
  menuToggle.classList.toggle('open', isOpen);
  menuToggle.setAttribute('aria-expanded', String(isOpen));
});

primaryNav.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', closeMobileNav);
});

function handleScroll() {
  const y = window.scrollY;
  siteHeader.classList.toggle('scrolled', y > 24);
  floatingTopBtn.classList.toggle('visible', y > 480);
}

window.addEventListener('scroll', handleScroll, { passive: true });
floatingTopBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// Scroll reveal animation (with safe fallback so sections never stay hidden)
if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('js-anim');
  const revealObserver = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05, rootMargin: '0px 0px -20px 0px' }
  );

  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

  // Safety fallback: reveal all sections after 1.6s even if observer didn't trigger
  setTimeout(() => {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
  }, 1600);
} else {
  document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
}

// Active nav tracking
if ('IntersectionObserver' in window) {
  const sectionObserver = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const id = entry.target.getAttribute('id');
        navLinks.forEach(link => {
          link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
        });
      });
    },
    { rootMargin: '-40% 0px -50% 0px' }
  );

  document.querySelectorAll('main section[id]').forEach(sec => sectionObserver.observe(sec));
}

/* ==========================================================================
   Membership Plan Selection
   ========================================================================== */
document.querySelectorAll('[data-plan]').forEach(button => {
  button.addEventListener('click', () => {
    const planLabel = button.dataset.plan;
    const select = document.getElementById('membership');
    const option = Array.from(select.options).find(
      opt => opt.value.toLowerCase() === planLabel.toLowerCase()
    );
    if (option) select.value = option.value;

    notify({
      type: 'info',
      title: `${planLabel.replace(' membership', '')} Plan Selected`,
      message: 'Your enquiry form has been pre-filled. Enter your name and phone number to confirm current fees.',
      save: true,
      desktop: false,
      duration: 4200
    });
  });
});

/* ==========================================================================
   Interactive BMI Calculator (Supports CM and Feet/Inches)
   ========================================================================== */
function setBmiUnit(unit) {
  bmiUnit = unit;
  unitCmBtn.classList.toggle('active', unit === 'cm');
  unitFtBtn.classList.toggle('active', unit === 'ft');

  const weightField = bmiWeightInput.closest('.field');
  if (unit === 'cm') {
    heightFtRow.classList.add('hidden');
    heightCmRow.classList.remove('hidden');
    heightCmRow.appendChild(weightField);
  } else {
    heightCmRow.classList.add('hidden');
    heightFtRow.classList.remove('hidden');
    // Put weight input in its own full-width row below feet/inches
    bmiForm.insertBefore(weightField, bmiError);
  }
  bmiError.textContent = '';
}

unitCmBtn.addEventListener('click', () => setBmiUnit('cm'));
unitFtBtn.addEventListener('click', () => setBmiUnit('ft'));

[bmiHeightInput, bmiFeetInput, bmiInchesInput, bmiWeightInput].forEach(el => {
  el.addEventListener('input', () => {
    bmiError.textContent = '';
  });
});

bmiForm.addEventListener('submit', event => {
  event.preventDefault();
  bmiError.textContent = '';

  const weightKg = parseFloat(bmiWeightInput.value);
  let heightCm = 0;

  if (bmiUnit === 'cm') {
    const rawH = parseFloat(bmiHeightInput.value);
    if (!Number.isFinite(rawH) || rawH <= 0) {
      bmiError.textContent = 'Please enter your height in cm (example: 172).';
      bmiHeightInput.focus();
      notify({
        type: 'error',
        title: 'Enter Height in CM',
        message: 'Example: 172 cm. Or switch to "Feet & Inches" above.',
        save: false,
        desktop: false
      });
      return;
    }
    // Helpful catch if user accidentally entered feet like 5.8 in cm box
    if (rawH >= 3 && rawH < 9) {
      bmiError.textContent = 'Looks like feet! Switch to "Feet & Inches" tab above or enter cm (example: 172).';
      notify({
        type: 'info',
        title: 'Height Looks Like Feet',
        message: 'Tap "Feet & Inches" above to enter height like 5 ft 8 in.',
        save: false,
        desktop: false
      });
      return;
    }
    heightCm = rawH;
  } else {
    const feet = parseFloat(bmiFeetInput.value);
    const inches = parseFloat(bmiInchesInput.value || '0');
    if (!Number.isFinite(feet) || feet < 3 || feet > 8 || !Number.isFinite(inches) || inches < 0 || inches >= 12) {
      bmiError.textContent = 'Please enter valid height (feet: 3–8, inches: 0–11).';
      bmiFeetInput.focus();
      notify({
        type: 'error',
        title: 'Check Feet & Inches',
        message: 'Enter feet between 3–8 and inches between 0–11 (example: 5 ft 8 in).',
        save: false,
        desktop: false
      });
      return;
    }
    heightCm = (feet * 12 + inches) * 2.54;
  }

  if (heightCm < 90 || heightCm > 250) {
    bmiError.textContent = 'Height must be between 90 cm and 250 cm.';
    notify({
      type: 'error',
      title: 'Check Height Value',
      message: 'Please enter a valid height between 90–250 cm.',
      save: false,
      desktop: false
    });
    return;
  }

  if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 250) {
    bmiError.textContent = 'Please enter a valid weight in kg (between 20 and 250).';
    bmiWeightInput.focus();
    notify({
      type: 'error',
      title: 'Check Weight Value',
      message: 'Please enter weight between 20 kg and 250 kg (example: 68).',
      save: false,
      desktop: false
    });
    return;
  }

  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  const bmiFixed = bmi.toFixed(1);

  let category = 'Normal Weight';
  let badgeClass = 'normal';
  let advice = 'Great baseline! Pair progressive strength training with steady cardio to maintain and build fitness.';

  if (bmi < 18.5) {
    category = 'Underweight';
    badgeClass = 'under';
    advice = 'Focus on gradual strength training, balanced calories, and consistent recovery. Ask a professional for a tailored plan.';
  } else if (bmi >= 25 && bmi < 30) {
    category = 'Overweight';
    badgeClass = 'over';
    advice = 'Steady strength sessions, daily walking/cardio, and sustainable nutrition habits work well together.';
  } else if (bmi >= 30) {
    category = 'Obese Range';
    badgeClass = 'obese';
    advice = 'Start with joint-friendly movement, consistency, and guidance from a healthcare professional or certified coach.';
  }

  document.getElementById('bmiValue').textContent = bmiFixed;
  const badge = document.getElementById('bmiCategory');
  badge.textContent = category;
  badge.className = `bmi-badge ${badgeClass}`;
  document.getElementById('bmiAdvice').textContent = advice;

  // Map BMI 10..40 to 0%..100%
  const clamped = Math.min(40, Math.max(10, bmi));
  const pct = ((clamped - 10) / 30) * 100;
  document.getElementById('bmiPointer').style.left = `${pct}%`;

  // Highlight result card visibly
  bmiResultBox.classList.remove('updated');
  void bmiResultBox.offsetWidth;
  bmiResultBox.classList.add('updated');
  setTimeout(() => bmiResultBox.classList.remove('updated'), 2400);

  notify({
    type: 'success',
    title: `BMI Result: ${bmiFixed} (${category})`,
    message: `Height ${Math.round(heightCm)} cm, Weight ${weightKg} kg — saved in your notification bell.`,
    save: true,
    desktop: true
  });
});

/* ==========================================================================
   Enquiry Form Validation, Email/FormSubmit & WhatsApp Dispatch
   ========================================================================== */
function validateEnquiry() {
  const nameInput = document.getElementById('fullName');
  const phoneInput = document.getElementById('phone');
  const nameError = document.getElementById('fullNameError');
  const phoneError = document.getElementById('phoneError');

  let valid = true;
  const name = nameInput.value.trim();
  const phoneDigits = phoneInput.value.replace(/\D/g, '');

  if (name.length < 2) {
    nameInput.classList.add('invalid');
    nameError.textContent = 'Please enter your name.';
    valid = false;
  } else {
    nameInput.classList.remove('invalid');
    nameError.textContent = '';
  }

  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    phoneInput.classList.add('invalid');
    phoneError.textContent = 'Please enter a valid 10-digit phone number.';
    valid = false;
  } else {
    phoneInput.classList.remove('invalid');
    phoneError.textContent = '';
  }

  return valid;
}

function getEnquiryData() {
  return {
    fullName: document.getElementById('fullName').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    membership: document.getElementById('membership').value,
    message: document.getElementById('message').value.trim() || 'Not provided'
  };
}

function buildEnquiryText(data) {
  return (
    `Hello ${SITE_CONFIG.gymName},\n` +
    `Name: ${data.fullName}\n` +
    `Phone: ${data.phone}\n` +
    `Interested in: ${data.membership}\n` +
    `Message: ${data.message}\n\n` +
    `Location: ${SITE_CONFIG.location}`
  );
}

function setFormStatus(type, title, message, actions = []) {
  formStatusBanner.className = `form-status-banner ${type}`;
  formStatusTitle.textContent = title;
  formStatusMessage.textContent = message;
  formStatusActions.replaceChildren();
  actions.forEach(({ label, href, secondary, newTab }) => {
    const a = document.createElement('a');
    a.className = `status-action-btn${secondary ? ' secondary' : ''}`;
    a.textContent = label;
    a.href = href;
    if (newTab) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    formStatusActions.appendChild(a);
  });
}

function buildEmailLinks(data) {
  const subject = encodeURIComponent(`${SITE_CONFIG.gymName} — Membership Enquiry (${data.fullName})`);
  const body = encodeURIComponent(buildEnquiryText(data));
  return {
    gmailUrl: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SITE_CONFIG.gymEmail)}&su=${subject}&body=${body}`,
    mailtoUrl: `mailto:${SITE_CONFIG.gymEmail}?subject=${subject}&body=${body}`
  };
}

enquiryForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!validateEnquiry()) {
    setFormStatus(
      'error',
      'Please complete required fields',
      'Enter your full name and a valid 10-digit mobile number.'
    );
    notify({
      type: 'error',
      title: 'Please Check Form Details',
      message: 'Enter your full name and a valid phone number before submitting.',
      save: false,
      desktop: false
    });
    return;
  }

  const data = getEnquiryData();
  const submitBtn = enquiryForm.querySelector('.submit-button');
  const submitSpan = submitBtn.querySelector('span');
  const originalLabel = submitSpan ? submitSpan.textContent : 'Send Enquiry';
  const links = SITE_CONFIG.gymEmail ? buildEmailLinks(data) : null;

  submitBtn.disabled = true;
  if (submitSpan) submitSpan.textContent = 'Sending...';
  setFormStatus('info', 'Sending your enquiry...', 'Please wait a moment while we deliver your message.');

  try {
    // 1. If hosted on HTTP/HTTPS and a form endpoint is configured, POST directly
    const isWebOrigin = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    if (SITE_CONFIG.formEndpoint && isWebOrigin) {
      const response = await fetch(SITE_CONFIG.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          _subject: `${SITE_CONFIG.gymName} — New Membership Enquiry`,
          name: data.fullName,
          phone: data.phone,
          membership: data.membership,
          message: data.message,
          gym: SITE_CONFIG.location
        })
      });

      const result = await response.json().catch(() => ({}));
      const isSuccess = response.ok && (result.success === true || result.success === 'true');

      if (!isSuccess) {
        const msg = (result && result.message)
          ? result.message
          : 'Direct email endpoint needs activation or could not send right now.';
        const needsActivation = /activat/i.test(msg);

        setFormStatus(
          'warning',
          needsActivation ? 'One-Time Email Activation Needed' : 'Direct Send Unavailable — Use Gmail Below',
          needsActivation
            ? `FormSubmit sent an activation link to ${SITE_CONFIG.gymEmail}. Open your inbox (check Spam too) and click "Activate Form". Until then, tap below to send directly via Gmail.`
            : `${msg} You can still send your enquiry in 1 click using Gmail below.`,
          links
            ? [
                { label: 'Send via Gmail Web ↗', href: links.gmailUrl, newTab: true },
                { label: 'Open Mail App', href: links.mailtoUrl, secondary: true }
              ]
            : []
        );

        notify({
          type: 'reminder',
          title: needsActivation ? 'Activate FormSubmit Email' : 'Use 1-Click Gmail Send',
          message: needsActivation
            ? `Confirm the activation email in ${SITE_CONFIG.gymEmail}, or click "Send via Gmail Web" in the form.`
            : 'Click "Send via Gmail Web" inside the form to deliver your enquiry immediately.',
          save: true,
          desktop: true,
          duration: 7000
        });
        return;
      }

      setFormStatus(
        'success',
        `Enquiry Sent Successfully, ${data.fullName}!`,
        `Your ${data.membership.toLowerCase()} enquiry has been delivered to ${SITE_CONFIG.gymName} (${SITE_CONFIG.gymEmail}).`
      );
      notify({
        type: 'success',
        title: 'Enquiry Sent Successfully!',
        message: `Thanks ${data.fullName}! Your ${data.membership.toLowerCase()} enquiry has been sent to ${SITE_CONFIG.gymName}.`,
        save: true,
        desktop: true,
        duration: 6000
      });
      formNote.textContent = `Last enquiry sent by ${data.fullName} (${data.membership}).`;
      enquiryForm.reset();
      return;
    }

    // 2. Opened locally via file:// (browsers block direct FormSubmit POST from file://)
    if (SITE_CONFIG.gymEmail && links) {
      setFormStatus(
        'warning',
        'Ready to Send — Choose Gmail or Mail App',
        `Enquiry saved in your notification bell! Because this page is opened locally from your computer, click below to send it to ${SITE_CONFIG.gymEmail}. (When hosted on GitHub Pages HTTPS, it sends automatically!)`,
        [
          { label: 'Send via Gmail Web ↗', href: links.gmailUrl, newTab: true },
          { label: 'Open Mail App', href: links.mailtoUrl, secondary: true }
        ]
      );
      notify({
        type: 'success',
        title: `Enquiry Ready: ${data.fullName}`,
        message: `Saved in notification bell! Click "Send via Gmail Web" to email ${SITE_CONFIG.gymEmail}.`,
        save: true,
        desktop: true,
        duration: 7000
      });
      formNote.textContent = `Enquiry prepared for ${SITE_CONFIG.gymEmail}.`;
      return;
    }

    // 3. Fallback when owner has not configured email
    setFormStatus(
      'success',
      `Enquiry Recorded: ${data.fullName}`,
      `${data.membership} enquiry saved in your notification bell.`
    );
    notify({
      type: 'success',
      title: `Enquiry Recorded: ${data.fullName}`,
      message: `${data.membership} request saved in your notification bell.`,
      save: true,
      desktop: true,
      duration: 6000
    });
    enquiryForm.reset();
  } catch {
    setFormStatus(
      'error',
      'Could Not Connect — Send via Gmail Below',
      `Direct sending failed (check internet or ad-blocker). Your enquiry is saved in the notification bell — tap below to send directly to ${SITE_CONFIG.gymEmail}.`,
      links
        ? [
            { label: 'Send via Gmail Web ↗', href: links.gmailUrl, newTab: true },
            { label: 'Open Mail App', href: links.mailtoUrl, secondary: true }
          ]
        : []
    );
    notify({
      type: 'error',
      title: 'Direct Send Failed — Fallback Ready',
      message: 'Click "Send via Gmail Web" below the form to send your enquiry immediately.',
      save: true,
      desktop: false,
      duration: 6500
    });
  } finally {
    submitBtn.disabled = false;
    if (submitSpan) submitSpan.textContent = originalLabel;
  }
});

whatsappEnquiryBtn.addEventListener('click', () => {
  if (!validateEnquiry()) {
    notify({
      type: 'error',
      title: 'Please Check Form Details',
      message: 'Enter your name and phone number before opening WhatsApp.',
      save: false,
      desktop: false
    });
    return;
  }

  const data = getEnquiryData();
  if (!SITE_CONFIG.whatsappNumber) {
    notify({
      type: 'info',
      title: 'WhatsApp Number Not Set Yet',
      message: 'Owner setup: add whatsappNumber (e.g. "919876543210") in SITE_CONFIG inside script.js to enable instant WhatsApp enquiries.',
      save: true,
      desktop: false,
      duration: 6200
    });
    return;
  }

  const cleanNumber = SITE_CONFIG.whatsappNumber.replace(/\D/g, '');
  const text = encodeURIComponent(buildEnquiryText(data));
  window.open(`https://wa.me/${cleanNumber}?text=${text}`, '_blank', 'noopener,noreferrer');

  notify({
    type: 'success',
    title: 'Opening WhatsApp Enquiry',
    message: `Your ${data.membership.toLowerCase()} message for ${SITE_CONFIG.gymName} is ready to send.`,
    save: true,
    desktop: true
  });
});

/* Clear validation errors as user types */
['fullName', 'phone'].forEach(id => {
  const input = document.getElementById(id);
  input.addEventListener('input', () => {
    input.classList.remove('invalid');
    document.getElementById(`${id}Error`).textContent = '';
  });
});

/* ==========================================================================
   Init
   ========================================================================== */
document.getElementById('year').textContent = new Date().getFullYear();
updatePermissionUI();
renderNotifications();
handleScroll();

// Gentle first-visit welcome notification (once per browser session/storage)
if (!loadJSON(STORAGE_KEYS.welcomed, false)) {
  setTimeout(() => {
    showToast({
      type: 'info',
      title: 'Welcome to Fitness Point!',
      message: 'Click the bell icon at the top to view alerts or turn on browser notifications.',
      duration: 5500
    });
    saveJSON(STORAGE_KEYS.welcomed, true);
  }, 1200);
}

/* ==========================================================================
   PWA Service Worker & Install App Prompt
   ========================================================================== */
const installAppBtn = document.getElementById('installAppBtn');

function isStandaloneMode() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

if (installAppBtn && isStandaloneMode()) {
  installAppBtn.classList.add('hidden');
}

if ('serviceWorker' in navigator && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(reg => {
        swRegistration = reg;
      })
      .catch(() => {
        // Service worker registration skipped or unavailable
      });
  });
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (installAppBtn) installAppBtn.classList.remove('hidden');
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (installAppBtn) installAppBtn.classList.add('hidden');
  notify({
    type: 'success',
    title: 'Fitness Point App Installed!',
    message: 'You can now launch Fitness Point directly from your home screen.',
    save: true,
    desktop: false
  });
});

if (installAppBtn) {
  installAppBtn.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (choice.outcome === 'accepted') {
        installAppBtn.classList.add('hidden');
      }
      return;
    }

    const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    notify({
      type: 'info',
      title: 'Install Fitness Point App',
      message: isIOS
        ? 'Tap the Share button in Safari, then choose "Add to Home Screen".'
        : 'Open this site via GitHub Pages (HTTPS) in Chrome, then tap menu (⋮) → "Install app" or "Add to Home screen".',
      save: true,
      desktop: false,
      duration: 6500
    });
  });
}
