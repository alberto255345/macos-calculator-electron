// renderer.js
(() => {
  // Controles de janela (semáforos)
  const lightMap = {
    close: '[data-win="close"]',
    minimize: '[data-win="minimize"]',
    maximize: '[data-win="maximize"]',
  };

  Object.entries(lightMap).forEach(([action, selector]) => {
    const el = document.querySelector(selector);
    if (el) el.addEventListener('click', () => {
      const apiName = action === 'close' ? 'winClose'
                    : action === 'minimize' ? 'winMinimize'
                    : 'winToggleMaximize';
      if (window.electronAPI?.[apiName]) window.electronAPI[apiName]();
    });
  });

  const displayEl = document.getElementById('displayValue');
  const historyEl = document.getElementById('miniHistory');
  const keys = document.querySelector('.keys');
  const clearKey = document.getElementById('clearKey');

  let firstOperand = null;
  let operator = null;
  let waitingForSecond = false;
  let displayValue = '0';   // interno usa ponto como separador
  let lastKeyType = null;   // 'digit' | 'operator' | 'equal' | 'fn'

  function updateDisplay() {
    // ALTERAÇÃO: mostra vírgula no display
    const shown = displayValue.replace('.', ','); // <-- ALTERAÇÃO
    displayEl.textContent = shown;
    historyEl.textContent = buildHistory();
    updateClearLabel();                           // <-- ALTERAÇÃO
  }

  function updateClearLabel() {
    // ALTERAÇÃO: AC quando tudo limpo, C quando há valor/estado em uso
    const pristine = displayValue === '0' && firstOperand === null && operator === null;
    clearKey.textContent = pristine ? 'AC' : 'C';
  }

  function buildHistory() {
    if (firstOperand === null || !operator) return '';
    return `${formatNum(firstOperand)} ${operator}`;
  }

  function formatNum(n) {
    const str = String(n);
    if (!str.includes('.')) return str.replace('.', ',');
    return str.replace(/(\.\d*?[1-9])0+$/,'$1').replace(/\.$/,'').replace('.', ','); // vírgula
  }

  function inputDigit(d) {
    if (waitingForSecond) {
      displayValue = d;
      waitingForSecond = false;
    } else {
      displayValue = (displayValue === '0') ? d : displayValue + d;
    }
    lastKeyType = 'digit';
  }

  function inputDecimal() {
    // ALTERAÇÃO: adiciona ponto internamente, exibe vírgula
    if (waitingForSecond) {
      displayValue = '0.';
      waitingForSecond = false;
    } else if (!displayValue.includes('.')) {
      displayValue += '.';
    }
    lastKeyType = 'digit';
  }

  function clearAll() {
    firstOperand = null;
    operator = null;
    waitingForSecond = false;
    displayValue = '0';
    lastKeyType = 'fn';
    setActiveOperator(null);
  }

  function clearEntry() {
    // ALTERAÇÃO: limpar apenas o que está no display (modo "C")
    displayValue = '0';
    lastKeyType = 'fn';
  }

  function toggleSign() {
    if (displayValue === '0') return;
    displayValue = displayValue.startsWith('-') ? displayValue.slice(1) : '-' + displayValue;
    lastKeyType = 'fn';
  }

  function percent() {
    const current = parseFloat(displayValue);
    if (!isFinite(current)) return;
    displayValue = String(round10(current / 100, 12));
    lastKeyType = 'fn';
  }

  function setActiveOperator(op) {
    document.querySelectorAll('.key.op').forEach(btn => btn.classList.remove('active'));
    if (!op) return;
    const btn = Array.from(document.querySelectorAll('.key.op')).find(b => b.dataset.operator === op);
    if (btn) btn.classList.add('active');
  }

  function handleOperator(nextOp) {
    const inputVal = parseFloat(displayValue);

    if (operator && waitingForSecond) {
      operator = nextOp; // trocou de operador antes de digitar o segundo número
      setActiveOperator(operator);
      return;
    }

    if (firstOperand === null) {
      firstOperand = inputVal;
    } else if (operator) {
      const result = compute(firstOperand, inputVal, operator);
      firstOperand = result;
      displayValue = String(result);
    }

    operator = nextOp;
    waitingForSecond = true;
    lastKeyType = 'operator';
    setActiveOperator(operator);
  }

  function equals() {
    if (operator === null || waitingForSecond) return;
    const inputVal = parseFloat(displayValue);
    const result = compute(firstOperand, inputVal, operator);
    displayValue = String(result);
    firstOperand = null;
    operator = null;
    waitingForSecond = false;
    lastKeyType = 'equal';
    setActiveOperator(null);
  }

  function compute(a, b, op) {
    let res;
    switch (op) {
      case '+': res = a + b; break;
      case '−': res = a - b; break;
      case '×': res = a * b; break;
      case '÷': res = b === 0 ? NaN : a / b; break;
      default: res = b;
    }
    return round10(res, 12);
  }

  function round10(num, digits = 12) {
    return parseFloat(Number(num).toFixed(digits));
  }

  // Clique nas teclas
  keys.addEventListener('click', (e) => {
    const btn = e.target.closest('button.key');
    if (!btn) return;

    if (btn.dataset.digit) {
      inputDigit(btn.dataset.digit);
    } else if (btn.dataset.action === 'decimal') {
      inputDecimal(); // interno ponto, display vírgula
    } else if (btn.dataset.action === 'clear') {
      // ALTERAÇÃO: AC limpa tudo; C limpa somente o número atual
      if (clearKey.textContent === 'AC') clearAll();
      else clearEntry();
    } else if (btn.dataset.action === 'sign') {
      toggleSign();
    } else if (btn.dataset.action === 'percent') {
      percent();
    } else if (btn.dataset.operator) {
      handleOperator(btn.dataset.operator);
    } else if (btn.dataset.action === 'equals') {
      equals();
    }

    updateDisplay();
  });

  // Teclado (suporte a vírgula e ponto)
  window.addEventListener('keydown', (e) => {
    const k = e.key;

    if (/\d/.test(k)) {
      inputDigit(k);
    } else if (k === '.' || k === ',') {
      inputDecimal(); // adiciona '.'
    } else if (k === 'Escape') {
      if (clearKey.textContent === 'AC') clearAll();
      else clearEntry();
    } else if (k === '%') {
      percent();
    } else if (k === 'Enter' || k === '=') {
      equals();
    } else if (k === '+' || k === '-') {
      handleOperator(k === '+' ? '+' : '−');
    } else if (k === '*' || k.toLowerCase() === 'x') {
      handleOperator('×');
    } else if (k === '/') {
      handleOperator('÷');
    }

    updateDisplay();
  });

  // Inicial
  updateDisplay();
})();
