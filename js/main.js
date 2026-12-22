/* =========================================================
   main.js — nav, tema, aksen, VFX toggle, kinetic text,
   velocity marquee, spotlights, 3D tilt, modal, form
   ========================================================= */
(function () {
  "use strict";

  var root = document.documentElement;
  var $ = function (sel, scope) { return (scope || document).querySelector(sel); };
  var $$ = function (sel, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(sel));
  };

  var EMAIL = "ardinuariangga@gmail.com";
  var WEB3FORMS_KEY = ""; // isi access key web3forms.com untuk kirim tanpa keluar halaman
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var ACCENTS = ["crescent", "nebula", "cinema"];

  var store = {
    get: function (key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, value); } catch (e) { /* private mode */ }
    }
  };

  /* ---------------- i18n ---------------- */
  function t(key) {
    var lang = root.getAttribute("lang") === "en" ? "en" : "id";
    var dict = window.I18N || {};
    var table = dict[lang] || {};
    return table[key] || (dict.id && dict.id[key]) || key;
  }

  function applyI18n(scope) {
    $$("[data-i18n]", scope).forEach(function (el) {
      var value = t(el.getAttribute("data-i18n"));
      if (value) el.textContent = value;
    });
    $$("[data-i18n-aria]", scope).forEach(function (el) {
      var value = t(el.getAttribute("data-i18n-aria"));
      if (value) el.setAttribute("aria-label", value);
    });
    $$("[data-i18n-placeholder]", scope).forEach(function (el) {
      var value = t(el.getAttribute("data-i18n-placeholder"));
      if (value) el.setAttribute("placeholder", value);
    });
  }

  var langLabel = $("#langLabel");
  var langBtn = $("#langBtn");

  function applyLang(lang) {
    root.setAttribute("lang", lang);
    store.set("nk-lang", lang);
    if (langLabel) langLabel.textContent = lang.toUpperCase();
    applyI18n(document);
    document.dispatchEvent(new CustomEvent("langchange", { detail: lang }));
  }

  function toggleLang() {
    applyLang(root.getAttribute("lang") === "en" ? "id" : "en");
  }

  if (langBtn) langBtn.addEventListener("click", toggleLang);

  /* ---------------- theme, accent & VFX toggle ---------------- */
  var themeBtn = $("#themeBtn");
  var accentBtn = $("#accentBtn");
  var vfxBtn = $("#vfxBtn");

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    store.set("nk-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#F4F7FC" : "#03060F");
    document.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
  }

  function toggleTheme() {
    applyTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light");
  }

  function applyAccent(accent, announce) {
    if (ACCENTS.indexOf(accent) === -1) accent = "crescent";
    root.setAttribute("data-accent", accent);
    store.set("nk-accent", accent);
    document.dispatchEvent(new CustomEvent("accentchange", { detail: accent }));
    if (announce) {
      var key = accent === "nebula"
        ? "toast.accentNebula"
        : (accent === "cinema" ? "toast.accentCinema" : "toast.accentCrescent");
      toast(t(key));
    }
  }

  function cycleAccent() {
    var current = root.getAttribute("data-accent") || "crescent";
    var next = ACCENTS[(ACCENTS.indexOf(current) + 1) % ACCENTS.length];
    applyAccent(next, true);
  }

  function toggleVfx() {
    if (!window.KavaraVFX) return;
    var next = !window.KavaraVFX.isEnabled();
    window.KavaraVFX.setEnabled(next);
    if (vfxBtn) {
      vfxBtn.classList.toggle("is-on", next);
      vfxBtn.setAttribute("aria-pressed", next ? "true" : "false");
    }
    toast(t(next ? "toast.vfxOn" : "toast.vfxOff"));
  }

  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);
  if (accentBtn) accentBtn.addEventListener("click", cycleAccent);
  if (vfxBtn) vfxBtn.addEventListener("click", toggleVfx);

  /* ---------------- kinetic text scramble on hero name & section titles ---------------- */
  var GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789//<>[]";
  function scrambleElement(el, targetText) {
    if (!el || reduceMotion) return;
    var finalStr = targetText || el.textContent;
    var len = finalStr.length;
    var step = 0;
    var maxSteps = len * 2.2;
    if (el.__scrambleId) cancelAnimationFrame(el.__scrambleId);

    var run = function () {
      step += 0.65;
      var out = "";
      for (var i = 0; i < len; i += 1) {
        var ch = finalStr.charAt(i);
        if (ch === " " || step > i * 1.8 + 4) {
          out += ch;
        } else {
          out += GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
        }
      }
      el.textContent = out;
      if (step < maxSteps) {
        el.__scrambleId = requestAnimationFrame(run);
      } else {
        el.textContent = finalStr;
        el.__scrambleId = 0;
      }
    };
    el.__scrambleId = requestAnimationFrame(run);
  }

  var heroNameEl = $(".hero__name");
  if (heroNameEl) {
    heroNameEl.addEventListener("pointerenter", function () {
      scrambleElement(heroNameEl, "Kavara");
    });
  }

  /* ---------------- typing ---------------- */
  var typingEl = $("#typing");
  var typeTimer = null;
  var roleIndex = 0;
  var charIndex = 0;
  var deleting = false;

  function roleList() {
    var roles = window.I18N_ROLES || {};
    var lang = root.getAttribute("lang") === "en" ? "en" : "id";
    return roles[lang] || ["Video Editor"];
  }

  function stepTyping() {
    var list = roleList();
    var word = list[roleIndex % list.length];

    if (!deleting) {
      charIndex += 1;
      typingEl.textContent = word.slice(0, charIndex);
      if (charIndex >= word.length) {
        deleting = true;
        typeTimer = window.setTimeout(stepTyping, 1900);
        return;
      }
      typeTimer = window.setTimeout(stepTyping, 72);
    } else {
      charIndex -= 1;
      typingEl.textContent = word.slice(0, Math.max(0, charIndex));
      if (charIndex <= 0) {
        deleting = false;
        roleIndex += 1;
        typeTimer = window.setTimeout(stepTyping, 300);
        return;
      }
      typeTimer = window.setTimeout(stepTyping, 36);
    }
  }

  function startTyping() {
    if (!typingEl) return;
    window.clearTimeout(typeTimer);
    roleIndex = 0;
    charIndex = 0;
    deleting = false;
    typingEl.textContent = "";
    if (reduceMotion) {
      typingEl.textContent = roleList()[0];
      return;
    }
    stepTyping();
  }

  /* ---------------- HUD 24fps timecode & Pontianak live clock ---------------- */
  var hudTcEl = $("#hudTimecode");
  if (hudTcEl) {
    var tcFrame = 24 * 12;
    var pad2 = function (n) { return n < 10 ? "0" + n : String(n); };
    var renderTc = function () {
      var f = tcFrame % 24;
      var totalSec = Math.floor(tcFrame / 24);
      var s = totalSec % 60;
      var m = Math.floor(totalSec / 60) % 60;
      var h = Math.floor(totalSec / 3600) % 24;
      hudTcEl.textContent = pad2(h) + ":" + pad2(m) + ":" + pad2(s) + ":" + pad2(f);
    };
    renderTc();
    if (!reduceMotion) {
      window.setInterval(function () {
        if (document.hidden) return;
        tcFrame += 1;
        renderTc();
      }, 1000 / 24);
    }
  }

  var pontianakClock = $("#pontianakClock");
  function updatePontianakClock() {
    if (!pontianakClock) return;
    try {
      var formatted = new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Pontianak",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(new Date());
      pontianakClock.textContent = "· " + formatted.replace(".", ":");
    } catch (e) {
      pontianakClock.textContent = "";
    }
  }
  updatePontianakClock();
  window.setInterval(updatePontianakClock, 30000);

  /* ---------------- toasts ---------------- */
  var toastHost = $("#toasts");

  function toast(message) {
    if (!toastHost) return;
    var el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    toastHost.appendChild(el);
    window.setTimeout(function () {
      el.classList.add("is-out");
      window.setTimeout(function () { el.remove(); }, 320);
    }, 2600);
  }

  /* ---------------- copy email ---------------- */
  function copyEmail() {
    var fallback = function () {
      var ta = document.createElement("textarea");
      ta.value = EMAIL;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        toast(t("toast.copied"));
      } catch (e) {
        toast(t("toast.copyFail") + EMAIL);
      }
      document.body.removeChild(ta);
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(EMAIL).then(function () {
        toast(t("toast.copied"));
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  $$("[data-copy-email]").forEach(function (btn) {
    btn.addEventListener("click", copyEmail);
  });

  /* ---------------- navigation helpers ---------------- */
  function goTo(selector) {
    var target = document.querySelector(selector);
    if (!target) return;
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  function goTop() {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  /* ---------------- mobile nav ---------------- */
  var nav = $("#nav");
  var menuBtn = $("#menuBtn");

  function closeNav() {
    if (!nav || !menuBtn) return;
    nav.classList.remove("is-open");
    menuBtn.setAttribute("aria-expanded", "false");
  }

  if (nav && menuBtn) {
    menuBtn.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    $$(".nav__link", nav).forEach(function (link) {
      link.addEventListener("click", closeNav);
    });
    document.addEventListener("click", function (event) {
      if (!nav.classList.contains("is-open")) return;
      if (nav.contains(event.target) || menuBtn.contains(event.target)) return;
      closeNav();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeNav();
    });
  }

  /* ---------------- nav scroll-spy & sliding pill ---------------- */
  var navLinks = $$(".nav__link", nav);
  var navIndicator = $("#navIndicator");
  var navSections = navLinks.map(function (link) {
    var href = link.getAttribute("href");
    var sec = href && href.charAt(0) === "#" ? $(href) : null;
    return sec ? { link: link, section: sec } : null;
  }).filter(Boolean);

  function positionNavIndicator(activeLink) {
    if (!navIndicator || !nav) return;
    if (!activeLink || window.innerWidth <= 900) {
      navIndicator.classList.remove("is-active");
      return;
    }
    var navRect = nav.getBoundingClientRect();
    var linkRect = activeLink.getBoundingClientRect();
    if (!linkRect.width) return;
    navIndicator.style.width = linkRect.width + "px";
    navIndicator.style.transform = "translateX(" + (linkRect.left - navRect.left) + "px)";
    navIndicator.classList.add("is-active");
  }

  function updateScrollSpy() {
    if (!navSections.length) return;
    var y = (window.scrollY || window.pageYOffset || 0) + 180;
    var active = null;
    for (var i = 0; i < navSections.length; i += 1) {
      if (navSections[i].section.offsetTop <= y) active = navSections[i].link;
    }
    navLinks.forEach(function (link) {
      link.classList.toggle("is-active", link === active);
    });
    positionNavIndicator(active);
  }

  /* ---------------- command palette ---------------- */
  var palette = $("#palette");
  var paletteInput = $("#paletteInput");
  var paletteList = $("#paletteList");
  var paletteEmpty = $("#paletteEmpty");
  var paletteBtn = $("#paletteBtn");
  var paletteItems = [];
  var paletteActive = 0;

  var ICON = {
    page: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    cube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z"/><path d="m3 7 9 5 9-5M12 12v10"/></svg>',
    theme: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>',
    lang: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    top: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>'
  };

  function activate3dTab(mode) {
    goTop();
    var btn = document.querySelector('[data-3d-mode="' + mode + '"]');
    if (btn) btn.click();
  }

  function buildPaletteItems() {
    return [
      { label: t("nav.about"), icon: ICON.page, run: function () { goTo("#about"); } },
      { label: t("nav.skills"), icon: ICON.page, run: function () { goTo("#skills"); } },
      { label: t("nav.projects"), icon: ICON.page, run: function () { goTo("#projects"); } },
      { label: t("nav.experience"), icon: ICON.page, run: function () { goTo("#experience"); } },
      { label: t("nav.contact"), icon: ICON.page, run: function () { goTo("#contact"); } },
      { label: "3D Model: " + t("stage.rig"), icon: ICON.cube, run: function () { activate3dTab("rig"); } },
      { label: "3D Model: " + t("stage.clapper"), icon: ICON.cube, run: function () { activate3dTab("clapper"); } },
      { label: "3D Model: " + t("stage.lunar"), icon: ICON.cube, run: function () { activate3dTab("lunar"); } },
      { label: t("palette.vfx"), icon: ICON.cube, run: toggleVfx },
      { label: t("palette.theme"), icon: ICON.theme, run: toggleTheme },
      { label: t("palette.accentCrescent"), dot: "linear-gradient(135deg,#4F7BFF,#67E8F9)", run: function () { applyAccent("crescent", true); } },
      { label: t("palette.accentNebula"), dot: "linear-gradient(135deg,#8B5CF6,#F472B6)", run: function () { applyAccent("nebula", true); } },
      { label: t("palette.accentCinema"), dot: "linear-gradient(135deg,#14B8A6,#FBBF24)", run: function () { applyAccent("cinema", true); } },
      { label: t("palette.lang"), icon: ICON.lang, run: toggleLang },
      { label: t("contact.copy"), icon: ICON.mail, run: copyEmail },
      { label: t("palette.top"), icon: ICON.top, run: goTop }
    ];
  }

  function setPaletteActive(index) {
    if (!paletteItems.length) return;
    paletteActive = (index + paletteItems.length) % paletteItems.length;
    $$(".palette__item", paletteList).forEach(function (el, i) {
      var on = i === paletteActive;
      el.classList.toggle("is-active", on);
      el.setAttribute("aria-selected", on ? "true" : "false");
      if (on && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
    });
  }

  function renderPalette(query) {
    if (!paletteList) return;
    paletteItems = buildPaletteItems().filter(function (item) {
      return !query || item.label.toLowerCase().indexOf(query) !== -1;
    });
    paletteList.innerHTML = "";
    paletteActive = 0;

    paletteItems.forEach(function (item, index) {
      var el = document.createElement("div");
      el.className = "palette__item" + (index === 0 ? " is-active" : "");
      el.setAttribute("role", "option");
      el.setAttribute("aria-selected", index === 0 ? "true" : "false");
      if (item.dot) {
        var dot = document.createElement("span");
        dot.className = "palette__dot";
        dot.style.background = item.dot;
        el.appendChild(dot);
      } else {
        el.innerHTML = item.icon;
      }
      var text = document.createElement("span");
      text.textContent = item.label;
      el.appendChild(text);
      el.addEventListener("click", function () { runPaletteItem(item); });
      el.addEventListener("mousemove", function () { setPaletteActive(index); });
      paletteList.appendChild(el);
    });

    if (paletteEmpty) paletteEmpty.hidden = paletteItems.length !== 0;
  }

  function runPaletteItem(item) {
    if (!item) return;
    if (palette && palette.open) palette.close();
    item.run();
  }

  function openPalette() {
    if (!palette || palette.open) return;
    palette.showModal();
    if (paletteInput) {
      paletteInput.value = "";
      renderPalette("");
      paletteInput.focus();
    }
  }

  if (paletteBtn) paletteBtn.addEventListener("click", openPalette);

  if (paletteInput) {
    paletteInput.addEventListener("input", function () {
      renderPalette(paletteInput.value.trim().toLowerCase());
    });
  }

  if (palette) {
    palette.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setPaletteActive(paletteActive + 1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setPaletteActive(paletteActive - 1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        runPaletteItem(paletteItems[paletteActive]);
      } else if (event.key === "Escape") {
        event.preventDefault();
        palette.close();
      }
    });

    palette.addEventListener("click", function (event) {
      var rect = palette.getBoundingClientRect();
      var outside = event.clientX < rect.left || event.clientX > rect.right ||
                    event.clientY < rect.top || event.clientY > rect.bottom;
      if (outside) palette.close();
    });
  }

  document.addEventListener("keydown", function (event) {
    var key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === "k") {
      event.preventDefault();
      if (palette && palette.open) palette.close();
      else openPalette();
    }
  });

  /* ---------------- platform kbd ---------------- */
  var isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || "");
  $$(".icon-btn .kbd").forEach(function (kbd) {
    kbd.textContent = isMac ? "⌘ K" : "Ctrl K";
  });

  /* ---------------- reveal & skill percentage animation ---------------- */
  function animatePct(el) {
    var target = parseInt(el.getAttribute("data-pct"), 10);
    if (isNaN(target) || reduceMotion) return;
    var started = performance.now();
    var duration = 1150;
    el.textContent = "0%";
    var tick = function (now) {
      var progress = Math.min(1, (now - started) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased) + "%";
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  var revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        var pctEl = entry.target.querySelector(".skill__pct[data-pct]");
        if (pctEl) animatePct(pctEl);
        if (entry.target.classList.contains("kicker")) {
          scrambleElement(entry.target, entry.target.textContent);
        }
        revealIO.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -36px 0px" });
    revealEls.forEach(function (el) { revealIO.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------------- counters ---------------- */
  $$(".stat__num").forEach(function (el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    if (isNaN(target)) return;
    var suffix = el.getAttribute("data-suffix") || "";

    if (reduceMotion || !("IntersectionObserver" in window)) {
      el.textContent = target + suffix;
      return;
    }

    el.textContent = "0";
    var counterIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        counterIO.disconnect();
        var started = performance.now();
        var duration = 1350;
        var frame = function (now) {
          var progress = Math.min(1, (now - started) / duration);
          var eased = 1 - Math.pow(1 - progress, 3);
          el.textContent = Math.round(target * eased) + (progress === 1 ? suffix : "");
          if (progress < 1) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
    }, { threshold: 0.6 });
    counterIO.observe(el);
  });

  /* ---------------- velocity-reactive marquee ---------------- */
  var marqueeTrack = $("#marqueeTrack");
  var marqueeVel = 0;
  if (marqueeTrack) {
    Array.prototype.slice.call(marqueeTrack.children).forEach(function (node) {
      marqueeTrack.appendChild(node.cloneNode(true));
    });
    if (!reduceMotion) {
      var mqOffset = 0;
      var mqPaused = false;
      marqueeTrack.parentElement.addEventListener("pointerenter", function () { mqPaused = true; });
      marqueeTrack.parentElement.addEventListener("pointerleave", function () { mqPaused = false; });

      var stepMarquee = function () {
        if (!document.hidden && !mqPaused) {
          var halfW = marqueeTrack.scrollWidth / 2;
          if (halfW > 0) {
            mqOffset -= (0.55 + marqueeVel);
            if (Math.abs(mqOffset) >= halfW) mqOffset += halfW;
            marqueeTrack.style.transform = "translate3d(" + mqOffset.toFixed(2) + "px, 0, 0)";
          }
        }
        marqueeVel *= 0.92;
        requestAnimationFrame(stepMarquee);
      };
      requestAnimationFrame(stepMarquee);
    }
  }

  /* ---------------- scroll chrome, parallax & timeline beam ---------------- */
  var progressBar = $("#progressBar");
  var header = $("#header");
  var toTop = $("#toTop");
  var toTopProgress = $("#toTopProgress");
  var heroSky = $("#heroSky");
  var heroMoon = $("#heroMoon");
  var timeline = $("#timeline");
  var timelineBeam = $("#timelineBeam");
  var RING = 2 * Math.PI * 19;
  var prevScrollY = window.scrollY || 0;
  var ticking = false;

  function onScroll() {
    var rawY = window.scrollY || window.pageYOffset || 0;
    marqueeVel = Math.min(6.5, marqueeVel + Math.abs(rawY - prevScrollY) * 0.045);
    prevScrollY = rawY;

    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY || window.pageYOffset || 0;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;

      if (progressBar) progressBar.style.width = (ratio * 100).toFixed(2) + "%";
      if (header) header.classList.toggle("is-scrolled", y > 10);
      if (toTop) toTop.classList.toggle("is-visible", y > 560);
      if (toTopProgress) toTopProgress.style.strokeDashoffset = String(RING * (1 - ratio));

      if (!reduceMotion) {
        if (heroSky && y < window.innerHeight * 1.3) {
          heroSky.style.setProperty("--sky-y", (y * 0.16).toFixed(1) + "px");
        }
        if (heroMoon && y < window.innerHeight * 1.3) {
          heroMoon.style.setProperty("--moon-y", (y * 0.24).toFixed(1) + "px");
        }
      }

      if (timeline && timelineBeam) {
        var rect = timeline.getBoundingClientRect();
        var vh = window.innerHeight;
        var span = Math.max(1, rect.height - 36);
        var filled = Math.min(span, Math.max(0, (vh * 0.65) - rect.top));
        timelineBeam.style.height = filled.toFixed(1) + "px";
      }

      updateScrollSpy();
      ticking = false;
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () {
    onScroll();
    positionFilterIndicator();
  });

  if (toTop) toTop.addEventListener("click", goTop);

  /* ---------------- project filters, sliding pill & bento wide cards ---------------- */
  var filterBar = $("#projectFilters");
  var filterIndicator = $("#filterIndicator");
  var chips = $$(".chip", filterBar);
  var projectGrid = $("#projectGrid");
  var projectEmpty = $("#projectEmpty");

  function positionFilterIndicator() {
    if (!filterBar || !filterIndicator) return;
    var active = $(".chip.is-active", filterBar);
    if (!active) return;
    var barRect = filterBar.getBoundingClientRect();
    var chipRect = active.getBoundingClientRect();
    if (!chipRect.width) return;
    filterIndicator.style.width = chipRect.width + "px";
    filterIndicator.style.transform = "translateX(" + (chipRect.left - barRect.left) + "px)";
    filterIndicator.classList.add("is-ready");
  }

  function updateWideCards() {
    if (!projectGrid) return;
    var visible = $$(".card:not(.is-hidden)", projectGrid);
    $$(".card", projectGrid).forEach(function (card) { card.classList.remove("is-wide"); });
    if (visible.length % 2 === 1 && visible.length >= 1) {
      visible[visible.length - 1].classList.add("is-wide");
    }
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      chips.forEach(function (c) { c.classList.toggle("is-active", c === chip); });
      positionFilterIndicator();

      var filter = chip.getAttribute("data-filter");
      var shown = 0;
      if (projectGrid) {
        $$(".card", projectGrid).forEach(function (card) {
          var match = filter === "all" || card.getAttribute("data-category") === filter;
          card.classList.remove("is-filtering-in");
          card.classList.toggle("is-hidden", !match);
          if (match) {
            void card.offsetWidth;
            card.classList.add("is-filtering-in");
            shown += 1;
          }
        });
        updateWideCards();
      }
      if (projectEmpty) projectEmpty.hidden = shown !== 0;
    });
  });

  updateWideCards();

  /* ---------------- spotlight, 3D tilt, magnetic & custom cursor ---------------- */
  if (finePointer && !reduceMotion) {
    $$(".spotlight-card").forEach(function (card) {
      card.addEventListener("pointermove", function (event) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", (event.clientX - rect.left).toFixed(1) + "px");
        card.style.setProperty("--my", (event.clientY - rect.top).toFixed(1) + "px");
      });
    });

    $$(".tilt-card").forEach(function (card) {
      card.addEventListener("pointerenter", function () {
        card.style.setProperty("--tilt-t", "0.08s linear");
      });
      card.addEventListener("pointermove", function (event) {
        var rect = card.getBoundingClientRect();
        var nx = (event.clientX - rect.left) / rect.width - 0.5;
        var ny = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.setProperty("--rx", (-ny * 6).toFixed(2) + "deg");
        card.style.setProperty("--ry", (nx * 6).toFixed(2) + "deg");
      });
      card.addEventListener("pointerleave", function () {
        card.style.setProperty("--tilt-t", "0.55s cubic-bezier(.16, 1, .3, 1)");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });

    $$(".magnetic").forEach(function (btn) {
      btn.addEventListener("pointermove", function (event) {
        var rect = btn.getBoundingClientRect();
        var dx = (event.clientX - (rect.left + rect.width / 2)) * 0.18;
        var dy = (event.clientY - (rect.top + rect.height / 2)) * 0.22;
        btn.style.transform = "translate(" + dx.toFixed(1) + "px, " + dy.toFixed(1) + "px)";
      });
      btn.addEventListener("pointerleave", function () {
        btn.style.transform = "";
      });
    });

    var cursorRing = $("#cursorRing");
    var cursorLabel = $("#cursorLabel");
    if (cursorRing) {
      root.classList.add("has-cursor");
      var cx = -100, cy = -100, tx = -100, ty = -100;
      var cursorRaf = 0;

      var tickCursor = function () {
        cx += (tx - cx) * 0.22;
        cy += (ty - cy) * 0.22;
        cursorRing.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)";
        if (Math.abs(tx - cx) > 0.2 || Math.abs(ty - cy) > 0.2) {
          cursorRaf = requestAnimationFrame(tickCursor);
        } else {
          cursorRaf = 0;
        }
      };

      document.addEventListener("pointermove", function (event) {
        tx = event.clientX;
        ty = event.clientY;
        cursorRing.classList.add("is-visible");
        if (!cursorRaf) cursorRaf = requestAnimationFrame(tickCursor);

        if (heroMoon) {
          var mx = (event.clientX / Math.max(1, window.innerWidth)) - 0.5;
          heroMoon.style.setProperty("--moon-x", (-mx * 18).toFixed(1) + "px");
        }

        var labeled = event.target.closest("[data-cursor]");
        if (labeled) {
          var kind = labeled.getAttribute("data-cursor");
          var labelKey = kind === "play"
            ? "cursor.play"
            : (kind === "zoom" ? "cursor.zoom" : (kind === "drag" ? "cursor.drag" : "cursor.open"));
          if (cursorLabel) cursorLabel.textContent = t(labelKey);
          cursorRing.classList.add("is-labeled");
          cursorRing.classList.remove("is-hover");
        } else {
          if (cursorLabel) cursorLabel.textContent = "";
          cursorRing.classList.remove("is-labeled");
          var interactive = event.target.closest("a, button, .chip, input, textarea");
          cursorRing.classList.toggle("is-hover", Boolean(interactive));
        }
      }, { passive: true });

      document.addEventListener("pointerleave", function () {
        cursorRing.classList.remove("is-visible");
      });
    }
  }

  /* ---------------- hover video preview on local mp4 cards ---------------- */
  if (finePointer && !reduceMotion) {
    $$(".card[data-video]").forEach(function (card) {
      var url = card.getAttribute("data-video") || "";
      if (!/\.(mp4|m4v|webm|mov)(\?|$)/i.test(url)) return;
      var thumb = card.querySelector(".card__thumb");
      if (!thumb) return;
      var previewVideo = null;
      var hoverTimer = null;

      card.addEventListener("pointerenter", function () {
        hoverTimer = window.setTimeout(function () {
          if (!previewVideo) {
            previewVideo = document.createElement("video");
            previewVideo.className = "card__preview-video";
            previewVideo.src = url;
            previewVideo.muted = true;
            previewVideo.loop = true;
            previewVideo.playsInline = true;
            previewVideo.preload = "metadata";
            previewVideo.setAttribute("aria-hidden", "true");
            thumb.insertBefore(previewVideo, thumb.querySelector(".card__vf"));
          }
          var p = previewVideo.play();
          if (p && typeof p.then === "function") {
            p.then(function () { card.classList.add("is-previewing"); }).catch(function () {});
          } else {
            card.classList.add("is-previewing");
          }
        }, 160);
      });

      card.addEventListener("pointerleave", function () {
        window.clearTimeout(hoverTimer);
        card.classList.remove("is-previewing");
        if (previewVideo && !previewVideo.paused) previewVideo.pause();
      });
    });
  }

  /* ---------------- project modal ---------------- */
  var modal = $("#projectModal");
  var modalImg = $("#modalImg");
  var modalVideo = $("#modalVideo");
  var modalTag = $("#modalTag");
  var modalTitle = $("#modalTitle");
  var modalContent = $("#modalContent");

  function buildVideo(url, titleText, posterSrc) {
    var yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/);
    var vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    var el;

    if (yt || vm) {
      el = document.createElement("iframe");
      el.src = yt
        ? "https://www.youtube-nocookie.com/embed/" + yt[1] + "?rel=0&modestbranding=1"
        : "https://player.vimeo.com/video/" + vm[1] + "?dnt=1";
      el.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen");
      el.setAttribute("allowfullscreen", "");
      el.setAttribute("title", titleText || "Video");
    } else if (/\.(mp4|m4v|webm|mov)(\?|$)/i.test(url)) {
      el = document.createElement("video");
      el.src = url;
      el.controls = true;
      el.playsInline = true;
      el.preload = "metadata";
      if (posterSrc) el.setAttribute("poster", posterSrc);
    } else {
      el = document.createElement("iframe");
      el.src = url;
      el.setAttribute("allowfullscreen", "");
      el.setAttribute("title", titleText || "Video");
    }
    return el;
  }

  function clearVideo() {
    if (!modalVideo) return;
    modalVideo.innerHTML = "";
    modalVideo.hidden = true;
  }

  function openProject(card) {
    if (!card || !modal) return;

    var img = card.querySelector(".card__thumb img");
    var tag = card.querySelector(".tag");
    var title = card.querySelector(".card__title");
    var template = card.querySelector("template.project-detail");
    var videoUrl = card.getAttribute("data-video");

    clearVideo();

    if (videoUrl && modalVideo) {
      if (modalImg) modalImg.hidden = true;
      modalVideo.appendChild(buildVideo(videoUrl, title ? title.textContent : "", img ? (img.getAttribute("data-poster") || img.getAttribute("src")) : ""));
      modalVideo.hidden = false;
    } else {
      if (modalImg) {
        modalImg.hidden = false;
        modalImg.src = img ? img.getAttribute("src") : "";
        modalImg.alt = img ? (img.getAttribute("alt") || "") : "";
      }
    }

    if (tag && modalTag) modalTag.textContent = tag.textContent;
    if (title && modalTitle) modalTitle.textContent = title.textContent;

    if (modalContent) {
      modalContent.innerHTML = "";
      if (template && template.content) {
        modalContent.appendChild(template.content.cloneNode(true));
      }
      applyI18n(modalContent);
    }

    if (!modal.open) modal.showModal();
  }

  $$(".card[data-video]").forEach(function (card) { card.classList.add("is-video"); });

  $$("[data-open-project]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openProject(btn.closest(".card"));
    });
  });

  $$("[data-close-modal]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var dialog = btn.closest("dialog");
      if (dialog) dialog.close();
    });
  });

  if (modal) {
    modal.addEventListener("close", clearVideo);
    modal.addEventListener("click", function (event) {
      var rect = modal.getBoundingClientRect();
      var outside = event.clientX < rect.left || event.clientX > rect.right ||
                    event.clientY < rect.top || event.clientY > rect.bottom;
      if (outside) modal.close();
    });
  }

  /* ---------------- lightbox ---------------- */
  var lightbox = $("#lightbox");
  var lightboxImg = $("#lightboxImg");
  var lightboxCaption = $("#lightboxCaption");

  $$("[data-lightbox]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var videoCard = btn.closest(".card[data-video]");
      if (videoCard) {
        openProject(videoCard);
        return;
      }

      var src = btn.getAttribute("data-lightbox");
      var caption = btn.getAttribute("data-caption") || "";
      if (!src || !lightbox) return;
      if (lightboxImg) {
        lightboxImg.src = src;
        lightboxImg.alt = caption;
      }
      if (lightboxCaption) lightboxCaption.textContent = caption;
      if (!lightbox.open) lightbox.showModal();
    });
  });

  $$("[data-close-lightbox]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (lightbox) lightbox.close();
    });
  });

  if (lightbox) {
    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) lightbox.close();
    });
  }

  /* ---------------- contact form ---------------- */
  var form = $("#contactForm");
  if (form) {
    var statusEl = $("#formStatus");
    var submitBtn = $("#submitBtn");
    var submitLabel = submitBtn ? submitBtn.querySelector(".btn__label") : null;

    var setError = function (field, message) {
      var wrap = field.closest(".field");
      var slot = document.querySelector('[data-error-for="' + field.name + '"]');
      if (wrap) wrap.classList.toggle("has-error", Boolean(message));
      if (slot) slot.textContent = message || "";
    };

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var name = form.elements.name;
      var email = form.elements.email;
      var message = form.elements.message;
      var bot = form.elements.botcheck;

      if (bot && bot.checked) return;

      var valid = true;

      if (!name.value.trim() || name.value.trim().length < 2) {
        setError(name, t("form.errName"));
        valid = false;
      } else {
        setError(name, "");
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) {
        setError(email, t("form.errEmail"));
        valid = false;
      } else {
        setError(email, "");
      }

      if (message.value.trim().length < 10) {
        setError(message, t("form.errMessage"));
        valid = false;
      } else {
        setError(message, "");
      }

      if (!valid) {
        if (statusEl) {
          statusEl.textContent = "";
          statusEl.className = "form__status";
        }
        var firstError = form.querySelector(".has-error input, .has-error textarea");
        if (firstError) firstError.focus();
        return;
      }

      if (!WEB3FORMS_KEY) {
        var subject = encodeURIComponent("Portfolio — " + name.value.trim());
        var body = encodeURIComponent(
          message.value.trim() + "\n\n— " + name.value.trim() + " <" + email.value.trim() + ">"
        );
        window.location.href = "mailto:" + EMAIL + "?subject=" + subject + "&body=" + body;
        if (statusEl) {
          statusEl.textContent = t("form.mailto");
          statusEl.className = "form__status is-ok";
        }
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (submitLabel) submitLabel.textContent = t("form.sending");
      if (statusEl) {
        statusEl.textContent = t("form.sending");
        statusEl.className = "form__status";
      }

      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: WEB3FORMS_KEY,
          name: name.value.trim(),
          email: email.value.trim(),
          message: message.value.trim(),
          subject: "Portfolio contact — " + name.value.trim()
        })
      })
        .then(function (response) { return response.json(); })
        .then(function (data) {
          if (!data.success) throw new Error(data.message || "failed");
          if (statusEl) {
            statusEl.textContent = t("form.ok");
            statusEl.className = "form__status is-ok";
          }
          form.reset();
        })
        .catch(function () {
          if (statusEl) {
            statusEl.textContent = t("form.fail");
            statusEl.className = "form__status is-error";
          }
        })
        .then(function () {
          if (submitBtn) submitBtn.disabled = false;
          if (submitLabel) submitLabel.textContent = t("contact.send");
        });
    });

    $$("input, textarea", form).forEach(function (field) {
      field.addEventListener("input", function () {
        var wrap = field.closest(".field");
        if (wrap && wrap.classList.contains("has-error")) setError(field, "");
      });
    });
  }

  /* ---------------- footer year ---------------- */
  var yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------------- service worker (production only) ---------------- */
  if ("serviceWorker" in navigator && window.location.protocol === "https:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline shell unavailable */ });
    });
  }

  /* ---------------- boot ---------------- */
  applyTheme(root.getAttribute("data-theme") || "dark");
  applyAccent(root.getAttribute("data-accent") || "crescent", false);
  applyLang(root.getAttribute("lang") || "id");
  startTyping();

  document.addEventListener("langchange", function () {
    startTyping();
    requestAnimationFrame(function () {
      updateScrollSpy();
      positionFilterIndicator();
    });
  });

  onScroll();
  requestAnimationFrame(function () {
    root.classList.add("is-loaded");
    if (heroNameEl) scrambleElement(heroNameEl, "Kavara");
    positionFilterIndicator();
    updateScrollSpy();
  });

  window.__nkReady = true;
})();
