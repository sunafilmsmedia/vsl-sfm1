/* ============================================================= */
/* SUNA FILMS MEDIA — Landing /ai — comportement                 */
/* ============================================================= */
(function () {
  const form         = document.getElementById('leadForm');
  const applyModal   = document.getElementById('applyModal');
  const applyBackdrop= document.getElementById('applyBackdrop');
  const applyClose   = document.getElementById('applyClose');
  let   lastFocused  = null;

  // Wrapper sûr : Clarity peut ne pas être chargé (bloqueur de pub, réseau lent).
  function track(name, key, value) {
    try {
      if (typeof clarity === 'undefined') return;
      if (name)  clarity('event', name);
      if (key)   clarity('set', key, value);
    } catch (e) { /* le tracking ne doit jamais casser le tunnel */ }
  }

  // ===== Attribution Meta : fbclid + cookies _fbc / _fbp =====
  function getCookie(name) {
    var m = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
    return m ? decodeURIComponent(m.pop()) : '';
  }

  // Au chargement : mémorise le fbclid de l'URL (persiste si l'utilisateur reste/revient).
  (function persistFbclid() {
    try {
      var fromUrl = new URLSearchParams(location.search).get('fbclid');
      if (fromUrl) localStorage.setItem('sfm_fbclid', fromUrl);
    } catch (e) { /* localStorage indisponible : on lira l'URL au submit */ }
  })();

  // Renvoie les identifiants d'attribution Meta à joindre au lead.
  function getFbData() {
    var fbclid = '';
    try { fbclid = localStorage.getItem('sfm_fbclid') || ''; } catch (e) {}
    if (!fbclid) {
      try { fbclid = new URLSearchParams(location.search).get('fbclid') || ''; } catch (e) {}
    }

    var fbc = getCookie('_fbc');
    // Si le cookie _fbc n'existe pas encore mais qu'on a le fbclid, on reconstruit
    // le format attendu par Meta : fb.1.<timestamp>.<fbclid>
    if (!fbc && fbclid) {
      fbc = 'fb.1.' + Date.now() + '.' + fbclid;
    }

    return {
      fbclid: fbclid,
      fbc: fbc,
      fbp: getCookie('_fbp'),
      landing_url: location.href,
    };
  }

  // Lead Meta envoyé navigateur (Pixel) + serveur (CAPI) avec le même eventId → dédupliqué.
  function trackLead(payload, fb) {
    try {
      var eventId = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : Date.now() + '-' + Math.random().toString(36).slice(2);
      var parts = (payload.nom || '').trim().split(/\s+/);

      if (typeof fbq !== 'undefined') fbq('track', 'Lead', {}, { eventID: eventId });

      fetch('/api/meta-capi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          eventId: eventId,
          url: location.href,
          email: payload.courriel,
          phone: payload.telephone,
          firstName: parts[0] || '',
          lastName: parts.slice(1).join(' '),
          fbp: fb.fbp,
          fbc: fb.fbc,
        }),
      }).catch(function () { /* la CAPI ne doit jamais bloquer le tunnel */ });
    } catch (e) { /* idem */ }
  }

  // Ouvre / ferme la modal du formulaire d'application
  function openApplyModal() {
    if (!applyModal) return;
    lastFocused = document.activeElement;
    applyModal.classList.add('is-open');
    applyModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (form && typeof form._stepShow === 'function') form._stepShow(0, false);
    setTimeout(function () {
      var first = form && form.querySelector('input[name="nom"]');
      if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
    }, 120);
  }
  function closeApplyModal() {
    if (!applyModal) return;
    applyModal.classList.remove('is-open');
    applyModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  // TOUS les CTAs "Applique pour travailler avec nous" ouvrent la modal
  document.querySelectorAll('.lp-track-cta').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      var src = this.dataset.cta || 'unknown';
      if (typeof fbq !== 'undefined') fbq('trackCustom', 'ClickBookCTA', { source: src });
      track('click_cta', 'cta_source', src);
      openApplyModal();
    });
  });
  if (applyBackdrop) applyBackdrop.addEventListener('click', closeApplyModal);
  if (applyClose)    applyClose.addEventListener('click', closeApplyModal);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && applyModal && applyModal.classList.contains('is-open')) closeApplyModal();
  });

  // ===== Mini-calendrier : choisir une date -> ouvre le formulaire =====
  (function initMiniCal() {
    var grid   = document.getElementById('calGrid');
    var monthE = document.getElementById('calMonth');
    var prevB  = document.getElementById('calPrev');
    var nextB  = document.getElementById('calNext');
    var chosen = document.getElementById('applyChosenDate');
    if (!grid || !monthE) return;

    var MONTHS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    var DAYS   = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
    var today  = new Date(); today.setHours(0,0,0,0);
    var view   = new Date(today.getFullYear(), today.getMonth(), 1);
    var minMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    function render() {
      grid.innerHTML = '';
      monthE.textContent = MONTHS[view.getMonth()] + ' ' + view.getFullYear();
      // Lundi = première colonne
      var firstDow = (new Date(view.getFullYear(), view.getMonth(), 1).getDay() + 6) % 7;
      var daysIn   = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      for (var i = 0; i < firstDow; i++) {
        var e = document.createElement('span');
        e.className = 'lp-cal__day lp-cal__day--empty';
        grid.appendChild(e);
      }
      for (var d = 1; d <= daysIn; d++) {
        var date = new Date(view.getFullYear(), view.getMonth(), d);
        var btn  = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lp-cal__day';
        btn.textContent = d;
        var isPast    = date < today;
        var isWeekend = date.getDay() === 0 || date.getDay() === 6;
        if (isPast || isWeekend) {
          btn.disabled = true;
        } else {
          (function (dt) {
            btn.addEventListener('click', function () { pick(dt); });
          })(date);
        }
        grid.appendChild(btn);
      }
      // Empêche de reculer avant le mois courant
      prevB.disabled = (view.getFullYear() === minMonth.getFullYear() && view.getMonth() === minMonth.getMonth());
    }

    function pick(date) {
      if (chosen) {
        var label = DAYS[date.getDay()] + ' ' + date.getDate() + ' ' + MONTHS[date.getMonth()];
        chosen.textContent = '📅 Appel souhaité : ' + label;
        chosen.hidden = false;
      }
      if (typeof fbq !== 'undefined') fbq('trackCustom', 'ClickBookCTA', { source: 'calendar' });
      track('click_cta', 'cta_source', 'calendar');
      openApplyModal();
    }

    prevB.addEventListener('click', function () {
      view = new Date(view.getFullYear(), view.getMonth() - 1, 1); render();
    });
    nextB.addEventListener('click', function () {
      view = new Date(view.getFullYear(), view.getMonth() + 1, 1); render();
    });
    render();
  })();

  // ===== Totaux live (même source unique de vérité que sunafilmsmedia.com) =====
  var REF_DATE_MS   = new Date('2026-07-16T00:00:00-04:00').getTime();
  var BASE_VIEWS    = 163_000_000;
  var BASE_LEADS    = 5_000;
  var VIEWS_PER_DAY = 112_000;
  var LEADS_PER_DAY = 17;
  function getCurrentTotals() {
    var elapsedDays = Math.max(0, (Date.now() - REF_DATE_MS) / 86_400_000);
    return {
      views: Math.floor(BASE_VIEWS + elapsedDays * VIEWS_PER_DAY),
      leads: Math.floor(BASE_LEADS + elapsedDays * LEADS_PER_DAY)
    };
  }

  // ===== Compteurs animés (carré métriques : vues + leads) =====
  (function initMetrics() {
    var nums = document.querySelectorAll('.lp-metric__value[data-count]');
    if (!nums.length || !('IntersectionObserver' in window)) return;
    var live = getCurrentTotals();
    nums.forEach(function (el) {
      var key = el.getAttribute('data-live');
      if (key && live[key] !== undefined) el.setAttribute('data-count', live[key]);
    });
    var started = false;
    function animate(el) {
      var target = parseInt(el.getAttribute('data-count'), 10) || 0;
      var start  = performance.now();
      var dur    = 1800;
      function step(now) {
        var p = Math.min((now - start) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.floor(eased * target).toLocaleString('fr-CA');
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = target.toLocaleString('fr-CA');
      }
      requestAnimationFrame(step);
    }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting && !started) {
          started = true;
          nums.forEach(animate);
          obs.disconnect();
        }
      });
    }, { threshold: 0.4 });
    obs.observe(document.getElementById('lpMetrics'));
  })();

  // ===== Formulaire multi-étapes (une question à la fois) =====
  (function initSteps() {
    if (!form) return;
    var steps = Array.prototype.slice.call(form.querySelectorAll('.lp-apply__step'));
    if (!steps.length) return;
    var bar = document.getElementById('applyBar');
    var num = document.getElementById('applyStepNum');
    var domaineInput = document.getElementById('lead-domaine');
    var cur = 0;

    function show(i, focus) {
      steps.forEach(function (s, idx) { s.classList.toggle('is-active', idx === i); });
      cur = i;
      if (bar) bar.style.width = ((i + 1) / steps.length * 100) + '%';
      if (num) num.textContent = (i + 1);
      if (focus !== false) {
        var inp = steps[i].querySelector('input:not([type=hidden])');
        setTimeout(function () { if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } } }, 80);
      }
    }
    function validCurrent() {
      var inp = steps[cur].querySelector('input:not([type=hidden])');
      if (inp && !inp.checkValidity()) { inp.reportValidity(); return false; }
      // Étape à choix : exiger une sélection avant d'avancer
      var group = steps[cur].querySelector('.lp-apply__choices[data-target]');
      if (group) {
        var target = document.getElementById(group.getAttribute('data-target'));
        if (target && !target.value) { group.classList.add('is-error'); return false; }
      }
      return true;
    }
    form.querySelectorAll('[data-next]').forEach(function (btn) {
      btn.addEventListener('click', function () { if (validCurrent() && cur < steps.length - 1) show(cur + 1); });
    });
    form.querySelectorAll('[data-back]').forEach(function (btn) {
      btn.addEventListener('click', function () { if (cur > 0) show(cur - 1); });
    });
    // Choix (par groupe : chaque .lp-apply__choices écrit dans son input data-target)
    form.querySelectorAll('.lp-apply__choice').forEach(function (c) {
      c.addEventListener('click', function () {
        var group = c.closest('.lp-apply__choices');
        if (!group) return;
        group.querySelectorAll('.lp-apply__choice').forEach(function (x) { x.classList.remove('is-selected'); });
        c.classList.add('is-selected');
        group.classList.remove('is-error');
        var target = document.getElementById(group.getAttribute('data-target'));
        if (target) target.value = c.dataset.value || '';
      });
    });
    // Entrée = étape suivante (sauf dernière)
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && cur < steps.length - 1) {
        e.preventDefault();
        if (validCurrent()) show(cur + 1);
      }
    });
    // expose pour le handler submit
    form._stepShow = show;
    show(0, false);
  })();

  // Submit du form → serverless function Vercel → GHL + email
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();

      // Validation native (novalidate sur le form → on déclenche manuellement)
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      // Le domaine (étape 4) et l'expérience (étape 5) doivent être choisis
      var domaineEl = document.getElementById('lead-domaine');
      if (domaineEl && !domaineEl.value) {
        var dChoices = domaineEl.closest('.lp-apply__step').querySelector('.lp-apply__choices');
        if (dChoices) dChoices.classList.add('is-error');
        if (form._stepShow) form._stepShow(3);
        return;
      }
      var experienceEl = document.getElementById('lead-experience');
      if (experienceEl && !experienceEl.value) {
        var eChoices = experienceEl.closest('.lp-apply__step').querySelector('.lp-apply__choices');
        if (eChoices) eChoices.classList.add('is-error');
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      const data = new FormData(form);

      // Vérif honeypot
      if (data.get('website')) {
        console.warn('Bot détecté');
        if (submitBtn) submitBtn.disabled = false;
        return;
      }

      const fb = getFbData();
      const payload = {
        nom: data.get('nom') || '',
        telephone: data.get('telephone') || '',
        courriel: data.get('courriel') || '',
        domaine: data.get('domaine') || '',
        experience: data.get('experience') || '',
        // Attribution Meta
        fbclid: fb.fbclid,
        fbc: fb.fbc,
        fbp: fb.fbp,
        landing_url: fb.landing_url,
      };

      fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then((res) => {
          if (!res.ok) throw new Error('Server error');
          return res.json();
        })
        .then(() => {
          trackLead(payload, fb);
          track('lead_submitted', 'lead', 'yes');
          // Redirige vers la page /rdv (vidéo + calendrier), en passant les infos pour pré-remplir
          var qp = new URLSearchParams();
          qp.set('name', payload.nom);
          qp.set('email', payload.courriel);
          qp.set('phone', payload.telephone);
          setTimeout(function () {
            window.location.href = '/rdv?' + qp.toString();
          }, 250);
        })
        .catch((err) => {
          console.error(err);
          track('lead_error', 'lead', 'error');
          alert("Une erreur s'est produite. Vérifie ta connexion et réessaie.");
        })
        .finally(() => {
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  // ===== Slider Impact : flèches prev/next =====
  (function initSliders() {
    document.querySelectorAll('[data-slider]').forEach(function (slider) {
      var track = slider.querySelector('[data-track]');
      var prev  = slider.querySelector('[data-prev]');
      var next  = slider.querySelector('[data-next]');
      if (!track) return;

      function step() {
        var card = track.querySelector('.lp-icard');
        var gap = 18;
        return card ? card.offsetWidth + gap : track.clientWidth * 0.8;
      }
      function update() {
        if (!prev || !next) return;
        var max = track.scrollWidth - track.clientWidth - 2;
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= max;
      }
      if (prev) prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: 'smooth' }); });
      if (next) next.addEventListener('click', function () { track.scrollBy({ left:  step(), behavior: 'smooth' }); });
      track.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      update();
    });
  })();

  // ===== VSL : miniature (bouton orange) → lecture Wistia AVEC le son au clic (pas d'autoplay) =====
  (function initVideoFacade() {
    var WISTIA_ID = 'jekmpm4gvt';
    var facade = document.getElementById('videoFacade');
    var box = facade && facade.closest('.lp-hero__video');
    if (!facade || !box) return;

    facade.addEventListener('click', function () {
      // Le clic (geste utilisateur) autorise la lecture AVEC le son
      var div = document.createElement('div');
      div.id = 'vslPlayer';
      div.className = 'wistia_embed wistia_async_' + WISTIA_ID + ' videoFoam=false';
      div.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
      box.appendChild(div);
      facade.remove();

      // Options de lecture + vitesse ×1.2 + son via l'API Wistia
      window._wq = window._wq || [];
      window._wq.push({
        id: WISTIA_ID,
        options: { autoPlay: true, playbar: true, playButton: true },
        onReady: function (video) {
          try { video.playbackRate(1.2); video.unmute(); video.play(); } catch (e) {}
        }
      });

      // Charge le runtime Wistia une seule fois
      if (!window.__wistiaLoaded) {
        window.__wistiaLoaded = true;
        ['https://fast.wistia.com/embed/medias/' + WISTIA_ID + '.jsonp',
         'https://fast.wistia.com/assets/external/E-v1.js'].forEach(function (src) {
          var s = document.createElement('script');
          s.src = src; s.async = true;
          document.head.appendChild(s);
        });
      }

      if (typeof fbq !== 'undefined') fbq('trackCustom', 'VideoPlay');
      track('video_play', 'played', 'yes');
    });
  })();

  // Écoute le widget de réservation GHL : RDV confirmé → pixel Schedule.
  // Le format des messages GHL n'est pas documenté de façon stable, donc on filtre
  // sur l'origine LeadConnector/msgsndr + des mots-clés de réservation, avec anti-doublon.
  // Source de vérité côté business = les workflows GHL ; ceci sert au tracking pub.
  var scheduleFired = false;
  window.addEventListener('message', function (e) {
    if (scheduleFired) return;
    var origin = e.origin || '';
    if (!/leadconnectorhq\.com|msgsndr\.com|gohighlevel\.com/i.test(origin)) return;

    var raw = '';
    try { raw = typeof e.data === 'string' ? e.data : JSON.stringify(e.data || ''); } catch (x) {}
    // Ignore les messages de simple redimensionnement du widget
    if (/height|resize|setheight/i.test(raw) && !/appoint|book|schedul|confirm/i.test(raw)) return;

    if (/appointment.?booked|booking.?(success|complete|confirmed)|schedul|slotbooked/i.test(raw)) {
      scheduleFired = true;
      if (typeof fbq !== 'undefined') fbq('track', 'Schedule');
      track('booking_scheduled', 'booked', 'yes');
    }
  });
})();
