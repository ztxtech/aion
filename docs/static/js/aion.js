window.HELP_IMPROVE_VIDEOJS = false;

const researchGuide = document.getElementById('orchestration');
const languageButton = document.getElementById('guide-language');

function setGuideLanguage(chinese) {
    researchGuide.lang = chinese ? 'zh-CN' : 'en';
    languageButton.textContent = chinese ? 'English' : '简体中文';
    languageButton.setAttribute('aria-label', chinese ? 'Read the guide in English' : '用简体中文阅读指南');
}

setGuideLanguage(new URLSearchParams(location.search).get('lang') === 'zh');
languageButton.hidden = false;
languageButton.addEventListener('click', () => {
    const chinese = researchGuide.lang === 'en';
    setGuideLanguage(chinese);
    const url = new URL(location.href);
    if (chinese) url.searchParams.set('lang', 'zh');
    else url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
});

for (const code of researchGuide.querySelectorAll('pre > code')) {
    const tools = document.createElement('span');
    tools.className = 'code-tools';
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-live', 'polite');
    const label = () => {
        button.textContent = researchGuide.lang === 'en' ? 'Copy' : '复制';
    };
    label();
    languageButton.addEventListener('click', label);
    tools.append(code.dataset.runtime || 'Shell', button);
    code.before(tools);
    let reset;
    button.addEventListener('click', async () => {
        clearTimeout(reset);
        try {
            await navigator.clipboard.writeText(code.textContent);
            button.textContent = researchGuide.lang === 'en' ? 'Copied' : '已复制';
        } catch {
            window.getSelection().selectAllChildren(code);
            button.textContent = researchGuide.lang === 'en' ? 'Copy manually' : '请手动复制';
        }
        reset = setTimeout(label, 2200);
    });
}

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
