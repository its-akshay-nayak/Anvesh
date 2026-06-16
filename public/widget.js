(function () {
  'use strict';

  var script = document.currentScript || (function () {
    var scripts = document.getElementsByTagName('script');
    return scripts[scripts.length - 1];
  })();

  var slug = script.getAttribute('data-chatbot');
  var baseUrl = script.getAttribute('data-base-url') || window.location.origin;
  var primaryColor = script.getAttribute('data-color') || '#6366f1';

  if (!slug) {
    console.warn('[EduAI Widget] data-chatbot attribute is required.');
    return;
  }

  function hexToRgb(hex) {
    var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? parseInt(result[1], 16) + ', ' + parseInt(result[2], 16) + ', ' + parseInt(result[3], 16)
      : '99, 102, 241';
  }

  var rgb = hexToRgb(primaryColor);

  var style = document.createElement('style');
  style.textContent = [
    '#eduai-widget-btn {',
    '  position: fixed; bottom: 24px; right: 24px; z-index: 9998;',
    '  width: 56px; height: 56px; border-radius: 50%;',
    '  background: rgb(' + rgb + ');',
    '  border: none; cursor: pointer; display: flex; align-items: center; justify-content: center;',
    '  box-shadow: 0 4px 20px rgba(' + rgb + ', 0.4);',
    '  transition: transform 0.2s, box-shadow 0.2s;',
    '  font-size: 24px;',
    '}',
    '#eduai-widget-btn:hover { transform: scale(1.08); box-shadow: 0 6px 28px rgba(' + rgb + ', 0.5); }',
    '#eduai-widget-frame {',
    '  position: fixed; bottom: 92px; right: 24px; z-index: 9999;',
    '  width: 380px; height: 600px; max-height: calc(100vh - 120px);',
    '  border-radius: 16px; overflow: hidden;',
    '  box-shadow: 0 8px 40px rgba(0,0,0,0.2);',
    '  display: none; border: none;',
    '  transform-origin: bottom right;',
    '  transition: opacity 0.2s, transform 0.2s;',
    '  opacity: 0; transform: scale(0.95);',
    '}',
    '#eduai-widget-frame.open { display: block; opacity: 1; transform: scale(1); }',
    '@media (max-width: 440px) {',
    '  #eduai-widget-frame { width: calc(100vw - 16px); right: 8px; bottom: 80px; height: calc(100vh - 100px); }',
    '  #eduai-widget-btn { right: 16px; bottom: 16px; }',
    '}',
  ].join('\n');
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.id = 'eduai-widget-btn';
  btn.setAttribute('aria-label', 'Open AI Assistant');
  btn.innerHTML = '&#x1F4AC;';

  var frame = document.createElement('iframe');
  frame.id = 'eduai-widget-frame';
  frame.src = baseUrl + '/c/' + slug + '/embed';
  frame.title = 'AI Assistant';
  frame.setAttribute('allow', 'clipboard-write');

  var isOpen = false;

  function open() {
    isOpen = true;
    frame.classList.add('open');
    frame.style.display = 'block';
    requestAnimationFrame(function () {
      frame.style.opacity = '1';
      frame.style.transform = 'scale(1)';
    });
    btn.innerHTML = '&#x2715;';
    btn.setAttribute('aria-label', 'Close AI Assistant');
  }

  function close() {
    isOpen = false;
    frame.style.opacity = '0';
    frame.style.transform = 'scale(0.95)';
    setTimeout(function () {
      if (!isOpen) {
        frame.classList.remove('open');
        frame.style.display = 'none';
      }
    }, 200);
    btn.innerHTML = '&#x1F4AC;';
    btn.setAttribute('aria-label', 'Open AI Assistant');
  }

  btn.addEventListener('click', function () {
    if (isOpen) { close(); } else { open(); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) close();
  });

  document.body.appendChild(frame);
  document.body.appendChild(btn);
})();
