// Catálogo de arIA-LLM, src/utils/deepgramPublishedProgrammeVoices.ts.
const AURA_FEMALE={
 es:'Celeste Estrella Carina Diana Selena Agustina Antonia Gloria Olivia Silvia',
 en:'Amalthea Andromeda Asteria Athena Aurora Callista Cora Cordelia Delia Electra Harmonia Helena Hera Iris Janus Juno Luna Minerva Ophelia Pandora Phoebe Selene Thalia Theia Vesta',
 nl:'Beatrix Daphne Cornelia Hestia Rhea Leda',
 fr:'Agathe',
 de:'Elara Aurelia Lara Kara Viktoria',
 it:'Melia Maia Cinzia Livia Demetra',
 ja:'Uzume Izanami Ama',
};
const AURA_MALE={
 es:'Sirio Nestor Alvaro Aquila Javier Luciano Valerio',
 en:'Apollo Arcas Aries Atlas Draco Hermes Hyperion Jupiter Mars Neptune Odysseus Orion Orpheus Pluto Saturn Zeus',
 nl:'Sander Lars Roman',
 fr:'Hector',
 de:'Julius Fabian',
 it:'Elio Flavio Cesare Dionisio',
 ja:'Ebisu Fujin',
};
// Flux catalogue covers all 15 supported programme languages.
const FLUX_FEMALE={
 es:'Aina Carmen Cecilia Fernanda Fiorella Patricia Pilar Valentina Ysabel',
 en:'Hannah Alexis Sienna Brooke Gemma Haley Heather Bree Brittany Elise Kelsey Maeve Meena Meghan Paige Priya Sharon',
 nl:'Anouk Fleur Irene Monique Sanne Yvonne Lotte Veerle',
 fr:'Brigitte Camille Chloe Veronique Yasmine',
 de:'Janine Magdalena Nadine Sonja Verena Leonie',
 it:'Angela Chiara Paola Sofia',
 ja:'Ayumi Nozomi Sayaka',
 pt:'Bianca Claudia Marcia Mariana Marta Benedita Catarina',
 ru:'Natalia Olga Polina',
 zh:'Lijuan Shufen Wenjing Zhen Chiaying Yawen Yuting',
 hi:'Anjali Divya Jyoti Pallavi Prachi Ritu Shreya Sunita',
 ko:'Eunji Mikyung Soojin',
 pl:'Ewa Justyna Zuzanna',
 sv:'Charlotta Frida Wilma',
 tr:'Dilek Ecem Gizem Zeynep',
};
const FLUX_MALE={
 es:'Alfredo Duvan Eduardo Ernesto Gustavo Jaime Martin Mauricio Rafael Tomas',
 en:'Kit Cliff Cole Colin Miles Sean Bruce Conor Donovan Drew Jack Kai Marcelo Marcus Naveen Rufus Tanner Wade Wes',
 nl:'Bram Luuk Ruben Dirk Niels',
 fr:'Arnaud Benoit Florian Julien Mathieu Pierre Thierry',
 de:'Benjamin Christian Moritz Rolf Sven Tobias Yannick',
 it:'Federico Giorgio Matteo Rocco Stefano Vincenzo Vito',
 ja:'Hayato',
 pt:'Bruno Leandro Mateus Miguel Renato Roberto Rodrigo Artur Hugo Pedro Ricardo',
 ru:'Andrei Kirill Maxim Mikhail Nikolai Vladimir',
 zh:'Bo Haoran Jian Jie Wenbo Kuanyu Manlok',
 hi:'Ajay Arjun Nikhil Rahul Rajesh Vikram',
 ko:'Hyunwoo Minjun Sungmin',
 pl:'Bartosz Kacper Konrad',
 sv:'Axel Ludvig Oskar Pontus',
 tr:'Emre Mehmet Serkan',
};
const ES_ACCENT={
 antonia:'Argentina · es-AR',
 celeste:'Colombia · es-CO',gloria:'Colombia · es-CO',
 estrella:'México · es-MX',sirio:'México · es-MX',javier:'México · es-MX',
 luciano:'México · es-MX',olivia:'México · es-MX',valerio:'México · es-MX',
 nestor:'España · es-ES',carina:'España · es-ES',alvaro:'España · es-ES',
 diana:'España · es-ES',agustina:'España · es-ES',silvia:'España · es-ES',
 aquila:'Latinoamérica · es-419',selena:'Latinoamérica · es-419',
};
const EN_ACCENT={
 amalthea:'Filipinas',draco:'Reino Unido',pandora:'Reino Unido',
 hyperion:'Australia',theia:'Australia',kit:'Reino Unido',
 gemma:'Reino Unido',colin:'Reino Unido',sean:'Reino Unido',
 conor:'Reino Unido',jack:'Reino Unido',rufus:'Reino Unido',
 tanner:'Reino Unido',sharon:'Australia',maeve:'Irlanda',
 kai:'Singapur',marcelo:'Filipinas',meena:'India',
 naveen:'India',priya:'India',
};
const FLUX_REGIONAL={
 'flux-lotte-nl':'Flandes · nl-BE','flux-veerle-nl':'Flandes · nl-BE',
 'flux-dirk-nl':'Flandes · nl-BE','flux-niels-nl':'Flandes · nl-BE',
 'flux-leonie-de':'Suiza · de-CH','flux-yannick-de':'Suiza · de-CH',
 'flux-benedita-pt':'Portugal · pt-PT','flux-catarina-pt':'Portugal · pt-PT',
 'flux-artur-pt':'Portugal · pt-PT','flux-hugo-pt':'Portugal · pt-PT',
 'flux-pedro-pt':'Portugal · pt-PT','flux-ricardo-pt':'Portugal · pt-PT',
 'flux-chiaying-zh':'Taiwán · zh-TW','flux-kuanyu-zh':'Taiwán · zh-TW',
 'flux-yawen-zh':'Taiwán · zh-TW','flux-yuting-zh':'Taiwán · zh-TW',
 'flux-manlok-zh':'Cantonés · zh-HK',
};
const NAMES={
 es:'Español',en:'English',fr:'Français',de:'Deutsch',it:'Italiano',
 nl:'Nederlands',ja:'日本語',pt:'Português',ru:'Русский',
 zh:'中文',hi:'हिन्दी',ko:'한국어',pl:'Polski',sv:'Svenska',tr:'Türkçe',
};
function makeRows(groups,gender,family){
 return Object.keys(NAMES).flatMap(language=>(groups[language]||'').split(' ').filter(Boolean).map(name=>{
  const lower=name.toLowerCase();
  const id=(family==='Aura-2'?'aura-2-':'flux-')+lower+'-'+language;
  return Object.freeze({
   id,name,language,gender,family,
   accent:FLUX_REGIONAL[id]||(language==='es'&&family==='Aura-2'?ES_ACCENT[lower]:
    language==='en'?EN_ACCENT[lower]:undefined)||NAMES[language],
  });
 }));
}
export const DEEPGRAM_PUBLISHED_PROGRAMME_VOICES=Object.freeze([
 ...makeRows(AURA_FEMALE,'feminine','Aura-2'),
 ...makeRows(AURA_MALE,'masculine','Aura-2'),
 ...makeRows(FLUX_FEMALE,'feminine','Flux'),
 ...makeRows(FLUX_MALE,'masculine','Flux'),
]);
