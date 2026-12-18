// Select one connected controller on its first deliberate button press or stick movement.
export function selectGamepadByFirstButtonPress(gamepads, previousStates = new Map(), activeIndex = null) {
  const connected = Array.from(gamepads || []).filter(pad => pad && pad.connected).sort((a, b) => a.index - b.index);
  const connectedIndices = new Set(connected.map(pad => pad.index));
  if (activeIndex !== null && !connectedIndices.has(activeIndex)) activeIndex = null;
  const nextStates = new Map();
  let firstPressedIndex = null;
  for (const pad of connected) {
    const current = Array.from(pad.buttons || [], button => !!(button && (button.pressed || button.value > 0.55)));
    const previous = previousStates.get(pad.index) || [];
    const pressed = current.map((down, index) => down && !previous[index]);
    const moved = Array.from(pad.axes || []).some(value => Math.abs(Number(value) || 0) > 0.25);\n    if (activeIndex === null && firstPressedIndex === null && (pressed.some(Boolean) || moved)) firstPressedIndex = pad.index;
    nextStates.set(pad.index, current);
  }
  if (activeIndex === null) activeIndex = firstPressedIndex;
  const pad = activeIndex === null ? null : connected.find(item => item.index === activeIndex) || null;
  const previous = pad ? previousStates.get(pad.index) || [] : [];
  const pressedButtons = pad ? Array.from(pad.buttons || [], (button, index) =>
    !!(button && (button.pressed || button.value > 0.55)) && !previous[index]
  ) : [];
  return { activeIndex, pad, pressedButtons, previousStates: nextStates };
}
