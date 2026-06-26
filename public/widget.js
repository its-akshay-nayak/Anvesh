(function () {
  'use strict';

  var script = document.currentScript || (function () {
    var scripts = document.getElementsByTagName('script');
    return scripts[scripts.length - 1];
  })();

  var slug      = script.getAttribute('data-chatbot');
  var baseUrl   = script.getAttribute('data-base-url') || window.location.origin;
  var color     = script.getAttribute('data-color') || '#0d9488';
  var position  = script.getAttribute('data-position') || 'bottom-right'; // bottom-right | bottom-left
  var label     = script.getAttribute('data-label') || 'Ask AI';
  var autoOpen  = script.getAttribute('data-auto-open') === 'true';

  if (!slug) {
    console.warn('[AnveshAI Widget] data-chatbot attribute is required.');
    return;
  }

  function hexToRgb(hex) {
    var r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return r ? parseInt(r[1], 16) + ',' + parseInt(r[2], 16) + ',' + parseInt(r[3], 16) : '13,148,136';
  }

  var rgb   = hexToRgb(color);
  var side  = position === 'bottom-left' ? 'left' : 'right';
  var oppSide = position === 'bottom-left' ? 'right' : 'left';

  var style = document.createElement('style');
  style.textContent = [
    '#anveshai-btn {',
    '  position:fixed; bottom:24px; ' + side + ':24px; z-index:9998;',
    '  display:flex; align-items:center; gap:8px;',
    '  height:48px; padding:0 18px; border-radius:999px;',
    '  background:rgb(' + rgb + ');',
    '  color:#fff; font-family:system-ui,sans-serif; font-size:14px; font-weight:600;',
    '  border:none; cursor:pointer;',
    '  box-shadow:0 4px 20px rgba(' + rgb + ',0.4);',
    '  transition:transform 0.2s,box-shadow 0.2s;',
    '}',
    '#anveshai-btn:hover { transform:scale(1.05); box-shadow:0 6px 28px rgba(' + rgb + ',0.5); }',
    '#anveshai-btn svg { flex-shrink:0; }',
    '#anveshai-frame {',
    '  position:fixed; bottom:84px; ' + side + ':24px; z-index:9999;',
    '  width:390px; height:620px; max-height:calc(100vh - 110px);',
    '  border-radius:20px; overflow:hidden;',
    '  box-shadow:0 12px 48px rgba(0,0,0,0.22);',
    '  border:1px solid rgba(255,255,255,0.08);',
    '  display:none; opacity:0;',
    '  transform-origin:bottom ' + side + ';',
    '  transform:scale(0.94) translateY(8px);',
    '  transition:opacity 0.2s,transform 0.22s;',
    '}',
    '#anveshai-frame.open { display:block; }',
    '#anveshai-frame.visible { opacity:1; transform:scale(1) translateY(0); }',
    '@media(max-width:480px){',
    '  #anveshai-frame{width:calc(100vw - 16px); ' + side + ':8px; bottom:76px; height:calc(100vh - 96px); border-radius:16px;}',
    '  #anveshai-btn{' + side + ':16px; bottom:16px;}',
    '}',
  ].join('\n');
  document.head.appendChild(style);

  var ICON_CHAT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var ICON_CLOSE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

  var btn = document.createElement('button');
  btn.id = 'anveshai-btn';
  btn.setAttribute('aria-label', 'Open AnveshAI assistant');
  btn.innerHTML = ICON_CHAT + '<span>' + label + '</span>';

  var frame = document.createElement('iframe');
  frame.id = 'anveshai-frame';
  frame.src = baseUrl + '/c/' + slug + '/embed';
  frame.title = 'AnveshAI Assistant';
  frame.setAttribute('allow', 'clipboard-write');

  var isOpen = false;
  var raf;

  function openWidget() {
    isOpen = true;
    frame.style.display = 'block';
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () {
      frame.classList.add('visible');
    });
    btn.innerHTML = ICON_CLOSE + '<span>Close</span>';
    btn.setAttribute('aria-label', 'Close AnveshAI assistant');
  }

  function closeWidget() {
    isOpen = false;
    frame.classList.remove('visible');
    setTimeout(function () {
      if (!isOpen) frame.style.display = 'none';
    }, 220);
    btn.innerHTML = ICON_CHAT + '<span>' + label + '</span>';
    btn.setAttribute('aria-label', 'Open AnveshAI assistant');
  }

  btn.addEventListener('click', function () {
    if (isOpen) { closeWidget(); } else { openWidget(); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) closeWidget();
  });

  document.body.appendChild(frame);
  document.body.appendChild(btn);

  if (autoOpen) {
    setTimeout(openWidget, 500);
  }
})();
