/* ============================================
   Italian Net Salary Calculator - Core Logic
   ============================================ */

(function () {
  'use strict';

  // ─── Italian Regions & Regional Tax Rates (2024/2025) ───
  const REGIONS = {
    'Abruzzo':             { rate: 0.0173 },
    'Basilicata':          { rate: 0.0123 },
    'Calabria':            { rate: 0.0173 },
    'Campania':            { rate: 0.0173 },
    'Emilia-Romagna':      { rate: 0.0173 },
    'Friuli Venezia Giulia': { rate: 0.0123 },
    'Lazio':               { rate: 0.0173 },
    'Liguria':             { rate: 0.0123 },
    'Lombardia':           { rate: 0.0173 },
    'Marche':              { rate: 0.0173 },
    'Molise':              { rate: 0.0173 },
    'Piemonte':            { rate: 0.0173 },
    'Puglia':              { rate: 0.0173 },
    'Sardegna':            { rate: 0.0123 },
    'Sicilia':             { rate: 0.0173 },
    'Toscana':             { rate: 0.0162 },
    'Trentino-Alto Adige': { rate: 0.0123 },
    'Umbria':              { rate: 0.0123 },
    'Valle d\'Aosta':      { rate: 0.0123 },
    'Veneto':              { rate: 0.0173 }
  };

  // ─── IRPEF Tax Brackets (2024/2025) ───
  // Simplified 3-bracket system effective from 2024
  const IRPEF_BRACKETS = [
    { min: 0,     max: 28000,  rate: 0.23 },
    { min: 28000, max: 50000,  rate: 0.35 },
    { min: 50000, max: Infinity, rate: 0.43 }
  ];

  // ─── INPS Employee Contribution Rate ───
  const INPS_RATE = 0.0919; // 9.19%

  // ─── IRPEF Deductions for Employees (fixed deduction formula) ───
  function calculateIrpefDeduction(taxableIncome) {
    if (taxableIncome <= 15000) {
      return 1955;
    } else if (taxableIncome <= 28000) {
      return 1910 + (1190 * ((28000 - taxableIncome) / 13000));
    } else if (taxableIncome <= 50000) {
      return 1910 * ((50000 - taxableIncome) / 22000);
    }
    return 0;
  }

  // ─── Calculate IRPEF Tax ───
  function calculateIRPEF(taxableIncome) {
    let tax = 0;
    for (const bracket of IRPEF_BRACKETS) {
      if (taxableIncome <= bracket.min) break;
      const taxable = Math.min(taxableIncome, bracket.max) - bracket.min;
      tax += taxable * bracket.rate;
    }
    // Apply employee tax deduction
    const deduction = calculateIrpefDeduction(taxableIncome);
    tax = Math.max(0, tax - deduction);
    return tax;
  }

  // ─── Main Calculation ───
  function calculateNetSalary(grossAnnual, regionKey) {
    // 1. INPS contribution
    const inps = grossAnnual * INPS_RATE;

    // 2. Taxable income (after INPS)
    const taxableIncome = grossAnnual - inps;

    // 3. IRPEF
    const irpef = calculateIRPEF(taxableIncome);

    // 4. Regional tax (on taxable income)
    const regionalRate = REGIONS[regionKey].rate;
    const regionalTax = taxableIncome * regionalRate;

    // 5. Net salary
    const totalDeductions = inps + irpef + regionalTax;
    const netAnnual = grossAnnual - totalDeductions;
    const netMonthly = netAnnual / 12;

    return {
      grossAnnual,
      grossMonthly: grossAnnual / 12,
      inpsAnnual: inps,
      inpsMonthly: inps / 12,
      irpefAnnual: irpef,
      irpefMonthly: irpef / 12,
      regionalAnnual: regionalTax,
      regionalMonthly: regionalTax / 12,
      netAnnual,
      netMonthly,
      netPercentage: (netAnnual / grossAnnual) * 100
    };
  }

  // ─── DOM Elements ───
  const $ = (sel) => document.querySelector(sel);
  const grossInput = $('#grossSalary');
  const regionSelect = $('#regionSelect');
  const calculateBtn = $('#calculateBtn');
  const resultsSection = $('#resultsSection');
  const salaryError = $('#salaryError');
  const themeToggle = $('#themeToggle');
  const periodBtns = document.querySelectorAll('.period-btn');
  const periodToggle = $('.period-toggle');

  // ─── State ───
  let currentResults = null;
  let currentPeriod = 'monthly';

  // ─── Initialize Regions Dropdown ───
  function initRegions() {
    Object.keys(REGIONS).sort().forEach(region => {
      const option = document.createElement('option');
      option.value = region;
      option.textContent = region;
      regionSelect.appendChild(option);
    });
  }

  // ─── Format Currency ───
  function formatCurrency(value) {
    return new Intl.NumberFormat('it-IT', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }

  // ─── Number Animation ───
  function animateNumber(element, targetValue, prefix = '', duration = 600) {
    const startValue = parseFloat(element.textContent.replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
    const startTime = performance.now();

    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutExpo
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const currentValue = startValue + (targetValue - startValue) * eased;
      element.textContent = prefix + formatCurrency(currentValue);
      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }
    requestAnimationFrame(update);
  }

  // ─── Validate Input ───
  function validateInput() {
    const rawValue = grossInput.value.replace(/[^\d.,]/g, '');
    const numericValue = parseFloat(rawValue.replace(',', '.'));

    // Clear previous error
    salaryError.textContent = '';
    salaryError.classList.remove('visible');
    grossInput.classList.remove('error');

    if (!rawValue || isNaN(numericValue)) {
      showError('Inserisci un importo valido');
      return null;
    }

    if (numericValue < 1000) {
      showError('Lo stipendio minimo è €1.000');
      return null;
    }

    if (numericValue > 10000000) {
      showError('Lo stipendio massimo è €10.000.000');
      return null;
    }

    if (!regionSelect.value) {
      // Highlight region select briefly
      regionSelect.focus();
      return null;
    }

    return numericValue;
  }

  function showError(msg) {
    salaryError.textContent = msg;
    salaryError.classList.add('visible');
    grossInput.classList.add('error');
    // Shake animation
    grossInput.parentElement.style.animation = 'shake 0.4s ease-in-out';
    setTimeout(() => {
      grossInput.parentElement.style.animation = '';
    }, 400);
  }

  // ─── Update Display ───
  function updateDisplay() {
    if (!currentResults) return;
    const r = currentResults;
    const isMonthly = currentPeriod === 'monthly';
    const divisor = isMonthly ? 1 : 1;

    const gross = isMonthly ? r.grossMonthly : r.grossAnnual;
    const inps = isMonthly ? r.inpsMonthly : r.inpsAnnual;
    const irpef = isMonthly ? r.irpefMonthly : r.irpefAnnual;
    const regional = isMonthly ? r.regionalMonthly : r.regionalAnnual;
    const net = isMonthly ? r.netMonthly : r.netAnnual;

    // Animate net salary value
    const netValueEl = $('#netSalaryValue');
    animateNumber(netValueEl, net);

    // Percentage
    $('#netPercentage').textContent = r.netPercentage.toFixed(1) + '%';

    // Breakdown values
    animateNumber($('#grossValue'), gross, '€');
    animateNumber($('#inpsValue'), inps, '-€');
    animateNumber($('#irpefValue'), irpef, '-€');
    animateNumber($('#regionalValue'), regional, '-€');
    animateNumber($('#netTotalValue'), net, '€');

    // Tax bar segments
    const totalGross = r.grossAnnual;
    const netPct = (r.netAnnual / totalGross) * 100;
    const inpsPct = (r.inpsAnnual / totalGross) * 100;
    const irpefPct = (r.irpefAnnual / totalGross) * 100;
    const regionalPct = (r.regionalAnnual / totalGross) * 100;

    setTimeout(() => {
      $('#barNet').style.width = netPct + '%';
      $('#barInps').style.width = inpsPct + '%';
      $('#barIrpef').style.width = irpefPct + '%';
      $('#barRegional').style.width = regionalPct + '%';
    }, 100);
  }

  // ─── Calculate Handler ───
  function handleCalculate() {
    const grossValue = validateInput();
    if (grossValue === null) return;

    // Loading state
    calculateBtn.classList.add('loading');
    calculateBtn.disabled = true;

    // Simulate micro-delay for premium feel
    setTimeout(() => {
      currentResults = calculateNetSalary(grossValue, regionSelect.value);

      // Show results
      resultsSection.classList.remove('hidden');

      // Re-trigger animation
      resultsSection.style.animation = 'none';
      resultsSection.offsetHeight; // force reflow
      resultsSection.style.animation = '';

      updateDisplay();

      // Remove loading state
      calculateBtn.classList.remove('loading');
      calculateBtn.disabled = false;

      // Scroll results into view
      resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 400);
  }

  // ─── Period Toggle ───
  function handlePeriodToggle(e) {
    const btn = e.target.closest('.period-btn');
    if (!btn || btn.classList.contains('active')) return;

    periodBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    currentPeriod = btn.dataset.period;
    periodToggle.dataset.active = currentPeriod;

    updateDisplay();
  }

  // ─── Theme Toggle ───
  function handleThemeToggle() {
    const html = document.documentElement;
    const currentTheme = html.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', newTheme);

    // Persist theme preference
    try {
      chrome.storage.local.set({ theme: newTheme });
    } catch (e) {
      localStorage.setItem('theme', newTheme);
    }
  }

  // ─── Load Saved Theme ───
  function loadTheme() {
    try {
      chrome.storage.local.get(['theme'], (result) => {
        if (result.theme) {
          document.documentElement.setAttribute('data-theme', result.theme);
        }
      });
    } catch (e) {
      const saved = localStorage.getItem('theme');
      if (saved) {
        document.documentElement.setAttribute('data-theme', saved);
      }
    }
  }

  // ─── Input Formatting (live) ───
  function handleInputFormatting(e) {
    // Remove error state on typing
    grossInput.classList.remove('error');
    salaryError.classList.remove('visible');
    salaryError.textContent = '';
  }

  // ─── Keyboard Support ───
  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      handleCalculate();
    }
  }

  // ─── Shake Animation (injected via JS) ───
  function injectShakeKeyframes() {
    const style = document.createElement('style');
    style.textContent = `
      @keyframes shake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-6px); }
        40% { transform: translateX(6px); }
        60% { transform: translateX(-4px); }
        80% { transform: translateX(4px); }
      }
    `;
    document.head.appendChild(style);
  }

  // ─── Initialize ───
  function init() {
    injectShakeKeyframes();
    initRegions();
    loadTheme();

    // Event Listeners
    calculateBtn.addEventListener('click', handleCalculate);
    themeToggle.addEventListener('click', handleThemeToggle);
    periodToggle.addEventListener('click', handlePeriodToggle);
    grossInput.addEventListener('input', handleInputFormatting);
    grossInput.addEventListener('keydown', handleKeyDown);
    regionSelect.addEventListener('keydown', handleKeyDown);

    // Focus on salary input
    setTimeout(() => grossInput.focus(), 100);
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
