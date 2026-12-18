'use strict';

(() => {
  const doorway = document.querySelector('#doorway');
  const canvas = document.querySelector('#scene');
  const display = document.querySelector('#floor-display');
  const direction = document.querySelector('#direction');
  const status = document.querySelector('#ride-status');
  const floorButtons = [...document.querySelectorAll('[data-floor]')];
  const openButton = document.querySelector('#open-door');
  const closeButton = document.querySelector('#close-door');
  const soundButton = document.querySelector('#sound-toggle');
  const discovered = new Set();
  const queue = [];
  let currentFloor = 0;
  let phase = 'closed';
  let deadline = Infinity;
  let soundEnabled = true;
  let audioContext;
  let lastDraw = -Infinity;

  const sceneFor = number => elevatorScenes.floors.find(scene => scene.floor === number);
  const text = (zh, en) => siteLanguage.text(zh, en);
  const floorName = number => `${number + 1}F`;

  function sound(kind) {
    if (!soundEnabled || document.hidden) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!audioContext) audioContext = new AudioContext();
      if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {});
      const start = audioContext.currentTime;
      const notes = kind === 'arrival' ? [880, 659.25] : [kind === 'button' ? 580 : 340];
      notes.forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const at = start + index * .2;
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, at);
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(kind === 'arrival' ? .08 : .035, at + .008);
        gain.gain.exponentialRampToValueAtTime(.001, at + (kind === 'arrival' ? .65 : .11));
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(at);
        oscillator.stop(at + .7);
      });
    } catch {
      // The elevator also works when audio is unavailable.
    }
  }

  function render() {
    const scene = sceneFor(currentFloor);
    const hasArrived = discovered.has(currentFloor);
    display.textContent = scene.label;
    direction.textContent = phase === 'moving' ? (queue[0] > currentFloor ? '↑' : '↓') : '—';
    openButton.disabled = phase === 'moving' || phase === 'opening' || phase === 'open';
    closeButton.disabled = phase === 'moving' || phase === 'closing' || phase === 'closed';
    for (const button of floorButtons) {
      button.setAttribute('aria-pressed', String(queue.includes(Number(button.dataset.floor))));
    }
    const messages = {
      closed: text('想去几楼？', 'Which floor?'),
      closing: text('关门中，出发咯…', 'Doors closing. Here we go…'),
      moving: text(`正在前往 ${floorName(queue[0])}`, `On our way to ${floorName(queue[0])}`),
      opening: text(`叮，${floorName(currentFloor)} 到了。`, `Ding. We’re at ${floorName(currentFloor)}.`),
      open: queue.length ? text(`下一站 ${floorName(queue[0])}，稍等片刻。`, `Next stop ${floorName(queue[0])}. Enjoy the view.`) : text('门开着，慢慢看。', 'Take your time. The doors are open.'),
    };
    status.textContent = messages[phase];
    document.querySelector('#destination-floor').textContent = scene.label;
    document.querySelector('#scene-name').textContent = hasArrived ? text(...scene.name) : text('下一站，随你', 'Where to next?');
    document.querySelector('#scene-description').textContent = hasArrived ? text(...scene.description) : text('可以连按几个楼层，慢慢逛。', 'Queue a few floors. There’s no hurry.');
    document.querySelector('#discovered-count').textContent = text(`已发现 ${discovered.size} / ${elevatorScenes.floors.length}`, `Discovered ${discovered.size} / ${elevatorScenes.floors.length}`);
    canvas.setAttribute('aria-label', text(...scene.name));
    soundButton.setAttribute('aria-pressed', String(soundEnabled));
    const soundLabel = soundEnabled ? text('关闭音效', 'Mute sound') : text('开启音效', 'Enable sound');
    soundButton.setAttribute('aria-label', soundLabel);
    soundButton.title = soundLabel;
  }

  function setPhase(nextPhase, duration = Infinity) {
    phase = nextPhase;
    deadline = performance.now() + duration;
    doorway.dataset.open = String(phase === 'opening' || phase === 'open');
    render();
  }

  function openDoors() {
    discovered.add(currentFloor);
    elevatorScenes.draw(canvas, currentFloor, performance.now());
    setPhase('opening', 950);
  }

  function depart() {
    if (!queue.length) {
      setPhase('closed');
    } else if (queue[0] === currentFloor) {
      queue.shift();
      sound('arrival');
      openDoors();
    } else {
      setPhase('moving', 650);
    }
  }

  for (const button of floorButtons) {
    button.addEventListener('click', () => {
      sound('button');
      const floor = Number(button.dataset.floor);
      if (queue.includes(floor)) return;
      if (floor === currentFloor && (phase === 'open' || phase === 'opening')) {
        deadline = performance.now() + (phase === 'opening' ? 950 : 2400);
        return;
      }
      queue.push(floor);
      if (phase === 'closed') {
        depart();
      } else if (phase === 'open') {
        deadline = Math.min(deadline, performance.now() + 700);
        render();
      } else {
        render();
      }
    });
  }

  openButton.addEventListener('click', () => {
    sound('button');
    if (phase === 'closed' || phase === 'closing') openDoors();
  });
  closeButton.addEventListener('click', () => {
    sound('button');
    if (phase === 'opening' || phase === 'open') setPhase('closing', 950);
  });
  soundButton.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    sound('button');
    render();
  });
  document.querySelector('.elevator-game').addEventListener('contextmenu', event => event.preventDefault());
  siteLanguage.onChange(render);

  function tick(now) {
    if (now >= deadline) {
      if (phase === 'closing') {
        depart();
      } else if (phase === 'moving') {
        currentFloor += Math.sign(queue[0] - currentFloor);
        if (currentFloor === queue[0]) {
          queue.shift();
          sound('arrival');
          openDoors();
        } else {
          deadline = now + 650;
          render();
        }
      } else if (phase === 'opening') {
        setPhase('open', queue.length ? 2400 : Infinity);
      } else if (phase === 'open' && queue.length) {
        setPhase('closing', 950);
      }
    }
    if (!document.hidden && (phase === 'open' || phase === 'opening') && now - lastDraw > 100) {
      elevatorScenes.draw(canvas, currentFloor, now);
      lastDraw = now;
    }
    requestAnimationFrame(tick);
  }

  render();
  elevatorScenes.draw(canvas, currentFloor, 0);
  requestAnimationFrame(tick);
})();
