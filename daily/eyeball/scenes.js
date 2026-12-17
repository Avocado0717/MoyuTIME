"use strict";

const playfulScenes = (() => {
  const { text } = siteLanguage;
  const colors = {
    outline: "#533b32", skin: "#f1b58e", skinLight: "#ffd6b7",
    orange: "#df7151", green: "#3e795c", muted: "#9d8b7c",
  };
  const point = (x, y) => ({ x, y });
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function cubic(start, first, second, end, t) {
    const s = 1 - t;
    return point(
      s ** 3 * start.x + 3 * s ** 2 * t * first.x + 3 * s * t ** 2 * second.x + t ** 3 * end.x,
      s ** 3 * start.y + 3 * s ** 2 * t * first.y + 3 * s * t ** 2 * second.y + t ** 3 * end.y,
    );
  }

  function catOutline() {
    const points = [point(-110, 79)];
    const curves = [
      [-143, 62, -166, 35, -176, 5],
      [-190, -30, -197, -58, -177, -72],
      [-161, -83, -146, -67, -155, -55],
      [-171, -32, -145, 3, -126, 13],
      [-120, -33, -95, -60, -51, -61],
      [-15, -66, 16, -49, 40, -47],
      [43, -67, 41, -87, 47, -103],
      [60, -102, 77, -90, 83, -81],
      [97, -84, 109, -82, 119, -75],
      [129, -89, 140, -96, 149, -96],
      [155, -79, 154, -56, 151, -43],
      [167, -15, 157, 13, 130, 22],
      [123, 42, 130, 56, 143, 63],
      [162, 65, 165, 82, 151, 87],
      [137, 92, 115, 87, 105, 80],
      [93, 69, 87, 56, 82, 44],
      [66, 61, 45, 67, 24, 69],
      [13, 74, 9, 80, 24, 82],
      [39, 86, 34, 97, 19, 97],
      [-1, 97, -21, 91, -29, 82],
      [-55, 93, -91, 93, -110, 79],
    ];
    for (const values of curves) {
      const start = points[points.length - 1];
      for (let step = 1; step <= 16; step++) {
        points.push(cubic(start, point(values[0], values[1]), point(values[2], values[3]), point(values[4], values[5]), step / 16));
      }
    }
    return points;
  }

  function centroid(points) {
    let area = 0;
    let x = 0;
    let y = 0;
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length];
      const cross = a.x * b.y - b.x * a.y;
      area += cross;
      x += (a.x + b.x) * cross;
      y += (a.y + b.y) * cross;
    });
    return point(x / (3 * area), y / (3 * area));
  }

  function alongPath(points, fraction) {
    const targetLength = points[points.length - 1].length * fraction;
    const index = Math.max(1, points.findIndex(p => p.length >= targetLength));
    const a = points[index - 1];
    const b = points[index];
    const t = (targetLength - a.length) / (b.length - a.length);
    return point(mix(a.x, b.x, t), mix(a.y, b.y, t));
  }

  function generateTasks(key) {
    let seed = Math.imul(Number(key.replaceAll("-", "")), 0x9e3779b1) >>> 0;
    function between(min, max) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return mix(min, max, seed / 2 ** 32);
    }

    const upper = point(between(70, 120), between(-88, -58));
    const lower = point(between(50, 110), between(35, 73));
    const hand = {
      kind: "hand", upper, lower,
      target: point((upper.x + lower.x) / 2, (upper.y + lower.y) / 2),
      size: Math.hypot(upper.x - lower.x, upper.y - lower.y) / 2,
    };

    const scaleX = between(.89, 1.15) * (between(0, 1) > .5 ? 1 : -1);
    const scaleY = between(.85, 1.02);
    const offset = between(-28, 28);
    const silhouette = catOutline().map(p => point(p.x * scaleX + offset, p.y * scaleY - 12));
    const center = centroid(silhouette);
    const cat = {
      kind: "cat", silhouette, center, scaleX, scaleY, offset,
      floorY: 97 * scaleY - 12,
      target: point(center.x, 97 * scaleY - 12), size: 170 * Math.abs(scaleX),
    };

    const start = point(-203, between(-32, 4));
    const end = point(203, between(-35, 8));
    const first = point(between(-120, -40), between(-124, -75));
    const second = point(between(50, 140), between(64, 122));
    const path = [];
    let length = 0;
    for (let step = 0; step <= 120; step++) {
      const p = cubic(start, first, second, end, step / 120);
      if (path.length) length += Math.hypot(p.x - path[step - 1].x, p.y - path[step - 1].y);
      path.push({ ...p, length });
    }
    const sausage = { kind: "sausage", path, target: alongPath(path, .5), size: length / 2 };
    return [hand, cat, sausage];
  }

  function nearestCut(task, guess) {
    let nearest = { distance: Infinity };
    for (let index = 1; index < task.path.length; index++) {
      const a = task.path[index - 1];
      const b = task.path[index];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = clamp(((guess.x - a.x) * dx + (guess.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
      const p = point(mix(a.x, b.x, t), mix(a.y, b.y, t));
      const distance = Math.hypot(p.x - guess.x, p.y - guess.y);
      if (distance < nearest.distance) {
        nearest = { ...p, index, distance, fraction: mix(a.length, b.length, t) / (task.size * 2), angle: Math.atan2(dy, dx) };
      }
    }
    return nearest;
  }

  function prepareGuess(task, guess) {
    if (task.choices) {
      return task.choices.find(choice => choice.x === guess.x && choice.y === guess.y) ?? null;
    }
    if (task.guessY !== undefined) return point(guess.x, task.guessY);
    if (task.kind === "cat") return point(guess.x, task.floorY);
    if (task.kind === "sausage") {
      const cut = nearestCut(task, guess);
      if (cut.distance > 48) return null;
      return point(cut.x, cut.y);
    }
    return guess;
  }

  function score(task, guess) {
    if (guess.timedOut) return { points: 0, error: 0 };
    let error;
    if (task.choices) error = task.scoreChoice(guess);
    else if (task.kind === "sausage") error = Math.abs(nearestCut(task, guess).fraction - .5) * 200;
    else if (task.kind === "cat") error = Math.abs(guess.x - task.center.x) / task.size * 100;
    else error = Math.hypot(guess.x - task.target.x, guess.y - task.target.y) / task.size * 100;
    return { points: Math.max(0, 100 - error), error };
  }

  function feedback(task, guess) {
    const rating = score(task, guess);
    if (task.choices) return (rating.points === 100 ? text("答对了！", "You got it! ") : "") + text(...task.answerHint);
    if (task.answerHint) {
      const verdict = rating.points >= 95 ? text("目测得很准！", "Good eye! ") : text("绿色是答案。", "The green dot marks the answer. ");
      return verdict + text(...task.answerHint);
    }
    if (task.kind === "practice") {
      return rating.points >= 90 ? text("找得很准，准备好了就开始吧。", "Nice aim. Ready for the daily?")
        : text("绿色是中点，橙色是你。可以再试一次。", "Green is the midpoint. Orange is your guess. Fancy another go?");
    }
    if (task.kind === "cat") {
      if (rating.points >= 95) return text("稳稳当当，猫很满意。", "Rock steady. The cat approves.");
      return task.center.x > guess.x
        ? text("猫往右歪了，再往右一点就稳了。", "Cat’s tipping right. Slide the support a little that way.")
        : text("猫往左歪了，再往左一点就稳了。", "Cat’s tipping left. Slide the support a little that way.");
    }
    if (task.kind === "sausage") {
      const left = Math.round(nearestCut(task, guess).fraction * 100);
      const verdict = rating.points >= 95 ? text("两只都很满意。", "Two happy pups. ") : text("有一只觉得自己吃亏了。", "One pup feels shortchanged. ");
      return verdict + text(`左边 ${left}% · 右边 ${100 - left}%`, `Left ${left}% · Right ${100 - left}%`);
    }
    return rating.points >= 90 ? text("夹到了，手感不错！", "Got it in a pinch!")
      : text("差一点，指尖的中间在绿色那里。", "Close! The green dot is halfway between the fingertips.");
  }

  function path(context, points) {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach(p => context.lineTo(p.x, p.y));
  }

  function line(context, points, color, width = 2) {
    path(context, points);
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke();
  }

  function ellipse(context, x, y, rx, ry, fill) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fillStyle = fill;
    context.fill();
  }

  function label(context, text, x, y, color = colors.outline, size = 14) {
    context.fillStyle = color;
    context.font = "600 " + size + "px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(text, x, y);
  }

  function marker(context, p, color) {
    ellipse(context, p.x, p.y, 7, 7, "#fffdf8");
    ellipse(context, p.x, p.y, 4.5, 4.5, color);
  }

  function handScene(context, task, result, progress) {
    const close = result && !result.timedOut ? Math.sin(progress * Math.PI / 2) : 0;
    const upper = point(mix(task.upper.x, task.target.x, close), mix(task.upper.y, task.target.y - 9, close));
    const lower = point(mix(task.lower.x, task.target.x, close), mix(task.lower.y, task.target.y + 9, close));
    context.save();
    context.lineWidth = 2.3;
    context.strokeStyle = colors.outline;
    context.fillStyle = colors.skin;
    context.beginPath();
    context.moveTo(-238, 62);
    context.bezierCurveTo(-206, 56, -163, 64, -142, 44);
    context.bezierCurveTo(-121, 18, -118, -53, -81, -73);
    context.bezierCurveTo(-43, -103, upper.x - 64, upper.y - 23, upper.x - 19, upper.y - 19);
    context.bezierCurveTo(upper.x - 5, upper.y - 19, upper.x, upper.y - 10, upper.x, upper.y);
    context.bezierCurveTo(upper.x, upper.y + 12, upper.x - 9, upper.y + 19, upper.x - 23, upper.y + 19);
    context.bezierCurveTo(upper.x - 64, upper.y + 19, -55, upper.y + 27, -62, -10);
    context.bezierCurveTo(-70, 17, lower.x - 65, lower.y - 26, lower.x - 20, lower.y - 19);
    context.bezierCurveTo(lower.x - 5, lower.y - 19, lower.x, lower.y - 9, lower.x, lower.y);
    context.bezierCurveTo(lower.x, lower.y + 13, lower.x - 9, lower.y + 21, lower.x - 26, lower.y + 21);
    context.bezierCurveTo(-6, lower.y + 24, -59, 112, -124, 101);
    context.bezierCurveTo(-168, 103, -202, 109, -238, 111);
    context.closePath();
    context.fill();
    context.stroke();
    // The wrist and two nails make the fingertip targets readable at phone sizes.
    context.fillStyle = "#e6aa89";
    context.fillRect(-238, 65, 34, 44);
    line(context, [point(-198, 69), point(-196, 102)], "#bc805f", 1.5);
    ellipse(context, upper.x - 23, upper.y - 3, 12, 8, "#ffe0c8");
    ellipse(context, lower.x - 23, lower.y - 3, 12, 8, "#ffe0c8");
    line(context, [point(-70, 32), point(-98, 60), point(-111, 62)], "#c18b6a", 1.6);
    // A sleeve keeps the hand grounded in the scene.
    context.fillStyle = "#b6c7b0";
    context.strokeStyle = colors.outline;
    context.beginPath();
    context.roundRect(-266, 55, 54, 65, 9);
    context.fill();
    context.stroke();
    line(context, [point(-222, 61), point(-222, 114)], "#7d9577", 2);
    context.restore();
    if (!result) {
      ellipse(context, task.upper.x, task.upper.y, 4, 4, colors.orange);
      ellipse(context, task.lower.x, task.lower.y, 4, 4, colors.orange);
    } else if (!result.timedOut && score(task, result).points >= 90) {
      label(context, text("夹到了！", "Got it!"), 174, -68, colors.green, 17);
      for (let i = 0; i < 5; i++) {
        const angle = i / 5 * Math.PI * 2;
        const radius = 24 + progress * 15;
        ellipse(context, result.x + Math.cos(angle) * radius, result.y + Math.sin(angle) * radius, 2.5, 2.5, colors.orange);
      }
    }
  }

  function catScene(context, task, result, progress) {
    const answered = result && !result.timedOut;
    const pivot = answered ? result.x : task.center.x;
    const lean = answered ? clamp((task.center.x - pivot) / 190, -.25, .25) : 0;
    const wobble = lean * (1 - Math.exp(-progress * 5) * Math.cos(progress * 11));
    ellipse(context, 0, task.floorY + 28, 198, 8, "#e5dccc");
    if (result) {
      const supportX = answered ? pivot : task.center.x;
      context.beginPath();
      context.moveTo(supportX, task.floorY + 1);
      context.lineTo(supportX - 17, task.floorY + 27);
      context.lineTo(supportX + 17, task.floorY + 27);
      context.closePath();
      context.fillStyle = "#a7bc9c";
      context.fill();
      context.strokeStyle = "#688161";
      context.lineWidth = 2;
      context.stroke();
    } else {
      context.setLineDash([3, 6]);
      line(context, [point(-215, task.floorY + 20), point(215, task.floorY + 20)], "#cbbda6", 1.5);
      context.setLineDash([]);
    }
    context.save();
    context.translate(pivot, task.floorY);
    context.rotate(wobble);
    context.translate(-pivot, -task.floorY);
    path(context, task.silhouette);
    context.closePath();
    context.fillStyle = "#edb669";
    context.fill();
    context.strokeStyle = colors.outline;
    context.lineWidth = 2.5;
    context.stroke();
    context.save();
    context.clip();
    context.translate(task.offset, -12);
    context.scale(task.scaleX, task.scaleY);
    ellipse(context, -34, 60, 66, 45, "#f9dca2");
    line(context, [point(-88, -57), point(-78, -31)], "#c68c46", 10);
    line(context, [point(-56, -62), point(-49, -40)], "#c68c46", 9);
    line(context, [point(-23, -59), point(-21, -42)], "#c68c46", 8);
    line(context, [point(-175, -39), point(-158, -42)], "#c68c46", 9);
    line(context, [point(-162, -6), point(-146, -13)], "#c68c46", 9);
    context.restore();
    context.save();
    context.translate(task.offset, -12);
    context.scale(task.scaleX, task.scaleY);
    context.fillStyle = "#d78d72";
    path(context, [point(53, -91), point(59, -66), point(73, -77)]); context.closePath(); context.fill();
    path(context, [point(140, -84), point(129, -65), point(144, -61)]); context.closePath(); context.fill();
    const eyeY = -38;
    if (answered && Math.abs(lean) > .07) {
      ellipse(context, 83, eyeY, 4, 6, colors.outline);
      ellipse(context, 127, eyeY, 4, 6, colors.outline);
    } else {
      line(context, [point(76, eyeY), point(83, eyeY + 3), point(90, eyeY - 1)], colors.outline, 2.3);
      line(context, [point(120, eyeY), point(127, eyeY + 3), point(134, eyeY - 1)], colors.outline, 2.3);
    }
    ellipse(context, 105, -22, 4, 3, "#af7567");
    line(context, [point(105, -19), point(105, -13), point(99, -10)], colors.outline, 1.5);
    line(context, [point(105, -13), point(111, -10)], colors.outline, 1.5);
    line(context, [point(68, -20), point(45, -25)], colors.outline, 1.3);
    line(context, [point(69, -12), point(46, -10)], colors.outline, 1.3);
    line(context, [point(139, -20), point(162, -25)], colors.outline, 1.3);
    line(context, [point(139, -12), point(163, -10)], colors.outline, 1.3);
    context.restore();
    if (result) {
      context.setLineDash([3, 4]);
      line(context, [task.center, task.target], colors.green, 1.5);
      context.setLineDash([]);
      marker(context, task.center, colors.green);
    }
    context.restore();
    if (answered) {
      const steady = Math.abs(lean) < .045;
      label(context, steady ? text("稳住了，喵。", "Purrfect.") : text("喵？", "Mrrp?"), 190, -93, steady ? colors.green : colors.outline, 17);
    }
  }

  function dog(context, x, y, dark, happy) {
    context.save();
    context.translate(x, y);
    ellipse(context, 0, 24, 42, 5, "#e6dacc");
    ellipse(context, -27, -5, 15, 28, dark ? "#71564b" : "#bd895b");
    ellipse(context, 27, -5, 15, 28, dark ? "#71564b" : "#bd895b");
    ellipse(context, 0, -3, 30, 30, dark ? "#f1e6cd" : "#efd0a0");
    ellipse(context, -10, -7, 2.5, 3.5, colors.outline);
    ellipse(context, 10, -7, 2.5, 3.5, colors.outline);
    ellipse(context, 0, 2, 5, 3.5, colors.outline);
    if (happy) {
      ellipse(context, 0, 13, 7, 7, colors.outline);
      ellipse(context, 1, 16, 4, 5, "#db8e84");
    } else {
      line(context, [point(-6, 14), point(0, 11), point(6, 14)], colors.outline, 1.5);
    }
    context.restore();
  }

  function sausageStroke(context, points) {
    line(context, points, "#884b39", 41);
    line(context, points, "#d77d55", 36);
    context.save();
    context.translate(-1, -5);
    line(context, points, "#e99b6b", 21);
    context.restore();
    points.forEach((p, index) => {
      if (index % 17 !== 8) return;
      const next = points[Math.min(index + 1, points.length - 1)];
      const angle = Math.atan2(next.y - p.y, next.x - p.x);
      context.save();
      context.translate(p.x, p.y);
      context.rotate(angle);
      line(context, [point(-5, -10), point(5, 7)], "#ad5c40", 3);
      context.restore();
    });
  }

  function sausageScene(context, task, result, progress) {
    ellipse(context, 0, -9, 252, 80, "#e5ddcf");
    ellipse(context, 0, -14, 250, 80, "#fffdf5");
    context.beginPath();
    context.ellipse(0, -14, 233, 66, 0, 0, Math.PI * 2);
    context.strokeStyle = "#e5d9c7";
    context.lineWidth = 1.5;
    context.stroke();
    const answered = result && !result.timedOut;
    const cut = answered ? nearestCut(task, result) : null;
    const shift = cut ? 17 * progress : 0;
    const shiftX = cut ? Math.cos(cut.angle) * shift : 0;
    const shiftY = cut ? Math.sin(cut.angle) * shift : 0;
    if (cut) {
      const left = [...task.path.slice(0, cut.index), point(cut.x, cut.y)];
      const right = [point(cut.x, cut.y), ...task.path.slice(cut.index)];
      context.save(); context.translate(-shiftX, -shiftY); sausageStroke(context, left); context.restore();
      context.save(); context.translate(shiftX, shiftY); sausageStroke(context, right); context.restore();
      context.save(); context.translate(cut.x, cut.y); context.rotate(cut.angle);
      ellipse(context, -shift, 0, 5, 16, "#efb08a");
      ellipse(context, shift, 0, 5, 16, "#efb08a");
      context.restore();
    } else sausageStroke(context, task.path);
    const start = point(task.path[0].x - shiftX, task.path[0].y - shiftY);
    const last = task.path[task.path.length - 1];
    const end = point(last.x + shiftX, last.y + shiftY);
    line(context, [point(start.x - 24, start.y - 8), point(start.x - 10, start.y), point(start.x - 24, start.y + 8)], "#9b6247", 3);
    line(context, [point(end.x + 24, end.y - 8), point(end.x + 10, end.y), point(end.x + 24, end.y + 8)], "#9b6247", 3);
    const fraction = cut?.fraction ?? .5;
    dog(context, -167, 108, false, !answered || fraction >= .48);
    dog(context, 167, 108, true, !answered || fraction <= .52);
    if (answered) {
      const happy = text("汪！", "Woof!");
      const hungry = text("就这？", "That’s it?");
      label(context, fraction >= .48 ? happy : hungry, -167, 57, colors.outline, 15);
      label(context, fraction <= .52 ? happy : hungry, 167, 57, colors.outline, 15);
      label(context, Math.round(fraction * 100) + "%", -71, 115, colors.orange, 17);
      label(context, Math.round((1 - fraction) * 100) + "%", 71, 115, colors.orange, 17);
    }
  }

  function draw(context, task, result, elapsed, reducedMotion, roundElapsed = 0) {
    const progress = reducedMotion ? 1 : clamp(elapsed / 900, 0, 1);
    if (task.kind === "practice") {
      line(context, task.ends, colors.outline, 2.5);
      task.ends.forEach(p => ellipse(context, p.x, p.y, 4, 4, colors.outline));
    } else if (task.kind === "hand") handScene(context, task, result, progress);
    else if (task.kind === "cat") catScene(context, task, result, progress);
    else if (task.kind === "weekly") task.drawScene(context, result, roundElapsed, reducedMotion);
    else sausageScene(context, task, result, progress);

    if (result && task.kind !== "cat" && !task.choices) {
      if (!result.timedOut) {
        context.setLineDash([3, 5]);
        line(context, [task.target, result], colors.orange, 1.3);
        context.setLineDash([]);
        marker(context, result, colors.orange);
      }
      marker(context, task.target, colors.green);
    }
    if (result && task.kind === "cat" && !result.timedOut) marker(context, result, colors.orange);
  }

  return { generateTasks, prepareGuess, score, feedback, draw, path, line, ellipse, label };
})();
