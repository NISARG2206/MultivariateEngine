// ========================================
// Forgot Password Form JavaScript
// Bio-Surveillance Engine
// ========================================

document.addEventListener('DOMContentLoaded', function () {
  const forgotPasswordForm = document.getElementById('forgotPasswordForm');
  const emailInput = document.getElementById('email');
  const errorAlert = document.getElementById('errorAlert');
  const errorMessage = document.getElementById('errorMessage');
  const successAlert = document.getElementById('successAlert');
  const successMessage = document.getElementById('successMessage');
  const resetBtn = document.getElementById('resetBtn');
  const btnText = resetBtn.querySelector('.btn-text');
  const btnLoader = resetBtn.querySelector('.btn-loader');

  // Form submission
  forgotPasswordForm.addEventListener('submit', async function (e) {
    e.preventDefault();

    // Hide any existing messages
    hideMessages();

    // Get form value
    const email = emailInput.value.trim();

    // Validate email
    if (!email) {
      showError('Please enter your email address.');
      return;
    }

    if (!isValidEmail(email)) {
      showError('Please enter a valid email address.');
      return;
    }

    // Show loading state
    setLoadingState(true);

    try {
      // Send password reset email (replace with actual API call)
      await sendPasswordResetEmail(email);

      // Success - show success message
      showSuccess(`Password reset instructions have been sent to <strong>${email}</strong>. Please check your inbox and spam folder.`);

      // Clear form
      emailInput.value = '';

      // Optionally redirect to login after delay
      setTimeout(() => {
        // Uncomment to auto-redirect
        // window.location.href = 'login.html?reset=sent';
      }, 5000);

    } catch (error) {
      showError(error.message || 'Failed to send reset email. Please try again.');
    } finally {
      setLoadingState(false);
    }
  });

  // Send password reset email (mock - replace with actual API call)
  async function sendPasswordResetEmail(email) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // Mock API call
        // In production, this would call your backend

        // Check if email exists (mock)
        const existingEmails = ['demo@hospital.com', 'test@hospital.com'];

        if (existingEmails.includes(email.toLowerCase())) {
          // Simulate sending email
          console.log(`Sending password reset email to: ${email}`);

          // Store reset token (for demo purposes)
          const resetToken = generateResetToken();
          sessionStorage.setItem('resetToken', resetToken);
          sessionStorage.setItem('resetEmail', email);
          sessionStorage.setItem('resetExpiry', Date.now() + 3600000); // 1 hour

          // Log reset link for demo (in production, this would be emailed)
          console.log(`Reset link: reset-password.html?token=${resetToken}&email=${encodeURIComponent(email)}`);

          resolve();
        } else {
          // For security, we should show success even if email doesn't exist
          // to prevent email enumeration attacks
          resolve();
          // But for demo purposes, we'll show it doesn't exist
          // reject(new Error('No account found with this email address.'));
        }
      }, 1500);
    });
  }

  // Generate reset token (mock)
  function generateResetToken() {
    return 'reset_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  // Email validation
  function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // Show error message
  function showError(message) {
    errorMessage.innerHTML = message;
    errorAlert.style.display = 'flex';
    successAlert.style.display = 'none';
    errorAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Show success message
  function showSuccess(message) {
    successMessage.innerHTML = message;
    successAlert.style.display = 'flex';
    errorAlert.style.display = 'none';
    successAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Hide all messages
  function hideMessages() {
    errorAlert.style.display = 'none';
    successAlert.style.display = 'none';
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
  emailInput.addEventListener('focus', function () {
    this.parentElement.classList.add('focused');
  });

  emailInput.addEventListener('blur', function () {
    this.parentElement.classList.remove('focused');
  });
});
