// ========================================
// Reset Password Form JavaScript
// Bio-Surveillance Engine
// ========================================

document.addEventListener('DOMContentLoaded', function () {
  const resetPasswordForm = document.getElementById('resetPasswordForm');
  const passwordInput = document.getElementById('password');
  const confirmPasswordInput = document.getElementById('confirmPassword');
  const togglePasswordBtn = document.getElementById('togglePassword');
  const toggleConfirmPasswordBtn = document.getElementById('toggleConfirmPassword');
  const errorAlert = document.getElementById('errorAlert');
  const errorMessage = document.getElementById('errorMessage');
  const resetBtn = document.getElementById('resetBtn');
  const btnText = resetBtn.querySelector('.btn-text');
  const btnLoader = resetBtn.querySelector('.btn-loader');
  const strengthFill = document.getElementById('strengthFill');
  const strengthText = document.getElementById('strengthText');

  // Get token and email from URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');
  const email = urlParams.get('email');

  // Verify token on page load
  if (!token || !email) {
    showError('Invalid or missing reset token. Please request a new password reset link.');
    resetBtn.disabled = true;
  } else {
    verifyResetToken(token, email);
  }

  // Password toggle functionality
  togglePasswordBtn.addEventListener('click', function () {
    const type = passwordInput.type === 'password' ? 'text' : 'password';
    passwordInput.type = type;

    const icon = this.querySelector('i');
    icon.classList.toggle('fa-eye');
    icon.classList.toggle('fa-eye-slash');
  });

  toggleConfirmPasswordBtn.addEventListener('click', function () {
    const type = confirmPasswordInput.type === 'password' ? 'text' : 'password';
    confirmPasswordInput.type = type;

    const icon = this.querySelector('i');
    icon.classList.toggle('fa-eye');
    icon.classList.toggle('fa-eye-slash');
  });

  // Password strength indicator
  passwordInput.addEventListener('input', function () {
    const password = this.value;
    const strength = calculatePasswordStrength(password);

    // Remove existing classes
    strengthFill.className = 'strength-fill';
    strengthText.className = 'strength-text';

    // Add new class based on strength
    if (password.length === 0) {
      strengthText.textContent = 'Password strength';
    } else if (strength <= 25) {
      strengthFill.classList.add('weak');
      strengthText.classList.add('weak');
      strengthText.textContent = 'Weak password';
    } else if (strength <= 50) {
      strengthFill.classList.add('fair');
      strengthText.classList.add('fair');
      strengthText.textContent = 'Fair password';
    } else if (strength <= 75) {
      strengthFill.classList.add('good');
      strengthText.classList.add('good');
      strengthText.textContent = 'Good password';
    } else {
      strengthFill.classList.add('strong');
      strengthText.classList.add('strong');
      strengthText.textContent = 'Strong password';
    }
  });

  // Real-time password match validation
  confirmPasswordInput.addEventListener('input', function () {
    if (this.value && this.value !== passwordInput.value) {
      this.style.borderColor = 'var(--error-color)';
    } else if (this.value && this.value === passwordInput.value) {
      this.style.borderColor = 'var(--success-color)';
    } else {
      this.style.borderColor = '';
    }
  });

  // Form submission
  resetPasswordForm.addEventListener('submit', async function (e) {
    e.preventDefault();

    // Hide any existing errors
    hideError();

    // Get form values
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    // Validate inputs
    const validationError = validatePasswords(password, confirmPassword);
    if (validationError) {
      showError(validationError);
      return;
    }

    // Show loading state
    setLoadingState(true);

    try {
      // Reset password (replace with actual API call)
      await resetPassword(token, email, password);

      // Success - show success message and redirect
      showSuccessAndRedirect();

    } catch (error) {
      showError(error.message || 'Failed to reset password. Please try again.');
      setLoadingState(false);
    }
  });

  // Verify reset token (mock - replace with actual API call)
  async function verifyResetToken(token, email) {
    // In production, verify token with backend
    const storedToken = sessionStorage.getItem('resetToken');
    const storedEmail = sessionStorage.getItem('resetEmail');
    const expiry = sessionStorage.getItem('resetExpiry');

    if (token !== storedToken || email !== storedEmail) {
      showError('Invalid reset token. Please request a new password reset link.');
      resetBtn.disabled = true;
      return;
    }

    if (Date.now() > parseInt(expiry)) {
      showError('Reset link has expired. Please request a new password reset link.');
      resetBtn.disabled = true;
      return;
    }
  }

  // Reset password (mock - replace with actual API call)
  async function resetPassword(token, email, newPassword) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // Mock API call
        // In production, this would call your backend

        // Clear reset token
        sessionStorage.removeItem('resetToken');
        sessionStorage.removeItem('resetEmail');
        sessionStorage.removeItem('resetExpiry');

        resolve({
          success: true,
          message: 'Password reset successfully'
        });
      }, 1500);
    });
  }

  // Calculate password strength
  function calculatePasswordStrength(password) {
    let strength = 0;

    if (password.length >= 8) strength += 25;
    if (password.length >= 12) strength += 10;
    if (/[a-z]/.test(password)) strength += 15;
    if (/[A-Z]/.test(password)) strength += 15;
    if (/[0-9]/.test(password)) strength += 15;
    if (/[^a-zA-Z0-9]/.test(password)) strength += 20;

    return Math.min(strength, 100);
  }

  // Validate passwords
  function validatePasswords(password, confirmPassword) {
    if (!password) {
      return 'Please enter a new password.';
    }

    if (password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }

    const passwordStrength = calculatePasswordStrength(password);
    if (passwordStrength < 50) {
      return 'Please choose a stronger password.';
    }

    if (password !== confirmPassword) {
      return 'Passwords do not match.';
    }

    return null;
  }

  // Show success message and redirect
  function showSuccessAndRedirect() {
    // Hide form, show success message
    resetPasswordForm.innerHTML = `
            <div class="alert alert-success" style="display: flex;">
                <i class="fas fa-check-circle"></i>
                <div>
                    <strong>Password reset successfully!</strong><br>
                    You can now log in with your new password. Redirecting to login page...
                </div>
            </div>
        `;

    // Redirect after 3 seconds
    setTimeout(() => {
      window.location.href = 'login.html?reset=success';
    }, 3000);
  }

  // Show error message
  function showError(message) {
    errorMessage.textContent = message;
    errorAlert.style.display = 'flex';
    errorAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Hide error message
  function hideError() {
    errorAlert.style.display = 'none';
  }

  // Set loading state
  function setLoadingState(isLoading) {
    if (isLoading) {
      resetBtn.disabled = true;
      btnText.style.display = 'none';
      btnLoader.style.display = 'flex';
    } else {
      resetBtn.disabled = false;
      btnText.style.display = 'inline-flex';
      btnLoader.style.display = 'none';
    }
  }

  // Input animations
  const inputs = document.querySelectorAll('.form-group input');
  inputs.forEach(input => {
    input.addEventListener('focus', function () {
      this.parentElement.classList.add('focused');
    });

    input.addEventListener('blur', function () {
      this.parentElement.classList.remove('focused');
    });
  });
});
