# Authentication Pages - Bio-Surveillance Engine

## Overview
Professional login and signup pages for the Multivariate Bio-Surveillance Engine with modern design, animations, and comprehensive validation.

## Files Created

### HTML Pages
- **login.html** - User login page with email/password authentication
- **signup.html** - User registration page with role selection and organization details

### Stylesheets
- **src/styles/auth.css** - Comprehensive authentication styling with:
  - Modern gradient backgrounds
  - Glassmorphism effects
  - Smooth animations
  - Responsive design
  - Password strength indicators
  - Custom form controls

### JavaScript
- **src/scripts/login.js** - Login functionality with:
  - Form validation
  - Password toggle visibility
  - Authentication logic (demo mode included)
  - Session/local storage management
  - Error handling

- **src/scripts/signup.js** - Signup functionality with:
  - Multi-field validation
  - Password strength calculator
  - Real-time password matching
  - Role-based registration
  - Success handling

## Features

### Login Page
✅ Email and password authentication
✅ "Remember me" functionality
✅ Password visibility toggle
✅ Social login buttons (Google, Microsoft)
✅ Forgot password link
✅ Error message display
✅ Loading states
✅ Responsive design

### Signup Page
✅ Complete user registration form
✅ Password strength indicator
✅ Real-time password matching
✅ Role selection for healthcare professionals
✅ Organization field
✅ Terms and conditions checkbox
✅ Newsletter opt-in
✅ Social signup options
✅ Success confirmation

## Demo Credentials

For testing the login page:
- **Email:** demo@hospital.com
- **Password:** demo123

Or use URL parameter: `login.html?demo=true` to auto-fill credentials

## Design Features

### Visual Elements
- **Split-panel layout** - Branding on left, form on right
- **Gradient backgrounds** - Modern purple-blue gradients
- **Glassmorphism** - Semi-transparent panels with backdrop blur
- **Floating animations** - Smooth icon animations
- **Micro-interactions** - Button hover effects, input focus states
- **Responsive** - Mobile-first design that adapts to all screen sizes

### Color Scheme
- Primary: Indigo (#6366f1)
- Secondary: Purple (#8b5cf6)
- Accent: Pink (#ec4899)
- Gradients: Purple to blue

## Integration

### Redirect After Login
After successful authentication, users are redirected to:
```javascript
window.location.href = 'index.html';
```

### Authentication Storage
The system uses both localStorage (for "remember me") and sessionStorage:
```javascript
localStorage.setItem('authToken', 'token-value');
localStorage.setItem('userEmail', email);
```

### API Integration
Replace the mock authentication functions with your backend API:

**In login.js:**
```javascript
async function authenticateUser(email, password, rememberMe) {
    const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });
    // Handle response...
}
```

**In signup.js:**
```javascript
async function createUserAccount(formData) {
    const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
    });
    // Handle response...
}
```

## Validation Rules

### Password Requirements
- Minimum 8 characters
- At least 50% strength score for signup
- Must contain mix of letters, numbers, and special characters for best security

### Password Strength Levels
- **Weak** (0-25%): Red indicator
- **Fair** (26-50%): Orange indicator
- **Good** (51-75%): Blue indicator
- **Strong** (76-100%): Green indicator

### Email Validation
Standard email regex pattern: `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`

## Responsive Breakpoints

- **Desktop:** Full split-panel layout
- **Tablet (< 1024px):** Form only, branding panel hidden
- **Mobile (< 640px):** Optimized single-column layout

## Accessibility

- Proper form labels with icons
- Keyboard navigation support
- ARIA attributes on interactive elements
- Focus states for all inputs
- Error messages linked to form fields

## Next Steps

1. **Backend Integration**: Connect to your authentication API
2. **Email Verification**: Add email verification flow after signup
3. **Password Reset**: Implement forgot password functionality
4. **Two-Factor Auth**: Add 2FA for enhanced security
5. **Social Auth**: Configure OAuth for Google/Microsoft login
6. **Session Management**: Implement token refresh logic
7. **Protected Routes**: Add authentication checks to dashboard pages

## Testing

### Login Page
1. Open `login.html` in browser
2. Use demo credentials or test with your own
3. Verify password toggle works
4. Check responsive design on mobile

### Signup Page
1. Open `signup.html` in browser
2. Fill in all required fields
3. Watch password strength indicator
4. Verify password matching works
5. Submit to see success message

## Security Notes

⚠️ **Important:** The current implementation uses mock authentication for demonstration. Before deploying to production:

1. Replace mock functions with secure backend API calls
2. Implement HTTPS only
3. Add CSRF protection
4. Use secure, HTTP-only cookies for session tokens
5. Implement rate limiting on login attempts
6. Add captcha for bot protection
7. Hash passwords on the backend (never client-side only)
8. Implement proper session timeout
9. Add account lockout after failed attempts

---

**Created:** February 2026  
**Version:** 1.0.0  
**License:** Proprietary - Bio-Surveillance Engine
