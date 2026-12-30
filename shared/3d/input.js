/**
 * Unified touch + mouse Pointer Events helper that enforces mobile game rules:
 * no text selection, no callout menu, no accidental scrolling while playing.
 */
export function bindInput(element, handlers = {}) {
  const { onTap, onHold, onDrag } = handlers;

  element.style.touchAction = 'none';
  element.style.userSelect = 'none';
  element.style.webkitUserSelect = 'none';
  element.style.webkitTouchCallout = 'none';

  let activePointerId = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let startTime = 0;
  let movedDist = 0;

  function toCoords(event) {
    const rect = element.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return {
      x,
      y,
      ndcX: (x / Math.max(rect.width, 1)) * 2 - 1,
      ndcY: -(y / Math.max(rect.height, 1)) * 2 + 1,
      event,
    };
  }

  function handleDown(event) {
    if (activePointerId !== null) return;
    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;

    activePointerId = event.pointerId;
    try {
      element.setPointerCapture(event.pointerId);
    } catch (_) {
      // Ignore synthetic events without active pointer
    }

    const c = toCoords(event);
    startX = lastX = c.x;
    startY = lastY = c.y;
    startTime = performance.now();
    movedDist = 0;

    if (onHold) onHold(true, c);
  }

  function handleMove(event) {
    if (event.pointerId !== activePointerId) return;
    const c = toCoords(event);
    const dx = c.x - lastX;
    const dy = c.y - lastY;
    lastX = c.x;
    lastY = c.y;
    movedDist += Math.hypot(dx, dy);

    if (onDrag) {
      onDrag({
        ...c,
        dx,
        dy,
        totalDx: c.x - startX,
        totalDy: c.y - startY,
      });
    }
  }

  function handleEnd(event) {
    if (event.pointerId !== activePointerId) return;
    const c = toCoords(event);
    const duration = performance.now() - startTime;
    activePointerId = null;

    if (onHold) onHold(false, c);
    if (onTap && movedDist < 14 && duration < 380) {
      onTap(c);
    }
  }

  function blockContext(event) {
    event.preventDefault();
  }

  element.addEventListener('pointerdown', handleDown);
  element.addEventListener('pointermove', handleMove);
  element.addEventListener('pointerup', handleEnd);
  element.addEventListener('pointercancel', handleEnd);
  element.addEventListener('contextmenu', blockContext);

  return function unbind() {
    element.removeEventListener('pointerdown', handleDown);
    element.removeEventListener('pointermove', handleMove);
    element.removeEventListener('pointerup', handleEnd);
    element.removeEventListener('pointercancel', handleEnd);
    element.removeEventListener('contextmenu', blockContext);
  };
}
