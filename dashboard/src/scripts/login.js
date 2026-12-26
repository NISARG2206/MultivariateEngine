// ========================================
// Login Form JavaScript
// Bio-Surveillance Engine
// ========================================

document.addEventListener('DOMContentLoaded', function() {
    const apiOrigin = 'http://127.0.0.1:8000';
    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const togglePasswordBtn = document.getElementById('togglePassword');
    const errorAlert = document.getElementById('errorAlert');
    const errorMessage = document.getElementById('errorMessage');
    const loginBtn = document.getElementById('loginBtn');
    const btnText = loginBtn.querySelector('.btn-text');
    const btnLoader = loginBtn.querySelector('.btn-loader');
    const params = new URLSearchParams(window.location.search);

    // Password toggle functionality
    togglePasswordBtn.addEventListener('click', function() {
        const type = passwordInput.type === 'password' ? 'text' : 'password';
        passwordInput.type = type;
        
        const icon = this.querySelector('i');
        icon.classList.toggle('fa-eye');
        icon.classList.toggle('fa-eye-slash');
    });

    // Form submission
    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        // Hide any existing errors
        hideError();
        
        // Get form values
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const rememberMe = document.getElementById('rememberMe').checked;
        
        // Show loading state
        setLoadingState(true);
        
        try {
            await authenticateUser(email, password, rememberMe);
            window.location.href = 'index.html';
        } catch (error) {
            showError(error.message || 'Invalid credentials. Please try again.');
            setLoadingState(false);
        }
    });

    // Authentication function pointing to our FastAPI backend
    async function authenticateUser(username, password, rememberMe) {
        let response;
        try {
            response = await fetch(`${apiOrigin}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
        } catch (e) {
            throw new Error(`Unable to reach the API server on ${apiOrigin}. Please confirm the server is running.`);
        }

        if (!response.ok) {
            if (response.status === 401) {
                throw new Error('Invalid username or password.');
            }
            throw new Error('Authentication service error. Please try again in a moment.');
        }

        const data = await response.json();
        
        // Store auth state
        localStorage.setItem('auth_token', data.token);
        localStorage.setItem('user_role', data.role);
        localStorage.setItem('user_name', data.name);

        if (rememberMe) {
            localStorage.setItem('auth_persistence', 'local');
            sessionStorage.removeItem('auth_token');
            sessionStorage.removeItem('user_role');
            sessionStorage.removeItem('user_name');
        } else {
            localStorage.setItem('auth_persistence', 'session-bridge');
            sessionStorage.setItem('auth_token', data.token);
            sessionStorage.setItem('user_role', data.role);
            sessionStorage.setItem('user_name', data.name);
        }
    }

    // Show error message
    function showError(message, variant = 'error') {
        errorAlert.classList.toggle('alert-success', variant === 'success');
        errorAlert.classList.toggle('alert-error', variant !== 'success');
        errorMessage.textContent = message;
        errorAlert.style.display = 'flex';
        errorAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // Hide error message
    function hideError() {
        errorAlert.classList.remove('alert-success');
        errorAlert.classList.add('alert-error');
        errorAlert.style.display = 'none';
    }

    // Set loading state
    function setLoadingState(isLoading) {
        if (isLoading) {
            loginBtn.disabled = true;
            btnText.style.display = 'none';
            btnLoader.style.display = 'flex';
        } else {
            loginBtn.disabled = false;
            btnText.style.display = 'inline';
            btnLoader.style.display = 'none';
        }
    }

    // Auto-fill demo credentials for the presentation
    const demo = params.get('demo');
    const registeredEmail = params.get('email');
    if (params.get('registered') === 'true') {
        showError('Account created successfully. Sign in with the credentials you just registered.', 'success');
    }
    if (registeredEmail) {
        emailInput.value = registeredEmail;
    }
    if (demo === 'researcher') {
        emailInput.value = 'researcher';
        passwordInput.value = 'demo';
    } else if (demo === 'official') {
        emailInput.value = 'official';
        passwordInput.value = 'demo';
    } else if (demo === 'master') {
        emailInput.value = 'master';
        passwordInput.value = 'master';
    }

    // Input animations
    const inputs = document.querySelectorAll('.form-group input');
    inputs.forEach(input => {
        input.addEventListener('focus', function() {
            this.parentElement.classList.add('focused');
        });
        
        input.addEventListener('blur', function() {
            this.parentElement.classList.remove('focused');
        });
    });
});
