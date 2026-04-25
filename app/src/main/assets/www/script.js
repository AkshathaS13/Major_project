mapboxgl.accessToken = "pk.eyJ1Ijoic3ViaGFtcHJlZXQiLCJhIjoiY2toY2IwejF1MDdodzJxbWRuZHAweDV6aiJ9.Ys8MP5kVTk5P9V2TDvnuDg";

const landingPage = document.getElementById('landing');
const appContainer = document.getElementById('app-container');
const getStartedBtn = document.getElementById('get-started');
const statusIcon = document.getElementById('status-icon');
const statusText = document.getElementById('status-text');
const alertBanner = document.getElementById('alert-banner');
const shelterList = document.getElementById('shelter-list');
const routeInfo = document.getElementById('route-info');
const navigateBtn = document.getElementById('navigate-btn');
const shareLocationBtn = document.getElementById('share-location');
const refreshLocationBtn = document.getElementById('refresh-location');
const locationDialog = document.getElementById('location-dialog');
const allowLocationBtn = document.getElementById('allow-location');
const denyLocationBtn = document.getElementById('deny-location');
const locationStatus = document.getElementById('location-status');
const locationText = document.getElementById('location-text');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
const sidebar = document.getElementById('sidebar');
const sidebarHandle = document.getElementById('sidebar-handle');


let map;
let directions;
let userMarker;
let currentLocation = null;
let locationWatchId = null;
let isDragging = false;
let startY = 0;
let startHeight = 0;
let isMobile = window.innerWidth <= 768;
let locationUpdateCount = 0;
const MAX_LOCATION_UPDATES = 5; 


let shelters = [
    {
        id: 1,
        name: "Safe Bunker 1",
        lat: 12.954371,
        lng: 74.870494,
        capacity: 250,
        currentOccupancy: 120,
        facilities: ["Medical", "Food", "Water", "Power"],
        distance: null 
    },
    {
        id: 2,
        name: "Safe Bunker 2",
        lat: 12.954331,
        lng: 74.872322,
        capacity: 180,
        currentOccupancy: 85,
        facilities: ["Medical", "Food", "Water"],
        distance: null 
    },
    {
        id: 3,
        name: "Safe Bunker 3",
        lat: 12.952000,
        lng: 74.868000,
        capacity: 300,
        currentOccupancy: 150,
        facilities: ["Medical", "Food", "Water", "Power", "Sanitation"],
        distance: null 
    }
];


getStartedBtn.addEventListener('click', () => {
    landingPage.style.display = 'none';
    locationDialog.style.display = 'flex';
});

allowLocationBtn.addEventListener('click', () => {
    locationDialog.style.display = 'none';
    appContainer.style.display = 'block';
    getUserLocation(true);
});

denyLocationBtn.addEventListener('click', () => {
    locationDialog.style.display = 'none';
    appContainer.style.display = 'block';
    getUserLocation(false);
});

navigateBtn.addEventListener('click', () => {
    alert('Navigation started to the selected shelter. Follow the route on the map.');
});

shareLocationBtn.addEventListener('click', () => {
    if (currentLocation) {
        alert(`Location shared with emergency services: ${currentLocation.lat.toFixed(6)}, ${currentLocation.lng.toFixed(6)}`);
    } else {
        alert('Location not available. Please enable location services.');
    }
});

refreshLocationBtn.addEventListener('click', () => {
    locationUpdateCount = 0; 
    getUserLocation(true);
});

mobileMenuBtn.addEventListener('click', () => {
    mobileMenu.classList.toggle('active');
});


document.addEventListener('click', (e) => {
    if (!mobileMenu.contains(e.target) && !mobileMenuBtn.contains(e.target)) {
        mobileMenu.classList.remove('active');
    }
});


if (isMobile) {
    
    sidebar.addEventListener('touchstart', startDrag, { passive: false });
    sidebar.addEventListener('mousedown', startDrag);
    
    document.addEventListener('touchmove', drag, { passive: false });
    document.addEventListener('mousemove', drag);
    
    document.addEventListener('touchend', endDrag);
    document.addEventListener('mouseup', endDrag);
    
    
    sidebarHandle.addEventListener('click', (e) => {
        if (!isDragging) {
            sidebar.classList.toggle('expanded');
        }
    });
    
    
    const interactiveElements = sidebar.querySelectorAll('button, .shelter-item, a');
    interactiveElements.forEach(el => {
        el.addEventListener('touchstart', (e) => {
            e.stopPropagation();
        });
        el.addEventListener('mousedown', (e) => {
            e.stopPropagation();
        });
    });
}

function startDrag(e) {
    
    if (e.target.closest('button, .shelter-item, a')) {
        return;
    }
    
    isDragging = true;
    startY = e.clientY || e.touches[0].clientY;
    startHeight = sidebar.getBoundingClientRect().height;
    sidebar.style.transition = 'none';
    e.preventDefault();
}

function drag(e) {
    if (!isDragging) return;
    
    const currentY = e.clientY || (e.touches && e.touches[0].clientY);
    if (!currentY) return;
    
    const deltaY = startY - currentY;
    const newHeight = Math.min(Math.max(startHeight + deltaY, 100), window.innerHeight * 0.8);
    
    sidebar.style.height = `${newHeight}px`;
    e.preventDefault();
}

function endDrag() {
    if (!isDragging) return;
    
    isDragging = false;
    sidebar.style.transition = 'transform 0.3s ease, height 0.3s ease';
    
    const currentHeight = sidebar.getBoundingClientRect().height;
    const threshold = window.innerHeight * 0.4;
    
    if (currentHeight > threshold) {
        sidebar.classList.add('expanded');
        sidebar.style.height = '80vh';
    } else {
        sidebar.classList.remove('expanded');
        sidebar.style.height = '40vh';
    }
}


function getUserLocation(highAccuracy) {
    locationText.textContent = 'Detecting your location...';
    locationStatus.querySelector('i').className = 'fas fa-sync-alt fa-spin';
    
    if (!navigator.geolocation) {
        locationText.textContent = 'Geolocation is not supported by this browser';
        locationStatus.querySelector('i').className = 'fas fa-exclamation-circle';
        setupMap([-74.006, 40.7128]); 
        return;
    }
    
    
    if (locationWatchId) {
        navigator.geolocation.clearWatch(locationWatchId);
    }
    
    
    locationUpdateCount = 0;
    
    navigator.geolocation.getCurrentPosition(
        position => {
            handleLocationSuccess(position, highAccuracy);
        },
        error => {
            handleLocationError(error);
            setupMap([-74.006, 40.7128]); 
        },
        {
            enableHighAccuracy: highAccuracy,
            timeout: 20000, 
            maximumAge: 60000
        }
    );
}

function handleLocationSuccess(position, highAccuracy) {
    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    const accuracy = position.coords.accuracy;
    
    currentLocation = { lat, lng };
    
    locationText.textContent = `Location: ${lat.toFixed(6)}, ${lng.toFixed(6)} (Accuracy: ${Math.round(accuracy)}m)`;
    locationStatus.querySelector('i').className = 'fas fa-check-circle';
    
    setupMap([lng, lat]);
    
    
    locationWatchId = navigator.geolocation.watchPosition(
        updatePosition,
        locationError,
        {
            enableHighAccuracy: highAccuracy,
            timeout: 15000,
            maximumAge: 30000, 
            distanceFilter: 10 
        }
    );
}

function updatePosition(position) {
    
    locationUpdateCount++;
    if (locationUpdateCount > MAX_LOCATION_UPDATES) {
        
        if (locationWatchId) {
            navigator.geolocation.clearWatch(locationWatchId);
            locationWatchId = null;
            locationText.textContent += ' (Updates paused - click refresh for new location)';
        }
        return;
    }
    
    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    const accuracy = position.coords.accuracy;
    
    
    if (currentLocation && 
        Math.abs(currentLocation.lat - lat) < 0.0001 && 
        Math.abs(currentLocation.lng - lng) < 0.0001) {
        return; 
    }
    
    currentLocation = { lat, lng };
    
    locationText.textContent = `Location: ${lat.toFixed(6)}, ${lng.toFixed(6)} (Accuracy: ${Math.round(accuracy)}m)`;
    
    
    if (userMarker && map) {
        userMarker.setLngLat([lng, lat]);
    }
    
    
    if (directions) {
        directions.setOrigin([lng, lat]);
    }
    
    
    updateShelterDistances();
    
    
    checkShelterArrival();
}

function handleLocationError(error) {
    let message = "Unknown error occurred";
    
    switch(error.code) {
        case error.PERMISSION_DENIED:
            message = "Location access denied. Using default location.";
            break;
        case error.POSITION_UNAVAILABLE:
            message = "Location information unavailable.";
            break;
        case error.TIMEOUT:
            message = "Location request timed out.";
            break;
    }
    
    locationText.textContent = message;
    locationStatus.querySelector('i').className = 'fas fa-exclamation-triangle';
}

function locationError(error) {
    handleLocationError(error);
}


function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; 
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
        Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distance = R * c;
    return distance;
}


function updateShelterDistances() {
    if (!currentLocation) return;
    
    shelters.forEach(shelter => {
        const distance = calculateDistance(
            currentLocation.lat, 
            currentLocation.lng, 
            shelter.lat, 
            shelter.lng
        );
        
        
        if (distance < 1) {
            shelter.distance = `${(distance * 1000).toFixed(0)} meters`;
        } else {
            shelter.distance = `${distance.toFixed(2)} km`;
        }
    });
    

    shelters.sort((a, b) => {
        const distA = calculateDistance(currentLocation.lat, currentLocation.lng, a.lat, a.lng);
        const distB = calculateDistance(currentLocation.lat, currentLocation.lng, b.lat, b.lng);
        return distA - distB;
    });
    

    updateShelters();
}


function checkShelterArrival() {
    if (!currentLocation) return;
    
    const ARRIVAL_DISTANCE = 0.05; 
    
    shelters.forEach(shelter => {
        const distance = calculateDistance(
            currentLocation.lat, 
            currentLocation.lng, 
            shelter.lat, 
            shelter.lng
        );
        

        if (distance <= ARRIVAL_DISTANCE && shelter.currentOccupancy < shelter.capacity) {

            shelter.currentOccupancy += 1;
            

            if (!shelter.arrivalNotified) {
                alert(`You have arrived at ${shelter.name}. Capacity updated.`);
                shelter.arrivalNotified = true;
                

                updateShelters();
            }
        } else if (distance > ARRIVAL_DISTANCE) {

            shelter.arrivalNotified = false;
        }
    });
}


function setupMap(center) {
    if (map) {
        map.remove();
    }
    
    map = new mapboxgl.Map({
        container: "map",
        style: "mapbox://styles/mapbox/streets-v11",
        center: center,
        zoom: 14
    });
    

    const nav = new mapboxgl.NavigationControl();
    map.addControl(nav);
    

    directions = new MapboxDirections({
        accessToken: mapboxgl.accessToken,
        unit: 'metric',
        profile: 'mapbox/driving',
        interactive: false,
        controls: {
            inputs: true,
            instructions: true,
            profileSwitcher: true 
        }
    });
    
    map.addControl(directions, "top-left");
    

    if (currentLocation) {
        directions.setOrigin([currentLocation.lng, currentLocation.lat]);
    } else {
        directions.setOrigin(center);
    }
    

    userMarker = new mapboxgl.Marker({ color: '#2a6df4' })
        .setLngLat(center)
        .setPopup(new mapboxgl.Popup().setHTML(`
            <h3>Your Location</h3>
            <p>Lat: ${center[1].toFixed(6)}</p>
            <p>Lng: ${center[0].toFixed(6)}</p>
        `))
        .addTo(map);
    

    shelters.forEach(shelter => {
        const el = document.createElement('div');
        el.className = 'shelter-marker';
        el.innerHTML = '<i class="fas fa-home" style="color: #ff6b6b; font-size: 24px;"></i>';
        
        new mapboxgl.Marker(el)
            .setLngLat([shelter.lng, shelter.lat])
            .setPopup(new mapboxgl.Popup().setHTML(`
                <h3>${shelter.name}</h3>
                <p>Capacity: ${shelter.currentOccupancy}/${shelter.capacity} people</p>
                <p>Available: ${shelter.capacity - shelter.currentOccupancy} spots</p>
                <p>Facilities: ${shelter.facilities.join(', ')}</p>
                <p>Distance: ${shelter.distance || 'Calculating...'}</p>
                <button class="btn btn-primary" onclick="setDestination(${shelter.lng}, ${shelter.lat})">Navigate Here</button>
            `))
            .addTo(map);
    });
    

    const bounds = new mapboxgl.LngLatBounds();
    bounds.extend(center);
    shelters.forEach(shelter => bounds.extend([shelter.lng, shelter.lat]));
    map.fitBounds(bounds, { padding: 50 });
    

    updateShelterDistances();
}


function setDestination(lng, lat) {
    directions.setDestination([lng, lat]);
    

    const shelter = shelters.find(s => s.lng === lng && s.lat === lat);
    if (shelter) {
        routeInfo.innerHTML = `
            <h4>Route to ${shelter.name}</h4>
            <div class="route-details">
                <span>Distance:</span> ${shelter.distance || 'Calculating...'}
            </div>
            <div class="route-details">
                <span>Estimated Time:</span> 15 minutes
            </div>
            <div class="route-details">
                <span>Available Capacity:</span> ${shelter.capacity - shelter.currentOccupancy} people
            </div>
            <div class="route-details">
                <span>Route Status:</span> <span style="color: var(--success);">Safe</span>
            </div>
            <p style="margin-top: 10px;">Follow the highlighted route on the map for the safest path.</p>
        `;
    }
    

    map.flyTo({
        center: [lng, lat],
        zoom: 14,
        essential: true
    });
    

    if (isMobile) {
        sidebar.classList.remove('expanded');
    }
    

    alert(`Navigation started to ${shelter.name}. Follow the route on the map.`);
}


function updateShelters() {
    shelterList.innerHTML = '';
    
    shelters.forEach(shelter => {
        const shelterItem = document.createElement('div');
        shelterItem.className = 'shelter-item';
        shelterItem.innerHTML = `
            <h4>${shelter.name}</h4>
            <p><i class="fas fa-users"></i> Capacity: ${shelter.currentOccupancy}/${shelter.capacity} people</p>
            <p><i class="fas fa-list"></i> ${shelter.facilities.join(', ')}</p>
            <p class="distance"><i class="fas fa-road"></i> ${shelter.distance || 'Calculating...'} away</p>
        `;
        
        shelterItem.addEventListener('click', () => {

            document.querySelectorAll('.shelter-item').forEach(item => {
                item.style.borderLeft = '4px solid var(--primary)';
            });
            shelterItem.style.borderLeft = '4px solid var(--accent)';
            

            setDestination(shelter.lng, shelter.lat);
        });
        
        shelterList.appendChild(shelterItem);
    });
}


setTimeout(() => {
    alertBanner.classList.add('danger');
}, 3000);


window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
        document.querySelector('.navbar').classList.add('scrolled');
    } else {
        document.querySelector('.navbar').classList.remove('scrolled');
    }
});


window.addEventListener('resize', () => {
    isMobile = window.innerWidth <= 768;
});