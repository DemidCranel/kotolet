'use strict';

const modes = [
  { name: 'Легко', pace: .82, points: 10, bonus: 1 },
  { name: 'Норма', pace: 1, points: 15, bonus: 2 },
  { name: 'Сложно', pace: 1.22, points: 20, bonus: 3 }
];
// Эти же значения используются в полёте и в предпросмотре покупки.
const shieldRules = {
  duration: level => Math.min(4, 1.5 + .5*level),
  cooldown: level => Math.max(7, 12-level)
};
const secondsLabel = value => String(value).replace('.',',')+' с';
const shieldStats = (param, level) => {
  const value = shieldRules[param];
  const current = secondsLabel(value(level));
  return level===upgrades[param].prices.length ? current : current+' → '+secondsLabel(value(level+1));
};
const upgrades = {
  magnet: { name:'Магнит', icon:'magnet', prices:[30,65,120,210,340],
    info: level => 'Радиус сбора ' + (100 + 25*level) + '%' },
  cooldown: { name:'Перезарядка щита', icon:'recharge', prices:[40,80,145,235,350],
    info: level => shieldStats('cooldown',level) },
  duration: { name:'Длительность щита', icon:'shield', prices:[35,65,110,180,290],
    info: level => shieldStats('duration',level) },
  health: { name:'Жизни', icon:'heart', prices:[125,375],
    info: level => 'На старте ' + (3+level) + ' из 5' }
};
const coats = ['Рыжик','Снежок','Дымок','Ириска'];
const unlocks = [0,1,4,9];
const missions = {
  stars: { label:'Собери звёзды', goal:n => 25+15*n, prize:n => 10+5*n },
  rocks: { label:'Разбей метеориты', goal:n => 3+2*n, prize:n => 15+5*n },
  sectors: { label:'Пройди секторы', goal:n => 2+n, prize:n => 20+5*n }
};

class Profile {
  constructor() {
    this.key = 'kotolet.progress.v1';
    this.available = true;
    let data = {};
    try {
      data = JSON.parse(localStorage.getItem(this.key)) || {};
    } catch (error) {
      // Битая запись не препятствует запуску. Доступ проверяем при записи.
    }
    const valid = (n, limit = 1e9) => Number.isSafeInteger(n) && n>=0 && n<=limit;
    const number = (n, limit) => valid(n,limit) ? n : 0;
    this.bank = number(data.bank);
    this.mode = valid(data.mode,2) ? data.mode : 1;
    this.sound = data.sound !== false;
    this.musicVolume = valid(data.musicVolume,100) ? data.musicVolume : 35;
    this.effectVolume = valid(data.effectVolume,100) ? data.effectVolume : 70;
    this.starFragments = number(data.starFragments,4);
    // Стартовый набор выдаётся только при отсутствии инвентаря в сохранении.
    this.bag = data.bag && typeof data.bag==='object' ? {
      feather:number(data.bag.feather), crystal:number(data.bag.crystal),
      haste:number(data.bag.haste,Rules.stackLimit), power:number(data.bag.power,Rules.stackLimit)
    } : {feather:3, crystal:3, haste:1, power:1};
    this.levels = {};
    this.jobs = {};
    // В профилях предыдущей версии эти два улучшения сохранялись отдельно.
    const oldKeys = {cooldown:'dash', duration:'guard'};
    for (const [key, item] of Object.entries(upgrades)) {
      const saved = data.levels?.[key] ?? data.levels?.[oldKeys[key]];
      this.levels[key] = number(saved,item.prices.length);
    }
    for (const [key, job] of Object.entries(missions)) {
      const rank = number(data.jobs?.[key]?.rank,100000);
      this.jobs[key] = {rank, count:number(data.jobs?.[key]?.count, job.goal(rank))};
    }
    this.coat = valid(data.coat,3) && unlocks[data.coat]<=this.completed ? data.coat : 0;
    this.best = Array.isArray(data.best) ? data.best.filter(row => row && valid(row.score) &&
      valid(row.mode,2) && valid(row.seconds)).sort((a,b)=>b.score-a.score).slice(0,5) : [];
    this.save();
  }
  get completed() {
    return Object.values(this.jobs).reduce((sum,job)=>sum+job.rank,0);
  }
  get hasReward() {
    return Object.keys(missions).some(key => this.jobs[key].count >= this.goal(key));
  }
  addStarFragment() {
    this.starFragments=(this.starFragments+1)%5;
    return this.starFragments===0;
  }
  goal(key) { return missions[key].goal(this.jobs[key].rank); }
  cost(key) { return upgrades[key].prices[this.levels[key]]; }

  advance(key) {
    const job = this.jobs[key];
    if (job.count < this.goal(key)) job.count++;
  }
  claim(key) {
    const job = this.jobs[key];
    if (job.count !== this.goal(key)) return;
    this.bank += missions[key].prize(job.rank);
    job.rank++;
    job.count = 0;
    this.save();
  }
  buy(key) {
    const price = this.cost(key);
    if (price === undefined || this.bank < price) return;
    this.bank -= price;
    this.levels[key]++;
    this.save();
  }
  record(score, seconds) {
    const previous = this.best[0]?.score || 0;
    this.best.push({score, seconds, mode:this.mode});
    this.best.sort((a,b)=>b.score-a.score || b.seconds-a.seconds);
    this.best.length = Math.min(5, this.best.length);
    this.save();
    return previous;
  }
  craft(key) {
    const result=Rules.craft(this.bag,key);
    if (!result) return false;
    this.bag=result;
    this.save();
    return true;
  }
  save() {
    try {
      const { bank, mode, sound, musicVolume, effectVolume, bag, starFragments, levels, jobs, coat, best } = this;
      localStorage.setItem(this.key, JSON.stringify({ bank, mode, sound, musicVolume, effectVolume, bag, starFragments, levels, jobs, coat, best }));
      this.available = true;
    } catch (error) {
      this.available = false;
    }
  }
}
