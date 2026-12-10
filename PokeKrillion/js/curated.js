/* ==========================================================================
   PokéPlongée — questions « lore » écrites à la main
   --------------------------------------------------------------------------
   Pour ce que PokéAPI ne couvre pas : personnages, lieux, jeux…

   Chaque question est rangée par palier de rareté (points) :
     10  = Plancton        30 = Banc de poissons     60  = Rare
     85  = Perle rare      100 = Un sur un Krillion

   Format d'un palier : une chaîne de réponses séparées par des virgules.
   Dans une réponse, « | » sépare le nom affiché de ses alias acceptés :
     "Pierre|Brock"  → on affiche « Pierre », on accepte aussi « Brock ».

   RÈGLE : seules les traductions certaines sont appliquées.
   Les noms laissés en anglais sont ceux dont la version française n'est pas
   (encore) confirmée : n'hésitez pas à les compléter à la main.
   ========================================================================== */
window.CURATED = [

  /* ---------- Champions d'Arène ---------- */
  {
    id: "lore-gym",
    label: "Champions d'Arène",
    text: "Citez un Champion d'Arène",
    /* Noms français d'après Poképédia (encart « Champions d'Arène »). Le nom anglais reste accepté (après « | »). */
    tiers: {
      10: "Pierre|Brock,Ondine|Misty,Major Bob|Lt. Surge|Surge,Erika,Morgane|Sabrina,Auguste|Blaine,Giovanni,Koga",
      30: /* Johto */
          "Albert|Falkner,Hector|Bugsy,Blanche|Whitney,Mortimer|Morty,Chuck,Jasmine,Frédo|Pryce,Sandra|Clair," +
          /* Hoenn */
          "Roxanne,Bastien|Brawly,Voltère|Wattson,Adriane|Flannery,Norman,Alizée|Winona,Marc|Wallace,Juan," +
          /* Sinnoh */
          "Pierrick|Roark,Flo|Gardenia,Mélina|Maylene,Lovis|Crasher Wake,Kiméra|Fantina,Charles|Byron," +
          "Gladys|Candice,Tanguy|Volkner," +
          /* Unys */
          "Tcheren|Cheren,Aloé|Lenora,Artie|Burgh,Inezia|Elesa,Bardane|Clay,Carolina|Skyla,Zhu|Brycen,Watson|Drayden,Iris," +
          /* Kalos */
          "Violette|Viola,Lino|Grant,Cornélia|Korrina,Amaro|Ramos,Lem|Clemont",
      60: "Lévy & Tatia|Lévy|Tatia|Tate & Liza|Tate|Liza,Valériane|Valerie,Astera|Olympia,Urup|Wulfric," +
          "Rachid|Cilan,Armando|Chili,Noa|Cress," +
          /* Galar */
          "Percy|Milo,Donna|Nessa,Kabu,Faïza|Bea,Alistair|Allister,Sally|Opal,Chaz|Gordie,Lona|Melony," +
          "Peterson|Piers,Roy|Raihan,Travis|Bede,Rosemary|Marnie",
      85: /* Paldea */
          "Éra|Katy,Colza|Brassius,Mashynn|Iono,Kombu|Kofu,Okuba|Larry,Laïm|Ryme,Tully|Tulip,Grusha," +
          "Jeannine|Janine,Blue",
      100: "Strykna|Roxie,Amana|Marlon",
    }
  },

  /* ---------- Villes et villages ---------- */
  {
    id: "lore-town",
    label: "Lieux",
    text: "Citez une ville ou un village Pokémon",
    tiers: {
      10: "Bourg Palette|Pallet Town,Jadielle|Viridian City,Argenta|Pewter City,Azuria|Cerulean City," +
          "Safrania|Saffron City,Lavanville|Lavender Town,Cramois'Île|Cinnabar Island,Céladopole|Celadon City",
      30: "Carmin sur Mer|Vermilion City,Parmanie|Fuchsia City,Bourg Geon|New Bark Town,Doublonville|Goldenrod City," +
          "Écorcia|Ecruteak City,Oliville|Olivine City,Port Yoneuve|Cherrygrove City,Violet City,Azalea Town," +
          "Cianwood City,Mahogany Town,Blackthorn City,Littleroot Town,Oldale Town,Petalburg City,Rustboro City," +
          "Dewford Town,Slateport City,Mauville City,Lilycove City,Mossdeep City,Sootopolis City,Ever Grande City," +
          "Twinleaf Town,Sandgem Town,Jubilife City,Oreburgh City,Canalave City,Snowpoint City,Hearthome City," +
          "Pastoria City,Veilstone City,Eterna City,Celestic Town",
      60: "Nuvema Town,Accumula Town,Striaton City,Nacrene City,Castelia City,Nimbasa City,Driftveil City," +
          "Mistralton City,Icirrus City,Opelucid City,Lacunosa Town,Undella Town,Black City,White Forest," +
          "Aspertia City,Vaniville Town,Aquacorde Town,Santalune City,Lumiose City,Camphrier Town,Cyllage City," +
          "Geosenge Town,Shalour City,Coumarine City,Laverre City,Anistar City,Snowbelle City,Iki Town," +
          "Hau'oli City,Heahea City,Konikoni City,Malie City,Fallarbor Town,Verdanturf Town,Lavaridge Town," +
          "Fortree City,Pacifidlog Town",
      85: "Hammerlocke,Motostoke,Wyndon,Postwick,Wedgehurst,Turffield,Hulbury,Stow-on-Side,Ballonlea,Circhester," +
          "Spikemuth,Mesagoza,Cortondo,Artazon,Levincia,Cascarrafa,Medali,Montenevera,Alfornada,Zapapico," +
          "Porto Marinada,Seafolk Village,Po Town,Paniola Town,Jubilife Village",
      100: "Pyrite Town,Phenac City,Agate Village,Gateon Port,Anville Town,Pearl Settlement,Diamond Settlement",
    }
  },

  /* ---------- Conseil 4 et Maîtres ---------- */
  {
    id: "lore-elite",
    label: "Dresseurs",
    text: "Citez un membre du Conseil 4 ou un Maître",
    /* Noms français d'après Poképédia (Conseil 4, Maître Pokémon, Ligues Pokémon). Le nom anglais reste accepté (après « | »). */
    tiers: {
      10: "Peter|Lance,Cynthia,Olga|Lorelei,Aldo|Bruno,Agatha,Pierre Rochard|Pierre|Steven",
      30: "Clément|Will,Koga,Marion|Karen,Damien|Sidney,Spectra|Phoebe,Glacia,Aragon|Drake,Marc|Wallace,Aaron,Terry|Bertha," +
          "Adrien|Flint,Lucio|Lucian,Blue",
      60: "Anis|Shauntal,Pieris|Grimsley,Percila|Caitlin,Kunz|Marshal,Goyah|Alder,Iris,Dianthéa|Diantha,Malva," +
          "Narcisse|Siebold,Thyméo|Wikstrom,Dracéna|Drasna,Tarak|Leon,Red",
      85: "Pectorius|Hala,Alyxia|Olivia,Margie|Acerola,Kahili,Molène|Molayne,Alisma|Geeta,Cayenn|Rika,Popi|Poppy," +
          "Okuba|Larry,Hassa|Hassel,Menzi|Nemona,Kassis|Kieran," +
          /* Anciens Maîtres de la Ligue de Galar */
          "Mustar|Mustard,Dhilan|Peony",
      /* Maître de Let's Go, Maîtres d'Alola (le joueur), Conseil 4 de la Ligue Myrtille */
      100: "Trace,Elio,Selene,Taro|Lacey,Rubépin|Crispin,Nérine|Amarys,Irido|Drayton",
    }
  },

  /* ---------- Professeurs ---------- */
  {
    id: "lore-prof",
    label: "Dresseurs",
    text: "Citez un Professeur Pokémon",
    tiers: {
      10: "Chen|Professeur Chen|Oak|Professeur Oak",
      30: "Orme|Professeur Orme|Elm,Seko|Professeur Seko|Birch,Sorbier|Professeur Sorbier|Rowan",
      60: "Keteleeria|Professeur Keteleeria|Juniper,Platane|Professeur Platane|Sycamore," +
          "Euphorbe|Professeur Euphorbe|Kukui,Magnolia",
      85: "Sada,Turo",
    },
    minPool: 8
  },

  /* ---------- Team ---------- */
  {
    id: "lore-team",
    label: "Méchants",
    text: "Citez une 'Team'",
    tiers: {
      10: "Team Rocket|Rocket",
      30: "Team Aqua|Aqua,Team Magma|Magma,Team Galaxie|Galaxie|Team Galactic|Galactic",
      60: "Team Plasma|Plasma,Team Flare|Flare,Team Skull|Skull",
      85: "Team Yell|Yell,Team Star|Star,Team Rainbow Rocket|Rainbow Rocket",
      100: "Cipher|Team Cipher|Groupe Ombre",
    },
    minPool: 8
  },

  /* ---------- Chefs d'équipe ---------- */
  {
    id: "lore-boss",
    label: "Méchants",
    text: "Citez le chef d'une équipe maléfique",
    tiers: {
      10: "Giovanni",
      30: "Arthur|Archie,Maxie,Hélio|Cyrus,Ghetsis,Lysandre",
      60: "Guzma,Lusamine,Rose|Chairman Rose,Colress",
      85: "Penny",
    },
    minPool: 8
  },

  /* ---------- Anime ---------- */
  {
    id: "lore-anime",
    label: "Anime",
    text: "Citez un personnage de l'anime Pokémon",
    tiers: {
      10: "Sacha|Ash Ketchum|Ash,Ondine|Misty,Pierre|Brock,Jessie,James",
      30: "Professeur Chen|Chen|Professeur Oak|Oak,Régis|Gary Oak|Gary,Flora|May,Max,Aurore|Dawn,Serena," +
          "Iris,Rachid|Cilan,Infirmière Joëlle|Nurse Joy,Agent Jenny|Officer Jenny|Jenny,Jacques|Tracey",
      60: "Lem|Clemont,Bonnie,Lilie|Lillie,Kiawe,Néphie|Lana,Barbara|Mallow,Sophocles," +
          "Euphorbe|Professeur Euphorbe|Professor Kukui|Kukui,Goh,Chloé|Chloe,Tarak|Leon,Liko,Roy,Friede",
      85: "Paul,Drew,Harley,Gladio|Gladion,Tili|Hau,Zoey,Kenny,Conway",
    }
  },

  /* ---------- Jeux vidéo ---------- */
  {
    id: "lore-game",
    label: "Jeux",
    text: "Citez un jeu vidéo Pokémon",
    tiers: {
      10: "Rouge|Pokémon Rouge|Red,Bleu|Pokémon Bleu|Blue,Jaune|Pokémon Jaune|Yellow,Or|Pokémon Or|Gold," +
          "Argent|Pokémon Argent|Silver,Pokémon GO|Pokémon Go|Go,Épée|Pokémon Épée|Sword,Bouclier|Pokémon Bouclier|Shield," +
          "Écarlate|Pokémon Écarlate|Scarlet,Violet|Pokémon Violet",
      30: "Cristal|Pokémon Cristal|Crystal,Rubis|Pokémon Rubis|Ruby,Saphir|Pokémon Saphir|Sapphire," +
          "Émeraude|Pokémon Émeraude|Emerald,Rouge Feu|Pokémon Rouge Feu|FireRed,Vert Feuille|Pokémon Vert Feuille|LeafGreen," +
          "Diamant|Pokémon Diamant|Diamond,Perle|Pokémon Perle|Pearl,Platine|Pokémon Platine|Platinum," +
          "Or HeartGold|HeartGold,Argent SoulSilver|SoulSilver,Noir|Pokémon Noir|Black,Blanc|Pokémon Blanc|White," +
          "X|Pokémon X,Y|Pokémon Y,Soleil|Pokémon Soleil|Sun,Lune|Pokémon Lune|Moon," +
          "Pokémon Snap|Snap,Pokémon Stadium|Stadium,Légendes Pokémon : Arceus|Légendes Arceus|Legends Arceus|Pokémon Legends: Arceus",
      60: "Rubis Oméga|Omega Ruby,Saphir Alpha|Alpha Sapphire,Ultra-Soleil|Ultra Sun,Ultra-Lune|Ultra Moon," +
          "Noir 2|Black 2,Blanc 2|White 2,Let's Go Pikachu|Pokémon Let's Go Pikachu,Let's Go Évoli|Pokémon Let's Go Évoli|Let's Go Eevee," +
          "Diamant Étincelant|Brilliant Diamond,Perle Scintillante|Shining Pearl,Colosseum,Pokémon Unite|Unite," +
          "Donjon Mystère|Pokémon Donjon Mystère|Mystery Dungeon,Pokémon Ranger|Ranger,Pokémon Pinball|Pinball," +
          "Pokkén Tournament|Pokken Tournament",
      85: "Pokémon XD|XD,Pokémon Conquest|Conquest,Pokémon Masters EX|Pokémon Masters,Pokémon Café Mix|Cafe Mix," +
          "Pokémon Sleep|Sleep,Pokémon Rumble|Rumble,Pokémon Dash|Dash,Pokémon Trozei|Trozei,Pokémon Channel|Channel",
      100: "Hey You Pikachu,Pokémon Puzzle League|Puzzle League,Pokémon Link|Link,Pokémon Battle Revolution|Battle Revolution,Learn With Pokémon Typing Adventure|Pokémon à la Conquête du Clavier",
    }
  },

  /* ---------- Types ---------- */
  {
    id: "lore-type",
    label: "Bases",
    text: "Citez un type de Pokémon",
    tiers: {
      10: "Feu|Fire,Eau|Water,Plante|Grass,Électrik|Electric,Normal",
      30: "Psy|Psychic,Spectre|Ghost,Dragon,Vol|Flying,Poison,Sol|Ground,Combat|Fighting,Glace|Ice",
      60: "Insecte|Bug,Roche|Rock,Acier|Steel,Ténèbres|Dark,Fée|Fairy",
      100: "Stellaire|Stellar",
    }
  },

  /* ---------- Régions ---------- */
  {
    id: "lore-region",
    label: "Lieux",
    text: "Citez une région Pokémon",
    tiers: {
      10: "Kanto,Johto,Hoenn",
      30: "Sinnoh,Unys|Unova,Kalos,Alola,Galar,Paldea",
      60: "Hisui,Orre,Kitakami",
      85: "Almia,Oblivia,Fiore,Ransei,Îles Sevii|Sevii Islands|Sevii,Orange Islands",
      100: "Blueberry|Blueberry Academy,Lental,Ultra-Espace|Ultra Space",
    }
  },

  /* ---------- Lieux célèbres ---------- */
  {
    id: "lore-place",
    label: "Lieux",
    text: "Citez une grotte, une tour, une forêt ou un lieu célèbre de Pokémon",
    tiers: {
      10: "Mont Sélénite|Mt. Moon|Mount Moon,Forêt de Jade|Viridian Forest,Route Victoire|Victory Road," +
          "Parc Safari|Safari Zone,Rock Tunnel,Tour Pokémon|Pokémon Tower",
      30: "Îles Écume|Seafoam Islands,Centrale|Power Plant,Manoir Pokémon|Pokémon Mansion," +
          "Grotte Taupiqueur|Diglett's Cave,Grotte Azuria|Cerulean Cave,Union Cave,Ilex Forest," +
          "Mont Argenté|Mt. Silver|Mount Silver,Tin Tower,Burned Tower,Ice Path,Dark Cave,Whirl Islands," +
          "Lake of Rage,Sylphe SARL|Silph Co.|Silph Co,Slowpoke Well",
      60: "Petalburg Woods,Granite Cave,Meteor Falls,Mt. Pyre|Mount Pyre,Cave of Origin,Sky Pillar," +
          "Mt. Coronet|Mount Coronet,Spear Pillar,Eterna Forest,Lake Verity,Lake Valor,Lake Acuity," +
          "Distortion World,Battle Frontier,Shoal Cave,Seafloor Cavern,Pokémon League",
      85: "Chargestone Cave,Twist Mountain,Giant Chasm,Dragonspiral Tower,Pinwheel Forest,Relic Castle," +
          "Reflection Cave,Cold Storage,Frost Cavern,Glittering Cave,Terminus Cave,Poni Canyon," +
          "Ten Carat Hill,Wela Volcano Park",
    }
  },
];
