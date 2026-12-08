(function () {
  'use strict';
  const root = document.documentElement;
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('sidebarToggle');
  const opener = document.getElementById('navtoggle');
  const scrim = document.getElementById('scrim');
  const content = document.querySelector('main');
  const footer = document.getElementById('sitefoot');
  const desktop = matchMedia('(min-width:861px)');
  const preferenceKey = 'dfr-sidebar-collapsed';
  const tooltip = document.createElement('div');
  tooltip.className = 'module-tooltip'; tooltip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tooltip);

  function hideTooltip() { tooltip.classList.remove('visible'); }
  function render() {
    const expanded = desktop.matches ? !root.classList.contains('modules-collapsed') : nav.classList.contains('open');
    const drawerOpen = !desktop.matches && expanded;
    toggle.setAttribute('aria-label', desktop.matches ? (expanded ? 'Collapse training modules' : 'Expand training modules') : 'Close training modules');
    toggle.setAttribute('aria-expanded', String(expanded));
    opener.setAttribute('aria-label', drawerOpen ? 'Close training modules' : 'Open training modules');
    opener.setAttribute('aria-expanded', String(drawerOpen));
    nav.inert = !desktop.matches && !drawerOpen;
    content.inert = drawerOpen;
    if (footer) footer.inert = drawerOpen;
    scrim.classList.toggle('show', drawerOpen);
    document.body.classList.toggle('modules-drawer-open', drawerOpen);
    hideTooltip();
  }
  function close() {
    const restoreFocus = !desktop.matches && nav.contains(document.activeElement);
    nav.classList.remove('open'); render();
    if (restoreFocus) opener.focus({ preventScroll: true });
  }
  function toggleSidebar() {
    if (desktop.matches) {
      root.classList.toggle('modules-collapsed');
      try { localStorage.setItem(preferenceKey, String(root.classList.contains('modules-collapsed'))); } catch (_) {}
      render();
    } else {
      const willOpen = !nav.classList.contains('open');
      nav.classList.toggle('open', willOpen); render();
      if (willOpen) toggle.focus({ preventScroll: true }); else opener.focus({ preventScroll: true });
    }
  }
  window.trainingSidebar = { toggle: toggleSidebar, close };
  desktop.addEventListener('change', function () { nav.classList.remove('open'); render(); });
  document.addEventListener('keydown', function (event) {
    if (desktop.matches || !nav.classList.contains('open')) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab') return;
    const controls = [opener, ...nav.querySelectorAll('button,a[href]')];
    const index = controls.indexOf(document.activeElement);
    if (index < 0 || (!event.shiftKey && index === controls.length - 1) || (event.shiftKey && index === 0)) {
      event.preventDefault(); controls[event.shiftKey ? controls.length - 1 : 0].focus();
    }
  });
  nav.querySelectorAll('.navlink').forEach(function (link) {
    function showTooltip() {
      if (!desktop.matches || !root.classList.contains('modules-collapsed')) return;
      const bounds = link.getBoundingClientRect();
      tooltip.textContent = link.dataset.label;
      tooltip.style.left = (nav.getBoundingClientRect().right + 12) + 'px';
      tooltip.style.top = Math.max(86, Math.min(innerHeight - 24, bounds.top + bounds.height / 2)) + 'px';
      tooltip.classList.add('visible');
    }
    link.addEventListener('mouseenter', showTooltip);
    link.addEventListener('focus', showTooltip);
    link.addEventListener('mouseleave', hideTooltip);
    link.addEventListener('blur', hideTooltip);
    link.addEventListener('click', hideTooltip);
  });
  nav.addEventListener('scroll', hideTooltip, { passive: true });
  window.addEventListener('resize', hideTooltip, { passive: true });
  render();
})();
