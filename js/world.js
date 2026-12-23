'use strict';

// Фон пересчитывается только при смене сектора или размера окна.
class Landscape {
  constructor(canvas) {
    this.canvas = canvas;
    this.stars = [];
  }

  paint(width, height, region) {
    const scale = Math.max(2, Math.round(Math.min(width / 430, height / 260)));
    const w = this.canvas.width = Math.ceil(width / scale);
    const h = this.canvas.height = Math.ceil(height / scale);
    const ctx = this.canvas.getContext('2d');
    const colors = [
      ['#111546','#32318b','#7954c2','#e979b1','#ffb379','#fff1ac'],
      ['#090e2e','#151e5a','#334194','#6558ad','#c281ce','#ffc3bd'],
      ['#071641','#153478','#246ca2','#57b9ca','#95f4d1','#ffecb1'],
      ['#241758','#6538a0','#b25abd','#fa8099','#ffaf70','#fff2a7']
    ][region];
    // Один и тот же пейзаж остаётся на месте при смене освещения.
    let seed = 2886;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const rect = (x,y,a,b,color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(a), Math.ceil(b));
    };
    const horizon = Math.floor(h * .86);
    const gradient = ctx.createLinearGradient(0,0,0,horizon);
    colors.forEach((c,i) => gradient.addColorStop([0,.3,.57,.76,.91,1][i],c));
    rect(0,0,w,h,gradient);
    this.stars = [];
    for (let i=0; i<w*h/340; i++) {
      const x = Math.floor(random()*w), y = Math.floor(random()*h*.71);
      rect(x,y,1,1, ['#ffc0df98','#c0c5ff94','#ffffff93','#7363c1'][i%4]);
      if (i%11 === 0) this.stars.push({x:x*width/w,y:y*height/h,phase:random()*6.28});
    }
    const radius = Math.round(Math.min(w*.053,h*.078));
    const mx = Math.round(w*.802), my = Math.floor(h*(width<660 ? .142 : .246));
    const glow = ctx.createRadialGradient(mx,my,0,mx,my,radius*3.4);
    glow.addColorStop(0,'#fff1b958');
    glow.addColorStop(1,'#ffa2ea00');
    rect(0,0,w,h,glow);
    for (let y=-radius;y<=radius;y++) {
      for(let x=-radius;x<=radius;x++) {
        if (x*x+y*y > radius*radius) continue;
        if (region !== 3 && (x-radius*.52)**2+(y+radius*.35)**2 < (radius*.95)**2) continue;
        rect(mx+x,my+y,1,1, y>radius*.55 ? '#ffdb9e' : '#fff4c9');
      }
    }

    // Неровные края облаков образованы пересечением округлых куполов.
    function cloud(x,y,size,tones) {
      const bumps = Array.from({length:10},(_,i) => ({
        x: (i/9-.5)*size*1.65, r: (.13+random()*.28)*size*(i===0||i===9 ? .55 : 1)
      }));
      for (let i=-size; i<size; i++) {
        let top = 0;
        for (const bump of bumps) {
          const distance = bump.r*bump.r - (i-bump.x)**2;
          if (distance>0) top = Math.max(top, Math.sqrt(distance));
        }
        if (top<1) continue;
        const border = Math.floor(top*.77);
        const rim = Math.min(border, 1+Math.floor((1+Math.sin(i*.32))*size*.022));
        rect(x+i,y-border,1,border+1,tones[0]);
        rect(x+i,y-border+rim,1,border-rim+1,tones[1]);
        const under = Math.floor(border*.55+Math.cos(i*.2)*size*.033);
        if (under>0) rect(x+i,y-under,1,under+1,tones[2]);
      }
      for (let i=0;i<12;i++) rect(x+(random()-.6)*size*2, y+random()*size*.12, random()*size*.5+2, 1, tones[i%3]);
    }
    const cloudy = region === 2 ? ['#b7f8ef','#60ced7','#58aec5'] : ['#ffce9c','#ff9b9d','#ee83ad'];
    const high = region === 2 ? ['#9fdffc','#518ac3','#406bb2'] : ['#ee9bdd','#a06cce','#875dc0'];
    const low = region === 2 ? ['#78cadd','#4770af','#47569d'] : ['#ffb5aa','#df78b2','#ab61ad'];
    if (region === 1) ctx.globalAlpha = .5;
    const size = Math.min(w*.25,h*.48);
    cloud(w*.05, h*.45, size*.72, high);
    cloud(w*.94, h*.5, size*.82, high);
    cloud(w*.22, h*.71, size*.76, cloudy);
    cloud(w*.72, h*.72, size*.87, cloudy);
    cloud(-size*.07,h*.7,size,low);
    cloud(w*.999,h*.7,size,low);
    ctx.globalAlpha = 1;
    // Озеро, отражение, дальние горы и ближние склоны.
    rect(0,horizon,w,h-horizon,colors[2]);
    for (let i=0;i<220;i++) {
      rect(w*random(), horizon+random()*(h-horizon), 1+random()*15, 1, [colors[3],colors[1],colors[2]][i%3]);
    }
    for (let i=0;i<48;i++) rect(w*.5+(random()-.58)*w*.16,horizon+random()*(h-horizon),random()*13,1,colors[4]);
    function tree(x,y,size,ink) {
      rect(x,y-size,1,size+2,ink);
      for (let j=1; j<size; j++) {
        const span = Math.floor((j*.22)*(j%4===0?.58:1));
        rect(x-span,y-size+j,2*span+1,1,ink);
      }
    }
    function ridge(layer,ink,base,amplitude) {
      let jitter=0;
      for(let x=0;x<w;x++) {
        const u=x/w;
        jitter = jitter*.91 + (random()-.5)*1.75;
        const profile = Math.abs(2*u-1)**1.3 + .14*Math.sin(22*u+layer) + .07*Math.sin(59*u+layer*8);
        const y=Math.floor(h*(base-amplitude*profile)+jitter);
        const bottom=layer<2 ? horizon+layer*3 : h;
        if (y>bottom) continue;
        rect(x,y,1,bottom-y,ink);
        if (layer===1 && random()<.12) rect(x,y+3+random()*4,1,1,'#ffc78a');
        if (layer>1 && random()<.42) tree(x,y+1,Math.floor((.2+random())*h*(layer===3?.077:.032)),ink);
      }
    }
    ridge(0, region===2?'#6277b4':'#ac60a3',.852,.21);
    ridge(1,'#633f91',.869,.16);
    ridge(2,'#342966',1.013,.245);
    ridge(3,'#19183f',1.088,.252);
    // Домик на берегу, светящиеся окна и дым из трубы.
    const cabinX = Math.round(w*.135), cabinY = Math.round(h*.898);
    const s = Math.max(1,Math.floor(Math.min(w/196,h/230)));
    const block = (x,y,a,b,color) => rect(cabinX+x*s,cabinY+y*s,a*s,b*s,color);
    block(-18,0,39,h,'#19183f');
    block(-10,-11,21,11,'#422452');
    block(-8,-19,3,8,'#20173e');
    for (let i=0;i<10;i++) {
      block(-13+i,-10-i,26-i*2,1,'#261947');
      block(-13+i,-11-i,2,1,'#ec7997');
    }
    for (const x of [-7,3]) {
      block(x,-7,4,4,'#ff9952');
      block(x,-7,4,2,'#ffea86');
      block(x+1,-7,1,4,'#9b4868');
    }
    block(-1,-14,2,2,'#ffcf68');
    for(let i=0;i<5;i++) block(-8-i*2,-22-i*2,3+i,1,'#ffcecd63');
    tree(cabinX+15*s,cabinY,27*s,'#19183f');
    tree(cabinX-14*s,cabinY+2,21*s,'#19183f');
  }

  flicker(ctx,w,h,t) {
    const dot = Math.max(1,Math.round(Math.min(w,h)/380));
    for (const star of this.stars) {
      ctx.globalAlpha = .58 + .4*Math.sin(t*2.2+star.phase);
      ctx.fillStyle = '#fffae0';
      ctx.fillRect(star.x-dot*2,star.y,dot*5,dot);
      ctx.fillRect(star.x,star.y-dot*2,dot,dot*5);
    }
    const dx = ((t*.12)%1)*1.65;
    if (dx < .67) {
      for(let i=0;i<22;i++) {
        ctx.globalAlpha = (1-i/22)*Math.sin(dx/.67*Math.PI);
        ctx.fillStyle='#fff5bf';
        ctx.fillRect(Math.round((w*(.63-dx))/dot+i*2)*dot, Math.round(h*(.04+dx*.5)/dot-i)*dot, dot*3, dot);
      }
    }
    ctx.globalAlpha=1;
  }
}
