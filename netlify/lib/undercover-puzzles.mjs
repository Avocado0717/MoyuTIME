import { buildPuzzle } from '../../daily/undercover/rules.mjs';

// Each round contains three civilian lines followed by the undercover line.
const cases = [
  [['电影', 'Movie', '影片', '電影', 'film'], ['电视剧', 'TV series'],
    ['通常一部会在电影院一次放完。', 'A theater usually shows the whole thing in one sitting.'], [
      [
        ['我会因为某个演员去看它。', 'I sometimes watch one just for a particular actor.'],
        ['它还没出来的时候，就可能先看到预告。', 'You might see a trailer before it comes out.'],
        ['有的人喜欢看完再去翻网友的解析。', 'Some people look up fan theories after watching.'],
        ['看到精彩的地方，我经常舍不得关掉。', 'When it gets good, I have a hard time turning it off.'],
      ], [
        ['我更喜欢在灯全关掉的时候看。', 'I prefer watching with all the lights off.'],
        ['散场时，有些人还留着等最后一点内容。', 'When it ends, some people stay for one last bit.'],
        ['好看的话，我愿意专门留出一个晚上。', 'If it looks good, I will set aside an evening for it.'],
        ['看完一段，接着放的那段有时要等到明天。', 'Sometimes I have to wait until tomorrow for the next part.'],
      ], [
        ['有时候得提前选座，热门场次尤其如此。', 'Sometimes you pick your seat in advance, especially for popular showings.'],
        ['两个小时左右，就能知道主角的结局。', 'In about two hours you can find out how the main character ends up.'],
        ['我路过售票处会顺便看看排片。', 'When I pass the box office, I check the showtimes.'],
        ['如果评价好，隔一年还可能出新一季。', 'If it does well, there might be another season a year later.'],
      ],
    ]],
  [['豆浆', 'Soy milk', '豆漿', '豆奶', 'soymilk'], ['牛奶', 'Milk'],
    ['早餐摊常把它和油条一起卖。', 'Breakfast stalls often sell it with fried dough sticks.'], [
      [
        ['我小时候早上经常喝这个。', 'I often drank it in the morning as a kid.'],
        ['喝一口之前，我会先闻一下。', 'I usually smell it before taking a sip.'],
        ['有些人买了会自己加糖。', 'Some people like to add their own sugar.'],
        ['我家冰箱里常常有一盒。', 'There is often a carton of it in my fridge.'],
      ], [
        ['现做的那种，杯底偶尔会有点渣。', 'The freshly made kind sometimes leaves a little sediment.'],
        ['在早点摊买到的通常是热的。', 'It usually comes hot at breakfast stalls.'],
        ['做完之后记得把滤网洗干净。', 'Remember to rinse the strainer after making it.'],
        ['看包装的话，还能挑全脂或者低脂。', 'The carton tells you whether it is whole or low-fat.'],
      ], [
        ['家里做的话，有人前一天晚上就把原料泡上。', 'To make it at home, some people soak the main ingredient overnight.'],
        ['有种咸口做法，还会放虾皮和葱花。', 'A savory version comes with dried shrimp and scallions.'],
        ['有时候喝完，嘴里会留一点豆子的香味。', 'Sometimes the taste of beans lingers after a sip.'],
        ['我吃麦片的时候，常把它倒进去。', 'I often pour it over my cereal.'],
      ],
    ]],
  [['冰箱', 'Refrigerator', '冰櫃', '冰柜', 'fridge'], ['空调', 'Air conditioner'],
    ['把剩菜放进它里面，能多保存一段时间。', 'Put leftovers inside it to keep them fresh longer.'], [
      [
        ['夏天我特别离不开它。', 'I would miss it especially in summer.'],
        ['有些新的款式运行起来比较安静。', 'Some newer models run quietly.'],
        ['要插电，停电太久就麻烦了。', 'It needs power, and a long outage is trouble.'],
        ['温度一般都有办法调。', 'You can usually adjust its temperature.'],
      ], [
        ['上面和下面有时会用不同温度。', 'The top and bottom can run at different temperatures.'],
        ['有时候开一下，只是想看看里面还有什么。', 'Sometimes I open it just to see what is left.'],
        ['门上也能放些东西。', 'You can put a few things in the door.'],
        ['睡觉前我常给它定个时。', 'I often set its timer before going to sleep.'],
      ], [
        ['鸡蛋一般有专门的位置。', 'Eggs often have a spot of their own.'],
        ['我会把冰块先放在最冷的那层。', 'I keep ice cubes in the coldest compartment.'],
        ['开门太久，有的会一直叫。', 'Some beep when the door is open too long.'],
        ['等房间凉下来，我就调低风速。', 'Once the room cools down, I turn down the fan.'],
      ],
    ]],
  [['火车', 'Train', '火車', '列车', '列車'], ['地铁', 'Subway'],
    ['坐它跨城，有时票上会标车厢号和座位号。', 'On an intercity trip, your ticket may list a carriage and a seat.'], [
      [
        ['人多的时候，我会尽量靠门站。', 'When it is crowded, I try to stand near the door.'],
        ['进站时，周围的风会突然大一点。', 'You feel a gust of wind when it pulls in.'],
        ['坐错方向的话，下一站一般能想办法。', 'If you go the wrong way, you can usually fix it at the next stop.'],
        ['我不熟悉路线时，会一路留意报站。', 'On an unfamiliar route, I listen for stop announcements.'],
      ], [
        ['赶不上预定的那班，我一般得改签。', 'If I miss the one I booked, I usually have to change my ticket.'],
        ['出城后，窗外有时就是成片的田。', 'Outside the city, sometimes all you see are fields.'],
        ['我总是提前找自己的检票口。', 'I always find my boarding gate ahead of time.'],
        ['晚高峰过后，站台等几分钟就会来下一班。', 'After rush hour, another one comes along in a few minutes.'],
      ], [
        ['坐很久的话，我会买能躺下的铺位。', 'For a long trip, I book a berth I can sleep on.'],
        ['有的车厢里还有卖餐的。', 'Some carriages even sell meals.'],
        ['到另一个城市后，有时还得换乘市内交通。', 'In the next city, you may still have to switch to local transit.'],
        ['通勤高峰有时得等两三趟才能挤上去。', 'At rush hour, I sometimes let two or three go by before squeezing in.'],
      ],
    ]],
  [['钢笔', 'Fountain pen', '鋼筆'], ['圆珠笔', 'Ballpoint pen'],
    ['笔尖中间有一条细缝，墨水会顺着细缝流下来。', 'Ink runs down a narrow slit in the nib.'], [
      [
        ['我写字轻一点的时候更顺手。', 'It feels better when I write with a light touch.'],
        ['我有一支只在签字时拿出来用。', 'I have one I only take out for signatures.'],
        ['放在包里，最好有套子保护。', 'In a bag, it is best kept in a case.'],
        ['借给别人用，我一般会记得要回来。', 'When I lend one, I usually remember to ask for it back.'],
      ], [
        ['放久了没用，头一笔可能出不来。', 'After a long break, the first stroke sometimes does not come out.'],
        ['纸太薄时，反面可能也会看见颜色。', 'On thin paper, the color can show through the back.'],
        ['换颜色的时候，我会先洗一下。', 'I rinse it before changing colors.'],
        ['有些款式按一下就能收起来。', 'Some models retract with a click.'],
      ], [
        ['我偶尔拿它蘸点墨试试手感。', 'I sometimes dip it in ink to see how it feels.'],
        ['我用吸墨器往里面补墨。', 'I refill mine with an ink converter.'],
        ['用力按的话，尖上的两片可能会叉开。', 'Press too hard and the two sides of the tip may splay apart.'],
        ['最前面有个小球，滚起来就把颜色带出来了。', 'A tiny ball at the point rolls ink onto the page.'],
      ],
    ]],
  [['包子', 'Steamed bun', '蒸包', 'bao', 'baozi', 'steamed buns'], ['饺子', 'Dumpling'],
    ['外皮发过面，通常比里面的馅更蓬松。', 'Its yeasted dough makes the outside fluffy.'], [
      [
        ['刚出锅的时候，里面比外面还烫。', 'Freshly cooked, it is even hotter on the inside.'],
        ['我吃到肉馅的，经常会先小心咬个口。', 'With a meat filling, I take a little bite first.'],
        ['一次做多了可以冻起来。', 'If you make extra, you can freeze some.'],
        ['我们家会一起坐下来包这个。', 'My family sits together to make them.'],
      ], [
        ['早餐顺路买两个，拿着就能走。', 'I grab two for breakfast on my way out.'],
        ['捏得好的话，最上面能看见一圈褶。', 'A well-shaped one has a ring of pleats at the top.'],
        ['面要提前醒一会儿才好做。', 'The dough needs a little time to rise.'],
        ['我一般会在小碟子里倒一点醋。', 'I usually pour a little vinegar into a saucer.'],
      ], [
        ['掀开蒸笼盖，能看见它们比生的时候大一点。', 'Lift the steamer lid and they look bigger than when raw.'],
        ['外皮捏起来应该软软的，松手会回弹。', 'The soft outside should spring back when you squeeze it.'],
        ['路边店常用纸袋装，一袋四五个也能拿。', 'Street stalls fit four or five in a small paper bag.'],
        ['煮的时候，浮起来以后我还会添一点冷水。', 'After they float to the top, I add a little cold water.'],
      ],
    ]],
  [['羽毛球', 'Badminton', '羽毛毬'], ['网球', 'Tennis'],
    ['球的尾部有一圈羽毛，落地一般不会弹起来。', 'The shuttle has a skirt of feathers and barely bounces.'], [
      [['新手容易打空。', 'Beginners often swing and miss.'], ['打完以后手腕会有点酸。', 'My wrist feels sore afterward.'], ['双打时最好先说好谁接中间。', 'In doubles, agree on who takes the middle.'], ['打斜线能把对手拉到边上。', 'A cross-court shot can pull the opponent wide.']],
      [['室外有风时，落点很难判断。', 'Wind makes it hard to judge where it will land outdoors.'], ['扣杀前，我会抬头找位置。', 'I look up to line myself up for a smash.'], ['球拍很轻，挥起来很快。', 'The racket is light and fast to swing.'], ['我练习发球时，会先把球往上抛。', 'When practicing my serve, I toss the ball in the air.']],
      [['打久了，球尾可能缺一小块。', 'After a while, a bit of the skirt can come off.'], ['有的球我会加点水汽再用。', 'I sometimes humidify the shuttles before using them.'], ['球落地那一刻，这一分就结束了。', 'The moment it hits the floor, the point is over.'], ['判断落点时，我还得考虑它弹起来的高度。', 'I judge how high it will bounce after it lands.']],
    ]],
  [['咖啡', 'Coffee'], ['奶茶', 'Milk tea', 'bubble tea'],
    ['原料磨碎后冲泡，浓缩的一小杯就很有味道。', 'The ground beans make a very strong little cup of espresso.'], [
      [['我下午喝多了，晚上容易睡不着。', 'Too much in the afternoon keeps me awake.'], ['可以点冰的，也能点热的。', 'You can order it iced or hot.'], ['不同店家的香味不一样。', 'It smells different from shop to shop.'], ['点单的时候，我最常选少糖。', 'I usually ask for less sugar.']],
      [['我喜欢看店员把奶泡倒出图案。', 'I like watching the barista pour a pattern in the foam.'], ['不用加奶，黑着喝也行。', 'It is fine to drink black without milk.'], ['有的店会写原料的产地和烘焙程度。', 'Some shops list the origin and roast level.'], ['喝完杯里的液体，底下有时还有东西可嚼。', 'Once the liquid is gone, there is sometimes something chewy at the bottom.']],
      [['我家会把豆子磨好再冲。', 'At home, I grind the beans before brewing.'], ['同样的粉，用不同温度的水会变味。', 'Different water temperatures change the flavor of the same grounds.'], ['做拿铁的时候会先接一小杯浓缩。', 'A latte begins with a shot of espresso.'], ['我经常把红茶煮浓一点再加奶。', 'I often brew strong black tea before adding milk.']],
    ]],
  [['日出', 'Sunrise', '日出时分', '日出時分'], ['日落', 'Sunset'],
    ['它发生在清晨，太阳从地平线下方升上来。', 'It happens when the sun comes up over the horizon in the morning.'], [
      [['为了拍它，有人会特意爬到高处。', 'Some people climb somewhere high to photograph it.'], ['云层太厚的话，可能什么都看不到。', 'Thick clouds can hide it altogether.'], ['我喜欢连天边的颜色一起拍进去。', 'I like to capture the color along the horizon.'], ['海边看它，视野特别开阔。', 'The view is especially wide open by the sea.']],
      [['我一般会提前查时间，再设闹钟。', 'I look up the time and set an alarm.'], ['等它的时候，山上往往还挺冷。', 'It is usually still cold on the hill while I wait.'], ['看到它之后，我会找个地方吃早饭。', 'After seeing it, I find somewhere for breakfast.'], ['我喜欢等它过去后再吃晚饭。', 'I like to wait until afterward to have dinner.']],
      [['刚开始只有天边亮，过一阵才照进窗户。', 'At first only the horizon is bright, then light reaches my window.'], ['出门等它时，我常会碰到晨跑的人。', 'I often pass morning runners on the way to see it.'], ['看完了，天就越来越亮。', 'The sky gets brighter and brighter afterward.'], ['最后一抹光没了，我就收相机回家。', 'Once the last light fades, I pack the camera and go home.']],
    ]],
  [['口红', 'Lipstick', '口紅', '唇膏'], ['腮红', 'Blush'],
    ['抹过它之后，喝水时杯沿有时会留下一圈颜色。', 'After applying it, your cup may pick up a colored mark.'], [
      [['同一个颜色，在不同人身上差别挺大。', 'The same shade can look quite different from one person to another.'], ['我会在出门前最后补一下。', 'I touch it up just before leaving.'], ['买之前，我通常先在手背试色。', 'I usually swatch it on the back of my hand.'], ['下手太重的话，颜色容易显得突兀。', 'Too much can make the color look unnatural.']],
      [['吃完饭以后，有时得重新涂一遍。', 'After eating, sometimes I need to put it on again.'], ['有的款式转一下底部就会冒出来。', 'Some twist up from the base.'], ['颜色太深时，我会用纸巾轻轻抿一下。', 'If the color is too deep, I blot it with a tissue.'], ['我常常先把刷子上的粉抖掉一点。', 'I usually tap the extra powder off my brush.']],
      [['边缘画太宽，就有点像嘴巴上多了一圈。', 'Go too wide and you get an extra outline around your mouth.'], ['刚涂完就喝水，杯沿容易沾色。', 'A cup can pick up color if I drink right after applying it.'], ['天气一干，我先涂润唇的再用它。', 'In dry weather I use lip balm first.'], ['笑起来后，我会找颧骨旁最突出的地方。', 'I smile to find the fullest part of my cheek.']],
    ]],
  [['牙膏', 'Toothpaste', '牙膏剂'], ['洗面奶', 'Facial cleanser'],
    ['挤在牙刷上，用来清洁牙齿。', 'It goes on a toothbrush to clean your teeth.'], [
      [['一般都是放在洗手池旁边。', 'It usually lives beside the sink.'], ['有的味道比较清爽。', 'Some have a fresh smell.'], ['我会早晚都用一次。', 'I use it in the morning and at night.'], ['用的时候不用挤太多。', 'You do not need to squeeze out much.']],
      [['如果忘了拧盖，开口那一点容易干掉。', 'If the cap is left off, the bit at the opening dries up.'], ['有的包装会特别标着薄荷味。', 'Some packaging specifically says mint.'], ['小孩用它，大人通常会提醒别吞。', 'Adults usually remind kids to spit it out.'], ['我会挑适合自己肤质的那款。', 'I choose one for my skin type.']],
      [['挤在刷毛尖上，比挤一长条更省。', 'A dab on the bristles lasts longer than a whole stripe.'], ['刷完还会再漱一次口。', 'I rinse my mouth after using it.'], ['说是含氟的款式，我会留意。', 'I look for ones that contain fluoride.'], ['洗到眼睛周围的时候，我会闭紧眼。', 'I shut my eyes tight while washing around them.']],
    ]],
  [['雪人', 'Snowman', '雪人玩偶'], ['沙堡', 'Sandcastle', '沙雕', 'sand castle'],
    ['通常用两个或三个雪球叠起来，再给它做一张脸。', 'It is often made from stacked snowballs and given a face.'], [
      [['材料太干的时候，会很难弄成形。', 'The material is hard to shape if it is too dry.'], ['我小时候喜欢跟别人一起做。', 'I used to make them with other people as a kid.'], ['费了半天劲做完，最后还是会消失。', 'After all that work, it eventually disappears.'], ['不用带太多工具，徒手也可以做。', 'You can make it by hand without many tools.']],
      [['为了让底下稳一点，我会把下面那团做得大一点。', 'I make the bottom ball bigger for a steadier base.'], ['手冻僵了以后就没什么力气继续了。', 'Once my hands get too cold, I lose the strength to keep going.'], ['我捡过小树枝插在两边。', 'I have picked up twigs to stick into the sides.'], ['我用小桶翻过来扣出不同高度。', 'I turn a little bucket upside down to make different heights.']],
      [['有一年我找了根胡萝卜给它当鼻子。', 'One year I found a carrot for its nose.'], ['太阳一出来，它就先从胖变瘦。', 'When the sun comes out, it changes from plump to thin.'], ['戴了帽子以后，它看起来精神多了。', 'It looked much more lively with a hat on.'], ['最好离涨起来的海水远一点。', 'It is best to stay well away from the rising tide.']],
    ]],
  [['键盘', 'Keyboard', '鍵盤'], ['计算器', 'Calculator'],
    ['打字时，按上面的字母就能输入文字。', 'You press its letter keys to type.'], [
      [['有些旧款的按起来非常响。', 'Some older ones make quite a noise when you press them.'], ['按错时，通常能退回一步。', 'You can usually undo a mistaken press.'], ['我会时不时擦掉按键上的灰。', 'I occasionally wipe dust off the buttons.'], ['有些按键上的字会被磨掉。', 'The labels can wear off some of the buttons.']],
      [['我闭着眼也能找到中间几个键。', 'I can find a few middle keys with my eyes closed.'], ['有一种手感，每按一下就有特别清楚的回弹。', 'One kind has a very distinct bounce on every press.'], ['它有无线的，也有一根线接着的。', 'Some are wireless and some have a cable.'], ['按下等号以后，我会再检查数字。', 'I check the number again after pressing equals.']],
      [['上面最长那个键，我通常用拇指按。', 'I usually use my thumb for its longest key.'], ['打大写字母时，常要按住另一个键。', 'You often hold another key to type a capital letter.'], ['有几个键的位置变了，我就会打错单词。', 'If a few keys get moved, I start misspelling words.'], ['放在桌上按几下，就能知道凑齐要多少。', 'A few presses on the desk tell me what the total is.']],
    ]],
  [['饼干', 'Cookie', '餅乾', 'biscuit', 'cookies', 'biscuits'], ['蛋糕', 'Cake'],
    ['它通常一片一片烤，拆开一包就能拿着吃。', 'They are usually baked as separate pieces and eaten straight from the packet.'], [
      [['刚烤完最好等一下再动。', 'It is best to wait a little after baking before touching it.'], ['我喜欢加巧克力的口味。', 'I like the chocolate kind.'], ['装进铁盒以后可以拿去送人。', 'A tin makes a nice gift package for it.'], ['原料称准了，做出来比较稳定。', 'Weighing the ingredients makes the result more reliable.']],
      [['我吃的时候常会掉一点碎屑。', 'I tend to drop a few crumbs when I eat it.'], ['我有时把它蘸一下牛奶再吃。', 'I sometimes dunk it in milk.'], ['一盘里放好几块，每块之间要留缝。', 'Leave space between each one on the baking tray.'], ['抹奶油前，我会把上面修平。', 'Before adding frosting, I trim the top flat.']],
      [['用模具一压，就能做出小星星的形状。', 'A cutter can stamp out little star shapes.'], ['两片中间夹层奶油也很好吃。', 'Two pieces with a cream filling are delicious.'], ['放久了变软，我会回烤让它脆一点。', 'If it goes soft, I warm it up again to restore the crunch.'], ['过生日的时候，有人会在上面插蜡烛。', 'People sometimes put candles on it for a birthday.']],
    ]],
  [['珍珠', 'Pearl', '珍珠宝石', 'pearls'], ['钻石', 'Diamond'],
    ['这种饰品材料会在一些贝类体内长出来。', 'This jewelry material can grow inside certain shellfish.'], [
      [['常见的戴法是挂在耳朵边。', 'A common way to wear it is at the ear.'], ['灯光一照，就能看出它的光泽。', 'Light brings out its shine.'], ['有天然的，也有人工做的。', 'There are natural ones and ones made with human help.'], ['买的时候，大小和品质都会影响价格。', 'Size and quality both affect the price.']],
      [['形状不太圆的，有时也很漂亮。', 'An irregular shape can be beautiful too.'], ['用细线串成一排也很常见。', 'It is often threaded into a long strand.'], ['它摸起来滑滑的，表面不尖。', 'It feels smooth and its surface has no sharp points.'], ['切面不错的话，转一下会闪出亮光。', 'A good cut throws bright flashes as it turns.']],
      [['喷香水的时候，我会把它先摘下来。', 'I take it off before spraying perfume.'], ['打开养殖的贝壳，有时可以取到它。', 'You can sometimes harvest it from a farmed shell.'], ['我见过一串白里透着浅粉色的。', 'I have seen a white strand with a pale pink glow.'], ['有些人会请店家出具净度证书。', 'Some buyers ask the shop for a clarity certificate.']],
    ]],
  [['书签', 'Bookmark', '書籤', '书籤'], ['回形针', 'Paper clip'],
    ['夹在读到的那一页，下次翻开就知道从哪继续。', 'It marks the page where you stopped reading.'], [
      [['因为很薄，我经常把它夹在本子里。', 'It is thin enough that I often keep it in a notebook.'], ['丢了也不一定会特意去买新的。', 'If I lose it, I do not necessarily buy another.'], ['我桌上有好几个，真正用的就一两个。', 'There are several on my desk, but I use only one or two.'], ['有些款式会做成小动物的样子。', 'Some are shaped like little animals.']],
      [['它有时会露一个小尾巴在外面。', 'Sometimes its little tail sticks out.'], ['书店送过我一张纸做的。', 'A bookstore once gave me one made of paper.'], ['手边没有时，我会拿一张旧车票代替。', 'An old ticket can take its place in a pinch.'], ['几张纸叠好了，用它就不容易散开。', 'It keeps a few sheets together once they are stacked.']],
      [['翻到它那里，就想起来上次读到哪句。', 'I open to it and remember the last line I read.'], ['用了它，我就不用折书角。', 'It saves me from folding down the corners of pages.'], ['有一种磁吸的，可以夹住一页。', 'A magnetic version grips a single page.'], ['我有时把金属丝掰直，拿来捅小孔。', 'I sometimes straighten the wire to poke into a tiny hole.']],
    ]],
  [['围巾', 'Scarf', '圍巾'], ['领带', 'Tie', 'necktie'],
    ['冬天绕在脖子上，挡风保暖。', 'Wrap it around your neck in winter to keep warm.'], [
      [['我会拿它给一身衣服配个颜色。', 'I use it to add some color to an outfit.'], ['系法不同，看起来很不一样。', 'Different knots give it a different look.'], ['有很素的，也有花一点的。', 'Some are plain and some are patterned.'], ['没收好时，它容易起褶。', 'It creases if I do not put it away carefully.']],
      [['风大的时候，我会多绕一圈。', 'When it is windy, I wrap another loop.'], ['我最常用的是软软的那条。', 'I use my softest one most often.'], ['拉得太高，就会把半张脸挡住。', 'Pulled high, it covers half my face.'], ['穿有领衬衫的时候，它正好能藏在领子下面。', 'It tucks neatly under a shirt collar.']],
      [['有人会用棒针自己织。', 'Some people knit their own.'], ['我摘掉它以后，脖子会觉得凉。', 'My neck feels cold after I take it off.'], ['有一条两头都缀着流苏。', 'I have one with fringe at both ends.'], ['穿西装时，下端一般会垂到皮带附近。', 'With a suit, the tip usually hangs near the belt.']],
    ]],
  [['西瓜', 'Watermelon', '西瓜果'], ['哈密瓜', 'Cantaloupe', 'melon'],
    ['切开多是红瓤，外皮是绿色，吃的时候常吐黑籽。', 'It usually has red flesh, a green rind and black seeds.'], [
      [['我喜欢冰一会儿再切。', 'I like chilling it before cutting it.'], ['整个买回来还挺沉。', 'A whole one can be heavy to carry home.'], ['切开之前，我不太确定里面甜不甜。', 'Before cutting, I am never sure how sweet it will be.'], ['我一般切成小块用叉子吃。', 'I usually cut it into pieces and eat them with a fork.']],
      [['汁水多的时候，我得找块纸巾。', 'When it is juicy, I need a tissue.'], ['有人买的时候会拍拍它，听响声。', 'Some shoppers tap it and listen to the sound.'], ['我有时切一半，直接抱着用勺子挖。', 'I sometimes hold half of one and scoop it straight out.'], ['我挑的时候会先闻甜不甜。', 'I give it a sniff to see if it smells sweet.']],
      [['大块吃的时候，我会一边吐黑籽。', 'With a big slice, I often spit out black seeds as I go.'], ['一圈深浅相间的绿条纹挺常见。', 'Dark and light green stripes are common.'], ['红色部分吃完以后，剩下一层浅绿的皮。', 'After the red flesh is gone, a pale green rind is left.'], ['切开后，我会先挖干净中间的一团籽。', 'After cutting it, I scoop out the cluster of seeds in the middle.']],
    ]],
  [['钢琴', 'Piano', '鋼琴'], ['电子琴', 'Electronic keyboard'],
    ['按下琴键，会带动里面的小锤敲击琴弦。', 'Pressing a key sends a little hammer against a string inside.'], [
      [['练新曲子时，我会把左手分开练。', 'With a new piece, I practice the left hand separately.'], ['上面有两种颜色的键。', 'Its keys come in two colors.'], ['我看谱慢的时候，就先一句一句弹。', 'If I read slowly, I play a phrase at a time.'], ['多按几个键可以配和弦。', 'Pressing multiple keys lets you play a chord.']],
      [['搬家前得先量好门，免得它进不去。', 'Before moving, measure the doorway so it will fit.'], ['我踩下右边那个踏板，尾音能拖很久。', 'The right pedal helps the notes ring for a long time.'], ['有些旧的，几个音会慢慢偏掉。', 'On some old ones, a few notes drift out of tune.'], ['晚上练习时，我常直接插耳机。', 'At night, I usually plug in headphones to practice.']],
      [['熟悉的师傅会带工具过来调弦。', 'A tuner comes around with tools to adjust the strings.'], ['打开上盖能看到里面一排排小锤。', 'Opening the lid reveals rows of little hammers.'], ['音乐厅摆的那一台，尾巴很长。', 'The one at the concert hall has a long tail.'], ['想换弦乐音色，只需要按一下功能键。', 'I press a function button to switch to a string sound.']],
    ]],
  [['书包', 'Backpack', '書包', '双肩包', 'rucksack', 'schoolbag'], ['行李箱', 'Suitcase'],
    ['两根肩带背在背上，学生常拿它来装书。', 'Students carry their books in it on two shoulder straps.'], [
      [['我会在里面留个小袋放钥匙。', 'I keep a small pouch for keys inside it.'], ['太重的时候，拿起来不方便。', 'It is awkward to pick up when it gets heavy.'], ['坐远一点的车，我会提前把东西收进去。', 'For a longer journey, I pack it ahead of time.'], ['我更喜欢里面分格多一点的。', 'I prefer one with several compartments.']],
      [['走路的时候，两只手都能腾出来。', 'Both hands stay free while I walk.'], ['挤地铁时，我会把它换到身前。', 'On a crowded subway, I move it in front of me.'], ['身上有汗的时候，贴背那一面会潮。', 'On a sweaty day, the side facing my back gets damp.'], ['我过马路的时候，会把拉杆收短一点。', 'When crossing a street, I shorten the pull handle.']],
      [['老师说别让两条肩带长短差太多。', 'My teacher said to keep both straps around the same length.'], ['侧面小兜放水杯很方便。', 'The side pocket is a handy place for a water bottle.'], ['课本放得越多，我肩上就越沉。', 'The more textbooks I pack, the heavier it feels on my shoulders.'], ['过安检后，我会拉着它一路滚到登机口。', 'After security, I roll it all the way to the gate.']],
    ]],
  [['煎蛋', 'Fried egg', '煎鸡蛋', '煎雞蛋', '荷包蛋', 'sunny-side up'], ['炒蛋', 'Scrambled eggs'],
    ['下锅时尽量不打散，做好后还能看到完整的蛋黄。', 'It goes into the pan unbeaten, and the yolk stays intact.'], [
      [['我一般等锅热了再开始。', 'I usually wait for the pan to heat up.'], ['趁热的时候我喜欢配吐司。', 'I like it with toast while it is still hot.'], ['做得太久，就会变得没有那么嫩。', 'It gets less tender if cooked too long.'], ['早上赶时间，做这个还算快。', 'It is fairly quick to make on a busy morning.']],
      [['锅不够滑的时候，一铲就容易弄破。', 'If the pan is sticky, it can break when you lift it.'], ['我有时只让它的一面碰锅。', 'Sometimes I cook only the side that touches the pan.'], ['火稍微大一点，边沿就会脆脆的。', 'A little extra heat gives it crisp edges.'], ['我会用铲子从四周往中间推几次。', 'I push it from the edges into the middle with a spatula.']],
      [['有的人喜欢戳破中间，让黄色的流出来。', 'Some people break the center to let the yellow run out.'], ['做好了能整个盖在面上。', 'Once done, it can sit whole on top of noodles.'], ['打到锅里以后，就等白色的部分凝固。', 'Once I crack it into the pan, I wait for the white to set.'], ['下锅前我会先把白的和黄的搅匀。', 'Before cooking, I beat the whites and yolks together.']],
    ]],
  [['铅笔', 'Pencil', '鉛筆'], ['蜡笔', 'Crayon'],
    ['普通款用石墨写字，写错了通常能用橡皮擦掉。', 'The ordinary kind uses graphite and usually erases cleanly.'], [
      [['小孩子学画时很常用。', 'Children often use it when learning to draw.'], ['用力不同，颜色的深浅就会变。', 'Pressing harder or softer changes the shade.'], ['掉地上之后，有时候看不出来它断了。', 'If it falls, you sometimes cannot tell it broke.'], ['我更爱买整盒的。', 'I prefer to buy a whole box.']],
      [['头太钝时，线就画不细了。', 'It cannot make a fine line when the point is dull.'], ['画太重的话，纸上会留下凹痕。', 'Press too hard and it leaves an indentation in the paper.'], ['我画草图用的那支，在尾巴上带着一小块橡皮。', 'My sketching one has a little eraser at the end.'], ['有些我会剥掉外面的纸，再用侧面涂。', 'I peel the paper off some of them to shade with the side.']],
      [['考试填答题卡会用到特定型号。', 'A certain grade is used for multiple-choice answer sheets.'], ['削一圈之后会露出灰黑色的芯。', 'Sharpening it exposes the gray-black core.'], ['写错的地方大多能擦干净。', 'Most mistakes can be rubbed out cleanly.'], ['水彩画上去以后，会避开我涂过的地方。', 'Watercolor beads off the places I colored in.']],
    ]],
  [['电梯', 'Elevator', '電梯', 'lift'], ['扶梯', 'Escalator', '自动扶梯'],
    ['进去后按楼层按钮，门会关上再把你送上楼。', 'Step inside, choose a floor and wait for the doors to close.'], [
      [['我拎了重东西时就喜欢用它。', 'I like taking it when carrying something heavy.'], ['商场人多的时候，有时得先等一下。', 'At a busy shopping mall, you sometimes have to wait first.'], ['有小朋友时，大人得拉好他的手。', 'Adults should hold their children by the hand.'], ['维修的时候会在旁边摆牌子。', 'There is usually a sign nearby when it is being serviced.']],
      [['我会先看看旁边显示的数字。', 'I first check the number displayed beside it.'], ['遇到满员，我就等下一趟。', 'If it is full, I wait for the next one.'], ['下去的时候，耳朵偶尔会觉得闷。', 'My ears sometimes pop on the way down.'], ['我习惯把手轻轻搭在移动的扶手上。', 'I usually rest my hand on the moving handrail.']],
      [['按错楼层后，我会赶紧找到关门键。', 'If I press the wrong floor, I quickly look for the close-door button.'], ['有的门开了，中间还会留一个小缝。', 'Some doors open onto a little gap.'], ['搬大件东西，有时要预约货运那部。', 'Big items sometimes require booking the freight one.'], ['到最上面时，我会及时往前跨一步。', 'At the top, I make sure to step forward in time.']],
    ]],
  [['沙发', 'Sofa', '沙發', 'couch'], ['床', 'Bed'],
    ['客厅里常摆着它，通常能让几个人并排坐。', 'It usually sits in the living room and seats a few people side by side.'], [
      [['我喜欢软一点的，靠着放松。', 'I like a soft one that I can relax against.'], ['我家的猫常常先占个好位置。', 'My cat often takes the best spot first.'], ['套子拆下来以后比较好洗。', 'It is easier to clean if the cover comes off.'], ['躺上去看手机，经常就不想起来。', 'Once I lie on it with my phone, I do not want to get up.']],
      [['我喜欢把遥控器放在扶手边。', 'I like keeping the remote next to the armrest.'], ['有人来家里时，会在上面一起坐着聊天。', 'When friends visit, we sit on it and chat.'], ['最常坐的那一块垫子有点塌了。', 'The cushion I sit on most often has started to sag.'], ['我隔一段时间就会换一次床单。', 'I change the sheets every so often.']],
      [['吃东西掉下来的碎屑，常能在坐垫缝里找到。', 'Dropped crumbs often end up between the cushions.'], ['我家那张放在电视机对面。', 'Mine is across from the television.'], ['有种款式转个角，能围出一个可以聊天的地方。', 'An L-shaped model can frame a spot for conversation.'], ['挑大小的时候，我会先看床垫的标准尺寸。', 'I start with standard mattress sizes when choosing one.']],
    ]],
  [['蝴蝶', 'Butterfly', '蝴蝶虫'], ['飞蛾', 'Moth'],
    ['它常在白天访花，翅膀上有成对的彩色花纹。', 'It often visits flowers by day, with matching patterns on its wings.'], [
      [['它安静落下来时，我能看清翅膀上的花纹。', 'When it lands quietly I can see the pattern on its wings.'], ['我不太想直接用手碰它。', 'I would rather avoid touching it with my hands.'], ['刚长出来时，它并不会飞。', 'It cannot fly when it first hatches.'], ['它会绕着一个地方飞好一阵。', 'It sometimes circles one spot for quite a while.']],
      [['我是在太阳很好的时候看见它的。', 'I saw it on a very sunny day.'], ['它落到花上，好一会儿都没离开。', 'It landed on a flower and stayed there a while.'], ['有时像两片花瓣在空中一开一合。', 'It can look like two petals opening and closing in the air.'], ['晚上窗户亮着的时候，我容易见到它。', 'I often see it outside a lit window at night.']],
      [['有些停下来会把彩色的翅膀竖起来。', 'Some hold their colorful wings upright when resting.'], ['它能伸出一根细长卷曲的管子吸花蜜。', 'It unrolls a long, thin tube to sip nectar.'], ['春游时我在花丛边见过成群的。', 'On a spring outing I saw a group of them around flowers.'], ['发现它趴在灯罩上时，我会把灯先关了。', 'If it settles on the lampshade, I turn the light off.']],
    ]],
  [['电风扇', 'Fan', '风扇', '電風扇', 'electric fan'], ['吹风机', 'Hair dryer'],
    ['它能摇头，把风吹向房间的不同方向。', 'It can oscillate to blow air around the room.'], [
      [['如果开到最强，有的会挺吵。', 'Some are loud on the highest setting.'], ['我不喜欢它一直对着脸。', 'I do not like it pointed at my face for too long.'], ['用久了，入口附近会积灰。', 'Dust gathers around the intake over time.'], ['它吹出来的风有好几个挡位。', 'It has several airflow settings.']],
      [['开一会儿以后，我会把它转向屋子另一边。', 'After a while, I turn it to face the other side of the room.'], ['它旁边放张纸，纸角会一直抖。', 'A piece of paper beside it flutters constantly.'], ['有的放在地上能调高低。', 'A floor model can sometimes be raised or lowered.'], ['刚洗完澡，我经常会拿出来用。', 'I often take mine out after a shower.']],
      [['我有时开着它睡觉，让它来回摇头。', 'I sometimes leave it swinging side to side while I sleep.'], ['放在窗边时，它能把凉风带进屋。', 'By a window, it can bring cool air into the room.'], ['小孩伸手碰网罩时，我会赶紧关掉。', 'I switch it off if a child reaches for the grille.'], ['我会开热风把发根先弄干。', 'I use warm air to dry the roots of my hair first.']],
    ]],
  [['超市', 'Supermarket', '超級市場', '超级市场', 'grocery store'], ['便利店', 'Convenience store'],
    ['入口经常有购物车，可以一次买齐一周的菜。', 'Shopping carts by the entrance can hold a whole week of groceries.'], [
      [['有些人只去买一瓶水。', 'Some people go in for just a bottle of water.'], ['排队时，旁边往往还有东西卖。', 'There is often more stuff for sale next to the line.'], ['我结账前有时会看一眼零食。', 'Sometimes I glance at the snacks on the way to checkout.'], ['有熟食的时候，我会顺便看看。', 'If there is prepared food, I usually check it out.']],
      [['买土豆时，我会自己挑，再称重贴签。', 'I pick my own potatoes, then weigh and label them.'], ['我一般按清单逛好几排货架。', 'I go down several aisles with my shopping list.'], ['买完东西，轮子推到停车场挺省力。', 'It is handy to wheel the groceries to the parking lot.'], ['深夜找吃的，我会先看看路口那家还开不开。', 'Late at night I check if the one on the corner is still open.']],
      [['肉、海鲜和水果通常各占一大片。', 'Meat, seafood and fruit usually each have a big section.'], ['门口的推车有时要投币才能拿走。', 'Sometimes it takes a coin to unlock a cart.'], ['前面那位买了一整车，我换了个收银台。', 'The person ahead had a full cart, so I switched checkout lanes.'], ['我有时买个饭团，请店员直接用微波炉加热。', 'Sometimes I buy a rice ball and the cashier microwaves it for me.']],
    ]],
  [['手套', 'Gloves', '手套子', 'glove'], ['袜子', 'Socks', '襪子'],
    ['戴上以后可以保护手，分指款要逐根手指套进去。', 'They protect your hands, often with a separate slot for each finger.'], [
      [['一般是一对一起买。', 'I usually buy them in pairs.'], ['有一只找不到时，另一只就用不上了。', 'If one is missing, the other is not much use.'], ['冬天我比较喜欢里面有绒的。', 'In winter I prefer ones with a soft lining.'], ['我会在出门前挑一双厚度合适的。', 'I choose a pair of the right thickness before going out.']],
      [['有些款式戴着也能划手机。', 'Some pairs still let me swipe my phone.'], ['洗碗的那副只放在水池边。', 'I keep the dishwashing pair next to the sink.'], ['东西比较滑的时候，我会换一副带纹路的。', 'I switch to a textured pair to grip slippery things.'], ['我穿短的那种，边缘刚好卡在鞋口。', 'My short pair ends just at the top of my shoes.']],
      [['习惯后，戴着也能拉拉链。', 'With practice, I can still pull a zipper while wearing them.'], ['连指的那款，只有大拇指能单独动。', 'On a mitten-style pair, only the thumb moves separately.'], ['切到辣椒时，有它就不怕手指沾到汁。', 'They keep chili juice off my fingers when I cut peppers.'], ['走太多路时，后脚跟那一圈容易磨薄。', 'A lot of walking can wear them thin around the heels.']],
    ]],
  [['望远镜', 'Telescope', '望遠鏡', 'binoculars', '双筒望远镜'], ['显微镜', 'Microscope'],
    ['隔很远的景物也能在镜筒里看清，天文爱好者还会拿它观星。', 'It brings distant objects into focus, and stargazers aim it at the sky.'], [
      [['对不好焦时，看起来会模糊。', 'Things look blurry if you do not adjust the focus.'], ['轻轻转一点，看见的画面就不一样。', 'A small turn can change the view quite a bit.'], ['镜片上的指纹得小心擦掉。', 'Fingerprints need to be cleaned off the lens carefully.'], ['我会先用低一点的倍率找目标。', 'I start at a lower power to locate the target.']],
      [['原本很远的东西，好像挪到跟前了。', 'Something far away seems to move right in front of me.'], ['风一吹它就晃，我最好把架子架稳。', 'The wind shakes it, so I set up a sturdy tripod.'], ['窗户挡着的话，我会把它搬到外面。', 'If the window is in the way, I take it outside.'], ['我会用夹子把玻璃片固定在灯上方。', 'I clip a glass slide into place over a light.']],
      [['看鸟的时候，我会两只手托住镜筒。', 'I support the barrels with both hands when watching birds.'], ['云挡住月亮后，只能等风把云吹走。', 'If a cloud covers the moon, I have to wait for it to move.'], ['夜里有时能看清月亮上坑坑洼洼的地方。', 'At night you can sometimes pick out craters on the moon.'], ['在生物课上，老师让我们用它观察洋葱的细胞。', 'In biology class we use it to look at onion cells.']],
    ]],
  [['吉他', 'Guitar', '结他', '結他'], ['尤克里里', 'Ukulele', '烏克麗麗'],
    ['常见的这种乐器有六根弦，民谣歌手常抱着它弹唱。', 'The common version has six strings and is popular with folk singers.'], [
      [['可以一边弹一边唱。', 'You can play it and sing at the same time.'], ['左手按对位置，声音才不会闷。', 'The left hand needs to press in the right spot to avoid muffled notes.'], ['练得多了，指尖会有点硬。', 'Practice for long enough and your fingertips get a little tough.'], ['拿起来之后我一般先调音。', 'I usually tune it as soon as I pick it up.']],
      [['我有一把接上音箱以后，声音会响很多。', 'One of mine gets much louder when plugged into an amp.'], ['换钢弦的时候，我会留意弦的粗细。', 'I pay attention to string gauges when changing the steel strings.'], ['有些指法需要把食指横着压下去。', 'Some shapes need the index finger laid flat across the fretboard.'], ['个头很小，出门旅行也能随身带。', 'It is small enough to take traveling.']],
      [['扫六根弦的时候，我会用一片小拨片。', 'I use a little pick to strum all six strings.'], ['我常把最粗的那根弦调到低音 E。', 'I usually tune the thickest string to a low E.'], ['变调夹夹在琴颈上，换调就方便了。', 'A capo on the neck makes it easy to change key.'], ['常见的有四根弦，夏威夷音乐里经常听到它。', 'The common version has four strings, and you often hear it in Hawaiian music.']],
    ]],
];

const epoch = Date.parse('2026-12-18T00:00:00Z');

export function puzzleForDay(day) {
  const index = (Date.parse(day) - epoch) / 86_400_000;
  const slot = ((index % cases.length) + cases.length) % cases.length;
  const undercover = ((index * 3 + Math.floor(index / cases.length)) % 4 + 4) % 4;
  return buildPuzzle(undercover, ...cases[slot]);
}
