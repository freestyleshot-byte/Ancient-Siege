const guides: Record<string, [string, string, string]> = {
  "crystal-golem": [
    "Soak arrows and let end healing work",
    "Lead a ranged ally",
    "Use melee burst",
  ],
  "crystalized-weapon": [
    "Trade one big hit for losing future attacks",
    "Give a spare low-level Warrior a finishing blow",
    "Keep valuable targets out of reach",
  ],
  "crystal-winged-beast": [
    "Fly over blockers before the forced landing",
    "Send a ground escort",
    "Pressure it on landing",
  ],
  "crystal-dragon-malix": [
    "Fire down a crowded line and threaten those cells",
    "Pin a target first",
    "Leave the line before your end phase",
  ],
  "core-crystal": [
    "Flip on your turn to keep Crystal units alive",
    "Place behind Crystal Golem",
    "Break the core first",
  ],
  "grandmaster-merlin": [
    "Recover an enemy graveyard spell after unlocking Talent",
    "Use when the newest eligible spell helps",
    "Limit valuable discards",
  ],
  "crystal-soul-spear": [
    "Use a high-level caster for one long shot",
    "Equip Merlin",
    "Avoid the five-cell threat",
  ],
  "undead-crystal-soldier": [
    "Spend spare Energy on a basic front liner",
    "Fight under Crystal Cave",
    "Trade with ranged fire",
  ],
  "undead-crystal-mage": [
    "Shoot through physical defenses with Crystal Magic",
    "Screen with a golem",
    "Use magic immunity",
  ],
  "the-channeler": [
    "Buff an Undead group before its assault",
    "Bring Undead Soldier",
    "Spread out and wait out the buff",
  ],
  "crystal-knight": [
    "Anchor a lane with a simple Warrior",
    "Add Spear Drill",
    "Use focused attacks",
  ],
  mimic: [
    "Spring a large defender on enemy entry",
    "Keep a weak graveyard to limit the payout",
    "Check with Skull Lantern",
  ],
  "hells-judgement": [
    "Recover a Talent if your unlocked Hero dies",
    "Use on an exposed Hero",
    "Strip the equipment first",
  ],
  "serpent-priest": [
    "Stop a fast enemy from moving on hit",
    "Use ranged support",
    "Attack from the pinned position",
  ],
  "lila-pureheart": [
    "Unlock Talent early to search each end phase",
    "Guard with frontline units",
    "Remove her before another search",
  ],
  "great-heal": [
    "Use a Priest’s current HP to heal an ally",
    "Protect the healer at full HP",
    "Damage the caster",
  ],
  "wrath-of-the-gods": [
    "Push enemies off a crowded Priest",
    "Equip a healthy Priest",
    "Stay beyond adjacent cells",
  ],
  "bountiful-sunlight": [
    "Heal a fixed area on three turn starts",
    "Keep a high-level Priest alive",
    "Force the group away",
  ],
  "strong-magic-shield": [
    "Protect a Common or Elite Warrior from magic hits",
    "Send it against a caster",
    "Use ordinary physical attacks",
  ],
  hollow: [
    "Use both swings before leaving melee",
    "Add attack bonuses",
    "Punish with retaliation",
  ],
  "undead-soldier": [
    "Fill a gap cheaply",
    "Use War Dance before combat",
    "Shoot from safety",
  ],
  "undead-bowman": [
    "Shoot from behind cover",
    "Block with Undead Soldier",
    "Close into adjacent range",
  ],
  "divine-blessing": [
    "Recover a fallen unit with a free summon row",
    "Control a Priest to save Talent",
    "Block the summon row",
  ],
  ambush: [
    "Reinforce a lane from the deck when triggered",
    "Include low-level non-Hero units",
    "Scout the cell before moving",
  ],
  "black-knight": [
    "Take fire hits for other attackers",
    "Screen a weak ally",
    "Use non-fire damage",
  ],
  "john-the-rock": [
    "Unlock Talent to stop a defender on hit",
    "Follow with another attacker",
    "Keep distance",
  ],
  "johns-boots": [
    "Extend a move by one square",
    "Equip before crossing a bridge",
    "Measure the extra square",
  ],
  "taurus-demon": [
    "Jump into a cluster only when allies are clear",
    "Hold targets in place",
    "Space units apart",
  ],
  "solice-sunbringer": [
    "Call a Hero with Talent from hand",
    "Link to an enemy likely to survive this turn",
    "Destroy the linked enemy",
  ],
  "great-lightning-spear": [
    "Spend the spear on a Dragon in range",
    "Equip Paladin Rolan",
    "Use magic immunity",
  ],
  "small-rat": [
    "Infect a durable target early",
    "Keep Gaping Dragon in play",
    "Use infection immunity",
  ],
  swarm: [
    "Copy a useful low-level monster twice",
    "Leave open spaces nearby",
    "Clear the copies with area damage",
  ],
  "undead-attack-dog": [
    "Risk a physical attack against evasion",
    "Use a second blocker",
    "Use magic",
  ],
  "giant-rat": [
    "Trade into a bigger unit to leave rats",
    "Stock a Small Rat in the deck",
    "Use area damage after it dies",
  ],
  "flash-sweat": [
    "Cross lava under fire protection",
    "Use on a slow ground attacker",
    "Use non-fire attacks",
  ],
  slime: [
    "Pin a Human or Undead on a likely route",
    "Follow up with ranged damage",
    "Send another type first",
  ],
  basilisk: [
    "Threaten the eight surrounding cells",
    "Hold an enemy inside the original ring",
    "Move clear before the next owner end",
  ],
  "the-evil-eye": [
    "Recover HP from kills while losing HP each turn",
    "Equip a Dark finisher",
    "Deny it weakened targets",
  ],
  "thornar-the-wicked": [
    "Punish groups at the end phase",
    "Pin enemies next to Thornar",
    "Attack from range",
  ],
  "gaping-dragon": [
    "Spread Infection and accelerate its ticks",
    "Bring rats",
    "Separate your defenders",
  ],
  "dragon-king-greataxe": [
    "Push the enemy off position on a hit",
    "Equip a Warrior near a bridge",
    "Leave no open push square",
  ],
  "the-great-swamp": [
    "Slow vulnerable armies",
    "Use Rock or Flying units",
    "Replace the field or use exempt types",
  ],
  "infested-ghoul": [
    "Grab a nearby Human or Undead",
    "Protect the holder",
    "Kill the Ghoul to free its target",
  ],
  "poison-sting": [
    "Inflict Infection on entry",
    "Set at a contested crossing",
    "Scout before crossing",
  ],
  "eagle-shield": [
    "Trade speed and attack for ranged protection",
    "Equip a blocking Warrior",
    "Use melee",
  ],
  "power-within": [
    "Boost a Hero at a recurring HP cost",
    "Use on an enemy Hero already near death",
    "Finish the fight before more drain",
  ],
  mosquito: [
    "Evade hits and spread Infection",
    "Keep behind a defender",
    "Low flight permits adjacent melee",
  ],
  "chaos-witch-lamia": [
    "Turn adjacent deaths into spiders",
    "Fight near cheap units",
    "Keep casualties outside her reach",
  ],
  "chaos-storm": [
    "Burn a packed enemy board for two Talent",
    "Keep an eligible caster ready",
    "Use fire immunity",
  ],
  "burrowing-rockworm": [
    "Hide to dodge attacks, then surface",
    "Protect a lane with another blocker",
    "Threaten the exit after resurfacing",
  ],
  "asylum-demon": [
    "Spend Energy to find Stray Demon",
    "Keep Asylum alive for tribute",
    "Remove the tribute early",
  ],
  "stray-demon": [
    "Upgrade an older Asylum and search Firesage",
    "Keep three Energy for the search",
    "Eliminate Stray before the next tribute",
  ],
  "demon-firesage": [
    "Harvest resources from Fiend kills",
    "Pair with a Fiend finisher",
    "Avoid giving away small units",
  ],
  "titanium-demon": [
    "Threaten an area every second turn",
    "Delay enemies near it",
    "Spread out and collect the spell on its death",
  ],
  castle: [
    "Increase attack with a Warrior army",
    "Fight off the bridges",
    "Remove Warriors to reduce scaling",
  ],
  "crystal-cave": [
    "Guard Crystal targets from enemy spells",
    "Keep a Crystal in play",
    "Fight with ordinary attacks",
  ],
  "dragon-transformation": [
    "Give a talented Hero a one-use roar",
    "Disable a nearby threat",
    "Use Dragon bonuses against it",
  ],
  "great-miracle": [
    "Remove opposing spells and set traps",
    "Control a Priest",
    "Hold key equipment until after removal",
  ],
  ghost: [
    "Use immunity before exposure and hit the same target twice",
    "Pin a durable enemy",
    "Wait out immunity",
  ],
  banshee: [
    "Shut down a nearby group",
    "Protect allied melee",
    "Keep defenders apart",
  ],
  darkwraith: [
    "Finish a Hero by battle to steal Talent",
    "Use after ranged chip damage",
    "Spend loose Talent first",
  ],
  "mass-of-souls": [
    "Slow the same enemy repeatedly",
    "Kite with a ranged ally",
    "Fight without moving",
  ],
  "sabrina-moonshadow": [
    "Unlock a bonus against Dark or Fiend threats",
    "Focus one target",
    "Use other attributes and types",
  ],
  "the-abyss": [
    "Trade bodies for a Dark summon without Energy",
    "Bring expendable tokens",
    "Clear tribute fodder",
  ],
  "four-ministers": [
    "Use Talent for a full heal",
    "Finish a Hero in battle to replenish Talent",
    "Burst before healing",
  ],
  "abyss-trap": [
    "Stop movement on a key route",
    "Use ranged allies",
    "Attack while stationary",
  ],
  "ring-of-favor-and-protection": [
    "Boost a Hero at risk of losing it with the ring",
    "Use on a protected finisher",
    "Remove the ring",
  ],
  "bell-gargoyle": [
    "Survive two owner turns after damage to gain a token",
    "Keep a healer nearby",
    "Finish it before duplication",
  ],
  "bat-wing-demon": [
    "Attack Dragons and expect to land after attacking",
    "Cover the landing",
    "Use ground melee when it lands",
  ],
  "city-of-the-gods": [
    "Heal your group with Light summons",
    "Hold a cheap Light unit in hand",
    "Focus one target before healing",
  ],
  "elaith-of-the-darkmoon": [
    "Fire a larger orb with spells on the field",
    "Keep useful equipment active",
    "Remove spells before the shot",
  ],
  "dragon-slayer-dietrich": [
    "Select a target to threaten the rectangle next turn",
    "Fight alongside Johann",
    "Move other units outside the rectangle",
  ],
  "executioner-johann": [
    "Slam clustered defenders",
    "Bring Dietrich",
    "Spread out",
  ],
  "undead-dragon": [
    "Infect a high-HP enemy on hit",
    "Use Gaping Dragon",
    "Bring infection resistance",
  ],
  "skeleton-warrior": [
    "Invite close combat for a strong strike-back",
    "Protect a ranged unit",
    "Use ranged attacks",
  ],
  "skeleton-archer": [
    "Force a second hit while sleeping",
    "Screen the slumbering body",
    "Hit it again before it wakes",
  ],
  necromancer: [
    "Search for a Lantern and recover small Undead Warriors",
    "Bring Undead Soldier",
    "Remove the Necromancer first",
  ],
  bonewheels: [
    "Roll down a clear line to pin an enemy",
    "Shoot the pinned target",
    "Destroy the holder",
  ],
  "walk-of-peace": [
    "Cap enemy speed with a Priest in play",
    "Use ranged attackers",
    "Fight in place",
  ],
  "gravelord-nyx": [
    "Raise skeletons from nearby corpses",
    "Battle in a crowded lane",
    "Remove or occupy corpse cells",
  ],
  "paladin-rolan": [
    "Banish fallen targets and punish Undead",
    "Equip Great Lightning Spear",
    "Use non-Undead attackers",
  ],
  pinwheel: [
    "Hide the real caster among illusions",
    "Leave adjacent space free",
    "Clear illusions with area damage",
  ],
  "skeleton-beast": [
    "Use a plain attacker to contest a lane",
    "Support with a ranged ally",
    "Trade with an efficient blocker",
  ],
  "stone-guardian": [
    "Use as a sleeping roadblock",
    "Place near a likely enemy advance",
    "Attack from outside its reach",
  ],
  "black-dragon-of-calamity": [
    "Double damage only when ahead in tempo",
    "Prepare lethal attacks first",
    "Retaliate quickly under the same multiplier",
  ],
  "marvelous-hunter": [
    "Hit one target twice for bleed",
    "Use movement control",
    "Rotate injured defenders",
  ],
  "knight-mordred": [
    "Use a possible follow-up sweep against a group",
    "Line up adjacent enemies",
    "Leave space between units",
  ],
  bloathead: [
    "Deploy a plain blocker",
    "Combine with a healer",
    "Use ranged attacks",
  ],
  "silver-pendant": [
    "Redirection is unavailable in this build",
    "Keep it out of a competitive list",
    "No response currently required",
  ],
  "crow-demon": [
    "Pin a Hero and deal repeated damage",
    "Cover it during the movement penalty",
    "Kill the Crow Demon",
  ],
  phalanx: [
    "Block ranged and magic hits",
    "Cover fragile shooters",
    "Use ordinary melee",
  ],
  "vow-of-silence": [
    "Stop both sides casting after deploying your units",
    "Keep a Priest ready",
    "Play monsters during silence",
  ],
  "svarog-god-of-fire": [
    "Use high Energy capacity for stronger stats",
    "Prepare the Flame ability",
    "Delay until temporary bonuses expire",
  ],
  "the-pursuer": [
    "Choose a quarry likely to survive",
    "Keep it alive for your return",
    "Remove the quarry",
  ],
  "skull-lantern": [
    "Reveal nearby trap locations",
    "Equip a mobile scout",
    "Place threats beyond its vision",
  ],
  downdraft: [
    "Force flight to end over lava",
    "Wait until a flyer crosses",
    "Avoid landing over lava",
  ],
  "net-of-thorns": [
    "Ground an airborne enemy ending nearby",
    "Cover the area with melee",
    "End the flight outside range",
  ],
  "collapsed-span": [
    "Deny an entire bridge to ground units",
    "Route your push through another lane",
    "Fly over or change lanes",
  ],
  "candle-bearer": [
    "Reveal adjacent traps to both sides",
    "Escort a ground group",
    "Avoid exposing your own traps",
  ],
  "lava-crawler": [
    "Walk across lava without a bridge",
    "Flank a blocked lane",
    "Guard the far bank",
  ],
  "drowned-deckhand": [
    "Push the melee killer away on death",
    "Block a narrow approach",
    "Finish at range",
  ],
  crow: [
    "Use an inexpensive body for positioning",
    "Support a second attacker",
    "Trade with a cheap unit",
  ],
  halberdier: [
    "Threaten airborne units at close range",
    "Guard a vulnerable shooter",
    "Attack at range",
  ],
  wyrmling: [
    "Recover a Dragon lost in battle",
    "Trade the larger Dragon first",
    "Avoid a profitable battle trade",
  ],
  "plague-rat": [
    "Infect a tough target on hit",
    "Use Gaping Dragon",
    "Choose resistant defenders",
  ],
  "cleric-of-dawn": [
    "Restore 500 HP within two cells",
    "Stand just behind a blocker",
    "Pressure the healer",
  ],
  "barrier-specialist": [
    "Reduce damage to adjacent allies",
    "Protect a key unit",
    "Split the formation",
  ],
  "deep-siren": [
    "Pull an enemy one square toward you",
    "Set up a melee ally",
    "Block the pull square",
  ],
  "flame-dancer": [
    "Cross lava while evading hits",
    "Draw attacks away from allies",
    "Use a reliable effect",
  ],
  "skeleton-dog": [
    "Apply Infection with a cheap hit",
    "Use Gaping Dragon",
    "Take it down at range",
  ],
  "bog-shambler": [
    "Contest a bridge with a basic unit",
    "Add ranged support",
    "Focus it before it settles",
  ],
  "sister-agnes": [
    "Add an extra Priest equipment charge",
    "Cast Great Heal while Agnes is present",
    "Remove Agnes before equipment is cast",
  ],
  "templar-of-the-gods": [
    "Fight Fiends or Undead for bonus damage",
    "Pick a matching target",
    "Use a different type",
  ],
  "drowned-ferryman": [
    "Swap with an ally within three cells",
    "Rescue an injured attacker",
    "Threaten both destinations",
  ],
  "pyromancer-of-the-swamp": [
    "Change a cell to lava and shoot with Fire Magic",
    "Use Firewalkers",
    "Keep a second route open",
  ],
  "tower-knight": [
    "Stand beside a Warrior for Spearwall",
    "Cover a bridge together",
    "Separate the pair",
  ],
  "young-drake": [
    "Deploy a plain Dragon",
    "Use Dragon’s Roost",
    "Bring an anti-Dragon attacker",
  ],
  "brood-mother": [
    "Leave room for Mosquito summons on death",
    "Keep Mosquito in the deck",
    "Use an area attack afterward",
  ],
  "solena-dawn-chaplain": [
    "Spend Priest equipment charges near allies",
    "Bring Great Heal",
    "Force the group apart",
  ],
  "knight-of-the-white-church": [
    "Resist Dark attackers and Infection",
    "Hold a poisoned lane",
    "Use another attribute",
  ],
  "leviathan-spawn": [
    "Slow adjacent enemies near lava",
    "Use ranged support",
    "Attack from outside its aura",
  ],
  "smelter-golem": [
    "Recover HP while standing on lava",
    "Use a lava route",
    "Force it onto ordinary ground",
  ],
  skyrender: [
    "Dive into a free square beside a target",
    "Pick a weak defender",
    "Deny adjacent landing squares",
  ],
  "carrion-swarm": [
    "Scale attack as graveyards fill",
    "Play after several trades",
    "Banish defeated units",
  ],
  "sanctified-ground": [
    "Heal Priests at both end phases",
    "Build a Priest formation",
    "Focus one unit at a time",
  ],
  "call-of-the-haunted": [
    "Recover small Warriors onto their corpse cells",
    "Keep those cells open",
    "Occupy the corpse positions",
  ],
  "hold-the-bridge": [
    "Strengthen units on a held bridge",
    "Keep a defender there",
    "Contest the bridge",
  ],
  "spear-drill": [
    "Grant attack and Reach to a Warrior",
    "Face an airborne threat",
    "Shoot from a distance",
  ],
  "dragons-roost": [
    "Increase Dragon maximum HP",
    "Bring several Dragons",
    "Remove the field",
  ],
  undertow: [
    "Push a ground unit toward lava at move end",
    "Cover the bank",
    "Stop farther away",
  ],
  "toll-of-the-bridge": [
    "Interrupt entry anywhere on the trapped bridge",
    "Place within your own half",
    "Choose a different crossing",
  ],
  "bell-of-awakening": [
    "Draw on a loss when behind in Ancient HP",
    "Trade a cheap blocker",
    "Remove the spell before trading",
  ],
  corruption: [
    "Pay 600 Ancient HP or lose the equipment",
    "Use the Raise action before sacrificing more HP",
    "Pressure the Ancient",
  ],
  ossuary: [
    "Boost Undead HP and heal survivors on death",
    "Keep multiple Undead in play",
    "Remove the field first",
  ],
  "pack-instinct": [
    "Group Beasts and Insects for the live 350 bonus",
    "Protect adjacent partners",
    "Break adjacency",
  ],
  "imp-swarmling": [
    "Use a basic Fiend to fill the lane",
    "Combine with Firesage",
    "Remove before Fiend bonuses matter",
  ],
  "fledgling-wyvern": [
    "Leave an egg after dying",
    "Keep a Dragon ready to use the egg",
    "Destroy the egg first",
  ],
  "holy-ancient": [
    "Protect the immobile objective to stay in play",
    "Block incoming lanes",
    "Pressure exposed lanes",
  ],
  "dark-ancient": [
    "Protect the immobile objective to stay in play",
    "Block incoming lanes",
    "Pressure exposed lanes",
  ],
};
export function tactics(id: string) {
  const [use, combo, counter] = guides[id];
  return [
    use + ".",
    "Try this. " + combo + ".",
    "Counterplay. " + counter + ".",
  ];
}
