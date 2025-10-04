// Dashboard JavaScript with localStorage integration
'use strict';

// Storage keys
const STORAGE_KEYS = {
    SURVEYS: 'solar_surveys',
    SESSION: 'solar_session',
    PHOTOS: 'solar_photos'
};

// Global variables
let map;
let markers = [];
let filteredSurveys = [];

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    checkAuthentication();
    initializeDashboard();
    initializeMap();
    loadData();
    setupEventListeners();
});

// Check if user is authenticated
function checkAuthentication() {
    const session = localStorage.getItem(STORAGE_KEYS.SESSION);
    if (!session) {
        window.location.href = 'admin.html';
        return;
    }

    const sessionData = JSON.parse(session);
    const now = new Date().getTime();
    
    // Check if session is still valid (8 hours)
    if (now - sessionData.timestamp > 8 * 60 * 60 * 1000) {
        localStorage.removeItem(STORAGE_KEYS.SESSION);
        window.location.href = 'admin.html';
        return;
    }
}

// Initialize dashboard
function initializeDashboard() {
    // Set default date filters (last 30 days)
    const today = new Date();
    const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    
    document.getElementById('filterFrom').value = thirtyDaysAgo.toISOString().split('T')[0];
    document.getElementById('filterTo').value = today.toISOString().split('T')[0];
}

// Setup event listeners
function setupEventListeners() {
    // Logout button
    document.getElementById('logoutBtn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem(STORAGE_KEYS.SESSION);
        window.location.href = 'admin.html';
    });

    // Filter inputs
    document.getElementById('filterFrom').addEventListener('change', applyFilters);
    document.getElementById('filterTo').addEventListener('change', applyFilters);
    document.getElementById('filterName').addEventListener('input', debounce(applyFilters, 300));

    // Apply filters button
    document.getElementById('applyFilters').addEventListener('click', applyFilters);

    // Export buttons
    document.getElementById('exportCsv').addEventListener('click', exportToCSV);
    document.getElementById('exportPdf').addEventListener('click', exportToPDF);

    // Modal close
    document.getElementById('modalClose').addEventListener('click', closeModal);
    document.getElementById('locationModal').addEventListener('click', (e) => {
        if (e.target.id === 'locationModal') {
            closeModal();
        }
    });

    // Listen for new surveys (from form submission)
    window.addEventListener('surveyAdded', () => {
        loadData();
    });
}

// Load all data
function loadData() {
    loadStatistics();
    applyFilters();
}

// Load statistics
function loadStatistics() {
    const surveys = getSurveys();
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

    // Count today's surveys
    const todaySurveys = surveys.filter(survey => {
        const surveyDate = new Date(survey.created_at);
        return surveyDate >= todayStart && surveyDate < todayEnd;
    });

    // Update statistics
    document.getElementById('todayCount').textContent = todaySurveys.length;
    document.getElementById('allTimeCount').textContent = surveys.length;

    // Animate counters
    animateCounter('todayCount', todaySurveys.length);
    animateCounter('allTimeCount', surveys.length);
}

// Animate counter
function animateCounter(elementId, targetValue) {
    const element = document.getElementById(elementId);
    const startValue = parseInt(element.textContent) || 0;
    const duration = 1000;
    const startTime = performance.now();

    function updateCounter(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const currentValue = Math.floor(startValue + (targetValue - startValue) * progress);
        
        element.textContent = currentValue;
        
        if (progress < 1) {
            requestAnimationFrame(updateCounter);
        }
    }
    
    requestAnimationFrame(updateCounter);
}

// Get surveys from localStorage
function getSurveys() {
    const surveys = localStorage.getItem(STORAGE_KEYS.SURVEYS);
    return surveys ? JSON.parse(surveys) : [];
}

// Apply filters
function applyFilters() {
    const surveys = getSurveys();
    const filterFrom = document.getElementById('filterFrom').value;
    const filterTo = document.getElementById('filterTo').value;
    const filterName = document.getElementById('filterName').value.trim().toLowerCase();

    filteredSurveys = surveys.filter(survey => {
        const surveyDate = new Date(survey.created_at);
        
        // Date filter
        if (filterFrom) {
            const fromDate = new Date(filterFrom);
            if (surveyDate < fromDate) return false;
        }
        
        if (filterTo) {
            const toDate = new Date(filterTo);
            toDate.setHours(23, 59, 59, 999); // End of day
            if (surveyDate > toDate) return false;
        }
        
        // Name filter
        if (filterName) {
            const surveyName = (survey.name || '').toLowerCase();
            if (!surveyName.includes(filterName)) return false;
        }
        
        return true;
    });

    // Sort by creation date (newest first)
    filteredSurveys.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    renderTable();
    updateMap();
}

// Render data table
function renderTable() {
    const tbody = document.getElementById('dataTableBody');
    const emptyState = document.getElementById('emptyState');
    
    if (filteredSurveys.length === 0) {
        tbody.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    tbody.innerHTML = filteredSurveys.map(survey => {
        const createdDate = new Date(survey.created_at).toLocaleString();
        const hasLocation = survey.latitude && survey.longitude;
        const hasPhoto = survey.photo_path;
        
        return `
            <tr>
                <td>${createdDate}</td>
                <td>${escapeHtml(survey.name || '')}</td>
                <td>${escapeHtml(survey.mobile || '-')}</td>
                <td class="wrap">${escapeHtml(survey.address || '')}</td>
                <td>${escapeHtml(survey.installed || '')}</td>
                <td>${survey.installed_kw || '-'}</td>
                <td>₹${survey.monthly_bill || ''}</td>
                <td>${escapeHtml(survey.interested || '')}</td>
                <td>
                    ${hasPhoto ? 
                        `<a href="#" class="photo-link" onclick="viewPhoto('${survey.photo_path}')">View</a>` : 
                        '-'
                    }
                </td>
                <td>
                    ${hasLocation ? 
                        `<button class="view-location-btn" onclick="viewLocation(${survey.latitude}, ${survey.longitude}, '${escapeHtml(survey.name || 'Entry')}')">
                            <i class="fas fa-map-marker-alt"></i> View
                        </button>` : 
                        '-'
                    }
                </td>
            </tr>
        `;
    }).join('');
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// View photo
function viewPhoto(photoId) {
    const photoData = getPhotoFromStorage(photoId);
    if (photoData) {
        // Create a new window to view the photo
        const photoWindow = window.open('', '_blank');
        photoWindow.document.write(`
            <html>
                <head>
                    <title>Survey Photo</title>
                    <style>
                        body { 
                            margin: 0; 
                            padding: 20px; 
                            background: #0f0f23; 
                            color: white; 
                            font-family: Inter, sans-serif;
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            justify-content: center;
                            min-height: 100vh;
                        }
                        img { 
                            max-width: 100%; 
                            max-height: 80vh; 
                            border-radius: 12px;
                            box-shadow: 0 10px 30px rgba(0,0,0,0.5);
                        }
                        h1 { margin-bottom: 20px; }
                    </style>
                </head>
                <body>
                    <h1>Survey Photo</h1>
                    <img src="${photoData}" alt="Survey Photo">
                </body>
            </html>
        `);
    }
}

// Get photo from localStorage
function getPhotoFromStorage(photoId) {
    const photos = JSON.parse(localStorage.getItem(STORAGE_KEYS.PHOTOS) || '{}');
    return photos[photoId] || null;
}

// Initialize map
function initializeMap() {
    map = L.map('mapContainer').setView([20.5937, 78.9629], 4);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
}

// Update map with markers
function updateMap() {
    // Clear existing markers
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];
    
    if (filteredSurveys.length === 0) {
        return;
    }
    
    const validSurveys = filteredSurveys.filter(survey => 
        survey.latitude && survey.longitude
    );
    
    if (validSurveys.length === 0) {
        return;
    }
    
    const bounds = L.latLngBounds();
    
    validSurveys.forEach(survey => {
        const latlng = [survey.latitude, survey.longitude];
        const marker = L.marker(latlng).addTo(map);
        
        const popupContent = `
            <div style="padding: 10px; min-width: 200px;">
                <h4 style="margin: 0 0 10px 0; color: #333;">${escapeHtml(survey.name || 'Unknown')}</h4>
                <p style="margin: 5px 0; color: #666;"><strong>Address:</strong> ${escapeHtml(survey.address || '')}</p>
                <p style="margin: 5px 0; color: #666;"><strong>Mobile:</strong> ${escapeHtml(survey.mobile || '')}</p>
                <p style="margin: 5px 0; color: #666;"><strong>Date:</strong> ${new Date(survey.created_at).toLocaleDateString()}</p>
                <button onclick="viewLocation(${survey.latitude}, ${survey.longitude}, '${escapeHtml(survey.name || 'Entry')}')" 
                        style="background: #4ecdc4; color: white; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer; margin-top: 10px;">
                    View Details
                </button>
            </div>
        `;
        
        marker.bindPopup(popupContent);
        markers.push(marker);
        bounds.extend(latlng);
    });
    
    // Fit map to show all markers
    if (validSurveys.length > 1) {
        map.fitBounds(bounds, { padding: [20, 20] });
    } else if (validSurveys.length === 1) {
        map.setView([validSurveys[0].latitude, validSurveys[0].longitude], 12);
    }
}

// View location in modal
function viewLocation(lat, lng, name) {
    const modal = document.getElementById('locationModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalMap = document.getElementById('modalMap');
    
    modalTitle.textContent = `Location - ${name}`;
    modal.classList.add('show');
    
    // Clear previous map
    modalMap.innerHTML = '';
    
    // Create new map in modal
    const locationMap = L.map('modalMap').setView([lat, lng], 16);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(locationMap);
    
    L.marker([lat, lng]).addTo(locationMap)
        .bindPopup(`<strong>${name}</strong><br/>Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`)
        .openPopup();
    
    // Add Google Maps link
    const googleMapsLink = document.createElement('div');
    googleMapsLink.style.cssText = 'text-align: center; margin-top: 10px;';
    googleMapsLink.innerHTML = `
        <a href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" 
           style="color: #4ecdc4; text-decoration: none; font-weight: 500;">
            <i class="fas fa-external-link-alt"></i> Open in Google Maps
        </a>
    `;
    modalMap.parentNode.appendChild(googleMapsLink);
}

// Close modal
function closeModal() {
    const modal = document.getElementById('locationModal');
    modal.classList.remove('show');
}

// Export to CSV
function exportToCSV() {
    if (filteredSurveys.length === 0) {
        alert('No data to export');
        return;
    }
    
    const headers = [
        'Created', 'Name', 'Mobile', 'Address', 'Installed', 'kW', 'Bill', 
        'Interested', 'Photo', 'Latitude', 'Longitude'
    ];
    
    const csvContent = [
        headers.join(','),
        ...filteredSurveys.map(survey => [
            new Date(survey.created_at).toLocaleString(),
            `"${(survey.name || '').replace(/"/g, '""')}"`,
            `"${survey.mobile || ''}"`,
            `"${(survey.address || '').replace(/"/g, '""')}"`,
            `"${survey.installed || ''}"`,
            survey.installed_kw || '',
            survey.monthly_bill || '',
            `"${survey.interested || ''}"`,
            survey.photo_path || '',
            survey.latitude || '',
            survey.longitude || ''
        ].join(','))
    ].join('\r\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solar_surveys_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

// Export to PDF
function exportToPDF() {
    if (filteredSurveys.length === 0) {
        alert('No data to export');
        return;
    }
    
    if (!window.jspdf) {
        alert('PDF library not loaded. Please try again.');
        return;
    }
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    
    const margin = 24;
    let y = margin + 16;
    
    // Title
    doc.setFontSize(16);
    doc.text('Solar Survey Report', margin, y);
    y += 20;
    
    // Filters info
    const filterFrom = document.getElementById('filterFrom').value;
    const filterTo = document.getElementById('filterTo').value;
    const filterName = document.getElementById('filterName').value.trim();
    
    const filterParts = [];
    if (filterFrom) filterParts.push(`From: ${filterFrom}`);
    if (filterTo) filterParts.push(`To: ${filterTo}`);
    if (filterName) filterParts.push(`Name: ${filterName}`);
    
    if (filterParts.length > 0) {
        doc.setFontSize(10);
        doc.text(filterParts.join(' | '), margin, y);
        y += 18;
    }
    
    // Table headers
    const headers = ['Created', 'Name', 'Mobile', 'Address', 'Installed', 'kW', 'Bill', 'Interested', 'Lat', 'Lng', 'Map'];
    const colWidths = [100, 80, 85, 150, 45, 40, 55, 55, 60, 60, 40];
    
    doc.setFontSize(9);
    
    // Draw table
    function drawRow(values, isHeader = false) {
        let x = margin;
        const h = 16;
        
        for (let i = 0; i < values.length; i++) {
            const text = String(values[i]).slice(0, 60);
            doc.text(text, x + 2, y + 12, { maxWidth: colWidths[i] - 4 });
            doc.rect(x, y, colWidths[i], h);
            x += colWidths[i];
        }
        
        y += h;
        if (y > 560) {
            doc.addPage();
            y = margin;
        }
    }
    
    // Draw header
    drawRow(headers, true);
    
    // Draw data rows
    filteredSurveys.forEach(survey => {
        const lat = survey.latitude || '';
        const lng = survey.longitude || '';
        const mapUrl = (lat !== '' && lng !== '') ? `https://www.google.com/maps?q=${lat},${lng}` : '';
        
        const values = [
            new Date(survey.created_at).toLocaleString(),
            survey.name || '',
            survey.mobile || '',
            (survey.address || '').replace(/\n/g, ' '),
            survey.installed || '',
            survey.installed_kw || '',
            survey.monthly_bill || '',
            survey.interested || '',
            lat,
            lng,
            mapUrl ? 'Open' : ''
        ];
        
        drawRow(values);
    });
    
    // Save PDF
    doc.save(`solar_surveys_${new Date().toISOString().split('T')[0]}.pdf`);
}

// Debounce function
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Add some fun animations
document.addEventListener('DOMContentLoaded', () => {
    // Animate stat cards on load
    const statCards = document.querySelectorAll('.stat-card');
    statCards.forEach((card, index) => {
        card.style.animationDelay = `${index * 0.1}s`;
    });
    
    // Add hover effects to table rows
    document.addEventListener('mouseover', (e) => {
        if (e.target.closest('tr')) {
            e.target.closest('tr').style.transform = 'scale(1.01)';
        }
    });
    
    document.addEventListener('mouseout', (e) => {
        if (e.target.closest('tr')) {
            e.target.closest('tr').style.transform = 'scale(1)';
        }
    });
});
