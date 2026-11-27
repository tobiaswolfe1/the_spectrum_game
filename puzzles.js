module.exports = [
 {category:'The natural world',axis:'Average lifespan',unit:'years',items:[
  {id:'mayfly',label:'Mayfly',value:0.003,display:'About 1 day',fact:'Some adult mayflies live for less than a day.'},
  {id:'mouse',label:'House mouse',value:2,display:'2 years',fact:'House mice are found on every continent except Antarctica.'},
  {id:'rabbit',label:'Rabbit',value:9,display:'9 years',fact:'A rabbit’s teeth continue growing throughout its life.'},
  {id:'dog',label:'Dog',value:13,display:'13 years',fact:'A dog’s sense of smell is far more sensitive than ours.'},
  {id:'horse',label:'Horse',value:27,display:'27 years',fact:'Horses can sleep standing up.'},
  {id:'elephant',label:'African elephant',value:65,display:'65 years',fact:'Elephants communicate through low-frequency rumbles.'},
  {id:'human',label:'Human',value:73,display:'73 years',fact:'Global life expectancy varies across countries and over time.'},
  {id:'tortoise',label:'Giant tortoise',value:100,display:'100+ years',fact:'Some giant tortoises have lived well beyond a century.'}]},
 {category:'Geography',axis:'Height above sea level',unit:'metres',items:[
  {id:'deadsea',label:'Dead Sea shore',value:-430,display:'-430 m',fact:'Its shore is the lowest exposed land on Earth.'},
  {id:'amsterdam',label:'Amsterdam',value:-2,display:'-2 m',fact:'Much of the Netherlands lies below sea level.'},
  {id:'london',label:'London',value:11,display:'11 m',fact:'London grew around the River Thames.'},
  {id:'paris',label:'Paris',value:35,display:'35 m',fact:'The Seine flows through the heart of Paris.'},
  {id:'rome',label:'Rome',value:21,display:'21 m',fact:'Rome is famously built across seven hills.'},
  {id:'madrid',label:'Madrid',value:667,display:'667 m',fact:'Madrid is one of Europe’s highest capital cities.'},
  {id:'denver',label:'Denver',value:1609,display:'1,609 m',fact:'Denver is nicknamed the Mile High City.'},
  {id:'everest',label:'Mount Everest',value:8849,display:'8,849 m',fact:'Everest is the highest mountain above sea level.'}].sort((a,b)=>a.value-b.value)},
 {category:'Space',axis:'Average distance from the Sun',unit:'million kilometres',items:[
  {id:'mercury',label:'Mercury',value:58,display:'58 million km',fact:'Mercury has the shortest year of any planet.'}, {id:'venus',label:'Venus',value:108,display:'108 million km',fact:'Venus spins in the opposite direction to most planets.'}, {id:'earth',label:'Earth',value:150,display:'150 million km',fact:'Earth is the only known planet with liquid water on its surface.'}, {id:'mars',label:'Mars',value:228,display:'228 million km',fact:'Mars is home to Olympus Mons, a giant volcano.'}, {id:'jupiter',label:'Jupiter',value:778,display:'778 million km',fact:'Jupiter is the largest planet in our solar system.'}, {id:'saturn',label:'Saturn',value:1434,display:'1,434 million km',fact:'Saturn’s rings are mostly ice and rock.'}, {id:'uranus',label:'Uranus',value:2871,display:'2,871 million km',fact:'Uranus rotates almost on its side.'}, {id:'neptune',label:'Neptune',value:4495,display:'4,495 million km',fact:'Neptune has some of the fastest winds in the solar system.'}]}
];
