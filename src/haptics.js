// iPhone Safari has no vibration API. Its switch control does tick when it is
// toggled, so there a hidden one is toggled through its label. That is a
// workaround: a future iOS may stop it, and then nothing happens.

function tick() {
  const label = document.createElement('label');
  label.style.display = 'none';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  label.append(input);
  document.head.append(label);
  label.click();
  label.remove();
}

/** A short tick when right, a double buzz when wrong. */
export function buzz(correct) {
  if (navigator.vibrate) {
    navigator.vibrate(correct ? 15 : [40, 80, 40]);
    return;
  }
  tick();
  if (!correct) setTimeout(tick, 120);
}
