> [!IMPORTANT]
> **Note:** Gemini AI was used when writing the code.

# Guess the Flag (Emojipedia) — Automation Scripts

A set of scripts to automatically complete the **Guess the Flag** quiz on Emojipedia via the browser console. The logic tracks DOM changes, extracts the country name from the flag image filename, normalizes button text, and selects the matching option.

Both versions are also available as standalone files in the repository root: `hack.js` (standard mode) and `loop_hack.js` (loop mode).

## How to Run

1. Open the [**Guess the Flag**](https://emojipedia.org/emoji-playground/guess-the-flag/) game page in your browser.
2. Open Developer Tools (`F12` or `Ctrl+Shift+J` / `Cmd+Option+J`) and switch to the **Console** tab.
3. Copy the code from the desired section below (or from `hack.js` / `loop_hack.js`), paste it into the console, and press `Enter`.

---

## Standard Mode ([`hack.js`](https://github.com/nacchip/emojipedia-hack/blob/main/hack.js))

Automatically answers all rounds in the current game immediately after being pasted into the console.

<details>
<summary>Show code</summary>

```javascript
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
    .replace(/\b([a-z])\.(?=[a-z]\b|\.)/g, '$1')
    .replace(/['’‘ʼ`"]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\band\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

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
```

</details>

---

## Loop Mode ([`loop_hack.js`](https://github.com/nacchip/emojipedia-hack/blob/main/loop_hack.js))

Waits for manual startup via `startBot()` after being pasted into the console. Completes the entire game, enters a nickname for the leaderboard (defaults to `SUA`, configurable via the `NICKNAME` constant), clicks `Save`, then `Play again`, and repeats the loop.

<details>
<summary>Show code</summary>

```javascript
(() => {
  const DEBUG = true;
  const NICKNAME = 'SUA';

  let isRunning = false;
  let lastClickedRoundKey = '';
  let endGameState = 'IDLE'; // IDLE | ENTERING_OTP | WAITING_SAVE | WAITING_PLAY_AGAIN
  let stateEnteredAt = 0;

  function log(...args) {
    if (DEBUG) console.log('[BOT]', ...args);
  }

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
      .replace(/\b([a-z])\.(?=[a-z]\b|\.)/g, '$1')
      .replace(/['’‘ʼ`"]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\band\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    cleaned = cleaned.replace(/\b([a-z])(?:\s+([a-z]))+\b/g, m => m.replace(/\s+/g, ''));
    return ALIASES[cleaned] || cleaned;
  }

  function isMatch(btnText, targetCountry) {
    const normBtn = normalizeName(btnText);
    const normTarget = normalizeName(targetCountry);

    if (!normBtn || !normTarget) return false;
    if (normBtn === normTarget) return true;

    const shorter = normBtn.length <= normTarget.length ? normBtn : normTarget;
    const longer = normBtn.length > normTarget.length ? normBtn : normTarget;

    return shorter.length >= 5 && longer.startsWith(shorter + ' ');
  }

  function triggerButtonClick(btn, label = '') {
    if (!btn) return false;
    log(`Clicking button${label ? ` [${label}]` : ''}:`, btn.textContent.trim());
    btn.focus();
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    btn.click();
    btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
    btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
    return true;
  }

  function setReactInputValue(input, char) {
    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value'
    ).set;

    input.focus();
    nativeSetter.call(input, char);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { key: char, bubbles: true }));
  }

  function findButtonByText(text) {
    const target = text.toLowerCase();
    return [...document.querySelectorAll('button[class*="Button_btn"]')].find(
      btn => btn.textContent.trim().toLowerCase().includes(target)
    );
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
      if (hasFlag && btnCount >= 4) return parent;
      parent = parent.parentElement;
    }
    return document.body;
  }

  function handleQuizRound() {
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

    if (endGameState !== 'IDLE') {
      log('Active round detected, resetting end-game state');
      endGameState = 'IDLE';
    }

    const rawCountry = fileName.replace(/^flag-/i, '').split('_')[0];
    const matchedBtn = buttons.find(btn => isMatch(btn.textContent, rawCountry));

    if (matchedBtn && !matchedBtn.disabled) {
      lastClickedRoundKey = roundKey;
      log(`Round: ${rawCountry} -> "${matchedBtn.textContent.trim()}"`);
      setTimeout(() => triggerButtonClick(matchedBtn, 'OPTION'), 20);
    }
  }

  function handleEndGameFlow() {
    const otpInputs = [...document.querySelectorAll('input[class*="InputOTP_input-otp"]')];
    const saveBtn = findButtonByText('Save');
    const playAgainBtn = findButtonByText('Play again');

    if (endGameState !== 'IDLE' && Date.now() - stateEnteredAt > 4000) {
      log(`State ${endGameState} timed out, resetting to IDLE`);
      endGameState = 'IDLE';
    }

    if (otpInputs.length >= 3 && endGameState === 'IDLE') {
      const currentVal = otpInputs.map(i => i.value).join('');
      if (currentVal !== NICKNAME) {
        endGameState = 'ENTERING_OTP';
        stateEnteredAt = Date.now();
        log('Found OTP inputs, starting entry:', NICKNAME);

        NICKNAME.split('').forEach((char, idx) => {
          setTimeout(() => {
            if (!isRunning) return;
            const inputsNow = [...document.querySelectorAll('input[class*="InputOTP_input-otp"]')];
            if (inputsNow[idx]) {
              setReactInputValue(inputsNow[idx], char);
              log(`Entered char [${idx + 1}/3]: "${char}"`);
            }
            if (idx === NICKNAME.length - 1) {
              endGameState = 'WAITING_SAVE';
              stateEnteredAt = Date.now();
              log('Entry complete, waiting for Save button to enable');
            }
          }, idx * 70);
        });
        return;
      } else {
        endGameState = 'WAITING_SAVE';
        stateEnteredAt = Date.now();
      }
    }

    if (endGameState === 'WAITING_SAVE') {
      if (saveBtn && !saveBtn.disabled) {
        triggerButtonClick(saveBtn, 'SAVE');
        endGameState = 'WAITING_PLAY_AGAIN';
        stateEnteredAt = Date.now();
        log('Save clicked, waiting for Play again button');
      } else if (!saveBtn && playAgainBtn) {
        endGameState = 'WAITING_PLAY_AGAIN';
        stateEnteredAt = Date.now();
      }
      return;
    }

    if (
      playAgainBtn &&
      !playAgainBtn.disabled &&
      (endGameState === 'WAITING_PLAY_AGAIN' || (endGameState === 'IDLE' && otpInputs.length === 0))
    ) {
      if (endGameState === 'IDLE') {
        endGameState = 'WAITING_PLAY_AGAIN';
        stateEnteredAt = Date.now();
        log('Play again detected without OTP, waiting 250 ms before restarting...');
        setTimeout(() => {
          if (!isRunning) return;
          const otpCheck = document.querySelectorAll('input[class*="InputOTP_input-otp"]').length;
          const btnNow = findButtonByText('Play again');
          if (otpCheck === 0 && btnNow && !btnNow.disabled) {
            lastClickedRoundKey = '';
            triggerButtonClick(btnNow, 'PLAY_AGAIN');
            endGameState = 'IDLE';
          } else {
            endGameState = 'IDLE';
          }
        }, 250);
        return;
      }

      lastClickedRoundKey = '';
      triggerButtonClick(playAgainBtn, 'PLAY_AGAIN');
      endGameState = 'IDLE';
      log('Game restarted');
    }
  }

  function tick() {
    if (!isRunning) return;
    try {
      handleQuizRound();
      handleEndGameFlow();
    } catch (err) {
      console.error('[BOT ERROR]', err);
    }
  }

  const observer = new MutationObserver(() => {
    if (!isRunning) return;
    requestAnimationFrame(tick);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['src', 'srcset', 'disabled']
  });

  const fallbackTimer = setInterval(tick, 100);

  window.startBot = () => {
    isRunning = true;
    lastClickedRoundKey = '';
    endGameState = 'IDLE';
    log('STARTED. Running from current screen...');
    tick();
  };

  window.pauseBot = () => {
    isRunning = false;
    log('PAUSED. Call startBot() to resume.');
  };

  window.stopBot = () => {
    isRunning = false;
    observer.disconnect();
    clearInterval(fallbackTimer);
    log('COMPLETELY STOPPED.');
  };

  log('Loaded and waiting for confirmation. Set up the game and run in console: startBot()');
})();
```

</details>

---

## Control Commands (for Loop Mode)

`startBot()` — start or resume the script from the current screen.

`pauseBot()` — pause execution without disconnecting the observer.

`stopBot()` — completely stop the `MutationObserver` and background timer.

---

> made with love by [@nacchip](https://t.me/nacchip)
