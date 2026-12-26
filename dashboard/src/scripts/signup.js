// ========================================
// Signup Form JavaScript
// Bio-Surveillance Engine
// ========================================

document.addEventListener('DOMContentLoaded', function () {
  const apiOrigin = 'http://127.0.0.1:8000';
  const signupForm = document.getElementById('signupForm');
  const firstNameInput = document.getElementById('firstName');
  const lastNameInput = document.getElementById('lastName');
  const emailInput = document.getElementById('email');
  const organizationInput = document.getElementById('organization');
  const roleInput = document.getElementById('role');
  const passwordInput = document.getElementById('password');
  const confirmPasswordInput = document.getElementById('confirmPassword');
  const termsCheckbox = document.getElementById('terms');
  const newsletterCheckbox = document.getElementById('newsletter');

  const togglePasswordBtn = document.getElementById('togglePassword');
  const toggleConfirmPasswordBtn = document.getElementById('toggleConfirmPassword');

  const errorAlert = document.getElementById('errorAlert');
  const errorMessage = document.getElementById('errorMessage');

  const signupBtn = document.getElementById('signupBtn');
  const btnText = signupBtn.querySelector('.btn-text');
  const btnLoader = signupBtn.querySelector('.btn-loader');

  const strengthFill = document.getElementById('strengthFill');
  const strengthText = document.getElementById('strengthText');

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

  // Form submission
  signupForm.addEventListener('submit', async function (e) {
    e.preventDefault();

    // Hide any existing errors
    hideError();

    // Get form values
    const formData = {
      firstName: firstNameInput.value.trim(),
      lastName: lastNameInput.value.trim(),
      email: emailInput.value.trim(),
      organization: organizationInput.value.trim(),
      role: roleInput.value,
      password: passwordInput.value,
      confirmPassword: confirmPasswordInput.value,
      terms: termsCheckbox.checked,
      newsletter: newsletterCheckbox.checked
    };

    // Validate all fields
    const validationError = validateForm(formData);
    if (validationError) {
      showError(validationError);
      return;
    }

    // Show loading state
    setLoadingState(true);

    try {
      const registeredUser = await createUserAccount(formData);
      showSuccessAndRedirect(registeredUser);
    } catch (error) {
      showError(error.message || 'Failed to create account. Please try again.');
      setLoadingState(false);
    }
  });

  // Form validation
  function validateForm(data) {
    if (!data.firstName || !data.lastName) {
      return 'Please enter your full name.';
    }

    if (!data.email) {
      return 'Please enter your email address.';
    }

    if (!isValidEmail(data.email)) {
      return 'Please enter a valid email address.';
    }

    if (!data.organization) {
      return 'Please enter your organization name.';
    }

    if (!data.role) {
      return 'Please select your role.';
    }

    if (!data.password) {
      return 'Please enter a password.';
    }

    if (data.password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }

    const passwordStrength = calculatePasswordStrength(data.password);
    if (passwordStrength < 50) {
      return 'Please choose a stronger password.';
    }

    if (data.password !== data.confirmPassword) {
      return 'Passwords do not match.';
    }

    if (!data.terms) {
      return 'You must agree to the Terms of Service and Privacy Policy.';
    }

    return null;
  }

  // Email validation
  function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  async function createUserAccount(formData) {
    let response;
    try {
      response = await fetch(`${apiOrigin}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email,
          organization: formData.organization,
          role: formData.role,
          password: formData.password,
          newsletter: formData.newsletter
        })
      });
    } catch (error) {
      throw new Error(`Unable to reach the authentication service on ${apiOrigin}.`);
    }

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.detail || 'Failed to create account. Please try again.');
    }

    return await response.json();
  }

  // Show success message and redirect
  function showSuccessAndRedirect(registeredUser) {
    // Hide form, show success message
    signupForm.innerHTML = `
            <div class="alert alert-success" style="display: flex;">
                <i class="fas fa-check-circle"></i>
                <div>
                    <strong>Account created successfully!</strong><br>
                    Assigned access tier: <strong>${registeredUser.role === 'level2' ? 'Level 2' : 'Level 1'}</strong> (${registeredUser.role_label}).<br>
                    Redirecting you to the login page...
                </div>
            </div>
        `;

    // Redirect after 2 seconds
    setTimeout(() => {
      const email = encodeURIComponent(emailInput.value.trim());
      window.location.href = `login.html?registered=true&email=${email}`;
    }, 2000);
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
      signupBtn.disabled = true;
      btnText.style.display = 'none';
      btnLoader.style.display = 'flex';
    } else {
      signupBtn.disabled = false;
      btnText.style.display = 'inline';
      btnLoader.style.display = 'none';
    }
  }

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

  // Input animations
  const inputs = document.querySelectorAll('.form-group input, .form-group select');
  inputs.forEach(input => {
    input.addEventListener('focus', function () {
      this.parentElement.classList.add('focused');
    });

    input.addEventListener('blur', function () {
      this.parentElement.classList.remove('focused');
    });
  });

  // Check if redirected from login page
  if (window.location.search.includes('signup=true')) {
    // Could show a message or highlight certain fields
  }
});
