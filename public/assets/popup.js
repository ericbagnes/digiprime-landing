(function () {
  var overlay, form, statusEl, submitBtn, lastFocused;

  function build() {
    overlay = document.createElement('div');
    overlay.className = 'lead-modal-overlay';
    overlay.id = 'lead-modal-overlay';
    overlay.hidden = true;
    overlay.innerHTML = [
      '<div class="lead-modal" role="dialog" aria-modal="true" aria-labelledby="lead-modal-title">',
      '<button type="button" class="lead-modal-close" aria-label="Close">&times;</button>',
      '<div class="lead-modal-body">',
      '<div class="eyebrow">Let&#39;s talk</div>',
      '<h2 id="lead-modal-title">Tell me about the manual work eating your week.</h2>',
      '<p class="lead-modal-sub">Name and email &mdash; I read and reply to these personally, no auto-responder wall. You&#39;ll get a short note right away, then a couple of follow-ups over the next few days.</p>',
      '<form id="lead-form" novalidate>',
      '<label class="lead-field"><span>Name</span><input type="text" name="name" autocomplete="name" placeholder="Your name"></label>',
      '<label class="lead-field"><span>Email *</span><input type="email" name="email" autocomplete="email" required placeholder="you@yourbusiness.com"></label>',
      '<input type="text" name="hp_verify_x1" class="lead-hp" tabindex="-1" autocomplete="off" aria-hidden="true">',
      '<button type="submit" class="cta-btn lead-submit">Send it</button>',
      '<div class="lead-form-status" role="status"></div>',
      '</form>',
      '</div>',
      '</div>'
    ].join('');
    document.body.appendChild(overlay);

    form = overlay.querySelector('#lead-form');
    statusEl = overlay.querySelector('.lead-form-status');
    submitBtn = overlay.querySelector('.lead-submit');

    overlay.querySelector('.lead-modal-close').addEventListener('click', closeModal);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !overlay.hidden) closeModal();
    });
    form.addEventListener('submit', onSubmit);
  }

  function openModal() {
    lastFocused = document.activeElement;
    overlay.hidden = false;
    var emailInput = overlay.querySelector('input[name="email"]');
    if (emailInput) emailInput.focus();
  }

  function closeModal() {
    overlay.hidden = true;
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  function showStatus(msg, cls) {
    statusEl.textContent = msg;
    statusEl.className = 'lead-form-status' + (cls ? ' ' + cls : '');
  }

  function onSubmit(e) {
    e.preventDefault();
    var email = form.email.value.trim();
    if (!email || email.indexOf('@') === -1 || email.indexOf('.') === -1) {
      showStatus('Enter a real email address.', 'error');
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';
    showStatus('', '');

    fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name.value.trim(),
        email: email,
        hp_verify_x1: form.hp_verify_x1.value
      })
    })
      .then(function (r) {
        return r.json().catch(function () { return { ok: false }; });
      })
      .then(function (data) {
        if (data.ok) {
          overlay.querySelector('.lead-modal-body').innerHTML =
            '<div class="eyebrow">Got it</div>' +
            '<h2>Thanks &mdash; I&#39;ll reply personally.</h2>' +
            '<p class="lead-modal-sub">Check your inbox in a moment. In the meantime, here&#39;s real proof of work: ' +
            '<a href="/case-studies/">the case studies</a>.</p>';
        } else {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Send it';
          showStatus('Something went wrong — email eric.bagnes@gmail.com directly instead.', 'error');
        }
      })
      .catch(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send it';
        showStatus('Something went wrong — email eric.bagnes@gmail.com directly instead.', 'error');
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    build();
    document.querySelectorAll('[data-lead-form="open"]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        openModal();
      });
    });
  });
})();
