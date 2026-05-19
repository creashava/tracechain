/**
 * profile.js – Accessible user profile page interactions
 *
 * Features:
 *  - Client-side form validation with accessible error messages
 *  - Bio character counter with live region updates
 *  - Focus-trapped confirmation dialog for destructive actions
 *  - Keyboard shortcut to open skip link (focus main content)
 *  - Theme preference persisted to localStorage
 */

/* ============================================================
   Utilities
   ============================================================ */

/**
 * Announce a message to screen-reader users via an ARIA live region.
 * @param {string} message
 */
function announce(message) {
  const region = document.getElementById("status-region");
  if (!region) return;
  // Clear first so repeated identical messages are still announced.
  region.textContent = "";
  // Use a microtask delay so the DOM mutation is observed by AT.
  setTimeout(() => {
    region.textContent = message;
  }, 50);
}

/**
 * Show an inline validation error for a field.
 * @param {string} inputId   – ID of the <input> / <textarea>
 * @param {string} errorId   – ID of the error <span>
 * @param {string} message   – Error text (empty string clears the error)
 */
function setFieldError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(errorId);
  if (!input || !errorEl) return;

  errorEl.textContent = message;

  if (message) {
    input.setAttribute("aria-invalid", "true");
  } else {
    input.removeAttribute("aria-invalid");
  }
}

/* ============================================================
   Bio character counter
   ============================================================ */

(function initBioCounter() {
  const bio = document.getElementById("bio");
  const countNum = document.getElementById("bio-count-num");
  const countEl = document.getElementById("bio-count");
  if (!bio || !countNum || !countEl) return;

  const MAX = parseInt(bio.getAttribute("maxlength") || "200", 10);

  // Set initial count.
  countNum.textContent = bio.value.length;

  bio.addEventListener("input", () => {
    const len = bio.value.length;
    countNum.textContent = len;

    if (len > MAX) {
      countEl.classList.add("over-limit");
      // aria-live="polite" on #bio-count will announce this automatically.
    } else {
      countEl.classList.remove("over-limit");
    }
  });
})();

/* ============================================================
   Profile form validation
   ============================================================ */

(function initProfileForm() {
  const form = document.getElementById("profile-form");
  if (!form) return;

  /**
   * Validate a single required text / email input.
   * Returns true when valid.
   */
  function validateRequired(inputId, errorId, label) {
    const input = document.getElementById(inputId);
    if (!input) return true;

    const value = input.value.trim();

    if (!value) {
      setFieldError(inputId, errorId, `${label} is required.`);
      return false;
    }

    if (input.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setFieldError(inputId, errorId, "Please enter a valid email address.");
      return false;
    }

    setFieldError(inputId, errorId, "");
    return true;
  }

  // Validate on blur for immediate feedback.
  [
    ["first-name", "first-name-error", "First name"],
    ["last-name", "last-name-error", "Last name"],
    ["email", "email-error", "Email address"],
  ].forEach(([id, errId, label]) => {
    const input = document.getElementById(id);
    if (input) {
      input.addEventListener("blur", () => validateRequired(id, errId, label));
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const validations = [
      validateRequired("first-name", "first-name-error", "First name"),
      validateRequired("last-name", "last-name-error", "Last name"),
      validateRequired("email", "email-error", "Email address"),
    ];

    const allValid = validations.every(Boolean);

    if (!allValid) {
      // Move focus to the first field with an error.
      const firstInvalid = form.querySelector("[aria-invalid='true']");
      if (firstInvalid) firstInvalid.focus();
      announce("There are errors in the form. Please review the highlighted fields.");
      return;
    }

    // Simulate a successful save.
    announce("Your profile changes have been saved successfully.");
    // In a real app, submit via fetch() here.
  });

  form.addEventListener("reset", () => {
    // Clear all error messages when the form is reset.
    ["first-name-error", "last-name-error", "email-error"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = "";
    });
    ["first-name", "last-name", "email"].forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.removeAttribute("aria-invalid");
    });
    announce("Your changes have been discarded.");
  });
})();

/* ============================================================
   Confirmation dialog (accessible focus trap)
   ============================================================ */

(function initDeleteDialog() {
  const openBtn = document.getElementById("delete-account-btn");
  const dialog = document.getElementById("confirm-dialog");
  const backdrop = document.getElementById("dialog-backdrop");
  const confirmBtn = document.getElementById("dialog-confirm");
  const cancelBtn = document.getElementById("dialog-cancel");
  if (!openBtn || !dialog || !backdrop || !confirmBtn || !cancelBtn) return;

  /** All focusable elements inside the dialog. */
  function getFocusable() {
    return Array.from(
      dialog.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => !el.disabled && el.offsetParent !== null);
  }

  let previouslyFocused = null;

  function openDialog() {
    previouslyFocused = document.activeElement;
    dialog.hidden = false;
    backdrop.hidden = false;
    // Focus the first focusable element (the confirm button).
    confirmBtn.focus();
    document.addEventListener("keydown", trapFocus);
    document.addEventListener("keydown", closeOnEsc);
  }

  function closeDialog() {
    dialog.hidden = true;
    backdrop.hidden = true;
    document.removeEventListener("keydown", trapFocus);
    document.removeEventListener("keydown", closeOnEsc);
    // Return focus to the triggering element.
    if (previouslyFocused) previouslyFocused.focus();
  }

  function trapFocus(event) {
    if (event.key !== "Tab") return;
    const focusable = getFocusable();
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey) {
      // Shift+Tab: wrap from first to last.
      if (document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
    } else {
      // Tab: wrap from last to first.
      if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function closeOnEsc(event) {
    if (event.key === "Escape") closeDialog();
  }

  openBtn.addEventListener("click", openDialog);
  cancelBtn.addEventListener("click", closeDialog);
  backdrop.addEventListener("click", closeDialog);

  confirmBtn.addEventListener("click", () => {
    // Simulate account deletion.
    closeDialog();
    announce("Your account has been scheduled for deletion.");
  });
})();

/* ============================================================
   Theme preference
   ============================================================ */

(function initTheme() {
  const STORAGE_KEY = "tracechain-theme";
  const savedTheme = localStorage.getItem(STORAGE_KEY);
  const inputs = document.querySelectorAll('input[name="theme"]');
  if (!inputs.length) return;

  // Restore saved preference.
  if (savedTheme) {
    const target = document.querySelector(`input[name="theme"][value="${savedTheme}"]`);
    if (target) target.checked = true;
  }

  inputs.forEach((input) => {
    input.addEventListener("change", () => {
      if (input.checked) {
        localStorage.setItem(STORAGE_KEY, input.value);
        applyTheme(input.value);
      }
    });
  });

  function applyTheme(theme) {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const useDark = theme === "dark" || (theme === "system" && prefersDark);
    document.documentElement.setAttribute("data-theme", useDark ? "dark" : "light");
  }

  // Apply on load.
  const active = document.querySelector('input[name="theme"]:checked');
  if (active) applyTheme(active.value);
})();
