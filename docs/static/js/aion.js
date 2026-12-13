const languageButton = document.getElementById('guide-language');

function setLanguage(chinese) {
    document.documentElement.lang = chinese ? 'zh-CN' : 'en';
    languageButton.textContent = chinese ? 'English' : '简体中文';
}

function toggleLanguage() {
    const chinese = document.documentElement.lang === 'en';
    const url = new URL(location.href);
    if (chinese) url.searchParams.set('lang', 'zh');
    else url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
    setLanguage(chinese);
}

setLanguage(new URL(location.href).searchParams.get('lang') === 'zh');
languageButton.addEventListener('click', toggleLanguage);
languageButton.hidden = false;

function revealCitation() {
    if (location.hash === '#BibTeX') document.getElementById('BibTeX').open = true;
}

revealCitation();
window.addEventListener('hashchange', revealCitation);
document.querySelector('a[href="#BibTeX"]').addEventListener('click', () => {
    document.getElementById('BibTeX').open = true;
});

for (const button of document.querySelectorAll('button[data-copy]')) {
    const code = document.getElementById(button.dataset.copy);
    if (!code) continue;
    let reset;

    function resetLabel() {
        button.textContent = document.documentElement.lang === 'en' ? 'Copy' : '复制';
    }

    async function copyCode() {
        clearTimeout(reset);
        try {
            await navigator.clipboard.writeText(code.textContent);
            button.textContent = document.documentElement.lang === 'en' ? 'Copied' : '已复制';
        } catch {
            window.getSelection().selectAllChildren(code);
            button.textContent = document.documentElement.lang === 'en' ? 'Copy manually' : '请手动复制';
        }
        reset = setTimeout(resetLabel, 2200);
    }

    resetLabel();
    languageButton.addEventListener('click', resetLabel);
    button.addEventListener('click', copyCode);
    button.hidden = false;
}
