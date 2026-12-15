/**
 * Chart Technical — Touch Input Engine
 *
 * Normalizes touch/pen pointer delivery to Lightweight Charts without
 * intercepting, cancelling, or translating its gestures. The chart library
 * remains responsible for pan, pinch-zoom, crosshair, and scale calculations.
 */
export function installTouchInput(surface) {
  if (!(surface instanceof HTMLElement)) {
    throw new TypeError("TouchInputEngine requires a chart HTMLElement");
  }

  const activePointers = new Set();
  const previousStyles = {
    touchAction: surface.style.touchAction,
    webkitUserSelect: surface.style.webkitUserSelect,
    userSelect: surface.style.userSelect,
    overscrollBehavior: surface.style.overscrollBehavior
  };

  // Disable browser gestures only on the chart surface. Toolbar controls and
  // the rest of the page keep their normal browser interaction.
  surface.style.touchAction = "none";
  surface.style.webkitUserSelect = "none";
  surface.style.userSelect = "none";
  surface.style.overscrollBehavior = "contain";

  function prepareCanvas(node) {
    if (!(node instanceof HTMLCanvasElement)) return;
    node.style.touchAction = "none";
    node.style.webkitUserSelect = "none";
    node.style.userSelect = "none";
  }

  function prepareCanvases() {
    surface.querySelectorAll("canvas").forEach(prepareCanvas);
  }

  function onPointerDown(event) {
    if (event.pointerType !== "touch" && event.pointerType !== "pen") return;

    const target = event.target;
    if (!(target instanceof HTMLCanvasElement) || !surface.contains(target)) return;

    activePointers.add(event.pointerId);

    // Capture on the actual chart canvas so a light touch remains associated
    // with the chart throughout the drag, including when the finger crosses
    // canvas layers. Do not preventDefault or stopPropagation: Lightweight
    // Charts must receive the original pointer stream unchanged.
    try {
      if (!target.hasPointerCapture(event.pointerId)) {
        target.setPointerCapture(event.pointerId);
      }
    } catch {
      // Some WebView versions may reject capture during a canvas transition.
      // The original pointer event is still allowed to reach the chart.
    }
  }

  function clearPointer(event) {
    activePointers.delete(event.pointerId);
  }

  surface.addEventListener("pointerdown", onPointerDown, true);
  surface.addEventListener("pointerup", clearPointer, true);
  surface.addEventListener("pointercancel", clearPointer, true);
  surface.addEventListener("lostpointercapture", clearPointer, true);

  const observer = typeof MutationObserver === "undefined"
    ? null
    : new MutationObserver(prepareCanvases);
  observer?.observe(surface, { childList: true, subtree: true });
  prepareCanvases();

  return function disposeTouchInput() {
    observer?.disconnect();
    surface.removeEventListener("pointerdown", onPointerDown, true);
    surface.removeEventListener("pointerup", clearPointer, true);
    surface.removeEventListener("pointercancel", clearPointer, true);
    surface.removeEventListener("lostpointercapture", clearPointer, true);
    activePointers.clear();

    surface.style.touchAction = previousStyles.touchAction;
    surface.style.webkitUserSelect = previousStyles.webkitUserSelect;
    surface.style.userSelect = previousStyles.userSelect;
    surface.style.overscrollBehavior = previousStyles.overscrollBehavior;
  };
}
