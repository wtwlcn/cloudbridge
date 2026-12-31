/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 飞机部件讲解内容（面向中小学生）
const PARTS_CN = [
  {
    id: 'fuselage',
    name: '机身',
    en: 'Fuselage',
    metaphor: '飞机的“身体”，像一节圆滚滚的地铁车厢',
    role: '它把机翼、尾翼、发动机连成一个整体，肚子里装着乘客和货物。',
    fact: '机身蒙皮只有几毫米厚，却要扛住万米高空里客舱内外的压力差。',
  },
  {
    id: 'cockpit',
    name: '驾驶舱',
    en: 'Cockpit',
    metaphor: '飞机的大脑和眼睛',
    role: '飞行员在这里用操纵杆、油门杆和一大堆仪表来驾驶飞机。',
    fact: '现代客机大部分航程由自动驾驶完成，但起飞和降落通常还是飞行员亲手操纵。',
  },
  {
    id: 'radome',
    name: '雷达罩',
    en: 'Radome',
    metaphor: '机头最前面的“鼻子”',
    role: '里面藏着气象雷达，能“看穿”云层，提前发现雷雨和乱流。',
    fact: '雷达罩看起来像金属，其实是用特殊塑料做的，这样雷达波才能穿过去。',
  },
  {
    id: 'wing',
    name: '机翼',
    en: 'Wing',
    metaphor: '像鸟的翅膀，是飞机能飞起来的关键',
    role: '空气流过机翼产生升力，把整架飞机托上天。发动机和主起落架也装在机翼上。',
    fact: '机翼里面是空心的，装的不是骨头而是燃油——飞机的油箱就在机翼里！',
  },
  {
    id: 'flaps',
    name: '襟翼',
    en: 'Flaps',
    metaphor: '鸟降落时张开的羽毛',
    role: '起飞和降落时从机翼后缘伸出来，让机翼更大更弯，得到更多升力，飞机就能飞得更慢、更稳。',
    fact: '降落时襟翼会向后下方滑出很远，从机舱里能听到“嗡嗡”的电机声。',
  },
  {
    id: 'ailerons',
    name: '副翼',
    en: 'Ailerons',
    metaphor: '一对会“跷跷板”的小翼',
    role: '机翼外侧后缘的一对小翼，一边向上、一边向下，飞机就会左右倾斜，然后拐弯。',
    fact: '副翼是成对工作的：左副翼向上时，右副翼一定向下。',
  },
  {
    id: 'winglet',
    name: '翼尖小翼',
    en: 'Winglet',
    metaphor: '翅膀尖上翘起的“小辫子”',
    role: '机翼尖会产生打转的气流（翼尖涡），小翼把它削弱，让飞机更省油。',
    fact: '翼尖小翼大约能帮一架客机省下 3%～5% 的燃油。',
  },
  {
    id: 'engine',
    name: '发动机',
    en: 'Turbofan Engine',
    metaphor: '飞机的心脏和大力士',
    role: '吸入大量空气、压缩、点火燃烧，再高速向后喷出，产生向前的推力。',
    fact: '发动机前面的大风扇直径有一人多高，绝大部分空气其实是从风扇后面“绕过去”的，这叫“涵道比”。',
  },
  {
    id: 'pylon',
    name: '发动机挂架',
    en: 'Pylon',
    metaphor: '发动机和机翼之间的“手臂”',
    role: '把发动机牢牢地挂在机翼下面，还要把燃油和电线送进发动机。',
    fact: '挂架要承受发动机十几吨的重量，还得把发动机的震动和高温隔开。',
  },
  {
    id: 'vstab',
    name: '垂直尾翼',
    en: 'Vertical Stabilizer',
    metaphor: '像箭尾巴上的羽毛',
    role: '它让飞机不会左右乱晃，保持航向稳定。',
    fact: '客机的垂直尾翼有三四层楼那么高，上面通常画着航空公司的标志。',
  },
  {
    id: 'rudder',
    name: '方向舵',
    en: 'Rudder',
    metaphor: '垂直尾翼后面会摆动的“尾巴”',
    role: '左右摆动，让机头向左或向右转，还能帮飞机在侧风里飞直。',
    fact: '飞机转弯主要靠副翼倾斜机身，方向舵只是帮忙——和轮船的舵不完全一样。',
  },
  {
    id: 'hstab',
    name: '水平尾翼',
    en: 'Horizontal Stabilizer',
    metaphor: '让飞机头尾平衡的“压舱石”',
    role: '保持飞机不随便抬头或低头，让飞行更平稳。',
    fact: '水平尾翼通常产生向下的力，像跷跷板一样把机头压住。',
  },
  {
    id: 'elevator',
    name: '升降舵',
    en: 'Elevator',
    metaphor: '控制飞机点头的“下巴”',
    role: '向上翘，机头就抬起来爬升；向下压，机头就低下去俯冲。',
    fact: '飞行员向后拉杆，升降舵就向上翘——这是飞机抬头最直接的办法。',
  },
  {
    id: 'gear',
    name: '起落架',
    en: 'Landing Gear',
    metaphor: '飞机的腿和脚',
    role: '在地面支撑整架飞机，让飞机能滑跑、起飞和降落；飞起来以后会收进机腹。',
    fact: '飞机轮胎里充的是氮气而不是空气，这样在寒冷的高空和高温的跑道上都更安全。',
  },
  {
    id: 'cabin',
    name: '客舱',
    en: 'Cabin',
    metaphor: '飞在云端的“移动客厅”',
    role: '乘客坐的地方，有座椅、小桌板和舷窗。客舱里会增压加温，让人在万米高空也舒服。',
    fact: '万米高空的空气又稀薄又冷，客舱里却像春天一样，这全靠空调和增压系统。',
  },
  {
    id: 'cargo',
    name: '货舱',
    en: 'Cargo Hold',
    metaphor: '客舱地板下的“大背包”',
    role: '装托运行李和货物。你托运的箱子就是在这里跟着你一起飞的。',
    fact: '货舱里的集装箱叫 ULD，可以像乐高积木一样整整齐齐地码好、固定住。',
  },
  {
    id: 'doors',
    name: '舱门',
    en: 'Doors',
    metaphor: '飞机的“大门”和“逃生窗”',
    role: '乘客上下飞机走舱门；机翼上方的应急出口在紧急情况下可以打开逃生。',
    fact: '舱门是向外开的，飞行中机舱里的压力会把门死死压住，所以打不开。',
  },
  {
    id: 'lights',
    name: '航行灯',
    en: 'Navigation Lights',
    metaphor: '飞机身上的“红绿灯”',
    role: '左翼尖红色、右翼尖绿色、机尾白色，夜里别的飞机一眼就能看出你朝哪边飞。',
    fact: '飞机上还有防撞灯，会一闪一闪地告诉别人：“我在这里，别撞我！”',
  },
];

// 云桥适配：按当前语言导出部件讲解（繁体为人工审校的港澳用词版本）。
import { PARTS_ZH_TW } from './parts.zh-TW.js';

export let PARTS = PARTS_CN;
export let PART_MAP = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** 在模块 render 之前调用；ES module live binding 会让各模块读到对应语言的数据。 */
export function setPartsLocale(locale) {
  PARTS = locale === 'zh-TW' ? PARTS_ZH_TW : PARTS_CN;
  PART_MAP = Object.fromEntries(PARTS.map((p) => [p.id, p]));
}
