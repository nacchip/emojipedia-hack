let lastClickedRoundKey = '';

const ALIASES = {
  'turkey': 'turkiye',
  'uk': 'united kingdom',
  'us': 'united states',
  'uae': 'united arab emirates',
  'vatican city': 'holy see',
  'french southern territories': 'french southern antarctic lands',
  'st helena': 'st helena ascension tristan da cunha',
  'saint helena': 'st helena ascension tristan da cunha',
  'cote divoire': 'cote divoire ivory coast',
  'ivory coast': 'cote divoire',
  'myanmar burma': 'myanmar',
  'burma': 'myanmar',
  'czechia': 'czech republic',
  'czech republic': 'czechia',
  'eswatini': 'swaziland',
  'swaziland': 'eswatini',
  'north macedonia': 'macedonia',
  'macedonia': 'north macedonia',
  'timor leste': 'east timor',
  'east timor': 'timor leste',
  'cabo verde': 'cape verde',
  'cape verde': 'cabo verde',
  'congo kinshasa': 'democratic republic of the congo',
  'congo brazzaville': 'republic of the congo'
};

function normalizeName(str) {
  let cleaned = String(str || '')
    .replace(/&amp;/gi, ' ')
    .replace(/[&＆]/g, ' ')
    .replace(/[\u00A0\u2000-\u200B\u202F\u3000]/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\bsaint\b/g, 'st')
    // Убираем точки между одиночными буквами: "u.s." -> "us"
    .replace(/\b([a-z])\.(?=[a-z]\b|\.)/g, '$1')
    .replace(/['’‘ʼ`"]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\band\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Склеиваем последовательности одиночных букв ("u s" -> "us"), если они разделены пробелом
  cleaned = cleaned.replace(/\b([a-z])(?:\s+([a-z]))+\b/g, match => match.replace(/\s+/g, ''));

  return ALIASES[cleaned] || cleaned;
}

function isMatch(btnText, targetCountry) {
  const normBtn = normalizeName(btnText);
  const normTarget = normalizeName(targetCountry);

  if (!normBtn || !normTarget) return false;
  if (normBtn === normTarget) return true;

  const shorter = normBtn.length <= normTarget.length ? normBtn : normTarget;
  const longer = normBtn.length > normTarget.length ? normBtn : normTarget;

  if (shorter.length >= 5 && longer.startsWith(shorter + ' ')) {
    return true;
  }

  return false;
}

function triggerButtonClick(btn) {
  btn.focus();
  btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
  btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  btn.click();
  btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
  btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
}

function getFlagFileName(img) {
  const candidates = [
    img.currentSrc,
    img.getAttribute('src'),
    ...(img.getAttribute('srcset') || '').split(',').map(s => s.trim().split(' ')[0])
  ].filter(Boolean);

  for (const url of candidates) {
    try {
      const decoded = decodeURIComponent(url);
      const fileName = decoded.split('/').pop().split('?')[0];
      if (/^flag-[^_]+_[^.]+\.png$/i.test(fileName)) {
        return fileName;
      }
    } catch (_) {}
  }
  return '';
}

function getActiveQuestionContainer() {
  const buttons = [...document.querySelectorAll('button[class*="OptionButton_option-button"]')];
  if (buttons.length < 4) return null;

  let parent = buttons[0].parentElement;
  while (parent && parent !== document.body) {
    const hasFlag = [...parent.querySelectorAll('img')].some(img => getFlagFileName(img));
    const btnCount = parent.querySelectorAll('button[class*="OptionButton_option-button"]').length;
    if (hasFlag && btnCount >= 4) {
      return parent;
    }
    parent = parent.parentElement;
  }

  return document.body;
}

function checkAndClickRound() {
  const container = getActiveQuestionContainer();
  if (!container) return;

  const flagFiles = [...container.querySelectorAll('img')]
    .map(img => getFlagFileName(img))
    .filter(Boolean);

  const fileName = flagFiles.at(-1);
  if (!fileName) return;

  const buttons = [...container.querySelectorAll('button[class*="OptionButton_option-button"]')];
  if (buttons.length < 4) return;

  const texts = buttons.map(btn => btn.textContent.trim());
  if (texts.some(t => t.length === 0)) return;

  const roundKey = `${fileName} || ${texts.join(' | ')}`;
  if (roundKey === lastClickedRoundKey) return;

  const rawCountry = fileName.replace(/^flag-/i, '').split('_')[0];
  const matchedBtn = buttons.find(btn => isMatch(btn.textContent, rawCountry));

  if (matchedBtn && !matchedBtn.disabled) {
    lastClickedRoundKey = roundKey;
    setTimeout(() => triggerButtonClick(matchedBtn), 20);
  }
}

const observer = new MutationObserver(() => {
  requestAnimationFrame(checkAndClickRound);
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
  characterData: true,
  attributes: true,
  attributeFilter: ['src', 'srcset']
});

const fallbackTimer = setInterval(checkAndClickRound, 80);

checkAndClickRound();
