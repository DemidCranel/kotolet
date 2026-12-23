'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const field = $('field');
  const ctx = field.getContext('2d');
  const sky = new Landscape($('sky'));
  const profile = new Profile();
  const keys = new Set();
  const modal = $('modal');
  const content = $('content');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touchScreen = matchMedia('(pointer: coarse)');
  let state = 'menu', flight = null, page = '';
  let width, height, lastTime = 0, clock = 0, bannerUntil = 0, preview = profile.coat;
  let particles = [], touch = null;
  let lastHp = -1;

  const icon = name => '<i data-art="' + name + '"></i>';
  const button = (action,label,style='') =>
    `<button data-action="${action}" class="${style}">${label}</button>`;
  const stars = n => `<span class="gold">${icon('star')}${n}</span>`;
  const timeText = t => Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2,'0');
  const line = (a,b) => `<div class="line"><span>${a}</span><b>${b}</b></div>`;
  function setText(id,text) {
    if ($(id).textContent!==String(text)) $(id).textContent=text;
  }
  const audio=new GameAudio(profile);
  const beep=(...args)=>audio.effect(...args);
  document.addEventListener('pointerdown',()=>audio.unlock(),true);
  document.addEventListener('click',event=>{
    if (event.target.closest('button') && !event.target.closest('#audio, [data-action=sound]')) {
      audio.unlock();
      beep([580],'triangle',.035);
    }
  },true);
  content.addEventListener('input',event=>{
    const slider=event.target, key=slider.dataset.volume;
    if (!['musicVolume','effectVolume'].includes(key)) return;
    profile[key]=Number(slider.value);
    slider.nextElementSibling.textContent=slider.value+'%';
    audio.mix();
    profile.save();
  });
  content.addEventListener('change',event=>{
    if (event.target.dataset.volume==='effectVolume') beep([660,880],'triangle');
  });

  function updateMenu() {
    setText('balance',profile.bank);
    $('storageWarning').hidden=profile.available;
    $('tasks').classList.toggle('dot',profile.hasReward);
    $('shop').classList.toggle('dot',Object.keys(upgrades).some(k=>profile.cost(k)<=profile.bank));
    $('audio').title=profile.sound ? 'Выключить звук' : 'Включить звук';
    $('audio').setAttribute('aria-pressed',String(profile.sound));
    Art.stamp($('audio').firstElementChild,profile.sound?'sound':'muted');
    document.querySelectorAll('[data-mode]').forEach((el,i)=>{
      el.setAttribute('aria-pressed',String(i===profile.mode));
      el.title = modes[i].points + ' очков за звезду';
    });
  }
  function showPage(name,title,html) {
    const scroll = page===name ? modal.scrollTop : 0;
    page=name;
    setText('heading',title);
    content.innerHTML=html;
    Art.decorate(content);
    $('close').hidden=state==='over';
    if (!modal.open) modal.showModal();
    modal.scrollTop=scroll;
  }
  function closePage() {
    if (state==='paused' && page==='bag') showPause();
    else if (state==='paused') resume();
    else if (state==='over') home();
    else {
      modal.close();
      page='';
      updateMenu();
    }
  }
  function volumeControls() {
    const slider=(key,label)=>`<label class="volume">${label}
      <input type="range" min="0" max="100" value="${profile[key]}" data-volume="${key}">
      <output>${profile[key]}%</output></label>`;
    return '<div class="levels">'+slider('musicVolume','Музыка')+slider('effectVolume','Эффекты')+'</div>'+
      button('sound',icon(profile.sound?'sound':'muted')+(profile.sound?'Выключить':'Включить')+' звук');
  }
  function mixer() {
    showPage('mixer','Звук',volumeControls()+button('back','Готово','primary'));
  }
  function bag(message='') {
    const items=profile.bag;
    const cards=Object.entries(Rules.recipes).map(([key,recipe])=>{
      const possible=Rules.craft(items,key)!==null;
      const full=items[key]===Rules.stackLimit;
      const effect=key==='haste'?'Скорость манёвра +60%, очки +25%':'Искры и отражённые лучи бьют вдвое сильнее';
      const cost=(part,value)=>`<span class="${items[part]<value?'shortage':''}">${icon(part)} ${value}</span>`;
      return `<article class="recipe">
        <div class="line">${icon(key)}<div><b>${recipe.name}</b> · ${recipe.seconds} с</div><strong>×${items[key]}</strong></div>
        <small>${effect}</small>
        <div class="line"><div class="ingredients">${cost('feather',recipe.feather)} + ${cost('crystal',recipe.crystal)}</div>
        <button class="primary" data-craft="${key}" aria-label="Создать · ${recipe.name}" ${possible?'':'disabled'}>${full?'Полон':'Создать'}</button></div>
      </article>`;
    }).join('');
    showPage('bag','Рюкзак',
      `<div class="materials"><span>${icon('feather')} Перья <b>${items.feather}</b></span>
        <span>${icon('crystal')} Кристаллы <b>${items.crystal}</b></span></div>
       <small class="hint">Перо за каждые 5 звёзд, кристалл за каждый разбитый метеорит.</small>
       <div class="divider">Крафт</div>`+cards+
      `<small class="hint feedback" role="status">${message||'Используй зелья в полёте кнопками на экране или клавишами 1 и 2.'}</small>`+
      button('back',state==='paused'?'Вернуться к паузе':'В меню'));
  }
  function useItem(key) {
    if (state!=='playing' || flight.buffLeft(key)>0) return;
    if (flight.consume(key)) updateHud();
    else { pause(); bag('Зелье закончилось. Здесь его можно создать.'); }
  }
  function guide() {
    const instructions = [
      ['cat'+profile.coat+'0','Управляй высотой стрелками ↑ и ↓, W и S, мышью или пальцем. Быстрый свайп вверх или вниз перемещает кота на одну полосу.'],
      ['star','Звезда выпускает искру в ближайший метеорит. Три секунды без звезды или удар прерывают серию. Каждая пятая искра в серии наносит двойной урон.'],
      ['meteor','У метеорита 2 жизни. За его уничтожение получишь кристалл и от 50 очков. За каждые 5 звёзд дают перо. Из материалов в рюкзаке можно создать зелья.'],
      ['spark','Звезда даёт 10, 15 или 20 базовых очков в зависимости от сложности. Серия и сектор прибавляют до 50% каждый. Десять обычных звёзд дают 6 с звездопада с двойными очками за звёзды.'],
      ['haste','Ускорение (1) на 8 с повышает скорость манёвра на 60% и очки за звёзды и попадания на 25%.'],
      ['power','Двойной урон (2) усиливает искры и отражённые лучи на 10 с. Нажми на зелье внизу экрана, чтобы использовать его.'],
      ['shield','Пробел, кнопка «Щит» или свайп вправо включают защиту на '+secondsLabel(shieldRules.duration(profile.levels.duration))+'. Затем щит заряжается '+secondsLabel(shieldRules.cooldown(profile.levels.cooldown))+'.'],
      ['recharge','Щит на поле включает готовую защиту. Во время защиты или зарядки он даёт 5 звёзд.'],
      ['keeper','Сектор длится 25 секунд. В каждом третьем секторе отражай лучи Стража щитом. За победу получишь 50 звёзд и 500 очков.'],
      ['book','Забирай награды за задания и трать звёзды на улучшения. На паузе (Esc) можно открыть рюкзак и настроить звук.']
    ];
    showPage('guide','Как играть',`<div class="explain">${instructions.map(([key,text])=>icon(key)+'<p>'+text+'</p>').join('')}</div>`+button('back','Понятно','primary'));
  }

  function ranking() {
    const rows=profile.best.map((row,i)=>`<b>${i+1}</b><span>${modes[row.mode].name}</span><span>${timeText(row.seconds)}</span><b>${row.score}</b>`).join('');
    showPage('ranking','Топ-5 полётов', rows ?
      `<div class="inset"><div class="ranks"><small>№</small><small>Режим</small><small>Время</small><small>Очки</small>${rows}</div></div>`+
      button('back','В меню') :
      '<p class="hint">Здесь появятся пять лучших результатов после первых полётов.</p>'+button('back','В меню'));
  }
  function shop() {
    const locked = unlocks[preview]>profile.completed;
    const priceTag = (key,price) => price===undefined ? '<small>Максимум</small>' :
      `<button data-buy="${key}" class="primary" aria-label="Улучшить: ${upgrades[key].name} за ${price}" ${price>profile.bank?'disabled':''}>${icon('star')}${price}</button>`;
    const rows = Object.entries(upgrades).map(([key,item])=>{
      const level=profile.levels[key], max=item.prices.length;
      return `<div class="line">${icon(item.icon)}<div><b>${item.name}</b><small>${level}/${max} · ${item.info(level)}</small></div>${priceTag(key,profile.cost(key))}</div>`;
    }).join('');
    showPage('shop','Прокачка',line('В запасе',stars(profile.bank))+rows+
      `<div class="divider">Окрас кота</div><div class="coats">
        <button data-action="prev" aria-label="Предыдущий окрас">‹</button>
        ${icon('cat'+preview+'0')}<div><b>${coats[preview]}</b><small>${locked?'Задания: '+profile.completed+'/'+unlocks[preview]:preview===profile.coat?'Выбран':'Доступен'}</small></div>
        <button data-action="next" aria-label="Следующий окрас">›</button></div>`+
      (!locked && preview!==profile.coat ? button('wear','Выбрать окрас','primary') : button('back','В меню')));
  }
  function tasks() {
    const rows=Object.entries(missions).map(([key,job])=>{
      const {count,rank}=profile.jobs[key], max=profile.goal(key);
      return `<div class="inset"><div class="line"><div><b>${job.label}</b><small>${count} из ${max}</small></div>
        <button data-claim="${key}" class="primary" aria-label="Забрать награду за задание: ${job.label}" ${count===max?'':'disabled'}>+${job.prize(rank)} ${icon('star')}</button></div>
        <div class="track"><div style="width:${100*count/max}%"></div></div></div>`;
    }).join('');
    const next=unlocks.findIndex(n=>n>profile.completed);
    showPage('tasks','Задания',line('Выполнено: '+profile.completed,stars(profile.bank))+rows+
      '<p class="hint">Забери награду, чтобы открыть следующее задание. '+
      (next===-1?'Открыты все окрасы!':'Окрас «'+coats[next]+'» за '+unlocks[next]+' '+(['','задание','','','задания'][unlocks[next]] || 'заданий')+'.')+'</p>'+button('back','В меню'));
  }

  function resetInput() {
    keys.clear();
    touch=null;
    if (flight) flight.target=null;
  }
  function home() {
    resetInput();
    state='menu';
    page='';
    flight=null;
    modal.close();
    $('menu').hidden=$('toolbar').hidden=false;
    $('hud').hidden=true;
    sky.paint(width,height,0);
    updateMenu();
  }
  function start() {
    if (state!=='menu' && state!=='over') return;
    modal.close();
    page='';
    $('menu').hidden=$('toolbar').hidden=true;
    $('hud').hidden=false;
    $('banner').hidden=true;
    bannerUntil=0;
    particles=[];
    lastHp=-1;
    flight=new Flight(profile,width,height,signal);
    resetInput();
    state='playing';
    sky.paint(width,height,0);
    lastTime=performance.now();
    updateHud();
    audio.unlock();
    audio.setPlaying(true,true);
    beep([392,523,659,784]);
  }
  function pause() {
    if (state!=='playing') return;
    state='paused';
    resetInput();
    profile.save();
    audio.setPlaying(false);
    showPause();
  }
  function showPause() {
    showPage('paused','Пауза',
      '<div class="inset">'+line('Сектор '+(flight.sector+1),regions[flight.region])+line('Время',timeText(flight.seconds))+line('Очки',flight.score)+line('Звёзды за полёт',stars(flight.loot))+'</div>'+
      button('resume',icon('play')+'Продолжить','primary big')+
      button('bag',icon('bag')+'Рюкзак и крафт')+volumeControls()+
      button('finish','Завершить полёт'));
  }
  function resume() {
    if (state!=='paused') return;
    modal.close();
    page='';
    state='playing';
    updateHud();
    audio.setPlaying(true);
    lastTime=performance.now();
  }
  function end() {
    if (!['playing','paused'].includes(state)) return;
    state='over';
    audio.setPlaying(false);
    resetInput();
    const {seconds,score,loot,hp,sector}=flight;
    const previous=profile.record(score,Math.floor(seconds));
    const record=score>previous;
    beep(record?[523,659,784,1047]:[392,330,262],'triangle',.16);
    showPage('over',hp?'Полёт завершён':'Жизни закончились',
      `<div class="inset"><small class="hint">Итоговый счёт</small><div class="result">${score}</div>
       <div class="summary">${record?'Новый рекорд! Было: '+previous:'Лучший результат: '+previous}</div></div>`+
      line('Режим',modes[profile.mode].name)+line('Сектор '+(sector+1),timeText(seconds))+line('Собрано звёзд',stars(loot))+
      line('Материалы',icon('feather')+' '+flight.materials.feather+'　'+icon('crystal')+' '+flight.materials.crystal)+
      (profile.hasReward?'<p class="hint">В «Заданиях» ждёт награда!</p>':'')+
      button('again','Играть снова','primary big')+button('home','В меню'));
  }
  function toggleAudio() {
    profile.sound=!profile.sound;
    audio.unlock();
    audio.mix();
    profile.save();
    updateMenu();
    beep([660,880]);
    if (page==='paused' || page==='mixer') {
      const btn=content.querySelector('[data-action="sound"]');
      btn.innerHTML=icon(profile.sound?'sound':'muted')+(profile.sound?'Выключить':'Включить')+' звук';
      Art.decorate(btn);
    }
  }
  const actions={
    back:closePage, resume, bag, sound:toggleAudio, finish:end, again:start, home,
    prev:()=>{ preview=(preview+coats.length-1)%coats.length; shop(); },
    next:()=>{ preview=(preview+1)%coats.length; shop(); },
    wear:()=>{ if (profile.completed>=unlocks[preview]) profile.coat=preview; profile.save(); shop(); }
  };
  content.addEventListener('click',event=>{
    const target=event.target.closest('button');
    if (!target || target.disabled) return;
    const {buy,claim,craft,action}=target.dataset;
    if ((buy || claim || craft) && event.detail>1) return;
    if (craft && profile.craft(craft)) {
      beep([523,784,1047],'triangle');
      bag('Готово! «'+Rules.recipes[craft].name+'» в рюкзаке · '+profile.bag[craft]+' шт.');
      return;
    }
    if (buy) { profile.buy(buy); beep([660,880,1100]); shop(); }
    else if (claim) { profile.claim(claim); beep([784,1047]); tasks(); }
    else if (action) actions[action]();
  });
  $('close').onclick=closePage;
  modal.oncancel=event=>{ event.preventDefault(); closePage(); };
  $('audio').onclick=toggleAudio;
  $('mixer').onclick=mixer;
  $('bag').onclick=()=>bag();
  for (const key of Object.keys(Rules.recipes)) $(key).onclick=()=>useItem(key);
  $('ranking').onclick=ranking;
  $('guide').onclick=guide;
  $('shop').onclick=()=>{ preview=profile.coat; shop(); };
  $('tasks').onclick=tasks;
  $('start').onclick=start;
  $('pause').onclick=pause;
  $('shield').onclick=()=>{ if (state==='playing') flight.activateShield(); };
  document.querySelectorAll('[data-mode]').forEach((el,i)=>{
    el.onclick=()=>{ profile.mode=i; profile.save(); updateMenu(); beep([392+90*i]); };
  });

  function aim(y) {
    if (state==='playing') flight.target=clamp((y-flight.top)/flight.range,0,1);
  }
  field.addEventListener('pointermove',event=>{
    if (event.pointerType!=='touch') aim(event.clientY);
  });
  field.addEventListener('pointerdown',event=>{
    if (event.pointerType!=='touch') aim(event.clientY);
  });

  // Следим за первым пальцем. Вторым можно нажимать на зелья и щит.
  field.addEventListener('touchstart',event=>{
    if (state!=='playing' || touch) return;
    event.preventDefault();
    const finger=event.changedTouches[0];
    touch={id:finger.identifier,x:finger.clientX,y:finger.clientY,at:event.timeStamp,start:flight.user.y};
  },{passive:false});
  field.addEventListener('touchmove',event=>{
    if (!touch || state!=='playing') return;
    event.preventDefault();
    const finger=Array.from(event.changedTouches).find(t=>t.identifier===touch.id);
    if (!finger) return;
    const dx=finger.clientX-touch.x, dy=finger.clientY-touch.y;
    if (Math.abs(dy)>=Math.abs(dx) || event.timeStamp-touch.at>350) aim(finger.clientY);
  },{passive:false});
  field.addEventListener('touchend',event=>{
    if (!touch || state!=='playing') return;
    const finger=Array.from(event.changedTouches).find(t=>t.identifier===touch.id);
    if (!finger) return;
    const move=Rules.swipe(finger.clientX-touch.x,finger.clientY-touch.y,event.timeStamp-touch.at);
    if (move==='shield') flight.activateShield();
    else if (move==='up' || move==='down') flight.target=clamp(touch.start+(move==='up'?-.24:.24),0,1);
    else aim(finger.clientY);
    touch=null;
  });
  field.addEventListener('touchcancel',()=>{ touch=null; });

  document.addEventListener('keydown',event=>{
    audio.unlock();
    if (event.code==='Escape') {
      event.preventDefault();
      if (event.repeat) return;
      if (modal.open) closePage();
      else pause();
      return;
    }
    if (state!=='playing') return;
    if (['Digit1','Digit2','Numpad1','Numpad2'].includes(event.code) && !event.repeat) {
      useItem(event.code.endsWith('1')?'haste':'power');
    }
    if (['ArrowUp','ArrowDown','KeyW','KeyS','Space'].includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
      if (event.code==='Space' && !event.repeat) flight.activateShield();
    }
  });
  document.addEventListener('keyup',event=>keys.delete(event.code));
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });
  window.addEventListener('pagehide',()=>profile.save());

  function resize() {
    width=innerWidth;
    height=innerHeight;
    const ratio=Math.min(2,devicePixelRatio || 1);
    field.width=Math.round(width*ratio);
    field.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.imageSmoothingEnabled=false;
    sky.paint(width,height,flight?.region || 0);
    if (flight) {
      flight.resize(width,height);
      particles=[];
      renderFlight();
    }
  }
  window.addEventListener('resize',resize);

  function banner(text,duration=1.75) {
    setText('banner',text);
    $('banner').hidden=false;
    bannerUntil=flight.seconds+duration;
  }
  function signal(type,item,points) {
    if(type==='sector') {
      sky.paint(width,height,flight.region);
      if (flight.keeper) banner('Страж! Отражай лучи щитом',2.9);
      else banner(regions[flight.region]);
      beep([659,784,988]);
    }
    if(type==='shower') { banner('Звездопад! Очки за звёзды ×2'); beep([523,659,784,1047]); }
    if(type==='shield') {
      if (item) banner('Щит на '+secondsLabel(flight.shieldDuration));
      beep([587,784,1175],'triangle');
    }
    if(type==='spare') { banner('Запасной щит · +5 звёзд'); beep([784,1047],'triangle'); }
    if(type==='haste' || type==='power') {
      banner(Rules.recipes[type].name+' · '+Rules.recipes[type].seconds+' с',1.2);
      beep(type==='haste'?[523,784,1047]:[330,494,659],'triangle');
    }
    if(type==='star') beep([1047,1319],'triangle',.06);
    if(type==='hit') beep([147,98,65],'sawtooth',.1);
    if(type==='break') beep([165,330],'triangle');
    if(type==='target') beep([294,294],'triangle',.12);
    if(type==='reflect') beep([587,784,988]);
    if(type==='victory') { banner('Страж побеждён! +50 звёзд и 500 очков',2.5); beep([659,784,988,1319]); }
    if(!item) return;
    const x=flight.px(item), y=flight.py(item);
    if (type==='feather' || type==='crystal') {
      particles.push({x:x+flight.unit*.6,y:y+flight.unit*.4,vx:36,vy:42,sprite:type,life:.85});
      return;
    }
    if (type==='spark') {
      if (!reduced) particles.push({x,y,vx:0,vy:0,fromX:flight.px(flight.user),fromY:flight.py(flight.user),beam:true,hot:points>1,life:.22});
      return;
    }
    if (type==='victory' || type==='break') {
      particles.push({x,y,vx:0,vy:0,boom:true,size:flight.unit*(type==='victory'?3:1.8),life:.42});
    }
    const color={victory:'#ffdf77',hit:'#ff7892',break:'#ff9b59',star:'#fff57d',shield:'#6dfdff',spare:'#fff57d',reflect:'#66ffe1'}[type];
    if (!reduced) {
      for(let i=0;i<10;i++) particles.push({x,y,vx:(Math.random()-.5)*230,vy:(Math.random()-.6)*220,color,life:.48});
    }
    if(points) particles.push({x,y:y-18,vx:12,vy:-55,color,life:.63,text:'+'+points});
  }
  function updateHud() {
    const f=flight;
    setText('score',f.score);
    $('combo').hidden=f.combo<2;
    if (f.combo>=2) setText('combo','Серия · '+f.combo);
    for (const [key,recipe] of Object.entries(Rules.recipes)) {
      const time=f.buffLeft(key);
      const count=profile.bag[key];
      $(key).disabled=time>0;
      $(key).classList.toggle('spent',!time && !count);
      const shortcut=touchScreen.matches?'':'['+recipe.key+']  ';
      setText(key+'Status',time ? secondsLabel(Math.ceil(time*10)/10) : count?shortcut+'×'+count:'Крафт');
    }
    setText('loot',f.loot);
    setText('time',timeText(f.seconds));
    setText('stage','Сектор '+(f.sector+1));
    $('route').style.width=(f.seconds%sectorLength/sectorLength*100)+'%';
    $('energy').style.width=100*(f.shower?f.shower/showerLength:f.charge/fullCharge)+'%';
    setText('charge',f.shower? Math.ceil(f.shower)+' с':f.charge+'/'+fullCharge);
    $('shield').disabled=!f.shieldReady;
    $('shield').classList.toggle('active',f.shieldLeft>0);
    const status=f.shieldLeft>0 ? 'Активен · '+secondsLabel(Math.ceil(f.shieldLeft*10)/10)
      : f.cooldown>0 ? 'Зарядка · '+secondsLabel(Math.ceil(f.cooldown)) : '';
    setText('shieldStatus',status);
    if (f.hp!==lastHp) {
      $('lives').innerHTML=icon('heart').repeat(f.hp)+icon('empty').repeat(f.capacity-f.hp);
      $('lives').setAttribute('aria-label','Жизни: '+f.hp+' из '+f.capacity);
      Art.decorate($('lives'));
      lastHp=f.hp;
    }
    if (f.seconds>=bannerUntil) $('banner').hidden=true;
  }
  function renderHero() {
    const c=$('hero').getContext('2d');
    const t=reduced?0:clock;
    c.clearRect(0,0,122,32);
    c.imageSmoothingEnabled=false;
    const y=16+Math.sin(t*3)*1.4;
    for(let i=0;i<11;i++) {
      c.fillStyle=['#ffbb64','#ff819b','#ffefd0'][i%3];
      c.globalAlpha=1-i/13;
      c.fillRect(46-i*2,Math.round(y+Math.sin(t*4-i*.3)*2+((i*7)%11)-4),i%3+1,1);
    }
    c.globalAlpha=1;
    Art.frame(c,'cat'+profile.coat,62,y,44,t*12);
    for(const [x,sy,size] of [[17,17,10],[100,13,12],[29,7,5],[90,25,5],[111,21,4],[8,9,4]]) {
      Art.draw(c,size>5?'star':'spark',x,sy+Math.sin(t*2+x),size);
    }
  }
  function renderKeeper(f) {
    const enemy=f.keeper;
    if (!enemy || (!enemy.hp && !enemy.flash)) return;
    const u=f.unit, x=f.px(enemy), y=f.py(enemy);
    if (enemy.flash || enemy.locked) {
      ctx.fillStyle=enemy.flash && enemy.reflected?'#8dfffb':'#ff466b';
      ctx.globalAlpha=.25;
      ctx.fillRect(0,y-u*.65,x,u*1.3);
      ctx.globalAlpha=1;
      if (enemy.flash) {
        ctx.fillRect(0,y-u*.19,x,.38*u);
        ctx.fillStyle='#fff4cb';
        ctx.fillRect(0,y-2,x,4);
      } else {
        for(let i=0;i<x;i+=22) ctx.fillRect(i,y-2,14,4);
      }
    }
    Art.frame(ctx,'keeper',x,y,u*1.93,reduced?0:f.seconds*(enemy.locked?18:7));
    Art.draw(ctx,'heart',x-.24*u,y-.92*u,u*.4);
    Art.draw(ctx,enemy.hp>1?'heart':'empty',x+.24*u,y-.92*u,u*.4);
  }
  function renderFlight() {
    const f=flight, u=f.unit, t=f.seconds;
    const x=f.px(f.user), y=f.py(f.user);
    ctx.fillStyle='#15113f26';
    ctx.fillRect(0,0,width,height);
    for(const item of f.items) {
      const a=f.px(item), b=f.py(item);
      if (item.type==='rock') {
        for (let i=1;i<=6;i++) {
          ctx.fillStyle=i%2?'#ff784b':'#ffd263';
          ctx.globalAlpha=(7-i)*.12;
          ctx.fillRect(a+u*i*.13,b+u*.2*Math.sin(i+t*9)-u*.18,u*(1-i*.11),u*.3);
        }
        ctx.globalAlpha=1;
        Art.frame(ctx,'meteor',a,b,u*1.15,reduced?0:t*6+item.phase);
        if (item.hp===1) Art.draw(ctx,'spark',a,b,u*.46);
      } else {
        if (item.type==='star') Art.frame(ctx,'star',a,b,u*.83,reduced?0:t*9+item.phase);
        else Art.draw(ctx,item.type,a,b,u*1.12);
        Art.draw(ctx,'spark',a+u*.4,b-u*.36,u*(.19+.08*Math.sin(t*6+item.phase)));
      }
    }
    renderKeeper(f);
    const fast=f.buffLeft('haste')>0, powered=f.buffLeft('power')>0;
    for(let i=0;i<(fast?24:14);i++) {
      const phase=(t*(fast?3:1.9)+i/(fast?24:14))%1;
      ctx.fillStyle=fast?'#76ffbd':powered?'#ff5985':f.shieldLeft?'#75fffa':f.shower?'#ffe468':i%2?'#ff9b76':'#ffdfb3';
      ctx.globalAlpha=1-phase;
      const scale=u*.14*(1-phase);
      ctx.fillRect(x-u*(.67+phase*(fast?3:1.6)),y+u*(.22*Math.sin(i*4+phase*2)),scale*2,scale);
    }
    ctx.globalAlpha=1;
    if(f.shieldLeft>0) {
      ctx.beginPath();
      ctx.arc(x,y,u*1.04,0,2*Math.PI);
      ctx.fillStyle='#7effee3d';
      ctx.fill();
      ctx.strokeStyle='#85ffff';
      ctx.lineWidth=3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x,y,u*1.12,-Math.PI/2,Math.PI*(2*f.shieldLeft/f.shieldDuration-.5));
      ctx.strokeStyle='#fff7a6';
      ctx.stroke();
    }
    if (f.invulnerable && !reduced && Math.floor(t*9)%2) ctx.globalAlpha=.42;
    Art.frame(ctx,'cat'+profile.coat,x,y,u*1.95,reduced?0:t*(fast?20:13));
    ctx.globalAlpha=1;
    if(f.invulnerable>1.45 && !reduced) {
      ctx.fillStyle='#ff326030';
      ctx.fillRect(0,0,width,height);
    }
    for (const p of particles) {
      ctx.globalAlpha=Math.min(1,p.life*3);
      ctx.fillStyle=p.color;
      if (p.beam) {
        ctx.globalAlpha=p.life/.22;
        ctx.beginPath();
        ctx.moveTo(p.fromX,p.fromY);
        ctx.lineTo(p.x,p.y);
        ctx.strokeStyle=p.hot?'#ff91cf':'#fff598';
        ctx.lineWidth=p.hot?4:2;
        ctx.stroke();
        Art.draw(ctx,'spark',p.x,p.y,u*.6);
      } else if (p.boom) {
        Art.frame(ctx,'explosion',p.x,p.y,p.size,Math.min(7,(.42-p.life)*8/.42));
      } else if (p.sprite) {
        Art.draw(ctx,p.sprite,p.x,p.y,u*.52);
      } else if (p.text) {
        ctx.font='20px Russo, Arial';
        ctx.strokeStyle='#302456';
        ctx.lineWidth=4;
        ctx.strokeText(p.text,p.x,p.y);
        ctx.fillText(p.text,p.x,p.y);
      } else ctx.fillRect(p.x,p.y,5,5);
    }
    ctx.globalAlpha=1;
  }

  // Единственный цикл кадров. Длинный кадр разбивается на шаги до 1/120 с,
  // чтобы столкновения не пропускались даже на медленном устройстве.
  function tick(now) {
    const dt=clamp((now-lastTime)/1000,0,.08);
    lastTime=now;
    if (state==='playing' || state==='menu') {
      clock+=dt;
      ctx.clearRect(0,0,width,height);
      sky.flicker(ctx,width,height,reduced?0:clock);
      if (state==='menu') {
        renderHero();
      } else {
        audio.schedule();
        const direction=Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW'));
        let remaining=dt;
        while (remaining>0 && flight.hp) {
          const step=Math.min(remaining,1/120);
          flight.update(step,direction);
          remaining-=step;
        }
        particles=particles.filter(p=>{
          p.x+=p.vx*dt;
          p.y+=p.vy*dt;
          p.life-=dt;
          return p.life>0;
        });
        renderFlight();
        updateHud();
        if (!flight.hp) end();
      }
    }
    requestAnimationFrame(tick);
  }
  Art.decorate(document);
  Art.title($('logo'));
  resize();
  updateMenu();
  requestAnimationFrame(tick);
})();
