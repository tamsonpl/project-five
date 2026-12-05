/* ==========================================================================
   Order engine preview — upload state, option handling, live price estimate
   --------------------------------------------------------------------------
   تعرفه‌های زیر نمایشی هستند. پس از اتصال به ووکامرس، قیمت هر گزینه باید از
   محصول و ویژگی‌های همان محصول (اندازه، حالت چاپ، نوع چاپ) خوانده شود.
   ========================================================================== */

(function () {
  'use strict';

  var form = document.querySelector('[data-order-form]');
  if (!form) return;

  var RATES = {
    A4: { bw: { single: 700, double: 620 }, color: { single: 2500, double: 2200 } },
    A3: { bw: { single: 1300, double: 1150 }, color: { single: 4600, double: 4000 } }
  };
  var MIN_ORDER = 5000;

  var pagesInput = form.querySelector('[data-pages]');
  var copiesInput = form.querySelector('[data-copies]');
  var priceEl = form.querySelector('[data-price]');
  var hintEl = form.querySelector('[data-price-hint]');
  var priceBox = form.querySelector('[data-price-box]');
  var alertEl = form.querySelector('[data-form-alert]');

  var dropzone = form.querySelector('[data-dropzone]');
  var fileInput = form.querySelector('[data-file-input]');
  var fileChip = form.querySelector('[data-file-chip]');
  var fileName = form.querySelector('[data-file-name]');
  var fileSize = form.querySelector('[data-file-size]');
  var fileRemove = form.querySelector('[data-file-remove]');

  var currentFile = null;
  var displayedPrice = 0;

  /* ---------- Helpers ---------- */

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  function toLatin(value) {
    return String(value)
      .replace(/[۰-۹]/g, function (digit) { return String(FA_DIGITS.indexOf(digit)); })
      .replace(/[٠-٩]/g, function (digit) { return String(AR_DIGITS.indexOf(digit)); })
      .replace(/[^\d]/g, '');
  }

  function toFa(value) {
    return new Intl.NumberFormat('fa-IR').format(value);
  }

  function clampNumber(raw, min, max) {
    var parsed = parseInt(toLatin(raw), 10);
    if (isNaN(parsed)) parsed = min;
    return Math.min(max, Math.max(min, parsed));
  }

  function formatSize(bytes) {
    if (!bytes) return '';
    var kb = bytes / 1024;
    if (kb < 1024) return toFa(Math.max(1, Math.round(kb))) + ' کیلوبایت';
    var mb = Math.round((kb / 1024) * 10) / 10;
    return toFa(mb) + ' مگابایت';
  }

  function readState() {
    var size = form.querySelector('input[name="size"]:checked');
    var mode = form.querySelector('input[name="mode"]:checked');
    var sides = form.querySelector('input[name="sides"]:checked');

    return {
      size: size ? size.value : 'A4',
      mode: mode ? mode.value : 'bw',
      sides: sides ? sides.value : 'single',
      pages: clampNumber(pagesInput.value, 1, 5000),
      copies: clampNumber(copiesInput.value, 1, 999)
    };
  }

  function calcPrice(state) {
    var rate = RATES[state.size][state.mode][state.sides];
    return Math.max(MIN_ORDER, Math.round(rate * state.pages * state.copies));
  }

  /* ---------- Price rendering with a rolling count ---------- */

  function renderPrice(target, animate) {
    var from = displayedPrice;
    displayedPrice = target;

    if (!animate) {
      priceEl.textContent = toFa(target);
      return;
    }

    var start = performance.now();
    var duration = 420;

    function frame(now) {
      var progress = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      priceEl.textContent = toFa(Math.round(from + (target - from) * eased));
      if (progress < 1) window.requestAnimationFrame(frame);
    }

    window.requestAnimationFrame(frame);

    priceBox.classList.remove('is-pulsing');
    void priceBox.offsetWidth;
    priceBox.classList.add('is-pulsing');
    window.setTimeout(function () { priceBox.classList.remove('is-pulsing'); }, 520);
  }

  function updatePrice(animate) {
    var state = readState();
    renderPrice(calcPrice(state), animate);
    hintEl.textContent = toFa(state.pages) + ' صفحه × ' + toFa(state.copies) + ' نسخه';
  }

  /* ---------- Alerts ---------- */

  function showAlert(message, tone) {
    alertEl.textContent = message;
    alertEl.hidden = false;
    if (tone) {
      alertEl.setAttribute('data-tone', tone);
    } else {
      alertEl.removeAttribute('data-tone');
    }
  }

  function hideAlert() {
    alertEl.hidden = true;
    alertEl.textContent = '';
    alertEl.removeAttribute('data-tone');
  }

  /* ---------- Numeric fields ---------- */

  function bindNumericField(input, min, max) {
    input.addEventListener('input', function () {
      updatePrice(true);
    });

    input.addEventListener('blur', function () {
      input.value = toFa(clampNumber(input.value, min, max));
      updatePrice(true);
    });

    input.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        var delta = event.key === 'ArrowUp' ? 1 : -1;
        var next = clampNumber(input.value, min, max) + delta;
        input.value = toFa(Math.min(max, Math.max(min, next)));
        updatePrice(true);
      }
    });
  }

  bindNumericField(pagesInput, 1, 5000);
  bindNumericField(copiesInput, 1, 999);

  form.querySelectorAll('[data-step]').forEach(function (button) {
    button.addEventListener('click', function () {
      var delta = parseInt(button.getAttribute('data-step'), 10) || 0;
      var next = clampNumber(copiesInput.value, 1, 999) + delta;
      copiesInput.value = toFa(Math.min(999, Math.max(1, next)));
      updatePrice(true);
    });
  });

  form.addEventListener('change', function (event) {
    if (event.target.matches('input[type="radio"]')) {
      hideAlert();
      updatePrice(true);
    }
  });

  /* ---------- File selection ---------- */

  function setFile(file) {
    if (!file) return;

    var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      showAlert('فقط فایل PDF قابل قبول است. لطفاً فایل خود را با فرمت PDF انتخاب کنید.');
      fileInput.value = '';
      return;
    }

    currentFile = file;
    fileName.textContent = file.name;
    fileSize.textContent = formatSize(file.size);
    fileChip.hidden = false;
    dropzone.classList.add('has-file');
    hideAlert();
  }

  function clearFile() {
    currentFile = null;
    fileInput.value = '';
    fileChip.hidden = true;
    dropzone.classList.remove('has-file');
    fileName.textContent = '—';
    fileSize.textContent = '';
  }

  if (dropzone && fileInput) {
    fileInput.addEventListener('change', function () {
      setFile(fileInput.files && fileInput.files[0]);
    });

    ['dragenter', 'dragover'].forEach(function (type) {
      dropzone.addEventListener(type, function (event) {
        event.preventDefault();
        event.stopPropagation();
        dropzone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'dragend', 'drop'].forEach(function (type) {
      dropzone.addEventListener(type, function (event) {
        event.preventDefault();
        event.stopPropagation();
        dropzone.classList.remove('is-dragover');
      });
    });

    dropzone.addEventListener('drop', function (event) {
      var dropped = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (dropped) setFile(dropped);
    });
  }

  if (fileRemove) {
    fileRemove.addEventListener('click', clearFile);
  }

  /* ---------- Submit (preview only) ---------- */

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    updatePrice(true);

    if (!currentFile) {
      showAlert('برای ادامه، ابتدا فایل PDF خود را انتخاب کنید.');
      dropzone.classList.remove('shake');
      void dropzone.offsetWidth;
      dropzone.classList.add('shake');
      return;
    }

    showAlert(
      'فایل شما انتخاب شد. اتصال نهایی سفارش و پرداخت پس از فعال‌سازی فروشگاه ووکامرس انجام می‌شود.',
      'info'
    );
  });

  /* ---------- Init ---------- */

  updatePrice(false);
})();
