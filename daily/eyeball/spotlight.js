"use strict";

const spotlightScenes = (() => {
  const { line, ellipse, label, path } = playfulScenes;
  const { text } = siteLanguage;
  const point = (x, y) => ({ x, y });
  const letters = ["A", "B", "C", "D"];
  const ordinals = ["first", "second", "third", "fourth"];
  const ink = "#273440";
  const muted = "#687888";
  const teal = "#296d72";
  const orange = "#a35f34";
  const paper = "#f8f0e0";
  const green = "#356f50";
  const columns = [-174, -58, 58, 174];
  const laneCenters = [-105, -35, 35, 105];
  const columnAreas = (y, height) => columns.map(x => ({ x, y, width: 110, height }));

  function positionChoices(buttons, areas, { width, height, unit }) {
    areas?.forEach((area, index) => {
      const { style } = buttons[index];
      style.setProperty("--choice-x", width / 2 + area.x * unit + "px");
      style.setProperty("--choice-y", height / 2 + area.y * unit + "px");
      style.setProperty("--choice-width", area.width * unit + "px");
      style.setProperty("--choice-height", area.height * unit + "px");
    });
  }

  function card(context, x, y, width, height, fill, stroke = fill) {
    context.beginPath();
    context.roundRect(x, y, width, height, 8);
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = stroke;
    context.lineWidth = 2;
    context.stroke();
  }

  function question(title, theme, description, answerHint, correct, drawScene, options = {}) {
    const choices = (options.labels ?? letters).map((text, index) => ({ x: index, y: 0, label: text }));
    return {
      kind: "weekly", title, theme, description, answerHint, choices, target: choices[correct], drawScene,
      choiceAreas: options.areas,
      animateFor: options.animateFor,
      answerAfter: options.answerAfter,
      scoreChoice(guess) {
        if (!options.labels) return guess.x === correct ? 0 : 100;
        return Math.abs(Number(options.labels[guess.x]) - Number(options.labels[correct])) * 25;
      },
    };
  }

  function lights(title, [subject, englishSubject], order, queried, drawFixture, [action, englishAction] = ["亮起", "light up"], preparationMs = 0) {
    const beatMs = 550;
    const duration = preparationMs + beatMs * order.length;
    const correct = order[queried - 1];
    const ordinal = ordinals[queried - 1];
    const prompt = [
      [`看${subject}依次${action}。哪个`, `第 ${queried} 个${action}`, "？"],
      [`Watch the ${englishSubject} ${englishAction} one at a time. Which was `, ordinal, "?"],
    ];
    const hint = [`${letters[correct]} 第 ${queried} 个${action}。`, `${letters[correct]} was ${ordinal}.`];
    return question(title, "灯光", prompt, hint, correct, (context, result, elapsed) => {
        const beat = Math.floor((elapsed - preparationMs) / beatMs);
        const lit = result ? correct : order[beat];
        columns.forEach((x, index) => {
          context.save();
          context.translate(x, -8);
          drawFixture(context, index === lit);
          context.restore();
          label(context, letters[index], x, 93, ink, 22);
        });
        if (!result && beat < 0) label(context, text("准备观察", "Get ready"), 0, -91, ink, 22);
        else order.forEach((_, index) => ellipse(context, (index - (order.length - 1) / 2) * 25, -104, 5, 5,
          index <= beat && !result ? orange : muted));
      }, { animateFor: duration, answerAfter: duration, areas: columnAreas(14, 192) });
  }

  function windowLight(context, lit) {
    card(context, -40, -53, 80, 107, ink);
    card(context, -24, -36, 48, 71, lit ? "#f3c561" : muted);
    line(context, [point(0, -36), point(0, 34)], ink, 4);
    line(context, [point(-24, 0), point(24, 0)], ink, 4);
  }

  function lantern(context, lit) {
    line(context, [point(0, -71), point(0, -44)], ink, 3);
    ellipse(context, 0, -3, 33, 41, lit ? "#e68142" : muted);
    card(context, -14, -47, 28, 9, ink);
    card(context, -14, 35, 28, 9, ink);
    line(context, [point(0, 43), point(0, 62)], orange, 4);
  }

  function runway(context, lit) {
    ellipse(context, 0, 37, 44, 11, muted);
    line(context, [point(0, 35), point(0, 0)], ink, 8);
    ellipse(context, 0, -8, 29, 29, lit ? "#f4ce69" : ink);
    ellipse(context, 0, -8, 15, 15, lit ? "#f8edb3" : muted);
  }

  function ghostDoor(context, peeking) {
    card(context, -39, -61, 78, 119, "#463d58");
    if (peeking) {
      ellipse(context, 15, 0, 20, 35, "#f7ecff");
      ellipse(context, 11, -7, 2.7, 5, ink);
      ellipse(context, 22, -7, 2.7, 5, ink);
      ellipse(context, 16, 6, 4, 5, ink);
    }
    card(context, -37, -57, peeking ? 37 : 74, 111, peeking ? "#715881" : "#8f719d");
    ellipse(context, peeking ? -9 : 24, 2, 4, 4, "#f6c971");
  }

  function catChoir(order) {
    const preparationMs = 1000;
    const beatMs = 390;
    const counts = columns.map((_, index) => order.filter(singer => singer === index).length);
    const correct = counts.indexOf(Math.max(...counts));
    const duration = preparationMs + beatMs * order.length;
    const colors = ["#da9659", "#adbccb", "#d8b8dc", "#ddc983"];

    const prompt = [
      ["四只猫轮流嗷呜。哪只", "嗷呜次数最多", "？"],
      ["Four cats take turns singing. Which cat ", "meows the most", "?"],
    ];
    const hint = [`从 A 到 D 分别嗷呜了 ${counts.join("、")} 次。`, `From A to D, they meowed ${counts.join(", ")} times.`];
    return question(["猫咪深夜合唱团", "The Midnight Meow Choir"], "节奏", prompt, hint, correct, (context, result, elapsed, reducedMotion) => {
        const beat = Math.floor((elapsed - preparationMs) / beatMs);
        const singing = (elapsed - preparationMs) % beatMs < beatMs - 75 ? order[beat] : undefined;
        const observing = elapsed >= preparationMs && elapsed < duration;
        card(context, -238, -115, 476, 210, "#e9e3f0", "#c8bad2");
        for (const [index, x] of columns.entries()) {
          const active = !result && index === singing;
          card(context, x - 47, -54, 94, 139, active ? "#f9d991" : "#fbf3e5");
          context.save();
          context.translate(x, active && !reducedMotion ? 14 : 20);
          drawSinger(context, colors[index], active);
          context.restore();
          if (active) label(context, text("嗷呜！", "Meow!"), x, -34, ink, 21);
          label(context, result ? letters[index] + " · " + counts[index] + text(" 次", "") : letters[index],
            x, 74, result && index === correct ? green : ink, 20);
        }
        if (!result) {
          const message = elapsed < preparationMs ? text("准备观察", "Get ready")
            : observing ? text("演出中", "Showtime!") : text("选一只猫", "Pick a cat");
          label(context, message, 0, -77, ink, 22);
        }
      }, { animateFor: duration, answerAfter: duration, areas: columnAreas(16, 142) });
  }

  function drawSinger(context, fur, singing) {
    line(context, [point(19, 27), point(31, 23), point(35, 12)], fur, 8);
    ellipse(context, 0, 20, 23, 21, fur);
    path(context, [point(-26, -3), point(-23, -37), point(-7, -24), point(8, -24),
      point(23, -37), point(26, -3)]);
    context.fillStyle = fur;
    context.fill();
    ellipse(context, 0, -5, 28, 23, fur);
    ellipse(context, 0, 7, 15, 11, paper);
    for (const direction of [-1, 1]) {
      ellipse(context, direction * 11, -9, 2.7, 4.2, ink);
      line(context, [point(direction * 17, 5), point(direction * 29, 2)], ink, 1.5);
    }
    ellipse(context, 0, 6, singing ? 7 : 3, singing ? 8 : 2, ink);
  }

  function count(title, [subject, englishSubject], positions, labels, drawItem, choicesOnBoard = false) {
    const preparationMs = 1000;
    const displayMs = 1500;
    const answerAfter = preparationMs + displayMs;
    const correct = labels.indexOf(positions.length);
    const prompt = [
      [subject + "只出现一会儿。估一眼", "有几个", "？"],
      [`The ${englishSubject} only appear for a moment. `, "How many", " did you spot?"],
    ];
    const hint = [`一共有 ${positions.length} 个。`, `There were ${positions.length} in all.`];
    return question(title, "生物", prompt, hint, correct, (context, result, elapsed) => {
        card(context, -235, -113, 470, 220, choicesOnBoard ? "#efe2d0" : "#dce8df",
          choicesOnBoard ? "#ccb394" : "#a9c3b8");
        const preparing = elapsed < preparationMs;
        if (!result && (preparing || elapsed >= answerAfter)) {
          label(context, preparing ? text("准备观察", "Get ready") : text("刚才看到了几个？", "How many did you spot?"), 0, 7, ink, 25);
        } else {
          positions.forEach(([x, y, facing], index) => {
            context.save();
            context.translate(x, y);
            context.scale(facing, 1);
            drawItem(context, index);
            context.restore();
          });
        }
        if (choicesOnBoard && (result || elapsed >= answerAfter)) {
          columns.forEach((x, index) => {
            card(context, x - 43, 107, 86, 40, paper, "#ccb394");
            label(context, String(labels[index]), x, 134, result && index === correct ? green : ink, 22);
          });
        } else if (result) label(context, String(positions.length), 0, 102, green, 24);
      }, { labels: labels.map(String), animateFor: answerAfter, answerAfter,
        areas: choicesOnBoard ? columnAreas(124, 46) : undefined });
  }

  function fish(context, index) {
    ellipse(context, 0, 0, 13, 7, index % 2 ? teal : "#477e96");
    path(context, [point(-7, 0), point(-23, -7), point(-23, 7)]);
    context.fillStyle = teal;
    context.fill();
    ellipse(context, 7, -2, 1.8, 1.8, paper);
  }

  function firefly(context, index) {
    ellipse(context, 0, 0, 12, 12, "#f2d885");
    ellipse(context, 0, 0, 6, 6, index % 2 ? orange : teal);
    line(context, [point(-12, -7), point(-6, -3)], ink, 1.7);
    line(context, [point(12, -7), point(6, -3)], ink, 1.7);
  }

  function mushroom(context, index) {
    card(context, -4, -3, 8, 15, ink);
    ellipse(context, 0, -6, 13, 8, index % 2 ? orange : teal);
    ellipse(context, -4, -8, 2, 2, paper);
    ellipse(context, 4, -5, 2, 2, paper);
  }

  function potato(context, index) {
    ellipse(context, 0, 0, index % 2 ? 14 : 17, 11, index % 2 ? "#b97f53" : "#d5a167");
    ellipse(context, -8, 3, 2.3, 1.5, "#805639");
    ellipse(context, -3, -2, 1.6, 2.2, ink);
    ellipse(context, 5, -2, 1.6, 2.2, ink);
    line(context, [point(0, 6), point(4, 7), point(7, 5)], ink, 1.5);
  }

  function race(title, [subject, englishSubject], starts, speeds, drawRacer) {
    const duration = 2600;
    const correct = speeds.indexOf(Math.max(...speeds));
    const prompt = [
      [subject + "起点不同。看同样的时间里，", "谁跑得最快", "？"],
      [`The ${englishSubject} start in different spots. `, "Which moves fastest", "?"],
    ];
    const hint = [`${letters[correct]} 在同样的时间里走得最远。`, `${letters[correct]} traveled farthest in the same amount of time.`];
    return question(title, "竞速", prompt, hint, correct, (context, result, elapsed, reducedMotion) => {
        const progress = result || reducedMotion ? 1 : Math.min(1, elapsed / duration);
        speeds.forEach((speed, index) => {
          const y = laneCenters[index];
          const start = starts[index];
          const x = start + speed * progress;
          card(context, -225, y - 21, 441, 42, index % 2 ? "#e1e8ea" : "#eadfcf");
          label(context, letters[index], -250, y + 7, ink, 22);
          line(context, [point(start, y - 15), point(start, y + 15)], muted, 2);
          if (result || reducedMotion) {
            line(context, [point(start, y), point(x, y)], result && index === correct ? green : muted, 3);
          }
          context.save();
          context.translate(x, y);
          drawRacer(context, index % 2 ? teal : orange);
          context.restore();
        });
      }, {
        animateFor: duration, answerAfter: duration,
        areas: laneCenters.map(y => ({ x: -23, y, width: 500, height: 64 })),
      });
  }

  function car(context, color) {
    card(context, -19, -7, 38, 13, color);
    card(context, -10, -13, 19, 9, color);
    for (const x of [-11, 11]) ellipse(context, x, 7, 5, 5, ink);
  }

  function rocket(context, color) {
    ellipse(context, -20, 0, 10, 4, "#eab372");
    ellipse(context, 0, 0, 18, 9, color);
    ellipse(context, 6, 0, 4, 4, paper);
  }

  function beetle(context, color) {
    for (const x of [-9, 0, 9]) line(context, [point(x - 5, -14), point(x + 5, 14)], ink, 2);
    ellipse(context, 13, 0, 7, 7, ink);
    ellipse(context, 0, 0, 13, 10, color);
    line(context, [point(-11, 0), point(9, 0)], ink, 2);
  }

  function officeChair(context, color) {
    card(context, -21, -15, 8, 26, color);
    card(context, -21, 4, 33, 7, color);
    line(context, [point(-4, 9), point(-4, 16), point(12, 16)], ink, 3);
    for (const x of [-15, 10]) ellipse(context, x, 16, 4, 4, ink);
    ellipse(context, 1, -12, 7, 7, "#efbf92");
    ellipse(context, 4, -12, 1.5, 2, ink);
    line(context, [point(-5, 4), point(0, -4), point(14, -8)], ink, 4);
    line(context, [point(3, 4), point(15, 4), point(20, 10)], ink, 3);
  }

  function shades(title, [subject, englishSubject], values, correct, surrounds, wings = false) {
    const gray = value => "rgb(" + [value, value, value].join(",") + ")";
    const prompt = [
      ["看" + subject + "中央的小圆，哪一个和", "样本一样亮", "？"],
      [`Look at the small circle in each ${englishSubject}. Which one `, "matches the sample", "?"],
    ];
    const hint = [`${letters[correct]} 的小圆和样本亮度相同。`, `The small circle in ${letters[correct]} is the same shade as the sample.`];
    return question(title, "视觉", prompt, hint, correct, (context, result) => {
        const target = gray(values[correct]);
        ellipse(context, 0, -84, 35, 35, gray(123));
        ellipse(context, 0, -84, 17, 17, target);
        label(context, text("样本", "Sample"), 0, -36, ink, 18);
        columns.forEach((x, index) => {
          const surround = gray(result ? 123 : surrounds[index]);
          if (wings) {
            ellipse(context, x - 21, 19, 25, 22, surround);
            ellipse(context, x + 21, 19, 25, 22, surround);
            ellipse(context, x - 19, 46, 19, 20, surround);
            ellipse(context, x + 19, 46, 19, 20, surround);
            line(context, [point(x - 13, -10), point(x, 7), point(x + 13, -10)], muted, 2);
          } else {
            card(context, x - 46, -9, 92, 81, surround);
          }
          ellipse(context, x, 31, 17, 17, gray(values[index]));
          label(context, letters[index], x, 100, ink, 22);
        });
      }, { areas: columnAreas(44, 140) });
  }

  function drawTile(context, x, y, cells, size, facing, turns, color) {
    context.save();
    context.translate(x, y);
    context.rotate(turns * Math.PI / 2);
    context.scale(facing, 1);
    cells.forEach(([column, row]) => {
      context.fillStyle = color;
      context.fillRect((column - 1.5) * size, (row - 1.5) * size, size - 1.5, size - 1.5);
    });
    context.restore();
  }

  function artifact(title, [subject, englishSubject], cells, correct, turn) {
    const shifted = [...cells.slice(0, -1), [2, 0]];
    const candidates = [{ cells, facing: -1, turns: 1 }, { cells: shifted, facing: 1, turns: 0 }, { cells, facing: -1, turns: 3 }];
    candidates.splice(correct, 0, { cells, facing: 1, turns: turn });
    const prompt = [
      ["哪枚" + subject + "只要", "旋转", "就能和样本完全重合？"],
      [`Which ${englishSubject} would match the sample if you `, "rotated it", "?"],
    ];
    const hint = [`把 ${letters[correct]} 转正就能重合。`, `Rotate ${letters[correct]} and it lines right up.`];
    return question(title, "考古", prompt, hint, correct, (context, result) => {
        drawTile(context, 0, -73, cells, 22, 1, 0, ink);
        columns.forEach((x, index) => {
          const shape = candidates[index];
          card(context, x - 47, -15, 94, 89, "#e9ddc8");
          drawTile(context, x, 28, shape.cells, 21, shape.facing, result ? 0 : shape.turns, index === correct && result ? green : teal);
          label(context, letters[index], x, 105, ink, 22);
        });
      }, { areas: columnAreas(48, 142) });
  }

  function route(title, [subject, englishSubject], order, entry, bend, drawDiner) {
    const correct = order[entry];
    const positions = [-86, -29, 29, 86];
    function wire(context, index, color, width) {
      const from = positions[index];
      const to = positions[order[index]];
      context.beginPath();
      context.moveTo(-199, from);
      context.lineTo(-162, from);
      context.bezierCurveTo(-85, from, -85, to + bend, -3, to + bend);
      context.bezierCurveTo(75, to + bend, 77, to, 164, to);
      context.lineTo(199, to);
      context.strokeStyle = color;
      context.lineWidth = width;
      context.stroke();
    }
    const prompt = drawDiner ? [
      ["顺着亮点连着的那根面条找，", "哪个外星人吃到了", "？"],
      ["Follow the noodle from the glowing dot. ", "Which alien gets it", "?"],
    ] : [
      ["顺着亮点接出的线走，看看" + subject + "通向", "哪个出口", "。"],
      [`Follow the ${englishSubject} from the glowing dot. `, "Where does it come out", "?"],
    ];
    const hint = drawDiner
      ? [`${letters[correct]} 吃到了这根面条。`, `${letters[correct]} gets the noodle.`]
      : [`亮点接出的线通到 ${letters[correct]}。`, `The line from the glowing dot leads to ${letters[correct]}.`];
    return question(title, "寻路", prompt, hint, correct, (context, result) => {
        positions.forEach((_, index) => wire(context, index, drawDiner ? "#a8733c" : teal, 3));
        if (result) wire(context, entry, green, 7);
        positions.forEach((y, index) => {
          ellipse(context, -204, y, 9, 9, index === entry ? orange : muted);
          drawDiner?.(context, 216, y, index);
          label(context, letters[index], drawDiner ? 250 : 227, y + 8, ink, 23);
        });
      }, { areas: positions.map(y => ({ x: drawDiner ? 222 : 215, y, width: drawDiner ? 100 : 86, height: 54 })) });
  }

  function alienDiner(context, x, y, index) {
    const color = ["#a1bb7f", "#b9a3d0", "#e5ae7b", "#90bdc6"][index];
    line(context, [point(x + 8, y - 9), point(x + 12, y - 23)], color, 3);
    ellipse(context, x + 12, y - 23, 4, 4, color);
    ellipse(context, x, y, 19, 17, color);
    ellipse(context, x - 2, y - 5, 9, 6, "#fffdf8");
    ellipse(context, x - 4, y - 5, 3, 4, ink);
    ellipse(context, x - 15, y + 1, 4, 4, ink);
  }

  function volume(title, [subject, englishSubject], widths, levels, color, drawFloat) {
    const amounts = widths.map((width, index) => width * levels[index]);
    const correct = amounts.indexOf(Math.max(...amounts));
    const prompt = drawFloat ? [
      ["四个方浴缸前后一样深。哪只鸭子的", "洗澡水最多", "？"],
      ["All the tubs are the same depth front to back. Which duck has ", "the most bathwater", "?"],
    ] : [
      ["四个方盒一样深，哪盒装的" + subject, "最多", "？"],
      ["The containers are the same depth front to back. Which holds ", "the most " + englishSubject, "?"],
    ];
    const hint = [`${letters[correct]} 的液面下方占的面积最大。`, `${letters[correct]} has the biggest filled area.`];
    return question(title, "实验", prompt, hint, correct, (context, result) => {
        columns.forEach((x, index) => {
          const width = widths[index];
          const level = levels[index];
          const left = x - width / 2;
          const floor = 60;
          const top = -94 + index % 2 * 12;
          context.fillStyle = color;
          context.fillRect(left, floor - level, width, level);
          line(context, [point(left, top), point(left, floor), point(left + width, floor), point(left + width, top)], ink, 3);
          line(context, [point(left, floor - level), point(left + width, floor - level)], teal, 2);
          drawFloat?.(context, x, floor - level);
          label(context, letters[index], x, 94, result && index === correct ? green : ink, 22);
        });
      }, { areas: columnAreas(1, 218) });
  }

  function bathDuck(context, x, y) {
    ellipse(context, x - 4, y - 7, 16, 7, "#e9b940");
    ellipse(context, x + 7, y - 19, 8, 8, "#e9b940");
    ellipse(context, x + 15, y - 18, 5, 2.8, orange);
    ellipse(context, x + 9, y - 21, 1.6, 1.6, ink);
  }

  const pond = [[-180, -67, 1], [-106, -82, -1], [-34, -62, 1], [63, -78, -1], [144, -74, 1], [191, -32, -1],
    [105, -24, 1], [30, -17, 1], [-59, -9, -1], [-148, 10, 1], [-195, 55, -1], [-101, 62, -1], [7, 50, 1], [86, 45, -1], [171, 70, 1]];
  const grove = [[-166, -70, 1], [-69, -85, 1], [8, -45, 1], [79, -76, 1], [153, -43, 1], [186, 27, 1],
    [93, 40, 1], [15, 68, 1], [-59, 24, 1], [-123, 68, 1], [-186, 19, 1], [-92, -26, 1]];

  const groups = [
    [
      lights(["夜班窗灯", "Lights on the Night Shift"], ["窗灯", "windows"], [2, 0, 3, 1], 2, windowLight),
      lights(["灯会暗号", "Lantern Lineup"], ["灯笼", "lanterns"], [1, 3, 2, 0], 3, lantern),
      lights(["跑道信号", "Runway Lights"], ["信号灯", "runway lights"], [3, 1, 0, 2], 2, runway),
    ],
    [
      count(["鱼群一闪", "Blink and You’ll Miss the Fish"], ["鱼群", "fish"], pond, [12, 14, 15, 18], fish),
      count(["草地萤火", "Firefly Flash Count"], ["萤火虫", "fireflies"], grove.slice(1), [9, 11, 12, 15], firefly),
      count(["雨后蘑菇", "Mushroom Rush"], ["蘑菇", "mushrooms"], grove.filter((_, index) => index !== 2 && index !== 8), [8, 9, 10, 12], mushroom),
    ],
    [
      race(["玩具车赛", "Toy Car Grand Prix"], ["小车", "toy cars"], [-130, -189, -95, -153], [167, 229, 122, 209], car),
      race(["火箭抢跑", "Rocket Race"], ["火箭", "rockets"], [-185, -108, -163, -184], [238, 188, 205, 225], rocket),
      race(["甲虫冲刺", "Beetle Dash"], ["甲虫", "beetles"], [-130, -189, -105, -177], [151, 215, 128, 232], beetle),
    ],
    [
      shades(["暗房显影", "Darkroom Double Take"], ["底片", "negative"], [119, 154, 137, 165], 1, [78, 207, 62, 128]),
      shades(["蛾翼伪装", "Moth Masquerade"], ["飞蛾", "moth"], [164, 132, 149, 112], 2, [204, 67, 191, 88], true),
      shades(["灯下鉴色", "A Shade of Doubt"], ["色板", "swatch"], [139, 118, 156, 173], 0, [191, 67, 175, 216]),
    ],
    [
      artifact(["遗迹拼印", "Stamp of Approval"], ["印章", "stamp"], [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2], [1, 2]], 3, 1),
      artifact(["失物钥匙", "Lost and Found"], ["钥形", "key"], [[0, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]], 1, 2),
      artifact(["像素出土", "Pixel Dig"], ["陶片", "shard"], [[1, 0], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], 0, 3),
    ],
    [
      route(["谁按门铃", "Who Rang the Bell?"], ["门铃线", "doorbell wire"], [2, 0, 3, 1], 2, -12),
      route(["矿洞岔路", "Down the Mine"], ["矿道", "marked tunnel"], [3, 2, 0, 1], 3, 12),
      route(["交换机谜线", "Crossed Wires"], ["信号线", "signal wire"], [1, 3, 0, 2], 1, -14),
    ],
    [
      volume(["分装汽水", "Soda Shop"], ["汽水", "soda"], [80, 68, 52, 89], [78, 110, 126, 75], "#e5aa66"),
      volume(["谁墨水多", "Ink Check"], ["墨水", "ink"], [55, 88, 58, 72], [125, 77, 113, 106], "#8eaac7"),
      volume(["果汁摊位", "Juice Stand"], ["果汁", "juice"], [84, 53, 93, 70], [86, 118, 70, 94], "#db987b"),
    ],
  ];

  const choir = catChoir([2, 0, 3, 1, 0, 1, 3, 2, 1, 0, 3, 1, 0, 1]);
  const alternateScenes = new Map([
    [groups[0][1], choir],
    [groups[0][0], lights(["鬼屋也要排班", "The Haunted House Night Shift"], ["幽灵房客", "ghosts"], [1, 3, 0, 2], 3, ghostDoor, ["探头", "peek out"], 850)],
    [groups[1][1], count(["土豆部门全员会", "All-Spuds Meeting"], ["前来开会的土豆", "potatoes"], [...pond, [-20, 19, 1]], [14, 15, 16, 17], potato, true)],
    [groups[2][1], race(["办公椅带着老板逃跑", "Office Chair Grand Prix"], ["办公椅", "office chairs"], [-96, -184, -160, -110], [168, 235, 218, 175], officeChair)],
    [groups[5][0], route(["外星人嗦面现场", "Close Encounters of the Noodle Kind"], ["", ""], [2, 0, 3, 1], 1, -12, alienDiner)],
    [groups[6][1], volume(["橡皮鸭洗澡大赛", "Rubber Duck Bath-Off"], ["洗澡水", "bathwater"], [79, 68, 53, 89], [97, 117, 141, 84], "#9acadd", bathDuck)],
  ].map(([original, alternate], index) => [original, { alternate, phase: index % 2 }]));

  function sceneForDay(task, day, cycle) {
    const scene = alternateScenes.get(task);
    if (!scene) return task;
    // The opening Sunday uses the choir. Keep the lantern on the corresponding day of the first full cycle.
    if (day < 0) return scene.alternate === choir ? choir : task;
    if (cycle === 0 && scene.alternate === choir) return task;
    return (cycle + scene.phase) % 3 === 2 ? task : scene.alternate;
  }

  return { groups, positionChoices, sceneForDay };
})();
