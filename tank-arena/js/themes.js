/* Визуальные параметры четырёх биомов TANK ARENA. */
window.TANK_ARENA_THEMES = [
{name:"Поля",seed:164793,g:[0x78a941,0x9ac34e],hills:[0x5b9140,0x729c43,0x659346,0x789e4b],hillFar:[0x246a48,0x367d48,0x417d42,0x25724a],leaves:[0x26763f,0x2b7940,0x2b804c,0x358440,0x307a4e,0x3a8741],leafMix:0x69ac43,leafStep:.14,trunks:[0x765138,0x725038,0x684731],rocks:[0x8b958e,0x858e8b,0x929b95,0x858e91,0x8d948e],tufts:[0x69a033,0x85b538,0x94bf40,0xb0c84c,0x739f31],flowers:[0xffd43f,0xffed85,0xf9f4cc],tuftCount:2700,mapBg:"#739850",mapSpots:["#547e452d","#a3bb652c","#49703d2d","#b2bf7024"],mapTree:["#336842","#2b6647","#377744","#3a7042"],mapTreeHi:"#529051",mapTreeSh:"#254f3d99",dust:[0xb9a36e,0xd0b17a,0xb7a064],tries:270,treeRate:.74,treeH:[5.8,11.7],rockR:[1.4,3.1],extraCrates:0},
{name:"Зимний лес",seed:51903,g:[0xe8eef4,0xfbfdff],hills:[0xb9c7d6,0xaebfd2,0xc3d0de,0xa9bccb],hillFar:[0x5e7485,0x6b8092,0x556b7d,0x728a9c],leaves:[0x2f5d3d,0x27543a,0x3a6b44,0xd7e4e2,0x2a4f38,0x46704a],leafMix:0x9fb8b4,leafStep:.2,trunks:[0x6e5a45,0x5e4c3c,0x7a654e],rocks:[0x9aa5a6,0x8e9a9e,0xa7b2b4,0x98a4a8,0x8b989e],tufts:[0xc9c2a2,0xbfb98f,0xd4cba7,0xb5ad86,0xcfc7a1],tuftCount:900,mapBg:"#e6edf3",mapSpots:["#b8c9d42d","#d7e2ea2c","#aebfd02d","#c6d5de24"],mapTree:["#2f5d3d","#27543a","#3a6b44","#45704a"],mapTreeHi:"#7f9c8a",mapTreeSh:"#24443a99",dust:[0xe8eef4,0xdde5ee,0xf3f6fa],sky:[[-390,0xe9f1f8],[0,0xeaf3fb],[35,0xd6e6f2],[85,0xbcd4e6],[145,0x9cc0da],[225,0x83aed0],[460,0x6f9cc4],[760,0x5f90b8]],tries:430,treeRate:.9,treeH:[5.8,11.7],rockR:[1.4,3.1],extraCrates:3},
{name:"Пустыня",seed:90311,g:[0xd7b877,0xe6cc90],hills:[0xc4a468,0xd2b479,0xb99c5e,0xd9bd84],hillFar:[0x8f7a4e,0x9d8757,0x856f45,0xa39161],leaves:[0x6b8f3a,0x79984a,0x5d7f34,0x86a052,0x527231,0x909f3f],leafMix:0x8fae4e,leafStep:.14,trunks:[0x8a6a3f,0x7c5c36,0x96784a],rocks:[0xc2a878,0xb99e6d,0xd0b787,0xae9464,0xd8c191],tufts:[0xa8a25c,0xbdb470,0x968f4e,0xc8bf7c,0x8e8746],flowers:[0xf0c95f,0xe8a83f,0xd9c96f],tuftCount:1200,mapBg:"#dcc188",mapSpots:["#b9a05a2d","#e2cd8f2c","#ac93502d","#d4bd7c24"],mapTree:["#4f6d33","#5b7739","#44632d","#5d7c36"],mapTreeHi:"#7f9c4a",mapTreeSh:"#3c552b99",dust:[0xe0c98f,0xd6bd7f,0xe8d69b],tries:250,treeRate:.2,treeH:[4.4,8.6],rockR:[1.6,3.6],extraCrates:8},
{name:"Каньон",seed:77107,g:[0xb96e42,0xcc8455],hills:[0xa25b35,0xb26a42,0x954f2d,0xbe7a4d],hillFar:[0x7e4527,0x8c5030,0x743c21,0x94582f],leaves:[0x5c7c38,0x6b8a42,0x4d6c2f,0x7a984a,0x44642a,0x86a052],leafMix:0x7c9a4a,leafStep:.14,trunks:[0x6e4a2c,0x5f3e24,0x7d5636],rocks:[0xb46a3f,0xa75f38,0xc47d4e,0x9d5733,0xd08c5f],tufts:[0x9a9a52,0xa8a75e,0x8c8c48,0xb5b36c,0x807f40],flowers:[0xd9b04f,0xe8c96f,0xbf8f3f],tuftCount:1000,mapBg:"#d99e6f",mapSpots:["#a0643a2d","#e5b1842c","#93582e2d","#dcae7d24"],mapTree:["#4e6d2e","#5a7838","#44622b","#617d3b"],mapTreeHi:"#7f9c4e",mapTreeSh:"#3e502899",dust:[0xd7a266,0xc89458,0xe4b579],tries:320,treeRate:.16,treeH:[4.4,8.6],rockR:[1.8,4.2],extraCrates:6}
];

/* Дополнительные визуальные профили процедурных арен. */
window.TANK_ARENA_THEMES.push(
  Object.assign({}, window.TANK_ARENA_THEMES[0], {
    name:"Лес",seed:284711,g:[0x355d39,0x66834a],hills:[0x416b43,0x527b49,0x365f3b,0x66864b],
    hillFar:[0x294b36,0x315b3b,0x365c3b,0x416746],leaves:[0x174d32,0x205c38,0x2b6840,0x347447,0x24583a,0x3c7b43],
    leafMix:0x5c8d48,trunks:[0x59432f,0x674a31,0x4c3b2b],rocks:[0x65756b,0x53675d,0x778477,0x58675f,0x718078],
    tufts:[0x4b7738,0x5b8540,0x6a9148,0x3e6c35,0x78944a],tuftCount:1850,mapBg:"#496c45",
    mapSpots:["#254d352d","#78945a2c","#345c3d2d","#a1a96a24"],mapTree:["#1f5738","#28613e","#326b43","#3c7548"],
    mapTreeHi:"#67904d",mapTreeSh:"#183e2d99",dust:[0x776b4d,0x8c7b55,0x6e6848],tries:470,treeRate:.96,treeH:[7,14],rockR:[1.5,3.4],extraCrates:1
  }),
  Object.assign({}, window.TANK_ARENA_THEMES[0], {
    name:"Город",seed:384913,g:[0x666b6d,0x858889],hills:[0x777d7e,0x898e8f,0x62696b,0x969a98],
    hillFar:[0x454d51,0x555d61,0x4b5357,0x62696b],leaves:[0x52654b,0x5e7050,0x667951,0x71815a,0x4b6047,0x77845c],
    leafMix:0x8c9670,trunks:[0x51483e,0x625448,0x49443b],rocks:[0x777c7d,0x686f72,0x898d8d,0x5d6669,0x929594],
    tufts:[0x777d5b,0x8c8d65,0x99966b,0x6d7854,0xa19a70],tuftCount:420,mapBg:"#747a7c",
    mapSpots:["#4e55582d","#a2a5a32c","#62696c2d","#b5b4aa24"],mapTree:["#53654a","#60724f","#6a7954","#77845d"],
    mapTreeHi:"#9aa17b",mapTreeSh:"#414b4199",dust:[0x77736a,0x918b7d,0x696b68],tries:230,treeRate:.09,treeH:[5,8],rockR:[1.8,3.5],extraCrates:6
  }),
  Object.assign({}, window.TANK_ARENA_THEMES[3], {
    name:"Промзона",seed:485117,g:[0x77766f,0x9a9585],hills:[0x716e65,0x858174,0x65645e,0x99917d],
    hillFar:[0x484b49,0x565854,0x4c4e49,0x626159],leaves:[0x4c5d3d,0x586744,0x66734a,0x727c50,0x43583a,0x7d8558],
    leafMix:0x8b8b68,trunks:[0x554536,0x62503b,0x4a4034],rocks:[0x77776f,0x686d69,0x89877b,0x5f6662,0x929084],
    tufts:[0x77764e,0x8a8556,0x9a9060,0x6b7049,0xa39a69],tuftCount:180,mapBg:"#77776f",
    mapSpots:["#5557502d","#aaa18a2c","#686b602d","#c0b38b24"],mapTree:["#4c5b3e","#586647","#64704a","#707b51"],
    mapTreeHi:"#92906a",mapTreeSh:"#3d473799",dust:[0x8a806b,0x9a8b72,0x777365],tries:210,treeRate:.035,treeH:[4.5,7],rockR:[2,4],extraCrates:16
  })
);
