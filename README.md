# Emojipedia Guess the Flag — Console Automation

Скрипты для автоматического прохождения мини-игры **Guess the Flag** на Emojipedia через консоль браузера (DevTools). Решение отслеживает изменения DOM (`MutationObserver` + резервный интервал), извлекает имя страны из URL картинки флага, приводит названия к единому каноническому виду и эмулирует полноценный клик по кнопке варианта ответа.

---

## Режимы работы

* **Обычный (`checkAndClickRound`)** — автоматически находит правильный вариант на каждом раунде и кликает по нему сразу после загрузки кода.
* **Цикличный (`IIFE` с конечным автоматом)** — ждёт ручного запуска через `startBot()`, после завершения игры вводит тег в поля лидерборда (`SVO`), нажимает `Save` после разблокировки кнопки, жмёт `Play again` и начинает следующую игру по кругу с логированием этапов.

---

## Быстрый старт

1. Открой страницу игры **Guess the Flag** в браузере.
2. Открой консоль разработчика (`F12` или `Ctrl+Shift+J` / `Cmd+Option+J`) и перейди во вкладку **Console**.
3. Скопируй нужный блок кода ниже, вставь в консоль и нажми `Enter`.

---

## Код: Обычный режим (прохождение раундов)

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
```

---

## Код: Цикличный режим (с вводом никнейма в топе игроков (по умолчанию SUA, не забудьте изменить), `Save`, `Play again` и запуском по команде)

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
    log(`Клик по кнопке${label ? ` [${label}]` : ''}:`, btn.textContent.trim());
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
      log('Обнаружен активный раунд, сброс финального состояния');
      endGameState = 'IDLE';
    }

    const rawCountry = fileName.replace(/^flag-/i, '').split('_')[0];
    const matchedBtn = buttons.find(btn => isMatch(btn.textContent, rawCountry));

    if (matchedBtn && !matchedBtn.disabled) {
      lastClickedRoundKey = roundKey;
      log(`Раунд: ${rawCountry} -> "${matchedBtn.textContent.trim()}"`);
      setTimeout(() => triggerButtonClick(matchedBtn, 'OPTION'), 20);
    }
  }

  function handleEndGameFlow() {
    const otpInputs = [...document.querySelectorAll('input[class*="InputOTP_input-otp"]')];
    const saveBtn = findButtonByText('Save');
    const playAgainBtn = findButtonByText('Play again');

    if (endGameState !== 'IDLE' && Date.now() - stateEnteredAt > 4000) {
      log(`Таймаут состояния ${endGameState}, сброс в IDLE`);
      endGameState = 'IDLE';
    }

    if (otpInputs.length >= 3 && endGameState === 'IDLE') {
      const currentVal = otpInputs.map(i => i.value).join('');
      if (currentVal !== NICKNAME) {
        endGameState = 'ENTERING_OTP';
        stateEnteredAt = Date.now();
        log('Найдены OTP-инпуты, начинаю ввод:', NICKNAME);

        NICKNAME.split('').forEach((char, idx) => {
          setTimeout(() => {
            if (!isRunning) return;
            const inputsNow = [...document.querySelectorAll('input[class*="InputOTP_input-otp"]')];
            if (inputsNow[idx]) {
              setReactInputValue(inputsNow[idx], char);
              log(`Введён символ [${idx + 1}/3]: "${char}"`);
            }
            if (idx === NICKNAME.length - 1) {
              endGameState = 'WAITING_SAVE';
              stateEnteredAt = Date.now();
              log('Ввод завершён, жду разблокировки Save');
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
        log('Save нажата, жду появления Play again');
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
        log('Обнаружена Play again без OTP, жду 250 мс перед перезапуском...');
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
      log('Игра перезапущена');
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
    log('ЗАПУЩЕН. Работаю с текущего экрана...');
    tick();
  };

  window.pauseBot = () => {
    isRunning = false;
    log('НА ПАУЗЕ. Вызови startBot(), чтобы продолжить.');
  };

  window.stopBot = () => {
    isRunning = false;
    observer.disconnect();
    clearInterval(fallbackTimer);
    log('ПОЛНОСТЬЮ ОСТАНОВЛЕН.');
  };

  log('Загружен и ждёт подтверждения. Подготовь игру и напиши в консоли: startBot()');
})();
```

---

## Команды управления (для цикличного режима)

| Команда в консоли | Назначение |
| :--- | :--- |
| `startBot()` | Запустить или возобновить работу бота с текущего экрана |
| `pauseBot()` | Поставить выполнение на паузу (наблюдатель остаётся подключён) |
| `stopBot()` | Полностью остановить `MutationObserver` и `setInterval` |

---

## Как устроена нормализация и обработка ошибок

* **Очистка символов и диакритики.** Строки приводятся к нижнему регистру, раскладываются через `NFD` с удалением диакритических знаков (`Å` → `a`, `ü` → `u`, `é` → `e`, `ç` → `c`), очищаются апострофы, неразрывные пробелы и знаки пунктуации.
* **Амперсанд `&` и `and`.** Символы `&`, `＆` и `&amp;`, а также слово `and` заменяются на пробел с обеих сторон, чтобы названия вида `Turks & Caicos Islands` и слаги вида `turks-caicos-islands` совпадали независимо от наличия союза.
* **Аббревиатуры и префиксы.** Слово `saint` приводится к `st`, а аббревиатуры с точками (`U.S.`) и раздельными буквами (`u s`) склеиваются (`us`).
* **Составные названия территорий.** В `isMatch` проверяется точное совпадение, а также совпадение по границе слова для случаев, когда имя файла короче полного названия на кнопке (например, `st helena` и `st helena ascension tristan da cunha`).
* **Словарь `ALIASES`.** Для редких переименований и альтернативных формулировок (например, `turkey` ↔ `turkiye`, `czechia` ↔ `czech republic`, `ivory coast` ↔ `cote divoire`) используется объект `ALIASES` — при появлении нового расхождения достаточно добавить туда пару ключ-значение.
* **Ввод в React-инпуты и состояния финала.** В цикличном режиме значения в `InputOTP_input-otp` записываются через нативный сеттер `HTMLInputElement.prototype.value` с отправкой событий `input`, `change` и `keyup`, после чего бот ждёт разблокировки `Save` (`!saveBtn.disabled`) и кликает по `Play again` с защитой от зависания состояний по таймауту.
