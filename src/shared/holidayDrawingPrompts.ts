import type { DrawingPrompt } from './gameTypes';

/**
 * 125 holiday drawing prompts:
 * - d01-d25: Original 25 classic holiday prompts
 * - d26-d125: 100 new holiday & New Year's drawing prompts
 *   (80 festive holiday/winter/New Year's prompts + 20 cheeky/playfully suggestive adult party holiday prompts mixed in)
 */
export const HOLIDAY_DRAWING_BANK: DrawingPrompt[] = [
  // Original 25 classic prompts
  { id: 'd01', prompt: 'Snowman', acceptedAliases: ['frosty', 'frosty the snowman'] },
  { id: 'd02', prompt: 'Candy Cane', acceptedAliases: ['candycane', 'candy canes'] },
  { id: 'd03', prompt: 'Elf', acceptedAliases: ['christmas elf', 'hermey', 'santas elf'] },
  { id: 'd04', prompt: 'Sleigh', acceptedAliases: ['santas sleigh', 'sled'] },
  { id: 'd05', prompt: 'Gingerbread Man', acceptedAliases: ['gingerbread', 'gingerbread cookie'] },
  { id: 'd06', prompt: 'Mistletoe', acceptedAliases: ['mistle toe'] },
  { id: 'd07', prompt: 'Chimney', acceptedAliases: ['fireplace chimney'] },
  { id: 'd08', prompt: 'Reindeer', acceptedAliases: ['rudolph', 'deer'] },
  { id: 'd09', prompt: 'Stocking', acceptedAliases: ['christmas stocking', 'sock', 'stockings'] },
  { id: 'd10', prompt: 'Snowflake', acceptedAliases: ['snow', 'snow flake'] },
  { id: 'd11', prompt: 'Present', acceptedAliases: ['gift', 'christmas present', 'christmas gift', 'box'] },
  { id: 'd12', prompt: 'Wreath', acceptedAliases: ['christmas wreath', 'holiday wreath'] },
  { id: 'd13', prompt: 'Santa Claus', acceptedAliases: ['santa', 'st nick', 'father christmas'] },
  { id: 'd14', prompt: 'Ornament', acceptedAliases: ['christmas ornament', 'bauble', 'tree ornament'] },
  { id: 'd15', prompt: 'Coal', acceptedAliases: ['lump of coal', 'charcoal'] },
  { id: 'd16', prompt: 'Christmas Tree', acceptedAliases: ['tree', 'pine tree', 'evergreen'] },
  { id: 'd17', prompt: 'Mittens', acceptedAliases: ['mitten', 'gloves', 'winter gloves'] },
  { id: 'd18', prompt: 'Nutcracker', acceptedAliases: ['nut cracker', 'toy soldier'] },
  { id: 'd19', prompt: 'Bell', acceptedAliases: ['jingle bell', 'jingle bells', 'sleigh bell', 'bells'] },
  { id: 'd20', prompt: 'Fireplace', acceptedAliases: ['fire place', 'hearth'] },
  { id: 'd21', prompt: 'Snowball', acceptedAliases: ['snow ball', 'snowball fight'] },
  { id: 'd22', prompt: 'Star', acceptedAliases: ['christmas star', 'tree topper', 'gold star'] },
  { id: 'd23', prompt: 'Scarf', acceptedAliases: ['winter scarf'] },
  { id: 'd24', prompt: 'Eggnog', acceptedAliases: ['egg nog'] },
  { id: 'd25', prompt: 'Sled', acceptedAliases: ['toboggan', 'sledding'] },

  // 100 new holiday prompts (80 festive + 20 cheeky adult-party double entendres mixed throughout)
  { id: 'd26', prompt: 'Gingerbread House', acceptedAliases: ['gingerbread cottage', 'candy house'] },
  { id: 'd27', prompt: 'Hot Chocolate', acceptedAliases: ['hot cocoa', 'cocoa', 'hot choc'] },
  { id: 'd28', prompt: 'Ice Skates', acceptedAliases: ['ice skate', 'skates', 'skating'] },
  { id: 'd29', prompt: 'Snow Globe', acceptedAliases: ['snowglobe'] },
  { id: 'd30', prompt: 'Kissing Under the Mistletoe', acceptedAliases: ['mistletoe kiss', 'making out under mistletoe', 'under the mistletoe'] }, // cheeky #1
  { id: 'd31', prompt: 'Ugly Christmas Sweater', acceptedAliases: ['ugly sweater', 'christmas sweater', 'holiday sweater'] },
  { id: 'd32', prompt: 'North Pole', acceptedAliases: ['north pole sign'] },
  { id: 'd33', prompt: 'Santa Hat', acceptedAliases: ['christmas hat', 'santas hat'] },
  { id: 'd34', prompt: 'Christmas Lights', acceptedAliases: ['string lights', 'holiday lights', 'fairy lights'] },
  { id: 'd35', prompt: 'Santa’s Big Sack', acceptedAliases: ['santas big sack', 'santas sack', 'big sack', 'gift sack'] }, // cheeky #2
  { id: 'd36', prompt: 'Poinsettia', acceptedAliases: ['christmas flower', 'red flower'] },
  { id: 'd37', prompt: 'Champagne Toast', acceptedAliases: ['champagne', 'champagne glasses', 'new years toast', 'cheers'] },
  { id: 'd38', prompt: 'Times Square Ball Drop', acceptedAliases: ['ball drop', 'new years ball', 'disco ball'] },
  { id: 'd39', prompt: 'Carolers', acceptedAliases: ['caroling', 'christmas carolers', 'singers'] },
  { id: 'd40', prompt: 'Naughty List', acceptedAliases: ['santas naughty list', 'the naughty list'] }, // cheeky #3
  { id: 'd41', prompt: 'Cookies and Milk', acceptedAliases: ['milk and cookies', 'santa cookies'] },
  { id: 'd42', prompt: 'Fruitcake', acceptedAliases: ['fruit cake', 'christmas cake'] },
  { id: 'd43', prompt: 'Tinsel', acceptedAliases: ['garland', 'tree tinsel'] },
  { id: 'd44', prompt: 'Advent Calendar', acceptedAliases: ['christmas calendar', 'countdown calendar'] },
  { id: 'd45', prompt: 'Stuffing the Stocking', acceptedAliases: ['stuffing stockings', 'stocking stuffer', 'stuffed stocking'] }, // cheeky #4
  { id: 'd46', prompt: 'Polar Bear', acceptedAliases: ['arctic bear', 'white bear'] },
  { id: 'd47', prompt: 'Penguin', acceptedAliases: ['penguins'] },
  { id: 'd48', prompt: 'Igloo', acceptedAliases: ['ice house', 'snow house'] },
  { id: 'd49', prompt: 'Fireworks', acceptedAliases: ['new years fireworks', 'firework'] },
  { id: 'd50', prompt: 'Ho Ho Ho', acceptedAliases: ['hohoho', 'three hos', 'santa laugh'] }, // cheeky #5
  { id: 'd51', prompt: 'Yule Log', acceptedAliases: ['yule log cake', 'buche de noel', 'firewood'] },
  { id: 'd52', prompt: 'Dreidel', acceptedAliases: ['spinning top', 'hanukkah top'] },
  { id: 'd53', prompt: 'Menorah', acceptedAliases: ['hanukkiah', 'candles'] },
  { id: 'd54', prompt: 'Holly Leaves', acceptedAliases: ['holly', 'holly berry', 'holly berries'] },
  { id: 'd55', prompt: 'North Pole Dancer', acceptedAliases: ['pole dancing at the north pole', 'north pole dance', 'elf pole dance', 'pole dancer'] }, // cheeky #6
  { id: 'd56', prompt: 'Angel Tree Topper', acceptedAliases: ['angel', 'christmas angel'] },
  { id: 'd57', prompt: 'Wrapping Paper', acceptedAliases: ['gift wrap', 'wrapping'] },
  { id: 'd58', prompt: 'Bow on a Present', acceptedAliases: ['gift bow', 'ribbon', 'red bow'] },
  { id: 'd59', prompt: 'Roast Turkey', acceptedAliases: ['turkey', 'christmas turkey', 'christmas dinner'] },
  { id: 'd60', prompt: 'Mistletoe Belt Buckle', acceptedAliases: ['mistletoe belt', 'belt buckle mistletoe', 'mistletoe pants'] }, // cheeky #7
  { id: 'd61', prompt: 'Icicle', acceptedAliases: ['icicles'] },
  { id: 'd62', prompt: 'Blizzard', acceptedAliases: ['snowstorm', 'snow storm'] },
  { id: 'd63', prompt: 'Ski Lift', acceptedAliases: ['skiing', 'chairlift', 'chair lift'] },
  { id: 'd64', prompt: 'Snowboard', acceptedAliases: ['snowboarding', 'snowboarder'] },
  { id: 'd65', prompt: 'Mrs. Claus’s Secret', acceptedAliases: ['mrs claus secret', 'naughty mrs claus', 'mrs claus'] }, // cheeky #8
  { id: 'd66', prompt: 'Winter Cabin', acceptedAliases: ['log cabin', 'snowy cabin', 'cabin'] },
  { id: 'd67', prompt: 'Snow Angel', acceptedAliases: ['snow angels'] },
  { id: 'd68', prompt: 'Sleigh Bells', acceptedAliases: ['jingle bells', 'bell harness'] },
  { id: 'd69', prompt: 'Letter to Santa', acceptedAliases: ['wish list', 'santa letter', 'christmas list'] },
  { id: 'd70', prompt: 'Unwrapping Each Other', acceptedAliases: ['unwrapping a lover', 'gift bow outfit', 'unwrapping your partner', 'unwrapping'] }, // cheeky #9
  { id: 'd71', prompt: 'Toy Train', acceptedAliases: ['christmas train', 'polar express', 'train set'] },
  { id: 'd72', prompt: 'Rocking Horse', acceptedAliases: ['wooden horse', 'toy horse'] },
  { id: 'd73', prompt: 'Teddy Bear', acceptedAliases: ['teddy', 'plush bear'] },
  { id: 'd74', prompt: 'Christmas Cracker', acceptedAliases: ['party cracker', 'holiday cracker'] },
  { id: 'd75', prompt: 'Licking the Candy Cane', acceptedAliases: ['licking a candy cane', 'sucking a candy cane', 'candy cane lick'] }, // cheeky #10
  { id: 'd76', prompt: 'Mulled Wine', acceptedAliases: ['spiced wine', 'gluhwein', 'hot wine'] },
  { id: 'd77', prompt: 'Marshmallows', acceptedAliases: ['marshmallow', 'toasted marshmallow'] },
  { id: 'd78', prompt: 'Pinecone', acceptedAliases: ['pine cone', 'pinecones'] },
  { id: 'd79', prompt: 'Candlelight', acceptedAliases: ['candle', 'christmas candle', 'candles'] },
  { id: 'd80', prompt: 'Roasting Chestnuts', acceptedAliases: ['chestnuts roasting', 'hot nuts', 'warm nuts', 'chestnuts'] }, // cheeky #11
  { id: 'd81', prompt: 'Party Hat', acceptedAliases: ['new years hat', 'cone hat', 'festive hat'] },
  { id: 'd82', prompt: 'Confetti Cannon', acceptedAliases: ['confetti', 'party popper', 'popper'] },
  { id: 'd83', prompt: 'Countdown Clock', acceptedAliases: ['midnight clock', 'midnight', 'new years clock'] },
  { id: 'd84', prompt: 'Sparkler', acceptedAliases: ['sparklers', 'new years sparkler'] },
  { id: 'd85', prompt: 'Naughty Elf on the Shelf', acceptedAliases: ['naughty elf', 'bad elf', 'elf on the shelf', 'mischievous elf'] }, // cheeky #12
  { id: 'd86', prompt: 'Snow Plow', acceptedAliases: ['snowplow', 'plow truck'] },
  { id: 'd87', prompt: 'Winter Boots', acceptedAliases: ['snow boots', 'boots', 'santa boots'] },
  { id: 'd88', prompt: 'Earmuffs', acceptedAliases: ['ear muffs'] },
  { id: 'd89', prompt: 'Beanie', acceptedAliases: ['winter hat', 'knit hat', 'pom pom hat', 'toque'] },
  { id: 'd90', prompt: 'Santa Stuck in the Chimney', acceptedAliases: ['stuck in chimney', 'santa chimney squeeze', 'chimney squeeze', 'santa butt'] }, // cheeky #13
  { id: 'd91', prompt: 'Snow Shovel', acceptedAliases: ['shovel', 'shoveling snow'] },
  { id: 'd92', prompt: 'Frozen Lake', acceptedAliases: ['ice pond', 'skating rink', 'ice rink'] },
  { id: 'd93', prompt: 'Leg Lamp', acceptedAliases: ['christmas story lamp', 'fishnet lamp', 'fragile lamp'] },
  { id: 'd94', prompt: 'The Grinch', acceptedAliases: ['grinch', 'mr grinch'] },
  { id: 'd95', prompt: 'Naked Snowman', acceptedAliases: ['strip snowman', 'nude snowman', 'snowman losing clothes', 'melted snowman'] }, // cheeky #14
  { id: 'd96', prompt: 'Rudolph’s Red Nose', acceptedAliases: ['rudolph', 'red nose', 'glowing nose'] },
  { id: 'd97', prompt: 'Santa’s Workshop', acceptedAliases: ['toy workshop', 'workshop', 'elf workshop'] },
  { id: 'd98', prompt: 'Christmas Eve', acceptedAliases: ['silent night', 'santa flying', 'night before christmas'] },
  { id: 'd99', prompt: 'Gift Receipt', acceptedAliases: ['receipt', 'return gift', 'regift'] },
  { id: 'd100', prompt: 'Jingle My Bells', acceptedAliases: ['jingle bells', 'ring my bell', 'shaking bells', 'jingle my bell'] }, // cheeky #15
  { id: 'd101', prompt: 'Peppermint Bark', acceptedAliases: ['peppermint', 'mint chocolate', 'candy'] },
  { id: 'd102', prompt: 'Sugar Cookie', acceptedAliases: ['christmas cookie', 'cookie', 'frosted cookie'] },
  { id: 'd103', prompt: 'Cinnamon Roll', acceptedAliases: ['cinnamon bun', 'cinnamon rolls'] },
  { id: 'd104', prompt: 'Cranberry Sauce', acceptedAliases: ['cranberries', 'cranberry'] },
  { id: 'd105', prompt: 'Naughty Gingerbread Couple', acceptedAliases: ['naughty gingerbread', 'kissing gingerbread', 'gingerbread romance', 'spicy gingerbread'] }, // cheeky #16
  { id: 'd106', prompt: 'Pumpkin Pie', acceptedAliases: ['pie', 'holiday pie', 'pecan pie'] },
  { id: 'd107', prompt: 'Apple Cider', acceptedAliases: ['hot cider', 'spiced cider', 'cider'] },
  { id: 'd108', prompt: 'Kwanzaa Kinara', acceptedAliases: ['kinara', 'kwanzaa', 'seven candles'] },
  { id: 'd109', prompt: 'New Year’s Resolutions', acceptedAliases: ['resolutions', 'gym resolution', 'resolution list'] },
  { id: 'd110', prompt: 'Not So Silent Night', acceptedAliases: ['silent night no more', 'loud bedroom', 'noisy christmas night', 'shaky bed'] }, // cheeky #17
  { id: 'd111', prompt: 'Noisemaker', acceptedAliases: ['party horn', 'party blower', 'kazoo'] },
  { id: 'd112', prompt: '2026 Glasses', acceptedAliases: ['new years glasses', 'party glasses', 'shutter shades'] },
  { id: 'd113', prompt: 'Disco Ball', acceptedAliases: ['mirror ball', 'party ball'] },
  { id: 'd114', prompt: 'Black-Eyed Peas', acceptedAliases: ['hoppin john', 'lucky beans', 'peas'] },
  { id: 'd115', prompt: 'Wearing Only a Ribbon Bow', acceptedAliases: ['gift with a bow only', 'bow only', 'just a bow', 'human present', 'ribbon bow'] }, // cheeky #18
  { id: 'd116', prompt: 'Tangled Christmas Lights', acceptedAliases: ['tangled lights', 'knotted lights', 'clark griswold'] },
  { id: 'd117', prompt: 'Tree Stand', acceptedAliases: ['christmas tree stand', 'crooked tree'] },
  { id: 'd118', prompt: 'Snowball Fort', acceptedAliases: ['snow fort', 'fort'] },
  { id: 'd119', prompt: 'Holiday Flight Delay', acceptedAliases: ['airport delay', 'delayed flight', 'snowed in airport'] },
  { id: 'd120', prompt: 'Steamy Midnight Kiss', acceptedAliases: ['midnight kiss', 'new years kiss', 'midnight makeout', 'passionate kiss'] }, // cheeky #19
  { id: 'd121', prompt: 'White Elephant Gift', acceptedAliases: ['white elephant', 'gag gift', 'gift exchange'] },
  { id: 'd122', prompt: 'Secret Santa', acceptedAliases: ['mystery gift', 'gift swap'] },
  { id: 'd123', prompt: 'Christmas Morning', acceptedAliases: ['opening presents', 'tree with presents', 'presents under tree'] },
  { id: 'd124', prompt: 'Hot Tub in the Snow', acceptedAliases: ['snow hot tub', 'winter hot tub', 'jacuzzi'] },
  { id: 'd125', prompt: 'Caught Kissing Santa Claus', acceptedAliases: ['mommy kissing santa', 'i saw mommy kissing santa claus', 'kissing santa'] }, // cheeky #20
];
