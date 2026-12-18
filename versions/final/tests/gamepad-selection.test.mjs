import test from 'node:test';
import assert from 'node:assert/strict';
import { selectGamepadByFirstButtonPress } from '../src/modules/core/gamepad-selection.js';
const pad = (index, pressed = [], connected = true, axes = []) => ({
  index, connected, axes,
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});
test('selects the controller that first produces a new button press', () => {
  const pads=[pad(0),pad(1,[9])], result=selectGamepadByFirstButtonPress(pads);
  assert.equal(result.activeIndex,1);assert.equal(result.pad,pads[1]);assert.equal(result.pressedButtons[9],true);
});
test('selects a controller when a stick is moved before any button is pressed', () => {
  const controller=pad(0,[],true,[.7,0,0,0]),result=selectGamepadByFirstButtonPress([controller]);
  assert.equal(result.activeIndex,0);assert.equal(result.pad,controller);
  assert.equal(result.pressedButtons.some(Boolean),false);
});
test('keeps the selected controller when another controller is used', () => {
  const first=pad(0,[0]), states=new Map([[0,Array(16).fill(false)],[1,Array(16).fill(false)]]);
  const result=selectGamepadByFirstButtonPress([first,pad(1,[9])],states,0);
  assert.equal(result.activeIndex,0);assert.equal(result.pad,first);assert.equal(result.pressedButtons[0],true);
});
test('switches selection after the active controller disconnects', () => {
  const states=new Map([[0,[true]],[1,[false]]]), second=pad(1,[4]);
  const result=selectGamepadByFirstButtonPress([pad(0,[],false),second],states,0);
  assert.equal(result.activeIndex,1);assert.equal(result.pad,second);assert.equal(result.pressedButtons[4],true);
});
test('does not repeat a held button as a new press', () => {
  const result=selectGamepadByFirstButtonPress([pad(0,[0])],new Map([[0,[true]]])); 
  assert.equal(result.activeIndex,null);assert.equal(result.pressedButtons.length,0);
});
test('uses the lowest Gamepad API index when inputs appear in the same polling frame', () => {
  assert.equal(selectGamepadByFirstButtonPress([pad(2,[0]),pad(1,[],true,[0,.8])]).activeIndex,1);
});
