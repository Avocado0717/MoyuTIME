"use strict";

const fish = document.getElementById("fish");
const control = document.getElementById("pet-fish");
const status = document.getElementById("fish-status");
const ripple = document.querySelector(".fish-ripple");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const reactions = [
  {
    name: "jump",
    copy: ["哎呀！被你摸得跳起来了。", "Oh! You made me jump!"],
    frames: ["none", "translateY(-78px) rotate(-16deg)", "translateY(5px) rotate(5deg)", "none"],
  },
  {
    name: "wiggle",
    copy: ["舒服，就是这里。", "That feels nice. Right there."],
    frames: ["none", "translateX(-14px) rotate(-9deg)", "translateX(14px) rotate(9deg)", "translateX(-9px) rotate(-6deg)", "none"],
  },
  {
    name: "spin",
    copy: ["开心到转了个圈！", "A little spin of happiness!"],
    frames: ["rotate(0deg)", "translateY(-28px) rotate(180deg)", "rotate(360deg)"],
  },
  {
    name: "puff",
    sprite: "fish-ball.png",
    copy: ["噗，变成一颗鱼丸。", "Poof! A little fish ball."],
    frames: ["scale(.85)", "scale(1.08)", "scale(1)", "scale(1)"],
    duration: 2200,
  },
  {
    name: "cake",
    sprite: "fish-cake.png",
    copy: ["啪叽，摊成一张鱼饼。", "Flop! A little fish pancake."],
    frames: ["scale(1.1, .7)", "scale(.95, 1.1)", "scale(1)", "scale(1)"],
    duration: 2200,
  },
  {
    name: "cube",
    sprite: "fish-cube.png",
    copy: ["方了，今天是方块鱼。", "Feeling a little square today."],
    frames: ["scale(.8) rotate(-12deg)", "scale(1.05) rotate(8deg)", "rotate(0deg)", "rotate(0deg)"],
    duration: 2200,
  },
  {
    name: "long",
    sprite: "fish-long.png",
    copy: ["拉——长，变成一根鱼条。", "Streeetch! A little fish stick."],
    frames: ["scale(.6, 1.2)", "scale(1.05, .9)", "scale(1)", "scale(1)"],
    duration: 2200,
  },
  {
    name: "rice",
    sprite: "fish-rice.png",
    copy: ["捏一捏，鱼饭团做好了。", "A little squeeze. A fish rice ball!"],
    frames: ["scale(.85)", "translateY(-14px) rotate(-8deg)", "rotate(0deg)", "rotate(0deg)"],
    duration: 2200,
  },
  {
    name: "heart",
    sprite: "fish-heart.png",
    copy: ["被你摸得心都化了。", "You make my little fish heart melt."],
    frames: ["scale(.85)", "scale(1.1)", "scale(.98)", "scale(1)"],
    duration: 2400,
  },
];

const moods = {
  angry: {
    name: "angry",
    copy: ["慢点！鱼都要被你摸冒烟了！", "Slow down! You’re ruffling my scales!"],
    frames: ["none", "translateX(-9px) rotate(-6deg)", "translateX(9px) rotate(6deg)", "translateX(-6px)", "none"],
    duration: 650,
    persistent: true,
  },
  calm: {
    name: "calm",
    copy: ["好吧，原谅你了。轻轻摸就行。", "Okay, you’re forgiven. Gentle pats, please."],
    frames: ["none", "translateY(-8px)", "none"],
    duration: 1600,
  },
  cuddle: {
    name: "cuddle",
    copy: ["手别拿开……鱼要贴贴。", "Stay right there… I need a little cuddle."],
    frames: ["none", "rotate(-6deg) translateY(-5px)", "rotate(4deg)", "none"],
    duration: 2200,
  },
  tickle: {
    name: "tickle",
    copy: ["哈哈哈！尾巴那里很痒！", "Heehee! My tail is ticklish!"],
    frames: ["none", "translateX(-16px) rotate(-12deg)", "translateX(16px) rotate(12deg)", "translateX(-10px)", "none"],
    duration: 1100,
  },
  beg: {
    name: "beg",
    copy: ["手呢？鱼还在这里等你呀。", "Where’s your hand? I’m still here!"],
    frames: ["none", "translateY(-18px) rotate(-6deg)", "none"],
    duration: 1200,
    persistent: true,
  },
  drowsy: {
    name: "drowsy",
    copy: ["你再不来，鱼就要睡着了……", "Any longer and I might doze off…"],
    frames: ["none", "rotate(8deg)", "none"],
    duration: 1600,
    persistent: true,
  },
  sleep: {
    name: "sleep",
    copy: ["咕噜……梦里也在摸鱼。", "Zzz… dreaming of more pats."],
    frames: ["none", "translateY(8px) rotate(8deg)"],
    duration: 1800,
    persistent: true,
  },
  wake: {
    name: "wake",
    copy: ["谁！谁在摸鱼！哦，是你呀。", "Who’s there?! Oh, it’s you!"],
    frames: ["none", "translateY(-38px) rotate(-12deg)", "none"],
    duration: 1300,
  },
  welcome: {
    name: "welcome",
    copy: ["你回来啦！鱼刚刚有一点点想你。", "You’re back! I missed you a tiny bit."],
    frames: ["none", "translateY(-16px) rotate(5deg)", "none"],
    duration: 1600,
  },
};

let lastReaction = -1;
let animation;
let rippleAnimation;
let currentCopy = ["今天也要好好摸鱼。", "Just a fish, taking it easy."];
let lastPetAt = null;
let lastActivityAt = performance.now();
let rapidPats = [];
let gentlePats = 0;
let angryUntil = 0;
let idleStage = 0;
let holdTimer;
let activePointer = null;
let holdTriggered = false;
let hiddenAt = null;

function renderCopy() {
  status.textContent = siteLanguage.text(...currentCopy);
}

function showReaction(reaction) {
  animation?.cancel();
  rippleAnimation?.cancel();
  fish.dataset.reaction = reaction.name;
  fish.classList.toggle("is-transformed", Boolean(reaction.sprite));
  fish.style.setProperty("--fish-sprite", 'url("' + (reaction.sprite ?? "fish.png") + '")');
  currentCopy = reaction.copy;
  renderCopy();

  const transforms = reducedMotion.matches ? ["none", "none"] : reaction.frames;
  animation = fish.animate(transforms.map(transform => ({ transform })), {
    duration: reaction.duration ?? (reducedMotion.matches ? 200 : 850),
    easing: "ease-in-out",
  });
  const currentAnimation = animation;
  animation.onfinish = () => {
    if (animation !== currentAnimation || reaction.persistent) return;
    delete fish.dataset.reaction;
    fish.classList.remove("is-transformed");
    fish.style.removeProperty("--fish-sprite");
  };

  if (!reducedMotion.matches) {
    rippleAnimation = ripple.animate([
      { transform: "translateX(-50%) scale(.7)", opacity: .8 },
      { transform: "translateX(-50%) scale(1.5)", opacity: 0 },
    ], { duration: 950, easing: "ease-out" });
  }
}

function petFish(source = "pat", event) {
  const now = performance.now();
  const gap = lastPetAt === null ? Infinity : now - lastPetAt;
  const wasSleeping = idleStage === 3;
  const wasWaiting = idleStage > 0;
  window.moyuGamePlays?.record("fish");
  lastPetAt = now;
  lastActivityAt = now;
  idleStage = 0;
  rapidPats = rapidPats.filter(time => now - time < 1400);
  rapidPats.push(now);
  gentlePats = gap >= 900 && gap <= 3500 ? gentlePats + 1 : 0;

  if (source === "hold") {
    angryUntil = 0;
    rapidPats = [];
    gentlePats = 0;
    showReaction(moods.cuddle);
    return;
  }
  if (rapidPats.length >= 4 || (angryUntil > now && gap < 900)) {
    angryUntil = now + 4000;
    gentlePats = 0;
    showReaction(moods.angry);
    return;
  }
  if (angryUntil) {
    angryUntil = 0;
    rapidPats = [];
    showReaction(moods.calm);
    return;
  }
  if (wasSleeping) {
    showReaction(moods.wake);
    return;
  }
  if (wasWaiting) {
    showReaction(moods.welcome);
    return;
  }
  if (event?.detail > 0 && !fish.classList.contains("is-transformed")) {
    const bounds = control.getBoundingClientRect();
    const tailX = (event.clientX - bounds.left) / bounds.width;
    const tailY = (event.clientY - bounds.top) / bounds.height;
    if (tailX < .27 && tailY > .08 && tailY < .8) {
      showReaction(moods.tickle);
      return;
    }
  }
  if (gentlePats >= 3) {
    gentlePats = 0;
    showReaction({
      ...reactions.find(reaction => reaction.name === "heart"),
      copy: ["就是这个节奏！鱼最喜欢你了。", "That’s the rhythm! You’re my favorite human."],
    });
    return;
  }

  const choices = reactions.map((_, index) => index).filter(index => index !== lastReaction);
  lastReaction = choices[Math.floor(Math.random() * choices.length)];
  showReaction(reactions[lastReaction]);
}

function cancelHold() {
  clearTimeout(holdTimer);
  activePointer = null;
  control.classList.remove("is-holding");
}

control.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || activePointer !== null) return;
  holdTriggered = false;
  activePointer = event.pointerId;
  control.setPointerCapture(event.pointerId);
  control.classList.add("is-holding");
  holdTimer = setTimeout(() => {
    holdTriggered = true;
    petFish("hold");
  }, 650);
});
control.addEventListener("pointerup", cancelHold);
control.addEventListener("pointercancel", cancelHold);
control.addEventListener("lostpointercapture", cancelHold);
window.addEventListener("blur", cancelHold);
control.addEventListener("contextmenu", event => event.preventDefault());
control.addEventListener("click", (event) => {
  if (holdTriggered && event.detail > 0) {
    holdTriggered = false;
    return;
  }
  petFish("pat", event);
});
document.addEventListener("keydown", (event) => {
  if (event.code !== "Space" || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target.closest("button, a, input, textarea, select, [contenteditable]")) return;
  event.preventDefault();
  if (!event.repeat) petFish();
});

setInterval(() => {
  if (document.hidden || activePointer !== null) return;
  const now = performance.now();
  if (angryUntil && now >= angryUntil) {
    angryUntil = 0;
    rapidPats = [];
    showReaction({ ...moods.calm, copy: ["呼……气消了。下次温柔一点哦。", "Phew… all better. Be gentle next time." ] });
  }
  const quietFor = now - lastActivityAt;
  const nextStage = [7000, 16000, 28000].filter(delay => quietFor >= delay).length;
  if (nextStage <= idleStage) return;
  idleStage = nextStage;
  showReaction([null, moods.beg, moods.drowsy, moods.sleep][idleStage]);
}, 1000);

document.addEventListener("visibilitychange", () => {
  cancelHold();
  if (document.hidden) {
    hiddenAt = performance.now();
    return;
  }
  const now = performance.now();
  if (hiddenAt !== null && now - hiddenAt >= 7000) {
    showReaction(moods.welcome);
    idleStage = 0;
    angryUntil = 0;
  }
  hiddenAt = null;
  lastActivityAt = now;
  lastPetAt = null;
  rapidPats = [];
  gentlePats = 0;
});
siteLanguage.onChange(renderCopy);
renderCopy();
