'use strict';

// Спрайты собираются из пиксельных масок один раз и используются и на поле, и в меню.
const Art = (() => {
  const palette = {
    '#':'#211438', o:'#ff993e', a:'#f46a2f', y:'#ffce67', w:'#fff9de',
    t:'#edbdad', r:'#eb3354', p:'#ff899a', v:'#ac97ec', u:'#7254c0',
    b:'#472771', l:'#68dafa', c:'#c1fff8', g:'#3a81ce', d:'#cf501f',
    f:'#ffe44f', h:'#fffba4', m:'#62f2c0', n:'#1baf9f', s:'#922e51'
  };
  const sprites = {};
  function bitmap(rows, colors = {}) {
    const paint = { ...palette, ...colors };
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(...rows.map(row => row.length));
    canvas.height = rows.length;
    const context = canvas.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((key, x) => {
      if (paint[key]) {
        context.fillStyle = paint[key];
        context.fillRect(x, y, 1, 1);
      }
    }));
    return canvas;
  }

  const body = [
    '..................###.........###',
    '.................#yyy##.....##yy#',
    '.................#ywooo#####oowo#',
    '.................#yppoyyyyyyyppo#',
    '.................#ypooaaooaaoooo#',
    '................#yoooyaooooaoyooo#',
    '.............####oooyyyyyyyyyyyoo#',
    '.........####pap#oooo##oooooo##oo#',
    '..###..##yyy#rrr#oooow#oooooow#oo#',
    '.#wyw##yyoao#ppr#oooo##owwwwo##oo#',
    '#wyyoyooooao#rrr#oopppwww##wwwwpp#',
    '#tyaooaoooao#srr#oowwww#w##w#www#',
    '.##aaaoooooo#srr#awwwwwwwwwwwww#',
    '...##aooowwwt#ssr##twwwwwwwwwt###',
    '..#wwoowwwwwwt####o##########owww#',
    '..#tww###ttttttwwwoooww#..#ttwtww#',
    '...###...########ttwwwt#...######',
    '.................######'
  ];
  const scarf = [
    ['..####.........', '##pppp##....###', '#rrrpppr####rp#', '.#srrrrrrrrrrr#','..###ssrrrsss#.', '.....#######...'],
    ['...........####', '....####.##rpp#', '.###pppp#ppprr#', '#pprrrrprrrrss#','#rrrssrrrrss##.', '.###..####.....']
  ];
  const wing = [
    ['#######....', '#wwwwww##..', '.#wccwwww#.', '..#wwccwww#', '..#vwwwccw#','...##vwwww#','.....#####.'],
    ['...#######.', '.##wwwwwww#', '#wwccwwccw#', '.#wwwwccww#','..##vvwww#.','....#####..','...........']
  ];
  const skins = [{}, {o:'#edf3ff',a:'#a4b8e6',y:'#ffffff',d:'#758ec3'},
    {o:'#7273a2',a:'#494471',y:'#afb3d8',w:'#fff3df'},
    {o:'#f995d3',a:'#d555a0',y:'#ffbfda',r:'#5eead6',s:'#108eb3'}];
  skins.forEach((colors, skin) => {
    for (let frame = 0; frame < 2; frame++) {
      const cat = bitmap(body, colors);
      const ctx = cat.getContext('2d');
      ctx.drawImage(bitmap(scarf[frame], colors), 0, frame ? 2 : 1);
      ctx.drawImage(bitmap(wing[frame]), 5, frame ? 8 : 5);
      sprites['cat' + skin + frame] = cat;
    }
  });
  const masks = {
    bag:['....######....','...#h####o#...','..##hffffo##..','.#ffyfffyooo#.','.#yfyyffyoao#.','##yhhhhhhhoo##','#oyhooooaaooa#','#oyyffffffooa#','#oy########oa#','#oy#yyhhyy#oa#','#oy#ooaaao#oa#','#oo#yyyyyy#oa#','.##aaaaaaaa##.','...########...'],
    sliders:['..ww......ww..','..ww..ww..ww..','..ww..ww..ww..','mmmmmmww..ww..','mmmmmmww..ww..','..ww..wwwwwwww','..ww..wwwwwwww','..ww..ww..ww..','..wwmmmmm.ww..','..wwmmmmm.ww..','..ww..ww..ww..','..ww..ww..ww..'],
    feather:['........####..','......##cww#..','.....#ccwmn#..','....#ccwmnn#..','...#mcwmnn#...','..#mcwmn##....','..#mwmnnn#....','.#mwmnn##.....','.#wmn##.......','.#wmn#........','.#mn#.........','#mn#..........','###...........'],
    crystal:['......##......','.....#wp#.....','....#wppv#....','...#wppvvu#...','..#wppvvvuu#..','.#wpwvvvuuu#..','.#pppvvvuuu#..','..#ppvvuuub#..','...#pvvuuub#..','....#vvuub#...','.....#vub#....','......###.....'],
    haste:['....######....','....#yffo#....','....######....','....#cwwg#....','...#cwcccl#...','..#cwnnmmml#..','.#cwmcccmnnl#.','.#cmmccmmnnl#.','.#cmmccccnnl#.','.#lmmmmcnnnl#.','.#llmmcnnnng#.','..#llmcnngg#..','...#gggggg#...','....######....'],
    power:['....######....','....#yffo#....','....######....','....#pwws#....','...#pwwwwp#...','..#pwrrrrrp#..','.#pwrryrrysp#.','.#prrrryyrsp#.','.#prrrryyrsp#.','.#prrryrrysp#.','.#prrrrrrrss#.','..#prrrrsss#..','...#ssssss#...','....######....'],
    keeper:[
      '........#######........',
      '......##vvwwwvv##......',
      '.....#vwwvuuuuvvv#.....',
      '....#vwwu######uuv#....',
      '..#.#vwu#brrprb#uv#.#..',
      '.#v##vu#brpwwprb#u##v#.',
      '.#uv#vu#brrwwrrb#u#vu#.',
      '#vuv#vu#bssrrssb#u#vuv#',
      '#vuu#vuu#bssssb#uu#uuv#',
      '.#uu##vuu######uu##uu#.',
      '..##.#uvvvvvvvvvu#.##..',
      '.....#uuubbbbuuuu#.....',
      '......##uubbuuu##......',
      '........##uu###........',
      '..........##...........'
    ],
    star:['......##......','.....#hh#.....','.....#hf#.....','....#whff#....','####whfff#####','#whhhhhfffffo#','.#hfffffffoo#.','..#hfffffoo#..','...#ffffoo#...','..#hffffffo#..','..#hffoofoo#..','..#foo##ooo#..','..#o##..##o#..','..##......##..'],
    heart:['..###...###..','.#ppr#.#ppr#.','#pwwrr#rrrrr#','#pwwrrrrrrrr#','#prrrrrrrrrs#','#rrrrrrrrrss#','.#rrrrrrrss#.','..#rrrrrss#..','...#rrrss#...','....#rss#....','.....#s#.....','......#......'],
    meteor:['.....######.....','...##ooooar##...','..#oyyaaaaarp#..','.#oyasbbbbsarp#.','.#yasbbuubbbar#.','#oyabuvbbbbbsar#','#oasuubbbbsbbsr#','#oabbbbsbbssbsr#','#aabssbssburbar#','#rabbbbbburbbas#','.rsbbuubbubbas#.','.#abbuubbsbasr#.','..#sbbbbbbasr#..','...##saaass##...','.....######.....'],
    shield:['......##......','....##cc##....','..##ccllcc##..','##ccllllllcc##','#cwlllccllllg#','#clllcwcllllg#','#cllcwwwcllgg#','#clllcwclglgg#','.#clllccgggg#.','.#cclllggggg#.','..#ccllgggg#..','...##clgg##...','.....#cg#.....','......##......'],
    cup:['..#########..','###whffffo###','#o#whffffo#o#','#o#whffffo#o#','#o#hffffoo#o#','.##hffffoo##.','..##fffoo##..','....#foo#....','.....#o#.....','....#hf#.....','...#hffo#....','..########...'],
    play:['##........','#b##......','#bbb##....','#bbbbb##..','#bbbbbbb#.','#bbbbbbbb#','#bbbbbbb#.','#bbbbb##..','#bbb##....','#b##......','##........'],
    boost:['.....mm.....','....mmmm....','...mmccmm...','..mmccccmm..','.mmcc..ccmm.','mmcc....ccmm','.....mm.....','....mmmm....','...mmccmm...','..mmccccmm..','.mmcc..ccmm.','mmcc....ccmm'],
    book:['..##########.','.#hhwwwwhho#.', '.#hwwwwwhho#.', '.#hbbbbbhho#.','.#hwwwwwhho#.','.#hbbbwwhho#.','.#hwwwwwhho#.','.#hbbbbbhho#.','.#hwwwwwhho#.','.#hwwwwwhho#.','##########o#.','#hyyyyyyo##..','.########....'],
    sound:['.....w......','....ww...w..','...www.w..w.','wwwwww..w..w','wwwwww..w..w','wwwwww..w..w','wwwwww..w..w','...www.w..w.','....ww...w..','.....w......'],
    muted:['.....v......','....vv......','...vvv......','vvvvvv.r..r.','vvvvvv..rr..','vvvvvv..rr..','vvvvvv.r..r.','...vvv......','....vv......','.....v......'],
    pause:['wwww..wwww','wwww..wwww','wwww..wwww','wwww..wwww','wwww..wwww','wwww..wwww','wwww..wwww','wwww..wwww','wwww..wwww','wwww..wwww','wwww..wwww'],
    recharge:['....######....','..##hfffff##..','.#hhfoooffff#.','.#fo######fo#.','#hf#bbffbb#fo#','#hf#bbffbb#fo#','#hf#bbffbb#fo#','#hf#bbbffb#fo#','#hf#bbbbff#fo#','#hf#bbbbbb#fo#','.#ff######fo#.','.#hffffffffo#.','..##ffffff##..','....######....'],
    magnet:['.####...####.','.#ccl#.#ccl#.','.#llg#.#llg#.','.#rrs#.#rrs#.','.#rps#.#rps#.','.#rrs#.#rrs#.','.#rrs#.#rrs#.','.#rrrs#rrrs#.','..#rrrrrrs#..','...#srrrs#...','....#####....'],
    spark:['..w..','..h..','whhhw','..h..','..w..']
  };
  for (const [key, rows] of Object.entries(masks)) sprites[key] = bitmap(rows);
  sprites.empty = bitmap(masks.heart, {p:'#705699',r:'#493973',s:'#332858',w:'#705699'});
  // Каждая строка атласа содержит восемь кадров в ячейках 40 × 24.
  const sheet = new Image();
  sheet.src='assets/flight.png';
  const sequences={
    cat0:[0,34,18], cat1:[1,34,18], cat2:[2,34,18], cat3:[3,34,18],
    star:[4,14,14], meteor:[5,16,16], keeper:[6,24,16], explosion:[7,24,24]
  };
  function frame(ctx,name,x,y,width,step) {
    if (!sheet.naturalWidth) {
      const fallback=name.startsWith('cat')?name+'0':name==='explosion'?'spark':name;
      return draw(ctx,fallback,x,y,width);
    }
    const [row,w,h]=sequences[name];
    const height=Math.round(width*h/w);
    const sx=40*(Math.floor(step)%8)+(40-w)/2, sy=24*row+(24-h)/2;
    ctx.drawImage(sheet,sx,sy,w,h,Math.round(x-width/2),Math.round(y-height/2),Math.round(width),height);
  }
  function draw(ctx, name, x, y, width) {
    const sprite = sprites[name];
    const height = Math.round(width * sprite.height / sprite.width);
    ctx.drawImage(sprite, Math.round(x - width / 2), Math.round(y - height / 2), Math.round(width), height);
  }
  function stamp(element, name) {
    const sprite = sprites[name];
    const tile = document.createElement('canvas');
    tile.width = sprite.width;
    tile.height = sprite.height;
    tile.getContext('2d').drawImage(sprite, 0, 0);
    element.replaceChildren(tile);
    element.setAttribute('aria-hidden', 'true');
  }
  function decorate(parent) {
    parent.querySelectorAll('[data-art]').forEach(el => stamp(el, el.dataset.art));
  }

  // Собственная пиксельная надпись. Два контура отделяют буквы от неба.
  function title(canvas) {
    const ctx = canvas.getContext('2d');
    const glyphs = {
      К:['1100011','1100110','1101100','1111000','1111100','1101110','1100111','1100011'],
      О:['0111110','1111111','1100011','1100011','1100011','1100011','1111111','0111110'],
      Т:['1111111','1111111','0011100','0011100','0011100','0011100','0011100','0011100'],
      Л:['0011111','0111111','0110011','0110011','0110011','0110011','1110011','1100011'],
      Ё:['1111111','1111111','1100000','1111110','1111110','1100000','1111111','1111111']
    };
    const points = [];
    [...'КОТОЛЁТ'].forEach((letter, i) => {
      const x = 5 + i * 17;
      if (letter === 'Ё') points.push([x+2, 1], [x+4, 1], [x+9, 1], [x+11, 1]);
      glyphs[letter].forEach((line, j) => [...line].forEach((bit, k) => {
        if (bit === '1') points.push([x + 2*k, 5 + j*2]);
      }));
    });
    function layer(color, padding, dy) {
      ctx.fillStyle = color;
      for (const [x,y] of points) ctx.fillRect(x-padding,y+dy-padding,2+2*padding,2+2*padding);
    }
    layer('#191239', 2, 3);
    layer('#191239', 1, 0);
    layer('#bb416d', 0, 3);
    layer('#f16a39', 0, 2);
    const gold = ctx.createLinearGradient(0, 5, 0, 21);
    ['#fffce6','#fffac1','#ffea78','#ffcf45','#ffa336'].forEach((color,i) => gold.addColorStop(i/4,color));
    layer(gold, 0, 0);
    ctx.fillStyle = '#fffef2';
    for (const [x,y] of points) if (y === 5 || y === 1) ctx.fillRect(x,y,2,1);
  }
  return { draw, frame, stamp, decorate, title };
})();
