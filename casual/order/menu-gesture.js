'use strict';

function watchMenuInk(sheet, canvas, onInk) {
  const context = canvas.getContext('2d');
  let gesture;
  let strokes;
  let isOnPaper;
  let frame;

  function redraw() {
    frame = undefined;
    if (!context) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width * scale);
    const height = Math.round(bounds.height * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, bounds.width, bounds.height);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.lineWidth = 2.5;
    context.strokeStyle = context.fillStyle = '#294ea0';

    function drawPath([first, ...rest]) {
      context.beginPath();
      const x = first.x * bounds.width;
      const y = first.y * bounds.height;
      if (!rest.length) {
        context.arc(x, y, context.lineWidth / 2, 0, Math.PI * 2);
        context.fill();
        return;
      }
      context.moveTo(x, y);
      for (const point of rest) context.lineTo(point.x * bounds.width, point.y * bounds.height);
      context.stroke();
    }

    for (const stroke of strokes ?? []) drawPath(stroke);
    if (gesture?.drawing) drawPath(gesture.points);
  }

  function paint() {
    frame ??= requestAnimationFrame(redraw);
  }

  function savePoint(point) {
    const { bounds, points } = gesture;
    const x = (point.clientX - bounds.left) / bounds.width;
    const y = (point.clientY - bounds.top) / bounds.height;
    const previous = points.at(-1);
    if (!previous || x !== previous.x || y !== previous.y) points.push({ x, y });
  }

  function start(point, properties) {
    if (gesture || !isOnPaper?.(point.clientX, point.clientY)) return false;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return false;
    gesture = { bounds, points: [], x: point.clientX, y: point.clientY, ...properties };
    savePoint(point);
    return true;
  }

  function stop() {
    if (!gesture) return;
    const { pointerId } = gesture;
    gesture = undefined;
    if (pointerId !== undefined && sheet.hasPointerCapture(pointerId)) sheet.releasePointerCapture(pointerId);
    paint();
  }

  function finish(point) {
    savePoint(point);
    strokes.push(gesture.points);
    stop();
    onInk();
  }

  sheet.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || event.button !== 0 || !event.isPrimary) return;
    if (!start(event, { pointerId: event.pointerId, drawing: true })) return;
    event.preventDefault();
    sheet.setPointerCapture(event.pointerId);
    paint();
  });
  sheet.addEventListener('pointermove', event => {
    if (gesture?.pointerId !== event.pointerId) return;
    for (const point of event.getCoalescedEvents?.() ?? []) savePoint(point);
    savePoint(event);
    paint();
  });
  sheet.addEventListener('pointerup', event => {
    if (gesture?.pointerId === event.pointerId) finish(event);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    sheet.addEventListener(type, event => {
      if (gesture?.pointerId === event.pointerId) stop();
    });
  }

  // The first move can scroll immediately. Holding lets the user write vertical strokes.
  sheet.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) {
      stop();
      return;
    }
    const touch = event.changedTouches[0];
    start(touch, { touchId: touch.identifier, started: event.timeStamp, drawing: false });
  }, { passive: true });

  sheet.addEventListener('touchmove', event => {
    if (gesture?.touchId === undefined) return;
    const touch = Array.from(event.changedTouches).find(point => point.identifier === gesture.touchId);
    if (!touch) return;
    if (!event.cancelable) {
      stop();
      return;
    }
    if (!gesture.drawing) {
      const dx = Math.abs(touch.clientX - gesture.x);
      const dy = Math.abs(touch.clientY - gesture.y);
      const held = event.timeStamp - gesture.started >= 325;
      if (Math.max(dx, dy) < (held ? 3 : 5)) return;
      if (!held && dy > dx * 1.15) {
        stop();
        return;
      }
      gesture.drawing = true;
    }
    event.preventDefault();
    savePoint(touch);
    paint();
  }, { passive: false });

  sheet.addEventListener('touchend', event => {
    if (gesture?.touchId === undefined) return;
    const touch = Array.from(event.changedTouches).find(point => point.identifier === gesture.touchId);
    if (!touch) return;
    if (gesture.drawing) {
      if (event.cancelable) event.preventDefault();
      finish(touch);
    } else {
      stop();
    }
  }, { passive: false });
  sheet.addEventListener('touchcancel', stop);
  sheet.addEventListener('contextmenu', event => {
    event.preventDefault();
    if (gesture?.touchId === undefined) stop();
  });
  window.addEventListener('blur', stop);
  window.addEventListener('scroll', stop, { passive: true });
  new ResizeObserver(() => {
    stop();
    paint();
  }).observe(sheet);
  return {
    showInk(next, contains) {
      stop();
      strokes = next;
      isOnPaper = contains;
      paint();
    },
  };
}
