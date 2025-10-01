'use strict';

document.addEventListener('DOMContentLoaded', () => {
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

  function toggleInstalledKw() {
    // Always visible and optional for "Electricity connection (kW)"
    installedKwWrap.classList.remove('hidden');
    installedKwInput.required = false;
    installedKwInput.disabled = false;
  }

  function clearErrors() {
    form.querySelectorAll('.invalid').forEach((el) => el.classList.remove('invalid'));
    form.querySelectorAll('.error-text').forEach((el) => el.remove());
  }

  function showError(input, message) {
    input.classList.add('invalid');
    const small = document.createElement('small');
    small.className = 'error-text';
    small.textContent = message;
    input.insertAdjacentElement('afterend', small);
  }

  function validate() {
    clearErrors();
    let valid = true;

    if (!form.name.value.trim()) {
      showError(form.name, 'Name is required');
      valid = false;
    }
    const mobileTrim = mobileInput.value.trim();
    if (mobileTrim && !/^[0-9]{10}$/.test(mobileTrim)) {
      showError(mobileInput, 'Enter exactly 10 digits or leave empty');
      valid = false;
    }
    if (!form.address.value.trim()) {
      showError(form.address, 'Address is required');
      valid = false;
    }
    if (installedSelect.value === '') {
      showError(installedSelect, 'Please select an option');
      valid = false;
    }
    // Electricity connection kW is optional but must be >= 0 if provided
    if (installedKwInput.value.trim() !== '') {
      const kw = parseFloat(installedKwInput.value);
      if (Number.isNaN(kw) || kw < 0) {
        showError(installedKwInput, 'Enter a valid kW value');
        valid = false;
      }
    }
    const bill = parseFloat(monthlyBillInput.value);
    if (Number.isNaN(bill) || bill < 0) {
      showError(monthlyBillInput, 'Enter a valid monthly bill');
      valid = false;
    }
    if (form.interested.value === '') {
      showError(form.interested, 'Please select an option');
      valid = false;
    }
    return valid;
  }

  function resetPreview() {
    photoPreview.innerHTML = '';
    photoPreview.classList.add('hidden');
  }

  installedSelect.addEventListener('change', toggleInstalledKw);
  toggleInstalledKw();

  addressPhotoInput?.addEventListener('change', () => {
    resetPreview();
    const file = addressPhotoInput.files && addressPhotoInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addressPhotoInput.value = '';
      return;
    }
    const url = URL.createObjectURL(file);
    const img = document.createElement('img');
    img.src = url;
    img.alt = 'Site photo preview';
    photoPreview.appendChild(img);
    photoPreview.classList.remove('hidden');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    resultEl.classList.add('hidden');
    resultEl.textContent = '';

    if (!validate()) {
      return;
    }

    const formData = new FormData(form);
    try {
      const res = await fetch('/api/surveys', {
        method: 'POST',
        body: formData
      });
      if (!res.ok) throw new Error('Failed to submit');
      const data = await res.json();
      form.reset();
      toggleInstalledKw();
      resetPreview();
      resultEl.textContent = `Thank you! Your survey ID is ${data.id}.`;
      resultEl.classList.remove('hidden');
    } catch (err) {
      resultEl.textContent = 'Submission failed. Please try again.';
      resultEl.classList.remove('hidden');
    }
  });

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
        if (geoStatus) geoStatus.textContent = `Lat: ${latitude.toFixed(5)}, Lng: ${longitude.toFixed(5)}`;
      },
      () => {
        if (geoStatus) geoStatus.textContent = 'Failed to get location.';
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
});


