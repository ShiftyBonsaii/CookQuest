// A small dictionary of everyday ingredients in English and Czech. It lets the
// Stash see that "kuřecí prsa", "chicken breast fillets" and "Chicken breasts"
// are the same thing, and offers a general name when you add something.
//
// Each line: id | English name | Czech name | aisle | extra ways of writing it.
// Extra names are written without accents and in lower case. Czech words can be
// stems ("kureci prs" also matches "kuřecích prsou"): a word in a name matches
// when it starts with the stem and is at most 4 letters longer.

import type { Aisle } from "./stash";

export interface Food {
  id: string;
  en: string;
  cs: string;
  aisle: Aisle;
  aliases: string[];
}

const DATA = `
chicken-breast|Chicken breast|Kuřecí prsa|meat|chicken fillet,chicken breast fillet,kureci prs,kureci rizk,kureci filet
chicken-thigh|Chicken thighs|Kuřecí stehna|meat|chicken leg,kureci steh,kureci horni steh
chicken|Chicken|Kuře|meat|whole chicken,kure,kureci maso
turkey|Turkey breast|Krůtí prsa|meat|turkey,kruti prs,kruti maso,krut
beef-mince|Minced beef|Mleté hovězí|meat|ground beef,beef mince,minced beef,ground chuck,hamburger meat,mlete hovezi,hovezi mlete,mlete hovezi maso
pork-mince|Minced pork|Mleté vepřové|meat|ground pork,pork mince,minced pork,mlete veprove,mlete veprove maso
mince|Minced meat|Mleté maso|meat|minced meat,ground meat,mince,mince meat,ground mince,mixed mince,mlete maso,mlete maso mix,mlete smes
beef|Beef|Hovězí maso|meat|beef steak,steak,hovezi,hovezi maso,hovezi zebro,rostenec,svickov
pork|Pork|Vepřové maso|meat|pork loin,pork shoulder,veprove,veprova kotlet,veprova plec,veprova krkovic,krkovic
bacon|Bacon|Slanina|meat|pancetta,slanin,anglicka slanin
ham|Ham|Šunka|meat|sunk,sunkov
sausage|Sausages|Klobása|meat|sausage,klobas,parek,parky,vursty
salmon|Salmon|Losos|meat|salmon fillet,losos,lososov
tuna|Tuna|Tuňák|meat|tuna,tunak,tuna can,canned tuna
fish|White fish|Bílá ryba|meat|pangasius,hake,tilapia,fish fillet,rybi filet,ryb
shrimp|Prawns|Krevety|meat|shrimp,prawn,kreve
egg|Eggs|Vejce|dairy|egg,vejce,vajec,vajic,vajicko
milk|Milk|Mléko|dairy|milk,mlek,mleko polotucne,plnotucne mleko
oat-milk|Oat milk|Ovesné mléko|dairy|oat milk,oat drink,oatly,ovesne mlek,ovesny napoj
cream|Cream|Smetana|dairy|heavy cream,double cream,single cream,whipping cream,cooking cream,smetan,smetana na vareni,smetana ke slehani,slehacka
sour-cream|Sour cream|Zakysaná smetana|dairy|sour cream,zakysana smetan,creme fraiche
butter|Butter|Máslo|dairy|butter,masl,maslo
yogurt|Yogurt|Jogurt|dairy|yoghurt,plain yogurt,natural yogurt,jogurt,bily jogurt
greek-yogurt|Greek yogurt|Řecký jogurt|dairy|greek yogurt,greek yoghurt,greek style yogurt,recky jogurt,jogurt recky typ
skyr|Skyr|Skyr|dairy|skyr
quark|Quark|Tvaroh|dairy|quark,tvaroh,polotucny tvaroh,mekky tvaroh,tucny tvaroh
cottage|Cottage cheese|Cottage sýr|dairy|cottage cheese,cottage,cottage syr,zrnity tvaroh,zrnity syr
tvaruzky|Olomouc cheese|Olomoucké tvarůžky|dairy|olomoucke tvaruz,tvaruz,olomouc cheese,syrecky
kefir|Kefir|Kefír|dairy|kefir,kefirove mlek
buttermilk|Buttermilk|Podmáslí|dairy|buttermilk,podmasl
halloumi|Halloumi|Halloumi|dairy|halloumi,grilovaci syr
gouda|Gouda|Eidam|dairy|gouda,eidam,edam,eidam syr,eidamsky syr
cheese|Cheese|Sýr|dairy|cheese,cheddar,syr,strouhany syr,grated cheese
parmesan|Parmesan|Parmazán|dairy|parmesan,parmigiano,grana padano,parmazan
mozzarella|Mozzarella|Mozzarella|dairy|mozzarella,mozarell
feta|Feta|Feta|dairy|feta,balkansky syr
ricotta|Ricotta|Ricotta|dairy|ricott
mascarpone|Mascarpone|Mascarpone|dairy|mascarpon
cream-cheese|Cream cheese|Krémový sýr|dairy|cream cheese,philadelphia,kremovy syr,lucin,cottage
onion|Onion|Cibule|produce|onion,yellow onion,brown onion,cibul,zluta cibul
red-onion|Red onion|Červená cibule|produce|red onion,cervena cibul
spring-onion|Spring onions|Jarní cibulka|produce|spring onion,scallion,green onion,jarni cibul
shallot|Shallots|Šalotka|produce|shallot,salotk
garlic|Garlic|Česnek|produce|garlic,garlic clove,cesnek,strouz cesnek,strouzek cesnek
ginger|Ginger|Zázvor|produce|ginger,fresh ginger,zazvor
potato|Potatoes|Brambory|produce|potato,brambor
sweet-potato|Sweet potatoes|Batáty|produce|sweet potato,batat,sladke brambor
carrot|Carrots|Mrkev|produce|carrot,mrkev,mrkv
tomato|Tomatoes|Rajčata|produce|tomato,rajc,rajce
canned-tomato|Chopped tomatoes|Krájená rajčata v plechovce|pantry|chopped tomato,canned tomato,tinned tomato,crushed tomato,passata,tomato passata,krajena rajc,loupana rajc,drcena rajc,rajcata v plechovc
tomato-paste|Tomato paste|Rajčatový protlak|pantry|tomato paste,tomato puree,rajcatovy protlak,protlak
pepper-veg|Bell pepper|Paprika|produce|bell pepper,red pepper,green pepper,yellow pepper,capsicum,paprik,cervena paprik,zelena paprik
chili|Chilli|Chilli paprička|produce|chili,chilli,chile,jalapeno,chilli papric,feferonk
cucumber|Cucumber|Okurka|produce|cucumber,okurk,salatova okurk
zucchini|Courgette|Cuketa|produce|zucchini,courgette,cuket
eggplant|Aubergine|Lilek|produce|eggplant,aubergine,lilek,lilk
broccoli|Broccoli|Brokolice|produce|broccoli,brokolic
cauliflower|Cauliflower|Květák|produce|cauliflower,kvetak
spinach|Spinach|Špenát|produce|spinach,baby spinach,spenat,listovy spenat
lettuce|Lettuce|Salát|produce|lettuce,salad leaves,iceberg,romaine,salat,ledovy salat,rimsky salat
cabbage|Cabbage|Zelí|produce|cabbage,zeli,hlavkove zeli
mushroom|Mushrooms|Žampiony|produce|mushroom,champignon,zampion,houb
avocado|Avocado|Avokádo|produce|avocado,avokad
leek|Leek|Pórek|produce|leek,porek,pork
celery|Celery|Celer|produce|celery,celery stick,celer,rapikat,rapikatovy celer
corn|Sweetcorn|Kukuřice|pantry|sweetcorn,sweet corn,corn,kukuric
peas|Peas|Hrášek|frozen|pea,green pea,frozen pea,hrasek,hrasku,zeleny hrasek
green-beans|Green beans|Zelené fazolky|produce|green bean,french bean,fazolk,zelene fazolk
lemon|Lemon|Citron|produce|lemon,lemon juice,citron,citronova stav
lime|Lime|Limetka|produce|lime,lime juice,limetk
apple|Apples|Jablka|produce|apple,jablk,jablko
banana|Bananas|Banány|produce|banana,banan
blueberries|Blueberries|Borůvky|produce|blueberry,bilberry,boruvk
raspberries|Raspberries|Maliny|produce|raspberry,malin
strawberries|Strawberries|Jahody|produce|strawberry,jahod
cherries|Cherries|Třešně|produce|cherry,tresn,visn
mango|Mango|Mango|produce|mango
berries|Mixed berries|Lesní ovoce|frozen|berries,berry,mixed berries,forest fruit,frozen berries,lesni ovoce,lesni plody,bobulovite ovoce
orange|Oranges|Pomeranče|produce|orange,pomeranc
parsley|Parsley|Petržel|produce|parsley,fresh parsley,petrzel,petrzelk,petrzelova nat
coriander|Coriander|Koriandr|produce|coriander,cilantro,fresh coriander,koriandr
basil|Basil|Bazalka|spices|basil,fresh basil,bazalk
dill|Dill|Kopr|produce|dill,kopr
chives|Chives|Pažitka|produce|chive,pazitk
pasta|Pasta|Těstoviny|pantry|pasta,penne,fusilli,farfalle,macaroni,testovin
spaghetti|Spaghetti|Špagety|pantry|spaghetti,linguine,spaget
noodles|Noodles|Nudle|pantry|noodle,egg noodle,rice noodle,ramen,udon,nudl
rice|Rice|Rýže|pantry|rice,white rice,long grain rice,ryz,ryze,basmati,jasmine rice,jasminova ryz,basmati ryz
risotto-rice|Risotto rice|Rýže na rizoto|pantry|arborio,risotto rice,ryze na rizot
couscous|Couscous|Kuskus|pantry|couscous,kuskus
bulgur|Bulgur|Bulgur|pantry|bulgur
quinoa|Quinoa|Quinoa|pantry|quinoa,quino
oats|Oats|Ovesné vločky|pantry|oat,rolled oat,porridge oat,oatmeal,ovesne vlock,vlock
flour|Flour|Mouka|pantry|flour,plain flour,all purpose flour,mouk,hladka mouk,polohruba mouk,hruba mouk
bread|Bread|Chléb|bakery|bread,loaf,chleb,chleba,toastovy chleb,toast
tortilla|Tortillas|Tortilly|bakery|tortilla,wrap,tortill
breadcrumbs|Breadcrumbs|Strouhanka|pantry|breadcrumb,panko,strouhank
sugar|Sugar|Cukr|pantry|sugar,caster sugar,granulated sugar,cukr,krupicovy cukr,krystalovy cukr
brown-sugar|Brown sugar|Hnědý cukr|pantry|brown sugar,hnedy cukr,trtinovy cukr
powdered-sugar|Icing sugar|Moučkový cukr|pantry|icing sugar,powdered sugar,moucka cukr,mouckovy cukr
honey|Honey|Med|pantry|honey,med
baking-powder|Baking powder|Prášek do pečiva|pantry|baking powder,prasek do peciv,kypric prasek
baking-soda|Baking soda|Jedlá soda|pantry|baking soda,bicarbonate of soda,jedla sod
yeast|Yeast|Droždí|pantry|yeast,dry yeast,drozd,sushe drozd
chocolate|Chocolate|Čokoláda|pantry|chocolate,dark chocolate,cokolad,horka cokolad
cocoa|Cocoa powder|Kakao|pantry|cocoa,cocoa powder,kakao
vanilla|Vanilla|Vanilka|spices|vanilla,vanilla extract,vanilla sugar,vanilk,vanilkovy cukr
olive-oil|Olive oil|Olivový olej|pantry|olive oil,extra virgin olive oil,olivovy olej
oil|Oil|Olej|pantry|oil,vegetable oil,sunflower oil,rapeseed oil,olej,slunecnicovy olej,repkovy olej
vinegar|Vinegar|Ocet|pantry|vinegar,ocet,octa
balsamic|Balsamic vinegar|Balzamikový ocet|pantry|balsamic,balsamic vinegar,balzamik
soy-sauce|Soy sauce|Sójová omáčka|pantry|soy sauce,soya sauce,soy,sojova omack
stock|Stock|Vývar|pantry|stock,broth,chicken stock,vegetable stock,beef stock,stock cube,bouillon,vyvar,bujon,kostka bujon
coconut-milk|Coconut milk|Kokosové mléko|pantry|coconut milk,coconut cream,kokosove mlek
chickpeas|Chickpeas|Cizrna|pantry|chickpea,garbanzo,cizrn
lentils|Lentils|Čočka|pantry|lentil,red lentil,cock,cervena cock
beans|Beans|Fazole|pantry|bean,kidney bean,black bean,white bean,baked bean,fazol,cervene fazol
peanut-butter|Peanut butter|Arašídové máslo|pantry|peanut butter,arasidove masl
nuts|Nuts|Ořechy|pantry|nut,mixed nut,orech,smes orech
almonds|Almonds|Mandle|pantry|almond,flaked almond,ground almond,mandl,mandlove platk
walnuts|Walnuts|Vlašské ořechy|pantry|walnut,vlasske orech,vlassky orech
cashews|Cashews|Kešu|pantry|cashew,cashew nut,kesu
hazelnuts|Hazelnuts|Lískové ořechy|pantry|hazelnut,liskove orech,liskovy orech
peanuts|Peanuts|Arašídy|pantry|peanut,arasid
seeds|Seeds|Semínka|pantry|seed,sunflower seed,pumpkin seed,seminek,seminka,slunecnicova seminka,dynova seminka
chia|Chia seeds|Chia semínka|pantry|chia,chia seed,chia seminka
sesame|Sesame seeds|Sezam|pantry|sesame,sesame seed,sezam,sezamova seminka
flax|Flaxseed|Lněné semínko|pantry|flaxseed,linseed,lnene seminko,lnena seminka
mayonnaise|Mayonnaise|Majonéza|pantry|mayo,mayonnaise,majonez,tatarka
mustard|Mustard|Hořčice|pantry|mustard,dijon,horcic
ketchup|Ketchup|Kečup|pantry|ketchup,kecup
sriracha|Sriracha|Sriracha|pantry|sriracha,siracha,sriracha sauce,sriracha omacka
chili-sauce|Chilli sauce|Chilli omáčka|pantry|chili sauce,chilli sauce,hot sauce,hot chili sauce,hot chilli sauce,sweet chili sauce,sweet chilli sauce,chilli omack,chili omack,palliva omack
pesto|Pesto|Pesto|pantry|pesto
salt|Salt|Sůl|spices|salt,sea salt,sul,soli
black-pepper|Black pepper|Černý pepř|spices|pepper,black pepper,ground pepper,pepr,cerny pepr,mlety pepr
paprika-spice|Paprika powder|Mletá paprika|spices|paprika,smoked paprika,sweet paprika,mleta paprik,uzena paprik,sladka paprik
cumin|Cumin|Římský kmín|spices|cumin,ground cumin,rimsky kmin,mlety rimsky kmin
caraway|Caraway|Kmín|spices|caraway,caraway seed,kmin,cely kmin,mlety kmin
cinnamon|Cinnamon|Skořice|spices|cinnamon,skoric
oregano|Oregano|Oregano|spices|oregano
marjoram|Marjoram|Majoránka|spices|marjoram,majoranka,majoran,dried marjoram,susena majoranka
thyme|Thyme|Tymián|spices|thyme,tymian
rosemary|Rosemary|Rozmarýn|spices|rosemary,rozmaryn
curry|Curry powder|Kari koření|spices|curry powder,curry paste,kari,kari koren
garlic-powder|Garlic powder|Sušený česnek|spices|garlic powder,granulated garlic,suseny cesnek
chili-flakes|Chilli flakes|Chilli vločky|spices|chili flake,chilli flake,red pepper flake,chilli vlock
bay-leaf|Bay leaves|Bobkový list|spices|bay leaf,bobkovy list
nutmeg|Nutmeg|Muškátový oříšek|spices|nutmeg,muskatovy orisek
water|Water|Voda|drinks|water,voda,vody
coffee|Coffee|Káva|drinks|coffee,kav
tea|Tea|Čaj|drinks|tea,caj
juice|Juice|Džus|drinks|juice,dzus,stav
wine|Wine|Víno|drinks|wine,white wine,red wine,vin,bile vin,cervene vin
beer|Beer|Pivo|drinks|beer,piv
tofu|Tofu|Tofu|other|tofu
ice-cream|Ice cream|Zmrzlina|frozen|ice cream,zmrzlin
almond-milk|Almond milk|Mandlové mléko|dairy|almond milk,almond drink,mandlove mlek,mandlovy napoj
soy-milk|Soy milk|Sójové mléko|dairy|soy milk,soya milk,soy drink,sojove mlek,sojovy napoj
protein-powder|Protein powder|Protein|pantry|protein powder,whey,whey protein,protein,syrovatkovy protein,proteinovy prasek
duck|Duck|Kachna|meat|duck,duck breast,kachn,kachni prs
lamb|Lamb|Jehněčí|meat|lamb,lamb chop,jehneci
turkey-mince|Minced turkey|Mleté krůtí|meat|turkey mince,ground turkey,minced turkey,mlete kruti
salami|Salami|Salám|meat|salami,pepperoni,salam,vysocina,cabanos
chorizo|Chorizo|Chorizo|meat|chorizo
smoked-meat|Smoked meat|Uzené maso|meat|smoked pork,uzene,uzene maso,uzena krkovic
cod|Cod|Treska|meat|cod,cod fillet,tresk,filety z tresky
trout|Trout|Pstruh|meat|trout,pstruh
mackerel|Mackerel|Makrela|meat|mackerel,makrel
cherry-tomatoes|Cherry tomatoes|Cherry rajčata|produce|cherry tomato,grape tomato,cherry rajc,cherry rajcatk,koktejlova rajc
sun-dried-tomatoes|Sun-dried tomatoes|Sušená rajčata|pantry|sun dried tomato,sundried tomato,susena rajc
olives|Olives|Olivy|pantry|olive,black olive,green olive,oliv,cerne oliv,zelene oliv
pickles|Pickles|Kyselé okurky|pantry|pickle,gherkin,cornichon,kysele okurk,okurky sterilovane,sterilovane okurk
sauerkraut|Sauerkraut|Kysané zelí|pantry|sauerkraut,kysane zeli
radishes|Radishes|Ředkvičky|produce|radish,redkvick
beetroot|Beetroot|Červená řepa|produce|beetroot,beet,cervena rep,repa
pumpkin|Pumpkin|Dýně|produce|pumpkin,butternut squash,squash,hokkaido,dyne
kale|Kale|Kadeřávek|produce|kale,kaderavek
rocket|Rocket|Rukola|produce|rocket,arugula,rukol
asparagus|Asparagus|Chřest|produce|asparagus,chrest
fennel|Fennel|Fenykl|produce|fennel,fenykl
pears|Pears|Hrušky|produce|pear,hrusk
grapes|Grapes|Hrozny|produce|grape,hrozn,hroznove vino
kiwi|Kiwi|Kiwi|produce|kiwi
pineapple|Pineapple|Ananas|produce|pineapple,ananas
peaches|Peaches|Broskve|produce|peach,nectarine,broskv,nektarink
plums|Plums|Švestky|produce|plum,svestk
watermelon|Watermelon|Meloun|produce|watermelon,melon,meloun,vodni meloun
dates|Dates|Datle|pantry|date,medjool,datl
raisins|Raisins|Rozinky|pantry|raisin,sultana,rozink
gnocchi|Gnocchi|Noky|pantry|gnocchi,nok,bramborove nok
lasagne|Lasagne sheets|Těstoviny na lasagne|pantry|lasagne sheet,lasagna sheet,lasagne plat,lasagne testovin
semolina|Semolina|Krupice|pantry|semolina,krupic,detska krupic
cornflour|Cornflour|Kukuřičný škrob|pantry|cornflour,cornstarch,corn starch,kukuricny skrob,solamyl,skrob
rolls|Bread rolls|Rohlíky|bakery|bread roll,roll,bun,rohlik,housk,bageta,baguette
pita|Pita|Pita|bakery|pita,pitta,pita chleb
gelatine|Gelatine|Želatina|pantry|gelatine,gelatin,zelatin
jam|Jam|Džem|pantry|jam,jelly,marmalade,dzem,marmelad,povidl
maple-syrup|Maple syrup|Javorový sirup|pantry|maple syrup,javorovy sirup
tahini|Tahini|Tahini|pantry|tahini,tahina,sezamova past
hummus|Hummus|Hummus|dairy|hummus,houmous,humus
coconut-oil|Coconut oil|Kokosový olej|pantry|coconut oil,kokosovy olej
sesame-oil|Sesame oil|Sezamový olej|pantry|sesame oil,sezamovy olej
fish-sauce|Fish sauce|Rybí omáčka|pantry|fish sauce,rybi omack
worcester|Worcestershire sauce|Worcesterová omáčka|pantry|worcestershire,worcester sauce,worcesterova omack,worcester
turmeric|Turmeric|Kurkuma|spices|turmeric,kurkum
chilli-powder|Chilli powder|Mletá chilli|spices|chili powder,chilli powder,cayenne,cayenne pepper,kajensky pepr,mleta chilli
allspice|Allspice|Nové koření|spices|allspice,pimento,nove koren
cloves|Cloves|Hřebíček|spices|clove spice,whole clove,hrebicek
ginger-powder|Ground ginger|Mletý zázvor|spices|ground ginger,ginger powder,mlety zazvor
herbs-mix|Mixed herbs|Směs bylinek|spices|mixed herb,italian herb,herbs de provence,provensalske bylink,italske bylink,smes bylin
stock-powder|Stock powder|Vegeta|spices|stock powder,vegeta,podravka,dochucovadlo
mint|Mint|Máta|produce|mint,mata,matov
`;

let list: Food[] | null = null;
let index: { words: string[]; food: Food; len: number }[] = [];
let normFn: (s: string) => string = (s) => s;

/** Set up once, with the name cleaner from stash.ts (passed in to avoid a loop). */
export function initFoods(norm: (s: string) => string) {
  if (list) return;
  normFn = norm;
  list = DATA.trim()
    .split("\n")
    .map((line) => {
      const [id, en, cs, aisle, extra] = line.split("|");
      return {
        id,
        en,
        cs,
        aisle: aisle as Aisle,
        aliases: (extra || "")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      };
    });
  index = [];
  for (const food of list) {
    const all = new Set([
      norm(food.en),
      norm(food.cs),
      ...food.aliases.map(norm),
    ]);
    for (const a of all)
      if (a) index.push({ words: a.split(" "), food, len: a.length });
  }
  // Longest names first, so "chicken stock" wins over "chicken".
  index.sort((a, b) => b.len - a.len);
}

function wordFits(word: string, stem: string): boolean {
  return (
    word === stem ||
    (stem.length >= 3 &&
      word.startsWith(stem) &&
      word.length - stem.length <= 4)
  );
}

/** The dictionary entry for a name like "2 kuřecí prsní řízky", if any. */
const cache = new Map<string, Food | undefined>();

export function findFood(name: string): Food | undefined {
  if (!list) return undefined;
  const key = normFn(name);
  if (cache.has(key)) return cache.get(key);
  const hit = lookup(key);
  if (cache.size > 2000) cache.clear();
  cache.set(key, hit);
  return hit;
}

function lookup(key: string): Food | undefined {
  const words = key.split(" ").filter(Boolean);
  if (!words.length) return undefined;
  for (const entry of index) {
    const n = entry.words.length;
    for (let i = 0; i + n <= words.length; i++) {
      let ok = true;
      for (let k = 0; k < n && ok; k++)
        ok = wordFits(words[i + k], entry.words[k]);
      if (ok) return entry.food;
    }
  }
  return undefined;
}

/** Letters you'd have to change to turn `a` into `b` (typo distance). */
function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Up to `limit` dictionary entries for what you've typed: an exact match, then
 * names starting with it, then close spellings ("chickren breest" → Chicken breast).
 */
export function suggestFoods(
  typed: string,
  lang: "en" | "cs",
  limit = 3,
): Food[] {
  if (!list) return [];
  const q = normFn(typed);
  if (q.length < 2) return [];
  const out: Food[] = [];
  const add = (f: Food) =>
    out.length < limit && !out.includes(f) && out.push(f);
  const exact = findFood(typed);
  if (exact) add(exact);
  const starts: { f: Food; len: number }[] = [];
  for (const f of list) {
    // Names first, then other words for it ("ground meat" finds Minced meat).
    const names = [
      normFn(lang === "cs" ? f.cs : f.en),
      normFn(lang === "cs" ? f.en : f.cs),
      ...f.aliases.map((x) => normFn(x)),
    ];
    if (
      names.some(
        (n) => n.startsWith(q) || n.split(" ").some((w) => w.startsWith(q)),
      )
    )
      starts.push({ f, len: names[0].length });
  }
  // Shortest names first: "mlé" offers Mléko before Mleté maso.
  starts.sort((a, b) => a.len - b.len).forEach((x) => add(x.f));
  if (out.length < limit && q.length >= 4) {
    const allowed = Math.max(1, Math.floor(q.length / 4));
    const close: { f: Food; d: number }[] = [];
    for (const e of index) {
      const d = editDistance(q, e.words.join(" "));
      if (d <= allowed) close.push({ f: e.food, d });
    }
    close.sort((x, y) => x.d - y.d).forEach((c) => add(c.f));
  }
  return out;
}

export const foodName = (f: Food, lang: "en" | "cs") =>
  lang === "cs" ? f.cs : f.en;

let exact: Map<string, Food> | null = null;

/**
 * Shows a dictionary food in the app's language: "Chicken breast" becomes
 * "Kuřecí prsa" in Czech and back. Only exact dictionary names (or their
 * known aliases) change; anything else is shown as you typed it.
 */
export function showFoodName(name: string, lang: "en" | "cs"): string {
  if (!list) return name;
  if (!exact) {
    exact = new Map();
    for (const f of list) {
      for (const n of [f.en, f.cs, ...f.aliases]) exact.set(normFn(n), f);
    }
  }
  const f = exact.get(normFn(name));
  return f ? foodName(f, lang) : name;
}

/**
 * Foods that can stand in for another one, by id. Kept apart in the Stash: a
 * stand-in is only suggested, never counted as having the real thing.
 */
const STAND_INS: Record<string, string[]> = {
  "chili-sauce": ["sriracha"],
};

/** Foods that could stand in for this ingredient, if you don't have it. */
export function standInsFor(name: string): Food[] {
  const f = findFood(name);
  if (!f || !list) return [];
  return (STAND_INS[f.id] ?? []).map((id) => list!.find((x) => x.id === id)).filter((x): x is Food => !!x);
}
