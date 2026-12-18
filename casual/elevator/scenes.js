'use strict';

const elevatorScenes = (() => {
  let context;
  function block(x, y, width, height, color) {
    context.fillStyle = color;
    context.fillRect(Math.round(x), Math.round(y), width, height);
  }

  function cloud(x, y, color = '#f9efd6') {
    block(x + 6, y, 18, 5, color);
    block(x, y + 5, 35, 7, color);
    block(x + 5, y + 12, 24, 3, color);
  }

  function plant(x, y, size = 1) {
    block(x + 7 * size, y - 25 * size, 2 * size, 28 * size, '#547a56');
    for (let i = 0; i < 3; i += 1) {
      block(x - 3 * size, y - (27 - i * 8) * size, 10 * size, 5 * size, i % 2 ? '#719262' : '#496b4f');
      block(x + 9 * size, y - (32 - i * 9) * size, 10 * size, 6 * size, '#7b9b66');
    }
    block(x - 2 * size, y, 21 * size, 5 * size, '#dda47b');
    block(x, y + 5 * size, 17 * size, 14 * size, '#bd7f60');
    block(x + 3 * size, y + 6 * size, 3 * size, 10 * size, '#d4936c');
  }

  function floor(color, line) {
    block(0, 144, 144, 48, color);
    for (let y = 152; y < 192; y += 14) block(0, y, 144, 1, line);
    for (let x = 8; x < 144; x += 32) block(x, 144, 1, 48, line);
  }

  function stars(time, color = '#e9e5be') {
    for (let i = 0; i < 20; i += 1) {
      const x = (i * 43 + 11) % 144;
      const y = (i * 29 + 7) % 112;
      if ((i + Math.floor(time / 1600)) % 5 !== 0) block(x, y, 1 + i % 2, 2, color);
    }
  }

  const floors = [
    {
      floor: 7, label: '08', name: ['深夜洗衣房', 'Midnight laundry'],
      description: ['转啊转，把烦恼也洗掉。', 'Round and round. Let your worries wash away.'],
      draw(time) {
        block(0, 0, 144, 192, '#a3bbb2');
        for (let y = 0; y < 144; y += 12) block(0, y, 144, 1, '#8eaaa0');
        for (let x = 0; x < 144; x += 18) block(x, 0, 1, 144, '#8eaaa0');
        block(15, 17, 114, 29, '#718e83');
        block(19, 20, 106, 22, '#e0ead3');
        block(32, 29, 80, 4, '#88a090');
        floor('#899d90', '#778f82');
        for (let i = 0; i < 3; i += 1) {
          const x = 7 + i * 44;
          block(x + 2, 87, 39, 58, '#607f77');
          block(x, 83, 39, 58, '#e7e5cd');
          block(x + 3, 86, 33, 9, '#c7cfb6');
          block(x + 6, 89, 11, 3, '#638f80');
          block(x + 28, 89, 4, 3, '#d4a674');
          block(x + 5, 101, 29, 29, '#8da69a');
          block(x + 9, 104, 21, 22, '#405e5c');
          const bob = Math.sin(time / 350 + i * 2) * 4;
          block(x + 11, 115 + bob, 10, 6, '#d59b87');
          block(x + 19, 109 - bob, 9, 8, '#b7ccba');
          block(x + 10, 106, 3, 11, '#9eb6aa');
        }
        block(10, 148, 29, 18, '#b98b66');
        block(8, 145, 33, 5, '#d5b080');
        for (let i = 0; i < 4; i += 1) block(14 + i * 6, 153, 2, 9, '#8c7157');
        block(13, 140, 15, 5, '#e9c796');
        block(22, 136, 15, 9, '#c3877b');
      },
    },
    {
      floor: 0, label: '01', name: ['绿植大厅', 'The green lobby'],
      description: ['这里的植物，从来不用打卡。', 'The plants never have to clock in.'],
      draw(time) {
        block(0, 0, 144, 192, '#e9dfbf');
        block(0, 10, 144, 4, '#d2c9a7');
        block(28, 25, 88, 98, '#a2ad8a');
        block(32, 29, 80, 90, '#c9dcc0');
        block(37, 34, 70, 80, '#afcda9');
        cloud(44 + Math.sin(time / 6000) * 3, 44, '#e3ead0');
        block(37, 84, 70, 30, '#8caa80');
        block(47, 74, 15, 40, '#7b9c72');
        block(86, 65, 12, 49, '#88a477');
        block(69, 29, 5, 90, '#ede4c4');
        block(32, 72, 80, 4, '#ede4c4');
        block(25, 120, 94, 6, '#a7ad88');
        floor('#d2ccb1', '#b9b99b');
        block(41, 143, 62, 16, '#ae8060');
        block(39, 137, 66, 9, '#c99e74');
        block(43, 156, 5, 11, '#826b50');
        block(95, 156, 5, 11, '#826b50');
        plant(5, 134, 1.3);
        plant(118, 142, .9);
        block(51, 174, 42, 8, '#a0a588');
      },
    },
    {
      floor: 1, label: '02', name: ['蓝色水族馆', 'The blue aquarium'],
      description: ['鱼在发呆，你也可以。', 'The fish are daydreaming. You can, too.'],
      draw(time) {
        block(0, 0, 144, 192, '#345d64');
        block(6, 17, 132, 133, '#244c56');
        block(10, 21, 124, 125, '#6aa7a1');
        block(10, 71, 124, 75, '#52928f');
        block(10, 107, 124, 39, '#3f7f80');
        for (let i = 0; i < 5; i += 1) block(18 + i * 25, 21, 7, 96 - i * 9, '#b1d6b01c');
        block(10, 135, 124, 11, '#b5c3a0');
        for (let i = 0; i < 6; i += 1) {
          const x = 16 + i * 21;
          const height = 15 + i % 3 * 9;
          block(x, 135 - height, 3, height, '#5e976e');
          block(x + 3, 136 - height, 5, 6, '#7eb081');
        }
        for (let i = 0; i < 5; i += 1) {
          const x = 13 + (time / (110 + i * 23) + i * 28) % 102;
          const y = 45 + i * 16 + Math.sin(time / 1000 + i) * 4;
          block(x, y, 12, 6, i % 2 ? '#eec789' : '#e5a181');
          block(x - 4, y - 2, 4, 10, '#c98570');
          block(x + 9, y + 1, 2, 2, '#365960');
        }
        for (let i = 0; i < 5; i += 1) block(114 + i % 2 * 5, 130 - (time / 60 + i * 21) % 95, 2, 3, '#b0d5c4');
        block(0, 150, 144, 42, '#526f6b');
        block(0, 154, 144, 3, '#729087');
        block(42, 167, 60, 6, '#c1bf9a');
        block(47, 173, 5, 12, '#324e4c');
        block(92, 173, 5, 12, '#324e4c');
      },
    },
    {
      floor: 2, label: '03', name: ['雨天咖啡馆', 'Rainy day café'],
      description: ['雨还没停，再坐一会儿吧。', 'It’s still raining. Stay a little longer.'],
      draw(time) {
        block(0, 0, 144, 192, '#bf9c7d');
        block(10, 17, 124, 105, '#6b665b');
        block(14, 21, 116, 97, '#72918c');
        for (let i = 0; i < 8; i += 1) {
          const x = i * 17 + 15;
          block(x, 65 - i % 3 * 13, 13, 53 + i % 3 * 13, '#607d79');
          block(x + 3, 74, 3, 5, '#b3b58a');
        }
        for (let i = 0; i < 25; i += 1) {
          const x = 16 + (i * 23) % 109;
          const y = 24 + (time / 35 + i * 13) % 87;
          block(x, y, 1, 6, '#bdd0b3');
        }
        block(69, 20, 5, 100, '#6b665b');
        block(12, 66, 120, 4, '#6b665b');
        block(7, 120, 130, 6, '#e0ba8e');
        floor('#9c826a', '#8c715c');
        block(28, 146, 6, 21, '#785f4c');
        block(111, 146, 6, 21, '#785f4c');
        block(22, 137, 102, 10, '#755a48');
        block(19, 132, 108, 6, '#dfb181');
        block(53, 166, 38, 6, '#a2684d');
        block(57, 172, 5, 16, '#685745');
        block(82, 172, 5, 16, '#685745');
        block(61, 119, 17, 12, '#f0d7ab');
        block(77, 121, 5, 7, '#f0d7ab');
        block(63, 117, 13, 3, '#765849');
        const drift = Math.sin(time / 650) * 2;
        block(65 + drift, 103, 2, 8, '#eddbb59c');
        block(71 - drift, 96, 2, 11, '#eddbb570');
        plant(106, 119, .65);
        block(36, 0, 2, 21, '#6b665b');
        block(28, 20, 18, 7, '#e7bd72');
        block(25, 27, 24, 4, '#f3dba1');
      },
    },
    {
      floor: 3, label: '04', name: ['猫咪图书室', 'The cat’s library'],
      description: ['请轻一点，馆长睡着了。', 'Quiet, please. The librarian is asleep.'],
      draw(time) {
        block(0, 0, 144, 192, '#d2b88e');
        floor('#b8966e', '#a88561');
        for (let shelf = 0; shelf < 3; shelf += 1) {
          const y = 27 + shelf * 35;
          block(12, y - 2, 120, 32, '#8d7154');
          for (let i = 0; i < 15; i += 1) {
            const height = 15 + (i * 7 + shelf * 3) % 12;
            const color = ['#9aaa82', '#bf7e60', '#e1c28e', '#839c8c', '#ba9b7a'][(i + shelf) % 5];
            block(16 + i * 7.5, y + 27 - height, 5, height, color);
            block(17 + i * 7.5, y + 29 - height, 3, 1, '#e7d4a7');
          }
          block(10, y + 28, 124, 5, '#ae875d');
        }
        block(10, 22, 4, 119, '#ae875d');
        block(130, 22, 4, 119, '#ae875d');
        block(35, 150, 75, 29, '#8c9a76');
        block(40, 145, 65, 37, '#8c9a76');
        block(43, 151, 59, 24, '#aab38c');
        const breath = Math.floor(time / 1200) % 2;
        block(55, 146 - breath, 34, 16 + breath, '#d59665');
        block(49, 141, 18, 19, '#dfaa75');
        block(49, 137, 5, 8, '#dfaa75');
        block(62, 137, 5, 8, '#dfaa75');
        block(52, 150, 4, 1, '#825e49');
        block(60, 150, 4, 1, '#825e49');
        block(80, 155, 16, 5, '#b77f54');
        block(89, 150, 7, 6, '#b77f54');
        if (Math.floor(time / 1400) % 3 !== 0) {
          block(94, 130, 6, 2, '#f3e7c7');
          block(97, 132, 2, 2, '#f3e7c7');
          block(94, 134, 6, 2, '#f3e7c7');
        }
      },
    },
    {
      floor: 4, label: '05', name: ['云上花园', 'Garden in the clouds'],
      description: ['今天的风，刚刚好。', 'Just the right amount of breeze.'],
      draw(time) {
        block(0, 0, 144, 192, '#a5c9bb');
        cloud(-6 + Math.sin(time / 8000) * 8, 25);
        cloud(85 + Math.sin(time / 9000) * 6, 50, '#d8e4c9');
        cloud(41, 93, '#e8ead1');
        block(0, 127, 144, 65, '#98ad79');
        block(0, 127, 144, 5, '#c2cea0');
        block(0, 152, 144, 40, '#819b6c');
        for (let i = 0; i < 8; i += 1) {
          block(i * 21, 120, 3, 29, '#e0dec0');
        }
        block(0, 120, 144, 3, '#f2e7c8');
        plant(17, 139, 1.6);
        plant(103, 145, 1.4);
        block(55, 158, 36, 4, '#d0bf94');
        block(59, 162, 28, 8, '#c3ad84');
        block(63, 170, 20, 22, '#bfaa83');
        for (let i = 0; i < 10; i += 1) {
          const x = (i * 31 + 9) % 144;
          const y = 146 + i % 3 * 17;
          block(x + 2, y + 3, 1, 7, '#5e825b');
          block(x, y, 5, 5, i % 2 ? '#ecc88e' : '#d79589');
          block(x + 2, y + 2, 1, 1, '#f5e1ad');
        }
        const x = 60 + Math.sin(time / 1800) * 17;
        const y = 85 + Math.cos(time / 1200) * 8;
        block(x, y, 2, 5, '#667e62');
        block(x - 3, y - 1, 3, Math.floor(time / 180) % 2 ? 5 : 2, '#ecc88e');
        block(x + 2, y - 1, 3, 5, '#ecc88e');
      },
    },
    {
      floor: 5, label: '06', name: ['月球露营地', 'A campsite on the moon'],
      description: ['信号很差，刚好可以下班。', 'No signal. A good time to log off.'],
      draw(time) {
        block(0, 0, 144, 192, '#303e54');
        stars(time);
        block(93, 26, 22, 25, '#7bada7');
        block(88, 31, 32, 15, '#7bada7');
        block(95, 27, 8, 9, '#c7d5bc');
        block(103, 34, 12, 5, '#c7d5bc');
        block(91, 41, 12, 4, '#c7d5bc');
        block(0, 134, 144, 58, '#a1aaa0');
        block(0, 130, 48, 10, '#a1aaa0');
        block(97, 126, 47, 14, '#a1aaa0');
        block(11, 154, 29, 6, '#84948f');
        block(17, 160, 17, 3, '#b7bca9');
        block(102, 172, 26, 5, '#84948f');
        block(110, 177, 14, 3, '#b7bca9');
        for (let i = 0; i < 7; i += 1) block(45 + i * 4, 119 - i * 7, 59 - i * 8, 7, '#d9ac72');
        block(45, 126, 59, 23, '#d9ac72');
        for (let i = 0; i < 5; i += 1) block(64 + i * 3, 143 - i * 6, 31 - i * 6, 6, '#856f5b');
        block(71, 130, 15, 19, '#3e4b54');
        block(119, 108, 2, 41, '#c0c7b1');
        block(121, 109, 16, 10, '#d79175');
        block(23, 120, 13, 10, '#e2dcc0');
        block(21, 111, 17, 12, '#e2dcc0');
        block(25, 114, 11, 6, '#6b9390');
        block(24, 129, 4, 13, '#d0cfb7');
        block(32, 129, 4, 13, '#d0cfb7');
        block(14, 120, 8, 4, '#e2dcc0');
        const wave = Math.floor(time / 800) % 2;
        block(12, 115 - wave * 3, 4, 7 + wave * 3, '#e2dcc0');
      },
    },
    {
      floor: 6, label: '07', name: ['落日天台', 'The sunset rooftop'],
      description: ['没什么要紧的，看完日落再走。', 'Nothing urgent. Stay until the sun goes down.'],
      draw(time) {
        block(0, 0, 144, 192, '#d4a893');
        block(0, 56, 144, 64, '#e5b28d');
        block(0, 99, 144, 37, '#ebc19a');
        block(52, 64, 39, 28, '#f9ddb0');
        block(57, 59, 29, 38, '#f9ddb0');
        cloud(-12 + Math.sin(time / 10000) * 3, 44, '#edd1b0');
        cloud(105, 72, '#e9bfa0');
        for (let i = 0; i < 9; i += 1) {
          const x = i * 18 - 6;
          const y = 122 - (i * 13) % 34;
          block(x, y, 15, 45, '#a09187');
          block(x + 4, y + 8, 3, 3, '#e5c39c');
        }
        block(0, 150, 144, 42, '#b2a08a');
        block(0, 139, 144, 4, '#687e73');
        for (let x = 2; x < 144; x += 17) block(x, 139, 3, 24, '#687e73');
        block(0, 161, 144, 4, '#687e73');
        block(39, 166, 69, 5, '#8f715a');
        block(43, 153, 61, 4, '#b38664');
        block(43, 160, 61, 4, '#b38664');
        block(45, 171, 4, 15, '#6e6957');
        block(99, 171, 4, 15, '#6e6957');
        plant(7, 157, .9);
        const birdX = (time / 220) % 180 - 18;
        block(birdX, 37, 4, 1, '#9b887d');
        block(birdX + 4, 38, 2, 1, '#9b887d');
        block(birdX + 6, 37, 4, 1, '#9b887d');
      },
    },
    {
      floor: 8, label: '09', name: ['街角面包店', 'The corner bakery'],
      description: ['刚出炉，连空气都是松软的。', 'Fresh from the oven. Even the air feels soft.'],
      draw(time) {
        block(0, 0, 144, 192, '#e7caa0');
        block(13, 23, 118, 83, '#a97956');
        block(18, 28, 108, 72, '#725b48');
        for (let row = 0; row < 2; row += 1) {
          for (let i = 0; i < 4; i += 1) {
            const x = 25 + i * 25;
            const y = 46 + row * 35;
            block(x, y, 18, 10, '#d9a46b');
            block(x + 3, y - 4, 12, 6, '#edc18a');
            block(x + 5, y - 1, 2, 5, '#bc8756');
            block(x + 11, y - 1, 2, 5, '#bc8756');
          }
          block(18, 59 + row * 35, 108, 4, '#bd8d60');
        }
        floor('#bd9c78', '#a98b68');
        block(9, 126, 126, 37, '#bd8d64');
        block(6, 122, 132, 7, '#f0d7ad');
        block(88, 104, 25, 18, '#66847a');
        block(91, 107, 19, 10, '#b6c8a6');
        block(31, 111, 24, 11, '#dca269');
        block(36, 107, 14, 7, '#efc48a');
        block(38 + Math.sin(time / 800) * 2, 93, 2, 9, '#faebcb');
      },
    },
    {
      floor: 9, label: '10', name: ['森林小径', 'A path through the forest'],
      description: ['往前走一点，就能听见鸟鸣。', 'A few steps closer to the birdsong.'],
      draw(time) {
        block(0, 0, 144, 192, '#a3b697');
        block(0, 104, 144, 88, '#7e996f');
        for (let i = 0; i < 7; i += 1) {
          const x = i * 24 - 7;
          block(x + 9, 19, 8, 130, '#7a7f5b');
          block(x, 12 + i % 2 * 15, 29, 71, '#5e7e5d');
          block(x - 4, 32 + i % 2 * 15, 37, 29, '#6b8c64');
        }
        for (let i = 0; i < 12; i += 1) block(63 - i * 3, 126 + i * 6, 18 + i * 6, 6, '#c8ba8e');
        block(86, 153, 14, 5, '#d2a17e');
        block(91, 147, 4, 6, '#92785b');
        for (let i = 0; i < 8; i += 1) {
          const y = 84 + (time / 120 + i * 13) % 79;
          block((i * 37 + 18) % 137, y, 2, 2, '#e4dfaa');
        }
      },
    },
    {
      floor: 10, label: '11', name: ['海边车站', 'The seaside station'],
      description: ['下一班车，也可以不赶。', 'There’s always another train.'],
      draw(time) {
        block(0, 0, 144, 192, '#b9d1c0');
        cloud(21, 26);
        block(0, 75, 144, 66, '#75a6a0');
        for (let i = 0; i < 8; i += 1) block((time / 160 + i * 23) % 160 - 16, 86 + i * 6, 17, 2, '#c1d7bb');
        floor('#c4c1a1', '#aaa98d');
        block(0, 140, 144, 5, '#e8d599');
        block(13, 39, 5, 103, '#788976');
        block(125, 39, 5, 103, '#788976');
        block(4, 35, 135, 7, '#6b8373');
        block(18, 27, 109, 8, '#8b9d83');
        block(56, 46, 35, 14, '#e8e2bd');
        block(63, 51, 21, 3, '#869c83');
        block(37, 152, 70, 7, '#b28e65');
        block(42, 141, 60, 4, '#c2a072');
        block(44, 159, 4, 17, '#7d8067');
        block(96, 159, 4, 17, '#7d8067');
      },
    },
    {
      floor: 11, label: '12', name: ['复古游戏厅', 'The retro arcade'],
      description: ['投一枚想象中的硬币。', 'Insert one imaginary coin.'],
      draw(time) {
        block(0, 0, 144, 192, '#54516b');
        block(24, 19, 96, 19, '#a986a1');
        block(31, 25, 82, 5, '#eac69c');
        floor('#747080', '#605d70');
        for (let i = 0; i < 3; i += 1) {
          const x = 8 + i * 45;
          block(x, 66, 37, 84, ['#b47e82', '#739f97', '#b29a6f'][i]);
          block(x + 3, 53, 31, 16, '#ccb6a1');
          block(x + 5, 73, 27, 33, '#354557');
          block(x + 9 + Math.floor(time / 400 + i) % 3 * 4, 87, 5, 5, '#dcd593');
          block(x + 20, 81, 5, 5, '#92b69c');
          block(x + 2, 111, 33, 9, '#d3b8a3');
          block(x + 9, 107, 3, 8, '#454b58');
          block(x + 23, 113, 4, 3, '#b66c79');
          block(x + 13, 129, 12, 4, '#5d5c69');
        }
      },
    },
    {
      floor: 12, label: '13', name: ['雪山木屋', 'A cabin in the snow'],
      description: ['外面下雪，里面刚好温暖。', 'Snow outside. Warmth inside.'],
      draw(time) {
        block(0, 0, 144, 192, '#ac876b');
        for (let y = 8; y < 144; y += 18) block(0, y, 144, 2, '#98765c');
        block(11, 23, 66, 72, '#e5c59e');
        block(16, 28, 56, 62, '#a5bfc0');
        block(16, 71, 56, 19, '#e3e6d3');
        block(41, 28, 4, 62, '#e5c59e');
        for (let i = 0; i < 13; i += 1) block(18 + i * 17 % 51, 30 + (time / 110 + i * 11) % 54, 2, 2, '#f5eedb');
        floor('#aa8869', '#93755a');
        block(87, 72, 48, 77, '#8e8b7e');
        block(83, 69, 56, 6, '#b1a38a');
        block(96, 107, 30, 36, '#554d45');
        block(100, 128, 23, 11, '#dd965c');
        const flame = Math.floor(time / 200) % 3;
        block(104, 116 - flame * 2, 7, 20, '#edbb70');
        block(114, 121 + flame, 5, 15, '#f4d496');
        block(21, 153, 45, 24, '#b47865');
        block(25, 149, 37, 27, '#bd8872');
      },
    },
    {
      floor: 13, label: '14', name: ['漂浮水母馆', 'The jellyfish room'],
      description: ['慢一点，也能漂到想去的地方。', 'You can get there at a gentler pace.'],
      draw(time) {
        block(0, 0, 144, 192, '#354c64');
        block(7, 13, 130, 152, '#263f59');
        for (let i = 0; i < 5; i += 1) {
          const x = 14 + i * 25;
          const y = 31 + i % 3 * 34 + Math.sin(time / 1300 + i) * 6;
          const color = ['#b7bad4', '#b8d4cb', '#d6b4c4'][i % 3];
          block(x + 3, y, 13, 5, color);
          block(x, y + 5, 19, 10, color);
          block(x + 2, y + 15, 15, 3, '#819aa9');
          for (let leg = 0; leg < 3; leg += 1) {
            block(x + 3 + leg * 6, y + 18, 1, 12 + leg * 4, color);
            block(x + 2 + leg * 6 + Math.sin(time / 600 + leg), y + 29 + leg * 4, 2, 6, color);
          }
        }
        block(0, 168, 144, 24, '#526174');
        block(12, 173, 120, 3, '#738797');
      },
    },
    {
      floor: 14, label: '15', name: ['小小画室', 'The little art studio'],
      description: ['今天想涂成什么颜色？', 'What color does today feel like?'],
      draw(time) {
        block(0, 0, 144, 192, '#e5dcc0');
        block(10, 20, 45, 77, '#a9ba9c');
        block(14, 24, 37, 69, '#c8d5b2');
        block(31, 24, 3, 69, '#eee4c6');
        floor('#c4ae87', '#b39b76');
        block(88, 32, 5, 137, '#a07b57');
        block(62, 58, 56, 70, '#b48d63');
        block(67, 63, 46, 59, '#f4e8c9');
        block(70, 67, 40, 50, '#adc3b0');
        block(86, 77, 15, 15, '#e9c991');
        block(70, 102, 40, 15, '#799b7d');
        block(59, 128, 62, 5, '#9c7b59');
        block(65, 133, 4, 38, '#9c7b59');
        block(111, 133, 4, 38, '#9c7b59');
        block(14, 143, 35, 6, '#b08360');
        block(19, 149, 4, 25, '#927356');
        block(40, 149, 4, 25, '#927356');
        for (let i = 0; i < 3; i += 1) block(18 + i * 10, 136, 7, 7, ['#b77f78', '#8ca48c', '#d4b57f'][i]);
        block(25, 116 + Math.sin(time / 2200), 2, 20, '#aa7e59');
      },
    },
    {
      floor: 15, label: '16', name: ['星空天文台', 'The observatory'],
      description: ['宇宙很大，待办事项可以很小。', 'A big universe. A small to-do list.'],
      draw(time) {
        block(0, 0, 144, 192, '#344454');
        stars(time, '#e6d8b4');
        block(113, 25, 10, 16, '#e7d4a6');
        block(118, 23, 8, 14, '#344454');
        block(0, 0, 9, 144, '#768783');
        block(135, 0, 9, 144, '#768783');
        floor('#73827d', '#62746e');
        block(67, 115, 6, 47, '#b1b49c');
        for (let i = 0; i < 7; i += 1) {
          block(67 - i * 3, 156 + i * 4, 4, 5, '#a4ac96');
          block(72 + i * 3, 156 + i * 4, 4, 5, '#a4ac96');
          block(46 + i * 7, 100 - i * 4, 11, 19, '#c9c4a6');
        }
        block(90, 74, 12, 24, '#78988e');
        block(45, 112, 12, 7, '#718e84');
        block(19, 165, 17, 5, '#b29878');
        block(23, 170, 3, 15, '#929580');
        block(31, 170, 3, 15, '#929580');
      },
    },
    {
      floor: 16, label: '17', name: ['竹林温泉', 'The bamboo hot spring'],
      description: ['冒一会儿热气，放空一会儿。', 'A little steam. A little peace.'],
      draw(time) {
        block(0, 0, 144, 192, '#a9b89a');
        for (let i = 0; i < 9; i += 1) {
          const x = i * 18 - 3;
          block(x, 0, 5, 132, '#718d65');
          for (let y = 12; y < 132; y += 25) {
            block(x, y, 5, 2, '#b5c19b');
            block(x + 5, y + 5, 9, 3, '#829c70');
          }
        }
        floor('#9ca68c', '#8c977f');
        block(8, 135, 128, 43, '#7f8b7a');
        block(18, 128, 108, 55, '#7f8b7a');
        block(17, 140, 110, 30, '#9ebdb0');
        block(25, 135, 94, 40, '#9ebdb0');
        for (let i = 0; i < 4; i += 1) {
          block(32 + i * 22 + Math.sin(time / 1600 + i) * 3, 108 - (time / 250 + i * 8) % 23, 4, 29, '#d9e0c488');
          block(28 + i * 24, 150 + i % 2 * 9, 13, 1, '#c4d4b6');
        }
        block(110, 122, 20, 10, '#d6c49b');
      },
    },
    {
      floor: 17, label: '18', name: ['唱片小铺', 'The record shop'],
      description: ['让喜欢的那一面，再转一遍。', 'Let your favorite side play again.'],
      draw(time) {
        block(0, 0, 144, 192, '#bea68a');
        block(12, 21, 120, 66, '#8b7965');
        for (let i = 0; i < 4; i += 1) {
          const x = 18 + i * 29;
          block(x, 28, 23, 23, ['#a8b696', '#c79378', '#809b95', '#d8bd87'][i]);
          block(x + 6, 34, 11, 11, '#5c665f');
          block(x + 10, 38, 3, 3, '#d9cba4');
          for (let j = 0; j < 6; j += 1) block(x + j * 4, 62 + j % 3, 2, 20 - j % 3, '#d6bb92');
        }
        floor('#ac9475', '#998368');
        block(15, 117, 114, 42, '#8c735a');
        block(12, 111, 120, 7, '#d2b58b');
        block(46, 89, 53, 22, '#c6b793');
        block(57, 91, 25, 17, '#485954');
        const angle = time / 650;
        block(68 + Math.cos(angle) * 8, 99 + Math.sin(angle) * 5, 3, 2, '#c9bc92');
        block(68, 98, 3, 3, '#d59b78');
        block(89, 93, 3, 13, '#6c7a68');
        block(16, 85, 18, 26, '#5a6b60');
        block(20, 92, 10, 12, '#8b947b');
      },
    },
    {
      floor: 18, label: '19', name: ['萤火虫湖畔', 'The firefly lake'],
      description: ['今晚的小灯，都不用你关。', 'Tiny lights, with no switches to worry about.'],
      draw(time) {
        block(0, 0, 144, 192, '#3d5856');
        block(0, 106, 144, 86, '#4c7771');
        for (let i = 0; i < 8; i += 1) {
          const x = i * 22 - 8;
          block(x, 62, 17, 48, '#324d49');
          block(x + 4, 51, 9, 16, '#324d49');
          block(14 + i * 17, 119 + i * 9, 19, 1, '#79988a');
        }
        block(0, 167, 47, 25, '#788467');
        block(37, 160, 48, 8, '#aa9b76');
        block(41, 168, 4, 22, '#7d7d60');
        block(77, 168, 4, 22, '#7d7d60');
        for (let i = 0; i < 15; i += 1) {
          const x = 9 + i * 31 % 127 + Math.sin(time / 1800 + i) * 4;
          const y = 56 + i * 17 % 98 + Math.cos(time / 1500 + i) * 5;
          if (Math.sin(time / 900 + i) > -.3) block(x, y, 2, 2, '#e5d893');
        }
      },
    },
    {
      floor: 19, label: '20', name: ['云端休息室', 'The cloud lounge'],
      description: ['到顶啦，今天已经很棒了。', 'You made it to the top. Take a well-earned rest.'],
      draw(time) {
        block(0, 0, 144, 192, '#d1c4b6');
        block(8, 14, 128, 122, '#9fb8b2');
        block(13, 19, 118, 112, '#bfd2c3');
        cloud(2 + Math.sin(time / 6000) * 5, 41, '#f5ead2');
        cloud(87, 77, '#f5ead2');
        cloud(34, 108, '#e2e6cb');
        block(48, 18, 3, 114, '#e1d9bd');
        block(94, 18, 3, 114, '#e1d9bd');
        floor('#ccc2a7', '#b9b397');
        block(31, 137, 82, 27, '#b18c7b');
        block(25, 143, 13, 28, '#b18c7b');
        block(106, 143, 13, 28, '#b18c7b');
        block(38, 151, 68, 16, '#c7a08a');
        block(44, 141, 22, 13, '#d8c39e');
        block(83, 141, 17, 13, '#a6b69c');
        block(34, 168, 4, 9, '#8f8067');
        block(107, 168, 4, 9, '#8f8067');
        plant(9, 140, .7);
        block(57, 179, 32, 5, '#a39372');
        block(62, 184, 3, 8, '#8a8064');
        block(82, 184, 3, 8, '#8a8064');
      },
    },
  ].sort((first, second) => first.floor - second.floor);

  return {
    floors,
    draw(canvas, floorNumber, time) {
      context = canvas.getContext('2d');
      context.imageSmoothingEnabled = false;
      floors.find(scene => scene.floor === floorNumber).draw(time);
    },
  };
})();
