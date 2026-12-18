import { buildPuzzle } from './rules.mjs';

export const practicePuzzle = buildPuzzle(2, ['雨伞', 'Umbrella', '雨傘'], ['遮阳伞', 'Sunshade'],
  ['下雨时撑开它，能让头和衣服保持干燥。', 'Open it above your head to stay dry.'], [
    [
      ['遇到天气不太好的日子，我出门会带它。', 'I bring it when the weather might get uncomfortable.'],
      ['打开以后，头顶就多了一层东西。', 'Open it and you have a little cover overhead.'],
      ['用完可以合起来，收起来比展开时省地方。', 'It takes up less room once you fold it up.'],
      ['在户外，一般会把它撑在头顶。', 'When you are outside, you usually open it above your head.'],
    ], [
      ['两个人挤在一个下面，有时得靠得很近。', 'Two people have to stand close to share one.'],
      ['风太大时，骨架可能被吹翻。', 'A strong gust can turn the frame inside out.'],
      ['进门时我会把它甩两下再收。', 'I shake it a couple of times before taking it indoors.'],
      ['晴天出门时我更愿意带上它。', 'I am more likely to take mine out on a sunny day.'],
    ], [
      ['走到屋檐下，我会把它收起来。', 'I fold it when I get under an awning.'],
      ['便利店常在门口放一个装它的桶。', 'Shops sometimes leave a bucket by the door just for these.'],
      ['没带它的时候，头发和肩膀很快就会湿。', 'Without one, my hair and shoulders get wet quickly.'],
      ['有些款式内侧涂黑，是为了少晒一点。', 'Some have a black lining to block more sunlight.'],
    ],
  ]);
