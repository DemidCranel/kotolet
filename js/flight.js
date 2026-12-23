'use strict';

const regions = ['Закатные пики','Лунный лес','Северное сияние','Заря'];
const sectorLength = 25;
const fullCharge = 10;
const showerLength = 6;
const clamp = Rules.clamp;

// Координаты хранятся в долях поля. При повороте телефона полёт продолжается
// с прежних позиций. Расстояния для коллизий рассчитываются в пикселях.
class Flight {
  constructor(profile, width, height, signal) {
    this.profile = profile;
    this.mode = modes[profile.mode];
    this.signal = signal;
    this.seconds = this.score = this.loot = this.sector = this.charge = 0;
    this.shower = this.invulnerable = 0;
    this.combo=0;
    this.lastStar=-Infinity;
    this.buffUntil={haste:0, power:0};
    this.materials={feather:0, crystal:0};
    this.shieldUntil = this.shieldReadyAt = 0;
    this.shieldDuration = shieldRules.duration(profile.levels.duration);
    this.shieldCooldown = shieldRules.cooldown(profile.levels.cooldown);
    this.hp = this.capacity = 3 + profile.levels.health;
    this.user = {x:.18,y:.5};
    this.target = null;
    this.items = [];
    this.wave = 0;
    this.nextWave = .3;
    this.nextShield = 14;
    this.keeper = null;
    this.path = .5;
    this.resize(width,height);
    this.add('star',.44,.5);
    this.add('star',.52,.45);
    this.add('rock',.7,.75);
    this.add('star',.82,.35);
  }
  resize(width,height) {
    this.width=width;
    this.height=height;
    this.unit = clamp(Math.min(width*.088,height*.067),24,72);
    this.top = Math.min(height*.26,95) + this.unit*.4;
    const bottom=width<=660 ? Math.min(height*.33,121) : Math.min(height*.24,88);
    this.range = Math.max(1,height-this.top-bottom-this.unit*.5);
  }
  px(item) { return item.x*this.width; }
  py(item) { return this.top+item.y*this.range; }
  get speed() {
    return (.255 + Math.min(.185,this.seconds*.00125)) * this.mode.pace;
  }
  get region() { return this.sector % regions.length; }
  get shieldLeft() { return Math.max(0, this.shieldUntil-this.seconds); }
  get shieldReady() { return this.hp>0 && this.seconds>=this.shieldReadyAt; }
  get cooldown() { return this.shieldLeft>0 ? 0 : Math.max(0,this.shieldReadyAt-this.seconds); }
  add(type,x,y,drift=0) {
    this.items.push({type,x,y,origin:y,drift,hp:type==='rock'?2:1,phase:Math.random()*Math.PI*2,extra:this.shower>0});
  }
  buffLeft(key) { return Math.max(0,this.buffUntil[key]-this.seconds); }
  consume(key) {
    if (!Object.hasOwn(Rules.recipes,key) || !this.hp || this.buffLeft(key)>0 || !this.profile.bag[key]) return false;
    this.profile.bag[key]--;
    this.buffUntil[key]=this.seconds+Rules.recipes[key].seconds;
    this.profile.save();
    this.signal(key);
    return true;
  }
  gather(key) {
    this.materials[key]++;
    this.profile.bag[key]++;
    this.signal(key,this.user);
  }
  award(base,star=false) {
    const points=Rules.points(base,this.sector,this.combo,star && this.shower>0,this.buffLeft('haste')>0);
    this.score+=points;
    return points;
  }
  strike(rock,source) {
    const damage=Rules.damage(source,this.buffLeft('power')>0,this.combo);
    rock.hp-=damage;
    if (source==='spark') this.signal('spark',rock,damage);
    if (rock.hp>0) return;
    rock.gone=true;
    this.profile.advance('rocks');
    this.gather('crystal');
    this.signal('break',rock,this.award(50));
  }
  // Звезда посылает искру в ближайший метеорит впереди. Для выбора цели
  // достаточно одного прохода по активным объектам без сортировки массива.
  shoot() {
    let target, nearest=Infinity;
    for (const item of this.items) {
      if (item.gone || item.type!=='rock' || item.x<=this.user.x || item.x>1) continue;
      const distance=(item.x-this.user.x)**2+(item.y-this.user.y)**2;
      if (distance<nearest) { nearest=distance; target=item; }
    }
    if (target) this.strike(target,'spark');
  }
  activateShield(pickup) {
    // Для кнопки, пробела и бонуса действует один таймер игрового времени.
    // Перезарядка начинается только после того, как закончилась защита.
    if (!this.shieldReady) return false;
    this.shieldUntil=this.seconds+this.shieldDuration;
    this.shieldReadyAt=this.shieldUntil+this.shieldCooldown;
    this.signal('shield',pickup);
    return true;
  }

  // Одна волна занимает отдельную часть маршрута. В воротах оставляем просвет,
  // вокруг звезды обычной волны резервируем место для манёвра.
  spawn() {
    const rand = Math.random;
    this.wave++;
    this.path = clamp(this.path+(rand()-.5)*.65,.09,.91);
    if (this.shower>0) {
      this.add('star',1.06, .5+Math.sin(this.wave*.83)*.28);
      this.add('star',1.06, .5-Math.sin(this.wave*.83)*.28);
      return .32;
    }
    if (this.seconds>=this.nextShield) {
      this.add('shield',1.06,this.path);
      this.nextShield=this.seconds+17+rand()*4;
    } else if (this.sector>=1 && this.wave%5===0) {
      const gap = 1+Math.floor(rand()*3);
      for (const lane of Rules.gate(gap,this.range,this.unit)) this.add(lane.type,1.06,lane.y);
    } else {
      this.add('star',1.06,this.path);
      const safeDistance = Math.min(.38,Math.max(.23,1.45*this.unit/this.range));
      const lanes = [.02,.26,.5,.74,.98].filter(n=>Math.abs(n-this.path)>safeDistance);
      if (lanes.length) {
        // Иногда направляем препятствие на текущую высоту игрока.
        const aimed = this.wave%4===0 && Math.abs(this.user.y-this.path)>safeDistance;
        const y = aimed ? this.user.y : lanes[Math.floor(rand()*lanes.length)];
        const drift = this.sector>=1 && this.wave%3===0 && y>.1 && y<.9 ? .09 : 0;
        this.add('rock',1.06,y,drift);
        const alternatives = lanes.filter(n=>Math.abs(n-y)>.37);
        if (!this.keeper?.hp && alternatives.length && (this.sector>=2 || this.profile.mode===2) && rand()<.5) {
          this.add('rock',1.06,alternatives[0]);
        }
      }
      if (this.wave%3===0) this.add('star',1.06+this.speed*.35,clamp(this.path+.06,.08,.92));
    }
    return Math.max(.72,1.18-this.sector*.065)/this.mode.pace;
  }

  contact(item) {
    if (item.type==='star') {
      this.loot++;
      this.profile.bank++;
      this.profile.advance('stars');
      this.combo=Rules.nextCombo(this.combo,this.seconds-this.lastStar);
      this.lastStar=this.seconds;
      this.signal('star',item,this.award(this.mode.points,true));
      if (this.profile.addStarFragment()) this.gather('feather');
      this.shoot();
      // Звёзды, оставшиеся от предыдущего звездопада, не заряжают следующий.
      if (!item.extra && this.shower<=0 && ++this.charge===fullCharge) {
        this.charge=0;
        this.shower=showerLength;
        this.nextWave=0;
        this.add('star',.5,this.user.y);
        this.add('star',.76,this.user.y);
        this.signal('shower');
      }
    } else if (item.type==='shield') {
      if (!this.activateShield(item)) {
        this.loot+=5;
        this.profile.bank+=5;
        this.signal('spare',item);
      }
    } else if (this.shieldLeft>0) {
      this.strike(item,'shield');
    } else this.takeHit(item);
  }

  takeHit(item) {
    if (this.invulnerable<=0) {
      this.hp--;
      this.combo=0;
      this.invulnerable=1.65;
      this.signal('hit',item);
    }
  }

  // Страж фиксирует высоту за секунду до выстрела. Щит отражает луч.
  // Звездопад защищает от луча без ответного удара.
  updateKeeper(dt) {
    const enemy = this.keeper;
    if (!enemy) return;
    enemy.flash = Math.max(0,enemy.flash-dt);
    if (enemy.flash || !enemy.hp) return;
    enemy.wait -= dt;
    if (enemy.wait>1) {
      enemy.y += clamp(this.user.y-enemy.y,-dt,dt);
    } else if (!enemy.locked) {
      enemy.y=this.user.y;
      enemy.locked=true;
      this.signal('target');
    }
    if (enemy.wait>0) return;
    enemy.flash=.2;
    enemy.wait=3.8;
    enemy.locked=false;
    enemy.reflected=false;
    if (Math.abs(enemy.y-this.user.y)*this.range > this.unit*.65) return;
    if (this.shieldLeft>0) {
      enemy.reflected=true;
      const damage=Rules.damage('reflect',this.buffLeft('power')>0,this.combo);
      enemy.hp=Math.max(0,enemy.hp-damage);
      this.signal('reflect',enemy,this.award(100*damage));
      if (!enemy.hp) {
        this.profile.bank+=50;
        this.loot+=50;
        this.score+=500;
        this.signal('victory',enemy);
      }
    } else if (!this.shower) this.takeHit(this.user);
  }

  update(dt, direction) {
    const prevSecond = Math.floor(this.seconds);
    this.seconds+=dt;
    if (this.seconds-this.lastStar>3) this.combo=0;
    if (Math.floor(this.seconds)>prevSecond) {
      this.score+=this.mode.bonus;
      if (Math.floor(this.seconds/sectorLength)>this.sector) {
        this.sector++;
        this.keeper=(this.sector+1)%3===0 ?
          {hp:2, x:.88, y:.5, wait:4, flash:0, locked:false} : null;
        this.profile.advance('sectors');
        this.signal('sector');
      }
      this.profile.save();
    }
    for (const key of ['invulnerable','shower']) {
      this[key]=Math.max(0,this[key]-dt);
    }
    if (direction) this.target=null;
    this.user.y=Rules.movement(this.user.y,this.target,direction,dt,this.buffLeft('haste')>0);
    this.updateKeeper(dt);
    if (!this.hp) return;
    this.nextWave-=dt;
    if (this.nextWave<=0) this.nextWave+=this.spawn();

    const radius = {rock:.71,star:.84*(1+this.profile.levels.magnet*.25),shield:.94};
    for (const item of this.items) {
      if (item.gone) continue;
      item.x-=dt*this.speed;
      if (item.drift) item.y=item.origin+item.drift*Math.sin(this.seconds*2.5+item.phase);
      const dx=(item.x-this.user.x)*this.width;
      const dy=(item.y-this.user.y)*this.range;
      if (item.type==='rock' && this.shower>0) {
        item.gone=true;
      } else if (Rules.overlaps(dx,dy,radius[item.type]*this.unit)) {
        item.gone=true;
        this.contact(item);
        if (this.hp===0) break;
      }
    }
    this.items=this.items.filter(item=>!item.gone && item.x>-.2 && !(this.shower>0 && item.type==='rock'));
  }
}
