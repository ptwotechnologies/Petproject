// ==================== PETS DATA ====================

const petsData = {
    1: {
        id: 1,
        name: "Fluffy",
        breed: "Persian Cat",
        age: "3 Months",
        gender: "Female",
        price: "$1,200",
        originalPrice: "$1,500",
        discount: "20% off",
        location: "New York, NY",
        vaccinated: "Yes",
        description: "Meet Fluffy, a beautiful purebred Persian kitten with stunning blue eyes and soft white fur. Perfect for families.",
        images: [
            "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80"
        ],
        seller: {
            name: "Feline Elegance Cattery",
            rating: "4.8/5",
            experience: "8 years"
        },
        features: [
            "Fully vaccinated",
            "Litter trained",
            "Health guarantee",
            "Pedigree papers"
        ]
    },
    2: {
        id: 2,
        name: "Max",
        breed: "Golden Retriever",
        age: "2 Months",
        gender: "Male",
        price: "$1,500",
        originalPrice: "$1,800",
        discount: "17% off",
        location: "Los Angeles, CA",
        vaccinated: "Yes",
        description: "Max is an energetic and friendly Golden Retriever puppy. Loves playing and great with kids.",
        images: [
            "https://images.unsplash.com/photo-1552053831-71594a27632d?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80"
        ],
        seller: {
            name: "Golden Paws Kennel",
            rating: "4.9/5",
            experience: "12 years"
        },
        features: [
            "Vaccination complete",
            "Microchipped",
            "Health certificate",
            "Starter kit included"
        ]
    },
    3: {
        id: 3,
        name: "Bella",
        breed: "Siamese Cat",
        age: "4 Months",
        gender: "Female",
        price: "$900",
        originalPrice: "$1,100",
        discount: "18% off",
        location: "Chicago, IL",
        vaccinated: "Yes",
        description: "Bella is a graceful Siamese kitten with striking blue eyes and a playful personality.",
        images: [
            "https://images.unsplash.com/photo-1513360371669-4adf3dd7dff8?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80"
        ],
        seller: {
            name: "Royal Siamese Cattery",
            rating: "4.7/5",
            experience: "6 years"
        },
        features: [
            "Vaccinated",
            "Spayed",
            "Health screened",
            "30-day guarantee"
        ]
    },
    4: {
        id: 4,
        name: "Rocky",
        breed: "German Shepherd",
        age: "5 Months",
        gender: "Male",
        price: "$1,300",
        originalPrice: "$1,600",
        discount: "19% off",
        location: "Miami, FL",
        vaccinated: "Yes",
        description: "Rocky is a loyal and intelligent German Shepherd puppy. Great for training and protection.",
        images: [
            "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80"
        ],
        seller: {
            name: "Elite Shepherds",
            rating: "4.8/5",
            experience: "10 years"
        },
        features: [
            "All shots completed",
            "Basic obedience trained",
            "Health screened",
            "Family raised"
        ]
    }
};

// ==================== MARKET PAGE FUNCTIONS ====================

// Pet cards load karne ke liye
function loadPetCards(containerId = 'petsContainer') {
    console.log('loadPetCards function called for container:', containerId);
    
    const container = document.getElementById(containerId);
    if (!container) {
        console.error('Container not found:', containerId);
        return;
    }

    // Check if petsData is available
    if (typeof petsData === 'undefined') {
        container.innerHTML = `
            <div class="error-message" style="text-align: center; padding: 40px; color: #ef4444;">
                <i class="fas fa-exclamation-triangle"></i>
                <div>Error: Pets data not available</div>
            </div>
        `;
        return;
    }

    const pets = Object.values(petsData);
    console.log('Loading', pets.length, 'pets');

    // Har card ke liye HTML banao
    const cardsHTML = pets.map(pet => `
        <div class="pet-card" onclick="openPetDetails(${pet.id})">
            <div class="pet-card-image">
                <img src="${pet.images[0]}" alt="${pet.name}" 
                     onerror="this.src='https://images.unsplash.com/photo-1552053831-71594a27632d?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80'">
                <span class="pet-tag">${pet.discount || 'Popular'}</span>
            </div>
            <div class="pet-card-content">
                <h2 class="pet-name">${pet.name}</h2>
                <div class="seller-info">
                    <div class="seller-avatar">
                        <i class="fas fa-store"></i>
                    </div>
                    <div class="seller-details">
                        <h3>${pet.seller.name}</h3>
                        <div class="seller-rating">${'★'.repeat(4)}☆ (${pet.seller.rating})</div>
                    </div>
                </div>
                <div class="pet-details">
                    <div class="pet-detail-item">
                        <span class="pet-detail-label">Breed:</span>
                        <span>${pet.breed}</span>
                    </div>
                    <div class="pet-detail-item">
                        <span class="pet-detail-label">Age:</span>
                        <span>${pet.age}</span>
                    </div>
                    <div class="pet-detail-item">
                        <span class="pet-detail-label">Vaccinated:</span>
                        <span>${pet.vaccinated}</span>
                    </div>
                    <div class="pet-detail-item">
                        <span class="pet-detail-label">Location:</span>
                        <span>${pet.location}</span>
                    </div>
                </div>
                <div class="pet-price">${pet.price}</div>
                <div class="pet-card-actions">
                    <button class="pet-btn pet-btn-contact" onclick="event.stopPropagation(); openPetDetails(${pet.id})">
                        <i class="fas fa-eye"></i> View Details
                    </button>
                    <button class="pet-btn pet-btn-favorite">
                        <i class="far fa-heart"></i>
                    </button>
                </div>
            </div>
        </div>
    `).join('');

    // Cards ko ek wrapper ke andar daalo
    container.innerHTML = `
        <div class="pet-cards-container">
            ${cardsHTML}
        </div>
    `;
    
    console.log('Pets loaded successfully');
}

// Pet details open karne ke liye
function openPetDetails(petId) {
    console.log('Opening pet details:', petId);
    
    if (!petsData[petId]) {
        alert('Pet not found!');
        return;
    }
    
    sessionStorage.setItem('selectedPetId', petId);
    window.location.href = "seller.html";
}

// ==================== INIT ====================

// Auto-load when DOM is ready
document.addEventListener("DOMContentLoaded", function() {
    console.log("DOM loaded, checking for pets container...");
    
    if (document.getElementById('petsContainer')) {
        console.log("Pets container found, loading cards...");
        setTimeout(() => {
            loadPetCards();
        }, 100);
    }
    
    if (document.getElementById('marketPets')) {
        loadPetCards('marketPets');
    }
});

// Export for global access
window.petsData = petsData;
window.loadPetCards = loadPetCards;
window.openPetDetails = openPetDetails;