// Dynamic, Randomized-yet-Relevant Story Mode Generator (pure data + logic, Godot-ready).
window.FightGame = window.FightGame || {};
window.FightGame.DATA = window.FightGame.DATA || {};

(function (FG) {
  const HERO_META = {
    chris: {
      subtitle: "FORKLIFT OF FURY",
      motive: "defend his warehouse turf and earn Friday afternoon off",
      endingTitle: "WAREHOUSE SUPREME",
      endingText: "With the entire Bonk & Co. ladder cleared and the forklift parked dead-center in the loading bay, Chris earns permanent Friday afternoons off. Hera and Bear are officially promoted to Chief Security Officers."
    },
    reagan: {
      subtitle: "RETURN OF THE FLUE JEDI",
      motive: "restore balance to the showroom CAD specs and the Force",
      endingTitle: "GRAND MASTER OF THE HEARTH",
      endingText: "Order is restored across the Highlands. Every flue is drawn to millimeter perfection in CAD, the Wi-Fi never drops again, and Reagan celebrates with a Star Wars marathon beside a roaring stove."
    },
    bob: {
      subtitle: "HARD AS NAILS",
      motive: "prove site-hardened brawn beats office politics every time",
      endingTitle: "UNDISPUTED HIGHLAND BRUISER",
      endingText: "Not a single stove left unfitted, not a single rival left standing. Bob kicks his Harley cruiser into gear and rides off into the Highland night — still hard as nails."
    },
    bernie: {
      subtitle: "CAKE & CLOSERS",
      motive: "ring the sales bell and prove the newest recruit runs the place",
      endingTitle: "QUEEN OF THE SHOWROOM",
      endingText: "Every sale closed, every opponent frosted. Bernie claims the best desk chair in the office, serves victory cake to the survivors, and declares an early finish for the whole team."
    },
    deborah: {
      subtitle: "I DON'T DO STOVES!",
      motive: "protect the showroom homewares and keep everyone in line",
      endingTitle: "SUPREME OFFICE MUM",
      endingText: "Not a speck of dust out of place and not a challenger left standing. Deborah resets her orange smartwatch step counter and enjoys a well-earned cup of tea — still refusing to touch a stove."
    },
    neil: {
      subtitle: "STAGGIES & STOVES",
      motive: "defend Ross County's honour and close the biggest AGA deal of the year",
      endingTitle: "MASTER OF BONK & CO.",
      endingText: "Cool, calm, and undefeated. Neil adjusts his glasses, signs off the final cooker quote of the day, puts on some Vic & Bob, and walks off into the Highland sunset."
    },
    alex: {
      subtitle: "MANAGING DIRECTOR MAYHEM",
      motive: "keep the surveys on schedule and film the ultimate YouTube showcase",
      endingTitle: "VIRAL HIGHLAND BOSS",
      endingText: "With every rival knocked out and the GoPro still rolling, Alex uploads the highlight reel to YouTube, hits 1 million views before tea, and heads straight for the snow slopes."
    },
    fraser: {
      subtitle: "PITMASTER OF PARADISE",
      motive: "prove Celtic steel and Big Green Egg smoke beat everyone in the yard",
      endingTitle: "SUPREME PITMASTER",
      endingText: "Not a challenger left standing and the brisket is resting to perfection. Fraser raises a green-and-white scarf over the glowing Big Green Egg — dinner is officially served."
    },
    olaf: {
      subtitle: "THE FORGETFUL MASTER",
      motive: "find where he left his tools and finish his yoghurt in peace",
      endingTitle: "ZEN OF THE FOLDING RULER",
      endingText: "Olaf wipes the last drop of yoghurt off his 2-metre folding ruler, looks around at the defeated Bonk & Co. roster, and asks: 'Wait... did I leave my drill in the van?'"
    },
    andrew: {
      subtitle: "THE STOVE MASTER",
      motive: "complete the ultimate stock take and balance every last cast-iron stove",
      endingTitle: "GRAND STOCK TAKE OVERLORD",
      endingText: "Every pallet counted, every stove accounted for, and every rival written off. Andrew clicks his barcode scanner shut — another flawless financial year for Bonk & Co."
    },
    emma: {
      subtitle: "THE FINAL RECONCILIATION",
      motive: "sync Xero, Cin7, and Shopify and balance the Bonk & Co. books by 5pm",
      endingTitle: "BOOKS BALANCED SUPREME",
      endingText: "Zero discrepancies, zero overdue invoices, and zero challengers left standing. Emma hits Reconcile All on Xero and clocks off right on the dot."
    }
  };

  const RIVAL_HOOKS = {
    chris: "Chris rolled up with Hera, Bear, and a fully charged forklift",
    reagan: "Reagan showed up overclocked in Player One mode with a blazing firelog",
    bob: "Bob parked his cruiser sideways and fired up the pneumatic nailgun",
    bernie: "Bernie just closed a huge sale and brought a fresh batch of lethal cakes",
    deborah: "Deborah spotted muddy footprints near the cushions and reminded everyone she doesn't do stoves",
    neil: "Neil arrived humming Ross County chants with a Vic & Bob frying pan ready",
    alex: "Alex dropped in with a snowboard, a Man Utd scarf, and a camera crew for YouTube",
    fraser: "Fraser fired up the Big Green Egg to 400 degrees while singing Celtic anthems",
    olaf: "Olaf wandered in eating yoghurt off a 2-metre folding ruler, trying to remember why he came",
    andrew: "Andrew walked out with a stock-take clipboard and a glowing cast-iron stove",
    emma: "Emma flagged an unreconciled invoice across Xero, Cin7, and Shopify"
  };

  const STAGE_HOOKS = {
    bonk: {
      tag: "SHOWROOM SHOWDOWN",
      setting: "Inside the roaring Bonk & Co. stove showroom,"
    },
    bonk_front: {
      tag: "FORECOURT CLASH",
      setting: "Out on the Bonk & Co. tarmac at Highland dusk,"
    },
    pub: {
      tag: "THE GELLIONS BRAWL",
      setting: "With the live band blasting at The Gellions,"
    },
    hollywood_bowl: {
      tag: "NEON LANES DUEL",
      setting: "Under the glowing pink stars of Hollywood Bowl,"
    },
    moy: {
      tag: "MOY GAME FAIR CLASH",
      setting: "In front of the Bonk & Co. gazebos at Moy Game Fair,"
    },
    warehouse: {
      tag: "WAREHOUSE RUMBLE",
      setting: "Between the towering pallet racks of the Bonk Warehouse,"
    }
  };

  // Special Family-Dynasty Matchup Banter (Andrew & Deborah = married, Alex = their son, Alex & Emma = married!)
  const PAIR_BANTER = {
    "alex:emma": {
      tag: "MARRIAGE COUNSELLING",
      blurb: "Alex promised his wife Emma he'd put the snowboard away and log his receipts in Xero — now they're settling who does the dishes the Bonk Kombat way!"
    },
    "emma:alex": {
      tag: "RECEIPT RECONCILIATION",
      blurb: "Emma caught her husband Alex buying more YouTube gear without a receipt. No peace at home until she reconciles him into the floor!"
    },
    "alex:andrew": {
      tag: "SON VS DAD",
      blurb: "Father vs Son for the keys to Bonk & Co.! Andrew says you're never too old to school the Managing Director — and he's brought a cast-iron stove to prove it."
    },
    "andrew:alex": {
      tag: "DAD VS SON",
      blurb: "Andrew's had enough of his son Alex filming YouTube videos instead of helping with stock take. Time to remind him who the real Stove Master is!"
    },
    "alex:deborah": {
      tag: "DON'T CROSS MUM",
      blurb: "Deborah spotted her son Alex leaving muddy snowboard boots right next to her showroom cushions — and she STILL doesn't do stoves!"
    },
    "deborah:alex": {
      tag: "GROUNDED!",
      blurb: "Deborah is laying down the Office Mum law on her own son. Managing Director or not, Alex is getting grounded!"
    },
    "andrew:deborah": {
      tag: "SHOWROOM CIVIL WAR",
      blurb: "Husband vs Wife! Andrew insists stoves are the heart of Bonk & Co., while Deborah defends her homewares and refuses to touch a stove. Winner picks dinner!"
    },
    "deborah:andrew": {
      tag: "NO STOVES IN HOMEWARES!",
      blurb: "Deborah caught her husband Andrew trying to sneak another cast-iron stove into her homewares display. Not on her watch!"
    },
    "emma:deborah": {
      tag: "IN-LAW SHOWDOWN",
      blurb: "Emma wants her mother-in-law Deborah's online homewares orders synced cleanly in Shopify — Deborah says the cushions come first!"
    },
    "deborah:emma": {
      tag: "FRIDAY AUDIT CLASH",
      blurb: "Deborah loves her daughter-in-law Emma, right up until Emma starts auditing the homewares stock at 4:55pm on a Friday!"
    },
    "emma:andrew": {
      tag: "FINANCE FAMILY FEUD",
      blurb: "Finance Director vs Master Bookkeeper! Father-in-law Andrew's stock take is off Emma's Xero ledger by £0.01 — and neither is backing down!"
    },
    "andrew:emma": {
      tag: "BOARDROOM BATTLE",
      blurb: "Andrew built the stove empire, but his daughter-in-law Emma runs Xero, Cin7, and Shopify with an iron fist. Time for an emergency family board meeting!"
    },
    // Football Derbies (Man Utd, Celtic, Ross County!)
    "fraser:neil": {
      tag: "HIGHLAND FOOTBALL DERBY",
      blurb: "Celtic FC vs Ross County! Fraser's singing Paradise anthems over the Big Green Egg while Neil insists the Staggies run the Highlands!"
    },
    "neil:fraser": {
      tag: "STAGGIES VS THE HOOPS",
      blurb: "Neil wound up Fraser about Celtic's last away trip — now Fraser's marching over with glowing charcoal tongs and zero chill!"
    },
    "alex:fraser": {
      tag: "RED DEVILS VS CELTIC",
      blurb: "Old Trafford meets Parkhead! Alex claims Man Utd are still the biggest club in Britain — Fraser's ready to settle it the hard way!"
    },
    "fraser:alex": {
      tag: "BOSS VS PITMASTER",
      blurb: "Fraser had enough of Alex talking about Man Utd on his YouTube channel — time to teach the Managing Director a Celtic lesson!"
    },
    "alex:neil": {
      tag: "UNITED VS STAGGIES",
      blurb: "Alex reckons Man Utd would put six past Ross County — Neil's already warming up his Vic & Bob frying pan!"
    },
    "neil:alex": {
      tag: "DINGWALL PRIDE",
      blurb: "Neil's defending Ross County's honour against the Managing Director — and if he wins, Alex has to wear a Staggies scarf on YouTube!"
    },
    // Installers & Warehouse Rivalries
    "bob:fraser": {
      tag: "INSTALLERS' TURF WAR",
      blurb: "Two heavyweight stove installers collide! Bob's pneumatic nailgun vs Fraser's Big Green Egg firepower — winner gets the easiest flue job on Monday!"
    },
    "fraser:bob": {
      tag: "SITE LEGENDS CLASH",
      blurb: "Fraser says his Big Green Egg ribs beat Bob's site banter any day — Bob just revved his motorbike and grabbed the nailgun!"
    },
    "bob:olaf": {
      tag: "VAN PARTNER CHAOS",
      blurb: "Bob's been searching for his spirit level all morning while Olaf happily eats yoghurt off a 2-metre folding ruler!"
    },
    "olaf:bob": {
      tag: "WHO TOOK MY DRILL?",
      blurb: "Olaf is convinced Bob hid his cordless drill — though Olaf also forgot which van he drove to work today!"
    },
    "fraser:olaf": {
      tag: "LUNCH BREAK SHOWDOWN",
      blurb: "Fraser spent six hours slow-smoking brisket on the Big Green Egg — Olaf brought a single pot of yoghurt and a carpenter's ruler!"
    },
    "olaf:fraser": {
      tag: "RULER VS TONGS",
      blurb: "Olaf wandered over to borrow a lighter from Fraser's Big Green Egg and accidentally knocked over the chimney starter!"
    },
    "chris:bob": {
      tag: "LOADING BAY STANDOFF",
      blurb: "Chris says Bob overloaded the van again — Bob says Chris parked the forklift right across the loading bay shutter!"
    },
    "bob:chris": {
      tag: "FORKLIFT VS NAILGUN",
      blurb: "Bob needs his pallets loaded at 7:55am sharp, and Chris just whistled for Hera and Bear to guard the yard!"
    },
    "chris:andrew": {
      tag: "STOCK TAKE SHOWDOWN",
      blurb: "Andrew walked into the warehouse demanding a full pallet stock take by noon — Chris is already revving the forklift!"
    },
    "andrew:chris": {
      tag: "WHERE'S PALLET 42?",
      blurb: "Andrew's stock sheet says three cast-iron stoves are missing from Bay 4 — Chris swears Hera and Bear didn't hide them!"
    },
    "chris:olaf": {
      tag: "LOST & FOUND RUMBLE",
      blurb: "Chris found Olaf's missing toolbox in the warehouse — Olaf couldn't even remember leaving it there!"
    },
    "olaf:chris": {
      tag: "WAREHOUSE WANDERER",
      blurb: "Olaf walked into the warehouse looking for flue bends, forgot what size he needed, and bumped straight into Chris's forklift!"
    },
    // IT / CAD / Directors & Sales Rivalries
    "reagan:alex": {
      tag: "BANDWIDTH BATTLE",
      blurb: "Alex is uploading a massive 4K snowboarding video to YouTube and crashing the showroom Wi-Fi — Reagan's pulling the plug!"
    },
    "alex:reagan": {
      tag: "MD VS IT BOSS",
      blurb: "Alex wants the YouTube studio wired up before lunch, but Reagan's deep in 3D CAD flue specs and Player One mode!"
    },
    "reagan:emma": {
      tag: "CLOUD SYNC CRISIS",
      blurb: "Shopify won't talk to Cin7 and Emma's staring daggers at IT — Reagan just asked if she tried turning it off and on again!"
    },
    "emma:reagan": {
      tag: "FIX THE WI-FI!",
      blurb: "Xero froze mid-reconciliation and Emma's marching straight to Reagan's desk with an OVERDUE invoice!"
    },
    "reagan:bob": {
      tag: "CAD VS REALITY",
      blurb: "Reagan's CAD blueprint says the flue fits with 2mm to spare — Bob says come hold the nailgun and fit it yourself!"
    },
    "bob:reagan": {
      tag: "DRAW IT AGAIN!",
      blurb: "Bob brought back a bent flue pipe from site and dropped it right on Reagan's CAD keyboard!"
    },
    "reagan:andrew": {
      tag: "OLD SCHOOL VS CAD",
      blurb: "Reagan built a 3D thermal model for the showroom stove — Andrew says he's been sizing stoves by eye for twenty years!"
    },
    "andrew:reagan": {
      tag: "THE STOVE MASTER SPEAKS",
      blurb: "Andrew's reminding Reagan that no amount of sci-fi tech beats decades of pure Stove Master instincts!"
    },
    "bernie:deborah": {
      tag: "CAKE ON THE CUSHIONS",
      blurb: "Bernie brought in a fresh three-tier victory cake to celebrate a huge sale — Deborah spotted frosting dangerously close to her homewares!"
    },
    "deborah:bernie": {
      tag: "SHOWROOM STANDARDS",
      blurb: "Deborah loves Bernie's baking, right up until someone asks Deborah to cover a stove enquiry while Bernie's ringing the sales bell!"
    },
    "bernie:neil": {
      tag: "SALESPERSON OF THE MONTH",
      blurb: "Bernie's hot streak is threatening Neil's Cooker Sales Manager crown — winner takes the golden Bonk sales bell!"
    },
    "neil:bernie": {
      tag: "COOKER BOSS DEFENDS",
      blurb: "Neil's showing the showroom's rising star that closing an AGA deal takes cool nerves, Ross County grit, and a frying pan!"
    },
    "bernie:emma": {
      tag: "COMMISSION AUDIT",
      blurb: "Bernie rang the sales bell three times before noon — Emma's double-checking every penny in Xero and Shopify!"
    },
    "emma:bernie": {
      tag: "BALANCE THE TILL",
      blurb: "Emma's reconciling the showroom till and found a cake receipt filed under 'Essential Stove Accessories'!"
    },
    "chris:bernie": {
      tag: "OFFICE CAKE RAID",
      blurb: "Chris smelled fresh baking all the way from the loading bay and led Hera & Bear straight into Bernie's cake stash!"
    },
    "bernie:chris": {
      tag: "HANDS OFF THE CAKE!",
      blurb: "Bernie baked that cake for a customer handover — Chris and the dogs are not getting the first slice without a fight!"
    },
    // Complete 55/55 Bonk & Co. Roster Coverage!
    "chris:reagan": {
      tag: "FORKLIFT VS WI-FI",
      blurb: "Chris accidentally clipped the warehouse Wi-Fi repeater with the forklift mast — Reagan's already overclocked in Player One mode!"
    },
    "chris:deborah": {
      tag: "PAW PRINTS IN HOMEWARES",
      blurb: "Hera and Bear bounded straight across Deborah's freshly fluffed cushion display — Chris is in serious Office Mum trouble!"
    },
    "chris:neil": {
      tag: "DELIVERY BAY BANTER",
      blurb: "Neil needs a giant cast-iron AGA loaded before kick-off — Chris says the forklift doesn't move till the Staggies score!"
    },
    "chris:alex": {
      tag: "YOUTUBE FORKLIFT STUNT",
      blurb: "Alex wants to film a viral warehouse forklift drift for YouTube — Chris says nobody touches his keys without a fight!"
    },
    "chris:fraser": {
      tag: "YARD DOGS & BBQ SMOKE",
      blurb: "Fraser fired up the Big Green Egg right outside the warehouse doors and Hera & Bear won't stop eyeing the brisket!"
    },
    "chris:emma": {
      tag: "DISPATCH NOTE AUDIT",
      blurb: "Emma's chasing three missing Cin7 warehouse dispatch notes — Chris swears they blew off the back of the forklift!"
    },
    "reagan:bernie": {
      tag: "PRINTER JAM CRISIS",
      blurb: "Bernie just closed a huge sale and the showroom printer jammed mid-quote — Reagan tells her to stop hitting Print 14 times!"
    },
    "reagan:deborah": {
      tag: "SHOPIFY PHOTO SHOOT",
      blurb: "Deborah wants 40 new homewares cushions uploaded to the website by 3pm — Reagan's trying to explain image compression!"
    },
    "reagan:neil": {
      tag: "RETRO GAMING VS VIC & BOB",
      blurb: "Sci-fi and gaming clash with Ross County and Vic & Bob — Reagan's bringing CAD precision, Neil's bringing the frying pan!"
    },
    "reagan:fraser": {
      tag: "SMART THERMOMETER DUEL",
      blurb: "Reagan tried to hook Fraser's Big Green Egg up to Bluetooth telemetry — Fraser says real Pitmasters don't need an app!"
    },
    "reagan:olaf": {
      tag: "PASSWORD RESET #47",
      blurb: "Olaf forgot his work tablet password for the fourth time this week — Reagan's about to hit Ctrl+Alt+Delete!"
    },
    "bob:bernie": {
      tag: "TEA BREAK FOR NAILS",
      blurb: "Bob marched into the office covered in mortar dust eyeing Bernie's freshly iced sponge cake — Bernie's defending the tin!"
    },
    "bob:deborah": {
      tag: "MUDDY BOOTS ALERT",
      blurb: "Bob walked straight across the showroom rug in site boots carrying a nailgun — Deborah is NOT having it!"
    },
    "bob:neil": {
      tag: "HEAVYWEIGHT LEGENDS",
      blurb: "Two Bonk & Co. titans go toe-to-toe! Bob's hard-as-nails biker grit vs Neil's Ross County and Vic & Bob chaos!"
    },
    "bob:alex": {
      tag: "SURVEY SAYS WHAT?!",
      blurb: "Alex's survey sheet promised a 2-hour stove swap — Bob says it's a 2-day rebuild and he's brought the nailgun to discuss it!"
    },
    "bob:andrew": {
      tag: "STOVE MASTER VS BUILDER",
      blurb: "Andrew wants every spare flue bracket logged back into stock — Bob says they're staying in the back of his van!"
    },
    "bob:emma": {
      tag: "VAN RECEIPTS SHOWDOWN",
      blurb: "Emma asked Bob for his fuel and timber receipts for Xero — Bob handed her a crumpled glovebox full of mystery slips!"
    },
    "bernie:alex": {
      tag: "CLOSING THE BIG DEAL",
      blurb: "Alex wants to feature Bernie's record sales streak on the Bonk YouTube channel — Bernie's ready to show the MD who really runs sales!"
    },
    "bernie:fraser": {
      tag: "BAKE-OFF VS BBQ",
      blurb: "The ultimate Bonk culinary clash! Bernie's three-tier showroom cakes vs Fraser's Big Green Egg smokehouse mastery!"
    },
    "bernie:olaf": {
      tag: "CAKE VS YOGHURT RULER",
      blurb: "Bernie offered Olaf a proper fork for the office cake — Olaf pulled out his 2-metre folding ruler instead!"
    },
    "bernie:andrew": {
      tag: "DISCOUNT APPROVAL",
      blurb: "Bernie's about to close the biggest stove deal of the month and needs the Finance Director's sign-off — Andrew drives a hard bargain!"
    },
    "deborah:neil": {
      tag: "HOMEWARES VS AGAS",
      blurb: "Neil tried to stack cast-iron cooker brochures on Deborah's homewares table — big mistake, because she STILL doesn't do stoves!"
    },
    "deborah:fraser": {
      tag: "SMOKE IN THE SHOWROOM",
      blurb: "Fraser's Big Green Egg smoke drifted right through the showroom doors onto Deborah's soft furnishings!"
    },
    "deborah:olaf": {
      tag: "WHERE'S THE CLIPBOARD?",
      blurb: "Olaf left a half-eaten yoghurt pot and a folding ruler on Deborah's spotless merchandising display!"
    },
    "neil:olaf": {
      tag: "SURREAL COMEDY CLASH",
      blurb: "Vic & Bob surrealism meets Olaf eating yoghurt off a carpenter's ruler — nobody knows what's happening, least of all Olaf!"
    },
    "neil:andrew": {
      tag: "COOKERS VS STOVES",
      blurb: "The Cooker Sales Manager vs The Stove Master! AGA heat meets cast-iron stock-take authority!"
    },
    "neil:emma": {
      tag: "AGA INVOICE AUDIT",
      blurb: "Neil closed a massive cooker order right before 5pm — Emma's locking down Xero and Cin7 before he sneaks off to the match!"
    },
    "alex:olaf": {
      tag: "SURVEYOR VS INSTALLER",
      blurb: "Alex handed Olaf the installation brief ten minutes ago — Olaf already forgot where he put it and is eating yoghurt!"
    },
    "fraser:andrew": {
      tag: "EGG STOCK COUNT",
      blurb: "Andrew's auditing the Big Green Egg charcoal stock — Fraser swears every bag went into 'essential product testing'!"
    },
    "fraser:emma": {
      tag: "BBQ EXPENSE CLAIM",
      blurb: "Fraser submitted a brisket receipt under 'Showroom Demonstrations' — Emma's Xero alarm bells are ringing!"
    },
    "olaf:andrew": {
      tag: "MISSING STOCK MYSTERY",
      blurb: "Andrew's stock take is short one flue cowl — Olaf's pretty sure he fitted it somewhere in Inverness... maybe!"
    },
    "olaf:emma": {
      tag: "TIMESHEET TROUBLE",
      blurb: "Olaf forgot to log his Friday hours in Cin7 again — Emma's marching over with a giant red OVERDUE stamp!"
    }
  };

  // 6 Rotating Bonk & Co. Office Episode Plots (rolled fresh for every Story Run!)
  const EPISODE_PLOTS = [
    {
      id: "early_finish",
      title: "THE GREAT FRIDAY EARLY FINISH",
      hook: "One early-finish pass is up for grabs — winner clocks off at lunchtime!",
      epilogue: "The Friday lunchtime pass is officially yours — enjoy the head start on the weekend!"
    },
    {
      id: "missing_kettle",
      title: "THE MISSING KETTLE CRISIS",
      hook: "Someone broke the staff-room kettle and nobody's confessing — time to get answers!",
      epilogue: "The mystery of the broken staff-room kettle is finally solved — and a shiny new one's on order!"
    },
    {
      id: "stock_take",
      title: "STOCK TAKE EMERGENCY",
      hook: "Andrew's stock count is 1 cast-iron stove short and everyone's a prime suspect!",
      epilogue: "The missing cast-iron stove turned up behind Pallet 4 — Bonk & Co.'s stock take is saved!"
    },
    {
      id: "bar_tab",
      title: "THE GELLIONS BAR TAB",
      hook: "Loser buys the first round for the whole showroom at The Gellions tonight!",
      epilogue: "Not a penny spent at The Gellions — the rest of the showroom is buying your drinks all night!"
    },
    {
      id: "thermostat_war",
      title: "THE THERMOSTAT WAR",
      hook: "Someone cranked the showroom display stove to 400°C — settle it with fists!",
      epilogue: "Showroom temperature restored to a crisp 21°C — nobody dares touch the vents again!"
    },
    {
      id: "moy_vip",
      title: "MOY GAME FAIR VIP PASS",
      hook: "There's only one VIP lanyard left for Moy Game Fair weekend!",
      epilogue: "The VIP Moy Game Fair lanyard hangs proudly round your neck — best seat in the Highlands!"
    }
  ];

  // Punchy 1-line character-specific trash talk & special rivalry exchanges for in-arena ROUND 1 bubbles!
  const CHARACTER_TAUNTS = {
    chris: ["Hera & Bear, guard the forklift!", "Pallet's loaded — watch your toes!", "Warehouse rules apply here!"],
    reagan: ["Time to Ctrl+Alt+Delete you.", "My CAD specs say you're losing!", "Player One is overclocked!"],
    bob: ["Hard as nails, pal!", "Hope you brought a hard hat!", "Site-hardened beats showroom soft!"],
    bernie: ["Sale's closed — fancy some cake?", "Fresh out the oven, watch out!", "New recruit's running this place!"],
    deborah: ["Don't even ask me about stoves!", "Keep your boots off my cushions!", "I've got 50 online orders waiting!"],
    neil: ["Up the Staggies — let's have it!", "Where's my Vic & Bob frying pan?", "AGA deal's mine, step aside!"],
    alex: ["Smile — you're going on YouTube!", "Let's wrap this before the snow melts!", "Managing Director coming through!"],
    fraser: ["Low and slow on the Big Green Egg!", "Celtic steel beats everything!", "Brisket's resting — make it quick!"],
    olaf: ["Wait... where did I leave my drill?", "Let me finish my yoghurt first!", "Got my 2-metre ruler right here!"],
    andrew: ["You're getting written off today!", "Stock take says you're short!", "Cast-iron never bends!"],
    emma: ["Your invoice is 30 days overdue!", "Xero, Cin7, Shopify — all reconciled!", "Time for the final audit!"]
  };

  const SPECIAL_INTROS = {
    "alex:emma": ["Put the snowboard away, Alex!", "Wait — let me film this for YouTube!"],
    "emma:alex": ["Log your receipts in Xero right now!", "Come on, I'm the Managing Director!"],
    "andrew:deborah": ["We're NOT moving the stoves, Andrew!", "It's stock take day, Deborah!"],
    "deborah:andrew": ["I don't do stoves — not even for you!", "Count the cushions then, love!"],
    "alex:andrew": ["Still got it, Dad?", "Get back to the stock take, son!"],
    "andrew:alex": ["Put that GoPro down, son!", "You're going viral today, Dad!"],
    "alex:deborah": ["Watch the cushions, Alex!", "Smile for the vlog, Mum!"],
    "deborah:alex": ["Don't track mud in my showroom, son!", "Alright Mum, go easy on me!"],
    "fraser:neil": ["Celtic's taking this derby!", "Wait 'til Ross County hear about this!"],
    "neil:fraser": ["Staggies all day, Fraser!", "Hope you like Big Green Egg smoke!"]
  };

  function getIntroBanter(p1Id, p2Id) {
    const special = SPECIAL_INTROS[`${p1Id}:${p2Id}`];
    if (special) return { p1: special[0], p2: special[1] };
    const t1 = CHARACTER_TAUNTS[p1Id] || ["Let's settle this!"];
    const t2 = CHARACTER_TAUNTS[p2Id] || ["Bring it on!"];
    return {
      p1: t1[Math.floor(Math.random() * t1.length)],
      p2: t2[Math.floor(Math.random() * t2.length)]
    };
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildStoryRun(heroId) {
    const meta = HERO_META[heroId] || HERO_META.chris;
    const heroDef = FG.DATA.FIGHTERS.find((f) => f.id === heroId);
    const heroName = heroDef ? heroDef.name : heroId.toUpperCase();
    const allFighters = FG.DATA.FIGHTERS.map((f) => f.id).filter((id) => id !== heroId);
    const allStages = FG.DATA.STAGES.map((s) => s.id);
    const episode = EPISODE_PLOTS[Math.floor(Math.random() * EPISODE_PLOTS.length)];

    // 100% pure random 6-stage draw — every single one of all 55 coworker pairs now has custom banter!
    const rivals = shuffle(allFighters).slice(0, 6);
    const venues = shuffle(allStages).slice(0, 6);
    const diffs = ["novice", "easy", "medium", "tough", "hard", "boss"];
    const labels = ["STAGE 1", "STAGE 2", "STAGE 3", "STAGE 4", "SEMI-FINAL", "FINAL BOSS"];
    const stakes = [
      episode.hook,
      "Word is spreading around the showroom — this challenger isn't holding back.",
      "Things are heating up across the Highlands — stay sharp.",
      "Past the halfway mark — only the toughest Bonk veterans remain.",
      "Semi-Final clash! One win away from the championship showdown.",
      `Final Boss! One last battle to ${meta.motive}!`
    ];

    const stages = rivals.map((oppId, i) => {
      const stageId = venues[i % venues.length];
      const stageObj = FG.DATA.STAGES.find((s) => s.id === stageId);
      const moods = stageObj && stageObj.moods ? stageObj.moods : [];
      const stageMood = moods.length ? moods[Math.floor(Math.random() * moods.length)] : null;
      const sh = STAGE_HOOKS[stageId] || { tag: "SHOWDOWN", setting: "In the arena," };
      const settingText = (stageMood && stageMood.setting) || sh.setting;
      const pair = PAIR_BANTER[`${heroId}:${oppId}`] || PAIR_BANTER[`${oppId}:${heroId}`];
      const rivalLine = RIVAL_HOOKS[oppId] || `${oppId.toUpperCase()} stepped up to challenge`;

      return {
        opponentId: oppId,
        stageId,
        stageMood,
        difficulty: diffs[i],
        headline: `${labels[i]}: ${pair ? pair.tag : sh.tag}`,
        blurb: pair
          ? `${settingText} ${pair.blurb}${i === 0 ? ` (${episode.hook})` : ""}`
          : `${settingText} ${heroName} ran straight into trouble — ${rivalLine}. ${stakes[i]}`
      };
    });

    return {
      subtitle: `${meta.subtitle} · ${episode.title}`,
      episode,
      stages,
      endingTitle: meta.endingTitle,
      endingText: `${meta.endingText} ${episode.epilogue}`
    };
  }

  FG.DATA.STORY_META = HERO_META;
  FG.getIntroBanter = getIntroBanter;
  FG.buildStoryRun = buildStoryRun;
})(window.FightGame);
