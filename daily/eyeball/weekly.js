"use strict";

const weeklyScenes = (() => {
  const { path, line, ellipse } = playfulScenes;
  const point = (x, y) => ({ x, y });
  const between = (a, b, t) => point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const toRadians = degrees => degrees * Math.PI / 180;
  const colors = {
    teal: { ink: "#296361", accent: "#399989", fill: "#d9ebe2" },
    blue: { ink: "#365c79", accent: "#537ea4", fill: "#dce9f3" },
    plum: { ink: "#64507b", accent: "#886ca2", fill: "#ece2f0" },
    rose: { ink: "#8a4a58", accent: "#bd6878", fill: "#f4dce0" },
    spice: { ink: "#875340", accent: "#b57755", fill: "#f1ddc4" },
    moss: { ink: "#536844", accent: "#7a9059", fill: "#e4ead3" },
  };
  const cream = "#fffdf8";
  const answer = "#3e795c";

  function polygon(context, points, fill, stroke) {
    path(context, points);
    context.closePath();
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = stroke;
    context.lineWidth = 2.5;
    context.stroke();
  }

  function dot(context, p, color) {
    ellipse(context, p.x, p.y, 7, 7, cream);
    ellipse(context, p.x, p.y, 4, 4, color);
  }

  function guide(context, points, color = answer) {
    context.save();
    context.setLineDash([5, 6]);
    line(context, points, color, 1.7);
    context.restore();
  }

  function projection(source, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const fraction = ((source.x - a.x) * dx + (source.y - a.y) * dy) / (dx * dx + dy * dy);
    return between(a, b, fraction);
  }

  function arrow(context, from, to, color) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const wing = offset => point(to.x - 13 * Math.cos(angle + offset), to.y - 13 * Math.sin(angle + offset));
    line(context, [from, to], color, 2.5);
    line(context, [wing(.5), to, wing(-.5)], color, 2.5);
  }

  function perspective(title, target, left, right, { ink, accent, fill }, surface) {
    const [leftInner, rightInner] = [left, right].map(end => between(target, end, .37));
    return {
      title, target, size: distance(left, right) / 2,
      description: [
        ["想象两条线继续延伸，点出它们的", "交点", "。"],
        ["Extend both lines in your head. Where do they ", "meet", "?"],
      ],
      answerHint: ["看两条线向远处延伸的方向。", "Follow the direction of the two lines into the distance."],
      drawScene(context, result) {
        polygon(context, [leftInner, rightInner, right, left], fill, accent);
        if (surface === "road") {
          guide(context, [between(leftInner, rightInner, .5), between(left, right, .5)], accent);
        } else {
          for (const step of [.44, .54, .67, .83, .98]) {
            const a = between(target, left, step);
            const b = between(target, right, step);
            if (surface === "rail") {
              line(context, [between(a, b, -.06), between(a, b, 1.06)], accent, 3);
            } else {
              line(context, [a, between(a, b, .12)], accent, 2);
              line(context, [between(a, b, .88), b], accent, 2);
            }
          }
        }
        line(context, [leftInner, left], ink, 4);
        line(context, [rightInner, right], ink, 4);
        if (result) {
          guide(context, [leftInner, target]);
          guide(context, [rightInner, target]);
        }
      },
    };
  }

  function angle(title, center, radius, start, end, { ink, accent, fill }) {
    const at = degrees => {
      const radians = toRadians(degrees);
      return point(center.x + radius * Math.cos(radians), center.y + radius * Math.sin(radians));
    };
    const target = at((start + end) / 2);
    const arc = Array.from({ length: 41 }, (_, index) => at(start + (end - start) * index / 40));
    return {
      title, target, size: radius,
      description: [
        ["在弧线上点一下，把扇形的", "角平分", "。"],
        ["Tap the arc where a line from the center would ", "split the angle in half", "."],
      ],
      answerHint: ["从圆心到绿点的线把夹角平分了。", "The line through the green dot makes two equal angles."],
      drawScene(context, result) {
        polygon(context, [center, ...arc], fill, ink);
        dot(context, center, accent);
        dot(context, arc[0], ink);
        dot(context, arc[arc.length - 1], ink);
        if (result) guide(context, [center, target]);
      },
    };
  }

  function centroid(title, corners, { ink, accent, fill }) {
    const [a, b, c] = corners;
    const target = point((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
    return {
      title, target, size: (distance(a, b) + distance(b, c) + distance(c, a)) / 6,
      description: [
        ["从各顶点连到对边中点，点出三条线的", "交点", "。"],
        ["Picture a line from each corner to the middle of the opposite side. Where do the three lines ", "meet", "?"],
      ],
      answerHint: ["三条中线相交的位置就是三角形的重心。", "That meeting point is the triangle’s balance point."],
      drawScene(context, result) {
        polygon(context, corners, fill, ink);
        corners.forEach(p => dot(context, p, accent));
        if (result) {
          guide(context, [a, between(b, c, .5)]);
          guide(context, [b, between(a, c, .5)]);
          guide(context, [c, between(a, b, .5)]);
        }
      },
    };
  }

  function missingCorner(title, [a, b, c], { ink, accent, fill }) {
    const target = point(a.x + c.x - b.x, a.y + c.y - b.y);
    return {
      title, target, size: (distance(a, b) + distance(b, c)) / 2,
      description: [
        ["点出", "第四个角", "，补成一个平行四边形。"],
        ["Tap where the ", "fourth corner", " would complete the parallelogram."],
      ],
      answerHint: ["平行四边形的两组对边分别平行、等长。", "Opposite sides are parallel and the same length."],
      drawScene(context, result) {
        polygon(context, [a, b, c], fill, "transparent");
        line(context, [a, b, c], ink, 4);
        [a, b, c].forEach(p => dot(context, p, accent));
        if (result) guide(context, [a, target, c]);
      },
    };
  }

  function equalArea(title, [subject, englishSubject], left, step, right, base, low, high, { ink, accent, fill }) {
    const firstArea = (step - left) * low;
    const half = (firstArea + (right - step) * high) / 2;
    const x = half <= firstArea ? left + half / low : step + (half - firstArea) / high;
    const target = point(x, base);
    const shape = [point(left, base), point(left, base - low), point(step, base - low),
      point(step, base - high), point(right, base - high), point(right, base)];
    return {
      title, target, size: (right - left) / 2, guessY: base,
      description: [
        ["在底边选个位置竖切，让" + subject + "分成", "面积相同", "的两块。"],
        ["Pick a spot along the bottom edge to split the " + englishSubject + " into ", "two equal areas", "."],
      ],
      answerHint: ["沿绿点竖着切，两边面积各占一半。", "A vertical cut through the green dot leaves half the area on each side."],
      drawScene(context, result) {
        polygon(context, shape, fill, ink);
        context.save();
        path(context, shape);
        context.closePath();
        context.clip();
        if (subject === "巧克力") {
          for (let column = left + 33; column < right; column += 42) {
            line(context, [point(column, base - Math.max(low, high)), point(column, base)], accent, 1.5);
          }
          for (let row = base - 32; row > base - Math.max(low, high); row -= 32) {
            line(context, [point(left, row), point(right, row)], accent, 1.5);
          }
        } else if (subject === "蛋糕") {
          for (const row of [21, 45, 69, 93, 117, 141]) {
            line(context, [point(left, base - row), point(right, base - row)], accent, 2);
          }
        } else {
          for (let column = left + 19; column < right; column += 33) {
            for (let row = base - 24; row > base - Math.max(low, high); row -= 31) {
              ellipse(context, column - 3, row - 3, 4, 6, accent);
              ellipse(context, column + 4, row - 1, 4, 6, accent);
              line(context, [point(column, row), point(column, row + 6)], ink, 1.2);
            }
          }
        }
        context.restore();
        line(context, [point(left, base), point(right, base)], accent, 4);
        if (result) guide(context, [target, point(x, base - (x <= step ? low : high))]);
      },
    };
  }

  function reflection(title, source, [a, b], { ink, accent, fill }) {
    const target = between(source, projection(source, a, b), 2);
    return {
      title, target, size: distance(source, target),
      description: [
        ["以直线为镜，点出彩点在另一侧的", "镜像", "。"],
        ["Treat the line as a mirror. Tap the colored dot’s ", "reflection", " on the other side."],
      ],
      answerHint: ["两个点到镜面的垂直距离相等。", "Both dots are the same distance from the mirror, measured at a right angle."],
      drawScene(context, result) {
        line(context, [a, b], fill, 11);
        line(context, [a, b], ink, 2);
        dot(context, source, accent);
        if (result) guide(context, [source, target]);
      },
    };
  }

  function bankShot(title, cue, pocket, railY, { ink, accent, fill }) {
    const reflected = point(pocket.x, 2 * railY - pocket.y);
    const target = between(cue, reflected, (railY - cue.y) / (reflected.y - cue.y));
    const inside = Math.sign(cue.y - railY);
    return {
      title, target, size: 220, guessY: railY,
      description: [
        ["在边线选个", "反弹点", "，让白球弹进圆洞。"],
        ["Pick the spot on the rail where the white ball should ", "bounce", " to land in the pocket."],
      ],
      answerHint: ["球入射和反弹的角度相等。", "The ball leaves the rail at the same angle it hit it."],
      drawScene(context, result) {
        const farY = railY + inside * 188;
        const cornerY = railY + inside * 162;
        polygon(context, [point(-221, railY), point(221, railY), point(221, cornerY),
          point(195, farY), point(-195, farY), point(-221, cornerY)], fill, accent);
        line(context, [point(-221, railY), point(221, railY)], ink, 6);
        ellipse(context, pocket.x, pocket.y, 12, 12, ink);
        ellipse(context, cue.x, cue.y, 11, 11, accent);
        ellipse(context, cue.x, cue.y, 8, 8, cream);
        if (result) guide(context, [cue, target, pocket]);
      },
    };
  }

  function circleCenter(title, center, radius, start, sweep, { ink, accent, fill }) {
    const from = toRadians(start);
    const to = toRadians(start + sweep);
    const onArc = angle => point(center.x + radius * Math.cos(angle), center.y + radius * Math.sin(angle));
    const ends = [onArc(from), onArc(to)];
    return {
      title, target: center, size: radius,
      description: [
        ["根据露出的一截圆弧，点出完整圆形的", "圆心", "。"],
        ["Picture the whole circle. Where’s its ", "center", "?"],
      ],
      answerHint: ["圆弧上的每一点到绿点的距离相同。", "Every point on the arc is the same distance from the green dot."],
      drawScene(context, result) {
        context.beginPath();
        context.arc(center.x, center.y, radius, from, to);
        context.strokeStyle = fill;
        context.lineWidth = 14;
        context.stroke();
        context.strokeStyle = ink;
        context.lineWidth = 2.5;
        context.stroke();
        ends.forEach(p => dot(context, p, accent));
        if (result) ends.forEach(p => guide(context, [center, p]));
      },
    };
  }

  function spacing(title, [subject, englishSubject], first, second, { ink, accent, fill }, drawItem) {
    const locations = [0, 1, 2, 3].map(step => between(first, second, step));
    const [a, b, c, target] = locations;
    return {
      title, target, size: distance(a, b),
      description: [
        ["沿同一方向，按同样的间隔点出", "第四个" + subject, "。"],
        ["Keep the direction and spacing. Where does the ", "fourth " + englishSubject, " go?"],
      ],
      answerHint: ["相邻两个图案的间距一样。", "Each item is the same distance from the next."],
      drawScene(context, result) {
        [a, b, c].forEach(p => {
          context.save();
          context.translate(p.x, p.y);
          drawItem(context, { ink, accent, fill });
          context.restore();
        });
        if (result) guide(context, locations);
      },
    };
  }

  function trajectory(title, [subject, englishSubject], start, velocity, acceleration, { ink, accent, fill }) {
    const at = t => point(start.x + velocity.x * t, start.y + velocity.y * t + acceleration * t * t / 2);
    const locations = [0, 1, 2, 3].map(at);
    const target = at(4);
    return {
      title, target, size: distance(locations[3], target),
      description: [
        ["四个点是" + subject + "每隔一拍的位置，点出", "下一拍", "。"],
        ["The dots show where the " + englishSubject + " was at each beat. Tap where it’ll be ", "on the next beat", "."],
      ],
      answerHint: ["每拍横向走得一样远，竖向速度在变。", "The sideways distance stays the same each beat. The vertical speed changes."],
      drawScene(context, result) {
        const steps = result ? 32 : 24;
        const track = Array.from({ length: steps + 1 }, (_, step) => at(step / 8));
        guide(context, track, result ? answer : accent);
        locations.forEach((p, index) => {
          ellipse(context, p.x, p.y, 12, 12, fill);
          dot(context, p, index === 3 ? ink : accent);
        });
      },
    };
  }

  function copyRadius(title, center, radius, origin, direction, { ink, accent, fill }) {
    const target = point(origin.x + direction * radius, origin.y);
    const end = point(origin.x + direction * (radius + 70), origin.y);
    return {
      title, target, size: radius, guessY: origin.y,
      description: [
        ["沿箭头从起点走多远，才", "等于圆的半径", "？点一下。"],
        ["Follow the arrow from its starting dot. Tap one ", "radius", " away."],
      ],
      answerHint: ["起点到绿点的距离等于圆心到圆边的距离。", "The distance to the green dot matches the distance from the center to the rim."],
      drawScene(context, result) {
        ellipse(context, center.x, center.y, radius, radius, fill);
        context.beginPath();
        context.arc(center.x, center.y, radius, 0, Math.PI * 2);
        context.strokeStyle = ink;
        context.lineWidth = 2;
        context.stroke();
        dot(context, center, ink);
        arrow(context, origin, end, accent);
        dot(context, origin, ink);
        if (result) {
          guide(context, [center, point(center.x + direction * radius, center.y)]);
          guide(context, [origin, target]);
        }
      },
    };
  }

  function translate(title, [subject, englishSubject], from, to, source, { ink, accent, fill }) {
    const target = point(source.x + to.x - from.x, source.y + to.y - from.y);
    return {
      title, target, size: distance(from, to),
      description: [
        ["让圆点按示范箭头移动，方向和距离", "都一样", "。点出" + subject + "的位置。"],
        ["Move the dot the ", "same distance and direction", " as the arrow. Tap where the " + englishSubject + " ends up."],
      ],
      answerHint: ["两次移动的距离和方向相同。", "Both moves cover the same distance in the same direction."],
      drawScene(context, result) {
        arrow(context, from, to, ink);
        dot(context, from, ink);
        ellipse(context, source.x, source.y, 16, 16, fill);
        dot(context, source, accent);
        if (result) guide(context, [source, target]);
      },
    };
  }

  function nearestPoint(title, [subject, englishSubject], source, [a, b], { ink, accent, fill }) {
    const target = projection(source, a, b);
    return {
      title, target, size: distance(a, b) / 2,
      description: [
        ["在线上选一个点，让它", "离" + subject + "最近", "。"],
        ["Tap the spot on the line ", "closest to the " + englishSubject, "."],
      ],
      answerHint: ["沿垂直方向到直线，距离最短。", "The shortest route meets the line at a right angle."],
      drawScene(context, result) {
        line(context, [a, b], fill, 18);
        line(context, [a, b], ink, 3);
        ellipse(context, source.x, source.y, 15, 15, fill);
        dot(context, source, accent);
        if (result) guide(context, [source, target]);
      },
    };
  }

  function fractionMark(title, [subject, englishSubject], from, to, fraction, { ink, accent, fill }) {
    const target = between(from, to, fraction);
    return {
      title, target, size: distance(from, to) / 2,
      description: [
        ["沿箭头从圆点出发，点出" + subject, Math.round(fraction * 100) + "%", "的位置。"],
        ["Start at the dot and follow the arrow. Tap ", Math.round(fraction * 100) + "%", " of the way " + englishSubject + "."],
      ],
      answerHint: ["从圆点量起，绿点标出了指定的比例。", "The green dot marks that percentage from the starting dot."],
      drawScene(context, result) {
        line(context, [from, to], fill, 24);
        arrow(context, from, to, ink);
        dot(context, from, accent);
        if (result) line(context, [from, target], answer, 5);
      },
    };
  }

  function note(context, { ink, fill }) {
    ellipse(context, 0, 0, 21, 21, fill);
    ellipse(context, -4, 6, 8, 6, ink);
    line(context, [point(3, 6), point(3, -14), point(12, -10)], ink, 3);
  }

  function buoy(context, { ink, accent, fill }) {
    ellipse(context, 0, 12, 20, 4, fill);
    polygon(context, [point(-9, 8), point(-6, -10), point(6, -10), point(9, 8)], fill, ink);
    ellipse(context, 0, -13, 5, 4, accent);
  }

  function mushroom(context, { ink, accent, fill }) {
    ellipse(context, 0, 9, 5, 10, fill);
    context.beginPath();
    context.arc(0, 0, 16, Math.PI, 0);
    context.closePath();
    context.fillStyle = accent;
    context.fill();
    context.strokeStyle = ink;
    context.lineWidth = 2;
    context.stroke();
    ellipse(context, -4, -7, 2, 2, cream);
    ellipse(context, 5, -9, 2, 2, cream);
  }

  const { teal, blue, plum, rose, spice, moss } = colors;
  // Each group contains one mechanic with three scenes. One two-week cycle plays the whole bank.
  const puzzleGroups = [
    [
      ["交通", perspective(["末班列车", "Last Train Out"], point(-58, -91), point(-215, 97), point(238, 115), teal, "rail")],
      ["交通", perspective(["高架尽头", "End of the Overpass"], point(91, -99), point(-232, 111), point(176, 84), blue, "road")],
      ["交通", perspective(["隧道尽头", "Tunnel Vision"], point(-129, -62), point(-104, 123), point(223, 93), plum, "tunnel")],
    ],
    [
      ["手作", missingCorner(["窗框补角", "Window Frame Fix"], [point(-177, -44), point(-120, 87), point(125, 52)], spice)],
      ["手作", missingCorner(["相框补角", "Frame Job"], [point(17, -114), point(184, -22), point(59, 102)], rose)],
      ["手作", missingCorner(["信封缺角", "Missing Envelope Corner"], [point(-76, 113), point(-195, 19), point(12, -102)], plum)],
    ],
    [
      ["水域", reflection(["湖面倒影", "Still Water"], point(-74, -64), [point(-229, 15), point(229, 15)], blue)],
      ["夜景", reflection(["镜中萤火", "Firefly in the Mirror"], point(115, -47), [point(15, -128), point(15, 128)], plum)],
      ["手作", reflection(["翻过折痕", "Across the Fold"], point(-89, -70), [point(-223, 92), point(232, -106)], moss)],
    ],
    [
      ["夜景", angle(["平分光束", "Split the Beam"], point(-139, 23), 220, -36, 15, plum)],
      ["茶点", angle(["月饼对半", "Mooncake for Two"], point(123, 11), 177, 155, 224, spice)],
      ["科技", angle(["雷达校准", "Tune the Radar"], point(-21, -107), 192, 38, 129, teal)],
    ],
    [
      ["茶点", equalArea(["切巧克力", "Chocolate for Two"], ["巧克力", "chocolate"], -181, -29, 186, 77, 87, 184, spice)],
      ["茶点", equalArea(["两份蛋糕", "Two Slices, Please"], ["蛋糕", "cake"], -197, 58, 180, 74, 172, 78, rose)],
      ["花园", equalArea(["平分花圃", "Divide the Flower Bed"], ["花圃", "flower bed"], -175, 22, 205, 80, 143, 105, moss)],
    ],
    [
      ["运动", bankShot(["台球进袋", "Corner Pocket"], point(-146, -51), point(147, 30), 101, moss)],
      ["运动", bankShot(["冰球回弹", "Off the Boards"], point(154, 63), point(-134, -32), -99, blue)],
      ["街机", bankShot(["弹珠过门", "Marble Bank Shot"], point(185, -45), point(-82, 18), 103, spice)],
    ],
    [
      ["户外", centroid(["风筝重心", "Kite Balance"], [point(-104, -107), point(151, -19), point(-52, 119)], rose)],
      ["街区", centroid(["三角吊旗", "Pennant Point"], [point(-175, -65), point(189, -92), point(58, 116)], teal)],
      ["户外", centroid(["雪山路标", "Alpine Signpost"], [point(103, -118), point(204, 65), point(-161, 113)], blue)],
    ],
    [
      ["科技", circleCenter(["行星轨道", "Lost Planet"], point(-42, 4), 101, 5, 208, plum)],
      ["水域", circleCenter(["池塘涟漪", "Pond Ripples"], point(94, -21), 106, 58, 166, blue)],
      ["音乐", circleCenter(["旧唱片", "Off the Record"], point(-121, 32), 95, 194, 160, spice)],
    ],
    [
      ["音乐", spacing(["节拍续上", "Keep the Beat"], ["音符", "note"], point(-181, 44), point(-70, 20), plum, note)],
      ["水域", spacing(["海上浮标", "Buoys in a Row"], ["浮标", "buoy"], point(187, -63), point(78, -22), blue, buoy)],
      ["花园", spacing(["蘑菇小径", "Mushroom Trail"], ["蘑菇", "mushroom"], point(-147, -91), point(-65, -35), moss, mushroom)],
    ],
    [
      ["花园", trajectory(["青蛙一跳", "Leapfrog"], ["青蛙", "frog"], point(-185, 66), point(83, -102), 45, moss)],
      ["街区", trajectory(["广场喷泉", "Fountain Flight"], ["水滴", "droplet"], point(176, 85), point(-89, -115), 50, teal)],
      ["街机", trajectory(["像素跳跃", "Pixel Leap"], ["角色", "character"], point(-190, 47), point(89, -90), 37, plum)],
    ],
    [
      ["日常", copyRadius(["量量柠檬", "Measure the Lemon"], point(-135, -21), 77, point(-10, 70), 1, moss)],
      ["日常", copyRadius(["纽扣量尺", "Button Gauge"], point(116, -40), 87, point(60, 80), -1, rose)],
      ["科技", copyRadius(["望远镜盖", "Telescope Cap"], point(-113, -22), 94, point(10, 72), 1, blue)],
    ],
    [
      ["科技", translate(["卫星变轨", "Change Orbit"], ["卫星", "satellite"], point(-206, -28), point(-74, -91), point(36, 80), plum)],
      ["街区", translate(["快递分拣", "Parcel Shuffle"], ["包裹", "parcel"], point(164, -74), point(11, -24), point(103, 39), teal)],
      ["音乐", translate(["街舞走位", "Dance Floor Footwork"], ["舞者", "dancer"], point(-139, -106), point(-51, -22), point(39, -17), rose)],
    ],
    [
      ["水域", nearestPoint(["小艇靠岸", "Bring the Boat In"], ["小艇", "boat"], point(-53, -82), [point(-221, 75), point(215, 33)], blue)],
      ["户外", nearestPoint(["滑索挂点", "Zipline Hookup"], ["背包", "backpack"], point(119, 71), [point(-214, -88), point(217, 11)], spice)],
      ["花园", nearestPoint(["蜜蜂回巢", "Beeline Home"], ["蜜蜂", "bee"], point(141, -61), [point(-190, -81), point(111, 103)], moss)],
    ],
    [
      ["茶点", fractionMark(["咖啡刻度", "Coffee Fill Line"], ["杯身的", "up the cup"], point(18, 106), point(18, -113), .65, spice)],
      ["运动", fractionMark(["马拉松段", "Marathon Marker"], ["赛道的", "along the course"], point(-207, -54), point(210, 69), .35, rose)],
      ["日常", fractionMark(["胶卷进度", "Roll of Film"], ["胶卷的", "along the film"], point(206, 8), point(-216, 8), .72, teal)],
    ],
  ].map(group => group.map(([theme, task]) => ({ ...task, theme, kind: "weekly" })));

  const daysPerWeek = 7;
  const tasksPerWeek = daysPerWeek * 3;
  const dayMs = 86_400_000;
  const earlyStart = Date.UTC(2026, 11, 17);
  const rotationStart = Date.UTC(2026, 11, 21);
  let cachedCycle = -1;
  let cachedDays;

  function randomFor(seed) {
    let state = Math.imul(seed + 1, 0x9e3779b1);
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
  }

  function shuffle(items, random) {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index--) {
      const swap = Math.floor(random() * (index + 1));
      [copy[index], copy[swap]] = [copy[swap], copy[index]];
    }
    return copy;
  }

  function packWeek(groups, random) {
    const days = Array.from({ length: daysPerWeek }, () => []);
    const repeats = shuffle(groups.filter(group => group.length === 2), random);
    const singles = shuffle(groups.filter(group => group.length === 1), random);
    const accepts = (day, task) => [days[day - 1], days[day], days[day + 1]]
      .every(neighbor => !neighbor?.some(other => other.theme === task.theme));

    function place(remaining, day, repeated) {
      if (day === daysPerWeek) return repeated ? place(singles, 0, false) : true;
      // Repeated mechanics stay three or four calendar days away from their first puzzle.
      const bonusDay = (day + 3) % daysPerWeek;
      for (const group of remaining) {
        const orientations = repeated ? [group, [group[1], group[0]]] : [group];
        for (const [main, bonus] of orientations) {
          if (!accepts(day, main) || (bonus && !accepts(bonusDay, bonus))) continue;
          days[day].push(main);
          if (bonus) days[bonusDay].push(bonus);
          if (place(remaining.filter(other => other !== group), day + 1, repeated)) return true;
          days[day].pop();
          if (bonus) days[bonusDay].pop();
        }
      }
      return false;
    }

    return place(repeats, 0, true) ? days.map(day => shuffle(day, random)) : null;
  }

  function buildCycle(cycle) {
    const random = randomFor(cycle);
    const groups = shuffle(puzzleGroups, random).map(group => shuffle(group, random));
    const weeks = [[], []];

    function fits(week, added) {
      const all = weeks[week].flat().concat(added);
      if (all.length > tasksPerWeek) return false;
      const counts = new Map();
      for (const task of all) {
        const count = (counts.get(task.theme) ?? 0) + 1;
        if (count > 2) return false;
        counts.set(task.theme, count);
      }
      return true;
    }

    function divide(index) {
      if (index === groups.length) {
        const first = packWeek(weeks[0], random);
        const second = first && packWeek(weeks[1], random);
        return second ? first.concat(second) : null;
      }
      const group = groups[index];
      // Each mechanic appears on both weeks, with its single-scene week decided by the theme limits.
      const splits = group.flatMap(task => {
        const single = [task];
        const pair = group.filter(other => other !== task);
        return [[single, pair], [pair, single]];
      });
      for (const [first, second] of shuffle(splits, random)) {
        if (!fits(0, first) || !fits(1, second)) continue;
        weeks[0].push(first);
        weeks[1].push(second);
        const days = divide(index + 1);
        if (days) return days;
        weeks[0].pop();
        weeks[1].pop();
      }
      return null;
    }

    return divide(0);
  }

  function addSpotlightScenes(days, cycle) {
    if (!days) return null;
    const random = randomFor(cycle + 2437);
    const groups = shuffle(spotlightScenes.groups, random).map(group => shuffle(group, random));
    const extras = shuffle(groups, random);
    const spotlightDays = [Array.from({ length: daysPerWeek }, () => []), Array.from({ length: daysPerWeek }, () => [])];

    spotlightDays.forEach((week, index) => {
      shuffle(groups, random).forEach((group, day) => {
        week[day].push(group[index]);
        const extraWeek = extras.indexOf(group) < 3 + cycle % 2 ? 0 : 1;
        if (index === extraWeek) week[(day + 3) % daysPerWeek].push(group[2]);
      });
    });

    return days.map((day, index) => {
      const featured = spotlightDays[Math.floor(index / daysPerWeek)][index % daysPerWeek];
      return shuffle([...day.slice(0, 3 - featured.length), ...featured], random);
    });
  }

  function generateTasks(key) {
    // The game passes a Beijing calendar date. UTC here only converts calendar days to an index.
    const date = Date.parse(key + "T00:00:00Z");
    if (!Number.isFinite(date) || date < earlyStart) return;
    const day = (date - rotationStart) / dayMs;

    const cycleLength = daysPerWeek * 2;
    const cycle = Math.max(0, Math.floor(day / cycleLength));
    if (cycle !== cachedCycle) {
      cachedDays = addSpotlightScenes(buildCycle(cycle), cycle);
      cachedCycle = cycle;
    }
    // The early start draws from the back of the first cycle to keep the Monday boundary.
    const dayInCycle = day < 0 ? cycleLength + day : day % cycleLength;
    return cachedDays?.[dayInCycle].map(task => spotlightScenes.sceneForDay(task, day, cycle));
  }

  return { generateTasks };
})();
