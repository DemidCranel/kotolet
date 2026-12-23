'use strict';

// Расчёты без обращения к DOM, часам, хранилищу и генератору случайных чисел.
const Rules = (() => {
  const recipes = {
    haste: { name:'Ускорение', seconds:8, feather:2, crystal:1, key:'1' },
    power: { name:'Двойной урон', seconds:10, feather:1, crystal:2, key:'2' }
  };
  const stackLimit = 9;
  const clamp = (n, min, max) => Math.min(max,Math.max(min,n));

  function craft(bag, key) {
    const item=recipes[key];
    if (!Object.hasOwn(recipes,key) || bag[key]>=stackLimit ||
        bag.feather<item.feather || bag.crystal<item.crystal) return null;
    return {...bag, feather:bag.feather-item.feather, crystal:bag.crystal-item.crystal, [key]:bag[key]+1};
  }

  function overlaps(dx,dy,radius) {
    return dx*dx+dy*dy <= radius*radius;
  }

  // Защищаем проход и при низком экране в альбомной ориентации.
  function gate(gap, height, unit) {
    const lanes=[];
    for (let i=0;i<5;i++) {
      if (i===gap || height>unit*5 || Math.abs(i-gap)>1) {
        lanes.push({type:i===gap?'star':'rock',y:.02+i*.24});
      }
    }
    return lanes;
  }

  function nextCombo(current, elapsed) {
    return elapsed<=3 ? current+1 : 1;
  }
  // Каждая пятая искра в серии наносит критический удар.
  function damage(source, powered, combo) {
    const base=source==='shield' ? 2 : 1;
    const critical=source==='spark' && combo>0 && combo%5===0;
    return base*(critical?2:1)*(powered?2:1);
  }
  // Серия и номер сектора дают до 50% каждый. Округляем только в конце.
  function points(base, sector, combo, shower=false, haste=false) {
    const route=1+.05*clamp(sector,0,10);
    const chain=1+.05*clamp(combo-1,0,10);
    return Math.round(base*route*chain*(shower?2:1)*(haste?1.25:1));
  }

  function movement(y, target, direction, dt, haste) {
    const speed=(target===null?1.05:1.65)*dt*(haste?1.6:1);
    const change=target===null ? direction*speed : clamp(target-y,-speed,speed);
    return clamp(y+change,0,1);
  }

  function swipe(dx,dy,ms) {
    if (ms>350) return 'drag';
    if (dx>=55 && dx>Math.abs(dy)*1.6) return 'shield';
    if (Math.abs(dy)>=36 && Math.abs(dy)>Math.abs(dx)*1.25) return dy<0?'up':'down';
    return 'drag';
  }

  return { recipes, stackLimit, clamp, craft, overlaps, gate, nextCombo, damage, points, movement, swipe };
})();
if (typeof module!=='undefined' && module.exports) module.exports=Rules;
