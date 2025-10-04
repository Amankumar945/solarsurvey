// Solar Survey JavaScript with localStorage persistence
'use strict';

// Storage keys
const STORAGE_KEYS = {
  SURVEYS: 'solar_surveys',
  ADMIN: 'solar_admin',
  SESSION: 'solar_session'
};

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  initializeForm();
  initializeStorage();
});

// Initialize form functionality
function initializeForm() {
  const form = document.getElementById('solar-form');
  const installedSelect = document.getElementById('installed');
  const installedKwWrap = document.getElementById('installed-kw-wrap');
  const installedKwInput = document.getElementById('installedKw');
  const mobileInput = document.getElementById('mobile');
  const monthlyBillInput = document.getElementById('monthlyBill');
  const resultEl = document.getElementById('result');
  const addressPhotoInput = document.getElementById('addressPhoto');
  const photoPreview = document.getElementById('photoPreview');
  const captureBtn = document.getElementById('captureLocation');
  const geoStatus = document.getElementById('geoStatus');
  const latitudeInput = document.getElementById('latitude');
  const longitudeInput = document.getElementById('longitude');
  const loadingOverlay = document.getElementById('loadingOverlay');

  // Toggle installed kW field
  function toggleInstalledKw() {
    installedKwWrap.classList.remove('hidden');
    installedKwInput.required = false;
    installedKwInput.disabled = false;
  }

  // Clear validation errors
  function clearErrors() {
    form.querySelectorAll('.invalid').forEach((el) => el.classList.remove('invalid'));
    form.querySelectorAll('.error-text').forEach((el) => el.remove());
  }

  // Show validation error
  function showError(input, message) {
    input.classList.add('invalid');
    const small = document.createElement('small');
    small.className = 'error-text';
    small.textContent = message;
    input.insertAdjacentElement('afterend', small);
  }

  // Form validation
  function validate() {
    clearErrors();
    let valid = true;

    // Name validation
    if (!form.name.value.trim()) {
      showError(form.name, 'Name is required');
      valid = false;
    }

    // Mobile validation (optional but must be 10 digits if provided)
    const mobileTrim = mobileInput.value.trim();
    if (mobileTrim && !/^[0-9]{10}$/.test(mobileTrim)) {
      showError(mobileInput, 'Enter exactly 10 digits or leave empty');
      valid = false;
    }

    // Address validation
    if (!form.address.value.trim()) {
      showError(form.address, 'Address is required');
      valid = false;
    }

    // Installed validation
    if (installedSelect.value === '') {
      showError(installedSelect, 'Please select an option');
      valid = false;
    }

    // Electricity connection kW validation (optional but must be >= 0 if provided)
    if (installedKwInput.value.trim() !== '') {
      const kw = parseFloat(installedKwInput.value);
      if (Number.isNaN(kw) || kw < 0) {
        showError(installedKwInput, 'Enter a valid kW value');
        valid = false;
      }
    }

    // Monthly bill validation
    const bill = parseFloat(monthlyBillInput.value);
    if (Number.isNaN(bill) || bill < 0) {
      showError(monthlyBillInput, 'Enter a valid monthly bill');
      valid = false;
    }

    // Interested validation
    if (form.interested.value === '') {
      showError(form.interested, 'Please select an option');
      valid = false;
    }

    return valid;
  }

  // Reset photo preview
  function resetPreview() {
    photoPreview.innerHTML = '';
    photoPreview.classList.add('hidden');
  }

  // Generate unique ID
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Save survey to localStorage
  function saveSurvey(surveyData) {
    const surveys = getSurveys();
    surveys.push(surveyData);
    localStorage.setItem(STORAGE_KEYS.SURVEYS, JSON.stringify(surveys));
    
    // Trigger custom event for dashboard updates
    window.dispatchEvent(new CustomEvent('surveyAdded', { detail: surveyData }));
  }

  // Get all surveys from localStorage
  function getSurveys() {
    const surveys = localStorage.getItem(STORAGE_KEYS.SURVEYS);
    return surveys ? JSON.parse(surveys) : [];
  }

  // Event listeners
  installedSelect.addEventListener('change', toggleInstalledKw);
  toggleInstalledKw();

  // Photo upload preview
  addressPhotoInput?.addEventListener('change', () => {
    resetPreview();
    const file = addressPhotoInput.files && addressPhotoInput.files[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      addressPhotoInput.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = document.createElement('img');
      img.src = e.target.result;
      img.alt = 'Site photo preview';
      photoPreview.appendChild(img);
      photoPreview.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  });

  // Location capture
  captureBtn?.addEventListener('click', () => {
    if (!navigator.geolocation) {
      if (geoStatus) geoStatus.textContent = 'Geolocation not supported.';
      return;
    }
    
    if (geoStatus) geoStatus.textContent = 'Capturing location...';
    
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (latitudeInput) latitudeInput.value = String(latitude);
        if (longitudeInput) longitudeInput.value = String(longitude);
        if (geoStatus) {
          geoStatus.textContent = `Lat: ${latitude.toFixed(5)}, Lng: ${longitude.toFixed(5)}`;
          geoStatus.style.color = '#4ecdc4';
        }
      },
      (error) => {
        if (geoStatus) {
          geoStatus.textContent = 'Failed to get location.';
          geoStatus.style.color = '#ff9ff3';
        }
        console.error('Geolocation error:', error);
      },
      { 
        enableHighAccuracy: true, 
        timeout: 10000, 
        maximumAge: 60000 
      }
    );
  });

  // Form submission
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    resultEl.classList.add('hidden');
    resultEl.textContent = '';

    if (!validate()) {
      return;
    }

    // Show loading overlay
    if (loadingOverlay) {
      loadingOverlay.classList.remove('hidden');
    }

    try {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Create survey data
      const surveyData = {
        id: generateId(),
        created_at: new Date().toISOString(),
        name: form.name.value.trim(),
        mobile: mobileInput.value.trim() || null,
        address: form.address.value.trim(),
        installed: installedSelect.value,
        installed_kw: installedKwInput.value.trim() !== '' ? Number(installedKwInput.value) : null,
        monthly_bill: Number(monthlyBillInput.value),
        interested: form.interested.value,
        photo_path: addressPhotoInput.files && addressPhotoInput.files[0] ? 
          await savePhotoToStorage(addressPhotoInput.files[0]) : null,
        latitude: latitudeInput.value ? Number(latitudeInput.value) : null,
        longitude: longitudeInput.value ? Number(longitudeInput.value) : null
      };

      // Save to localStorage
      saveSurvey(surveyData);

      // Reset form
      form.reset();
      toggleInstalledKw();
      resetPreview();
      if (geoStatus) {
        geoStatus.textContent = 'Not captured';
        geoStatus.style.color = '';
      }

      // Show success message
      const resultMessage = document.getElementById('resultMessage');
      if (resultMessage) {
        resultMessage.textContent = `Your survey has been submitted successfully! Survey ID: ${surveyData.id}`;
        resultEl.classList.remove('hidden');

        // Scroll to result
        resultEl.scrollIntoView({ behavior: 'smooth' });
      }

      // Show success notification
      showSuccessNotification('Survey submitted successfully!');

    } catch (err) {
      console.error('Submission error:', err);
      const resultMessage = document.getElementById('resultMessage');
      if (resultMessage) {
        resultMessage.textContent = 'Submission failed. Please try again.';
        resultEl.classList.remove('hidden');
      }
      showErrorNotification('Submission failed. Please try again.');
    } finally {
      // Hide loading overlay
      if (loadingOverlay) {
        loadingOverlay.classList.add('hidden');
      }
    }
  });

  // Form reset
  form.addEventListener('reset', () => {
    clearErrors();
    resetPreview();
    if (geoStatus) {
      geoStatus.textContent = 'Not captured';
      geoStatus.style.color = '';
    }
    toggleInstalledKw();
  });
}

// Save photo to localStorage as base64
async function savePhotoToStorage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target.result;
      const photoId = 'photo_' + Date.now() + '_' + Math.random().toString(36).substr(2);
      
      // Store photo data
      const photos = JSON.parse(localStorage.getItem('solar_photos') || '{}');
      photos[photoId] = base64;
      localStorage.setItem('solar_photos', JSON.stringify(photos));
      
      resolve(photoId);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Get photo from localStorage
function getPhotoFromStorage(photoId) {
  const photos = JSON.parse(localStorage.getItem('solar_photos') || '{}');
  return photos[photoId] || null;
}

// Initialize storage with default admin
function initializeStorage() {
  // Create default admin if not exists
  const adminData = localStorage.getItem(STORAGE_KEYS.ADMIN);
  if (!adminData) {
    const defaultAdmin = {
      username: 'admin',
      password: 'PrefuelE@2k25' // Same as original
    };
    localStorage.setItem(STORAGE_KEYS.ADMIN, JSON.stringify(defaultAdmin));
  }
}

// Show success notification
function showSuccessNotification(message) {
  const notification = document.createElement('div');
  notification.className = 'notification success';
  notification.innerHTML = `
    <i class="fas fa-check-circle"></i>
    <span>${message}</span>
  `;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.classList.add('show');
  }, 100);
  
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => {
      document.body.removeChild(notification);
    }, 300);
  }, 3000);
}

// Show error notification
function showErrorNotification(message) {
  const notification = document.createElement('div');
  notification.className = 'notification error';
  notification.innerHTML = `
    <i class="fas fa-exclamation-circle"></i>
    <span>${message}</span>
  `;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.classList.add('show');
  }, 100);
  
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => {
      document.body.removeChild(notification);
    }, 300);
  }, 3000);
}

// Export functions for dashboard use
window.SolarSurveyStorage = {
  getSurveys,
  saveSurvey,
  getPhotoFromStorage,
  STORAGE_KEYS
};

// Add some fun animations on page load
document.addEventListener('DOMContentLoaded', () => {
  // Animate form sections on scroll
  const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.animationPlayState = 'running';
      }
    });
  }, observerOptions);

  // Observe form sections
  document.querySelectorAll('.form-section').forEach(section => {
    observer.observe(section);
  });

  // Add hover effects to buttons
  document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('mouseenter', () => {
      btn.style.transform = 'translateY(-2px) scale(1.02)';
    });
    
    btn.addEventListener('mouseleave', () => {
      btn.style.transform = 'translateY(0) scale(1)';
    });
  });

  // Add focus effects to inputs
  document.querySelectorAll('.form-input, .form-select, .form-textarea').forEach(input => {
    input.addEventListener('focus', () => {
      input.parentElement.style.transform = 'translateY(-2px)';
    });
    
    input.addEventListener('blur', () => {
      input.parentElement.style.transform = 'translateY(0)';
    });
  });
});
