window.HELP_IMPROVE_VIDEOJS = false;

const hiddenValue = document.getElementById('hidden-value');

function replayForecast() {
    const actual = hiddenValue.valueAsNumber;
    const second = actual + 2;
    document.getElementById('actual').textContent = actual;
    document.getElementById('leaked').textContent = second;
    document.getElementById('replay-status').textContent = second === 26
        ? 'Both rules give 24 + 2 = 26 because the hidden value matches the prediction. Try another value to expose the leak.'
        : `At step 2, the fixed rule gives 24 + 2 = 26. The leaky rule uses the hidden value and gives ${actual} + 2 = ${second}.`;
}

hiddenValue.addEventListener('input', replayForecast);
replayForecast();
document.getElementById('replay-control').hidden = false;

// Copy BibTeX to clipboard
function copyBibTeX() {
    const bibtexElement = document.getElementById('bibtex-code');
    const button = document.querySelector('.copy-bibtex-btn');
    const copyText = button.querySelector('.copy-text');
    
    if (bibtexElement) {
        navigator.clipboard.writeText(bibtexElement.textContent).then(function() {
            button.classList.add('copied');
            copyText.textContent = 'Copied!';
            
            setTimeout(function() {
                button.classList.remove('copied');
                copyText.textContent = 'Copy';
            }, 2000);
        }).catch(function(err) {
            console.error('Failed to copy: ', err);
            const textArea = document.createElement('textarea');
            textArea.value = bibtexElement.textContent;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            
            button.classList.add('copied');
            copyText.textContent = 'Copied!';
            setTimeout(function() {
                button.classList.remove('copied');
                copyText.textContent = 'Copy';
            }, 2000);
        });
    }
}

// Scroll to top functionality
function scrollToTop() {
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

// Show/hide scroll to top button
window.addEventListener('scroll', function() {
    const scrollButton = document.querySelector('.scroll-to-top');
    if (window.pageYOffset > 300) {
        scrollButton.classList.add('visible');
    } else {
        scrollButton.classList.remove('visible');
    }
});

// Animation on scroll
function setupScrollAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, {
        threshold: 0.1
    });
    
    const layers = document.querySelectorAll('.layer');
    const cards = document.querySelectorAll('.component-card');
    
    [...layers, ...cards].forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(20px)';
        el.style.transition = 'all 0.6s ease-out';
        observer.observe(el);
    });
}

document.addEventListener('DOMContentLoaded', function() {
    // Initialize scroll animations
    setupScrollAnimations();
    
    // Initialize any carousels if present
    if (typeof bulmaCarousel !== 'undefined') {
        var options = {
            slidesToScroll: 1,
            slidesToShow: 1,
            loop: true,
            infinite: true,
            autoplay: true,
            autoplaySpeed: 5000,
        };
        var carousels = bulmaCarousel.attach('.carousel', options);
    }
});
