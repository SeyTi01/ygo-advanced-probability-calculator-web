# December 2026 archetype decisions

The [December 5 checkpoint](https://github.com/SeyTi01/ygo-advanced-probability-calculator-web/actions/runs/47504046963)
produced [111 pending labels](https://github.com/SeyTi01/ygo-advanced-probability-calculator-web/blob/8ebdd9cd01d68543c40d7f455ca70971a8c01f3a/infrastructure/card-catalog/snapshots/refresh/audit.json).
This review covers all of them. The generator reads [the policy](../archetype-policy.json).
This record describes that checkpoint only.

## 88 new families

The evidence column identifies a card whose English text names a group, with
its ID in the retained `cardinfo.json`. For example, Dark Burning Attack
requires a Dark Magician Girl **monster**. Other effects can still require
the exact card Dark Magician Girl. The evidence card itself need not belong
to the group. Two newly announced families use Konami product information.

The last column counts eligible Main Deck cards after applying permanent
names and exclusions. Zero means the label has evidence but no eligible
members in this snapshot. Effects can impose further restrictions such
as card type or zone. The name property alone does not grant eligibility.

| Family | Group reference | Main Deck |
| --- | --- | ---: |
| Aquarium | Aquaactress Tetra (39260991) | 3 |
| Artorigus | Avalon (82140600) | 1 |
| Celestigard | [Immortal Phoenix](https://www.yugioh-card.com/en/products/imph/) names Celestigard monsters | 0 |
| Cipher Dragon | Galaxy-Eyes Cipher X Dragon (28346136) | 0 |
| Counter | Battlin' Boxer Uppercutter (11522479) | 19 |
| D/D/D | D/D/D Headhunt (91781484) | 15 |
| Dante | Beatrice, Lady of the Eternal (27552504) | 0 |
| Dark Magician Girl | Dark Burning Attack (49702428) | 3 |
| Diactorus | Theorealized Medius (90875418) | 0 |
| Dominus Purge | Dominusteer Rosepamela (65302903) | 1 |
| Doom King | D/D/D/D Dimensional King Arc Crisis (71398055) | 1 |
| Earthbound Immortal | Earthbound Geoglyph (44710391) | 11 |
| Elder Entity | Forbidden Trapezohedron (49033797) | 0 |
| Evolution Pill | Animadorned Archosaur (98022050) | 4 |
| Fire King Avatar | Fire King Avatar Garunix (54149433) | 6 |
| Forbidden One | Break the Seal (69873498) | 5 |
| Galaxy-Eyes Tachyon Dragon | Lord of the Tachyon Galaxy (44466810) | 0 |
| Geargiano | Geargia Change (29087919) | 3 |
| Harpie Lady | Triangle Ecstasy Harpie Lady Sisters (27533198) | 11 |
| Hazy Flame | Hazy Flame Hydra (8696773) | 7 |
| Heavy Metal | [Maze of Machines](https://www.yugioh-card.com/eu/product/maze-of-machines/) specifies Heavy Metal Spells and Traps | 1 |
| Heraldic Beast | Advanced Heraldry Art (61314842) | 10 |
| Heroic Challenger | Heroic Challenger - Ambush Soldier (92609670) | 12 |
| Inmato | Cherry Inmato (525110) | 2 |
| LV | Level Modulation (61850482) | 38 |
| Laundsallyn | Avalon (82140600) | 1 |
| Legendary Dragon | Legend of Heart (89397517) | 3 |
| Magnet Warrior Sigma | Tellusion the Magna Warrior (24431911) | 2 |
| Meklord Army | Fortissimo the Mobile Fortress (86997073) | 5 |
| Meklord Astro | Meklord Astro the Eradicator (2992036) | 4 |
| Meklord Emperor | Meklord Fortress (67328336) | 5 |
| Melodious Maestra | Bloom Diva the Melodious Choir (84988419) | 2 |
| Mystical Spirit of the Forest | Carpiponica, Mystical Beast of the Forest (85055821) | 1 |
| Necrovalley | Gravekeeper's Ambusher (22134079) | 5 |
| Nitro | Nitro Synchron (96182448) | 2 |
| Nordic Alfar | Loki, Lord of the Aesir (67098114) | 5 |
| Nordic Ascendant | Odin, Father of the Aesir (93483212) | 3 |
| Nordic Beast | Tanngnjostr of the Nordic Beasts (14677495) | 5 |
| Nordic Relic | Dverg of the Nordic Alfar (13455953) | 7 |
| Number 99 | Hyper Rank-Up-Magic Ultimate Force (87818869) | 0 |
| Number C | Barian Untopia (30761649) | 0 |
| Number C39 | DZW - Chimera Clad (6330307) | 0 |
| Numeron Gate | Numeron Calling (77402960) | 0 |
| Numerounius | Numeron Storm (20936251) | 0 |
| Old Entity | Forbidden Trapezohedron (49033797) | 0 |
| Outer Entity | Forbidden Trapezohedron (49033797) | 0 |
| PSY-Framegear | PSY-Framelord Lambda (8802510) | 5 |
| Palladium | Soul Servant (23020408) | 3 |
| Pendulumgraph | Double Iris Magician (49684352) | 3 |
| R-Genex | R-Genex Crusher (65149697) | 9 |
| Rank-Down-Magic | Zexal Construction (62623659) | 1 |
| Reactor | Dark Flattop (67904682) | 6 |
| Rebellion | Odd-Eyes Rebellion Dragon Overlord (98452268) | 2 |
| Red Dragon Archfiend | Hot Red Dragon Archfiend Bane (36857073) | 2 |
| Ritual Beast Tamer | Ritual Beast Ambush (57815601) | 7 |
| Ritual Beast Ulti | Ritual Beast Ulti-Gaiapelio (56655675) | 0 |
| SPYRAL GEAR | SPYRAL Quik-Fix (78080961) | 5 |
| SPYRAL MISSION | SPYRAL Master Plan (91258852) | 3 |
| Shark Drake | Drake Shark (81096431) | 0 |
| Shien | Gateway of the Six (27970830) | 12 |
| Shiranui Spectralsword | Shiranui Squire (41562624) | 2 |
| Skull Guardian | Barrier of the Voiceless Voice (98477480) | 2 |
| Skyscraper | Skydive Scorcher (40522482) | 2 |
| Smile | Performapal Smile Sorcerer (7799906) | 5 |
| Spiritual Beast | Ritual Beast Ambush (57815601) | 6 |
| Spiritual Earth Art | Awakening of the Possessed - Nefariouser Archfiend (65268179) | 1 |
| Spiritual Fire Art | Awakening of the Possessed - Greater Inari Fire (92652813) | 1 |
| Spiritual Water Art | Awakening of the Possessed - Gagigobyte (74426895) | 1 |
| Spiritual Wind Art | Awakening of the Possessed - Rasenryu (410904) | 1 |
| Subterror Behemoth | Subterror Behemoth Stygokraken (65976795) | 9 |
| Super Quantal Mech Beast | Super Quantal Alphancall Appeal (15721392) | 0 |
| Super Quantum | Super Quantal Alphan Spike (72332074) | 6 |
| Superheavy Samurai Soul | Superheavy Samurai Monk Big Benkei (19510093) | 11 |
| Supreme King Dragon | Performapal Duelist Extraordinaire (92644052) | 3 |
| Supreme King Gate | Performapal Duelist Extraordinaire (92644052) | 3 |
| The Winged Dragon of Ra | Sun God Domination (43266500) | 3 |
| Unchained Soul | Unchained Firelord of Yama (94014327) | 5 |
| Vehicroid | Vehicroid Connection Zone (23299957) | 1 |
| Virtual World Gate | Virtual World City - Kauwloon (14886190) | 3 |
| Void Ogre Dragon | Zero Gate of the Void (100465011) | 0 |
| Welcome Labrynth | Labrynth Labyrinth (33407125) | 3 |
| White Aura | White Reincarnation (91434208) | 0 |
| White Night | White Knight Lord (14732294) | 2 |
| Winged Kuriboh | Sabatiel - The Philosopher's Stone (80831721) | 5 |
| Wingman | Elemental HERO Shining Neos Wingman (56733747) | 0 |
| ZS - | Zexal Construction (62623659) | 4 |
| ZW - | Zexal Construction (62623659) | 12 |
| sprout | Sylvan Princessprout (20579538) | 2 |

### Boundaries

- `LV` and `Number C` take attached digits. `LV` is case-sensitive. The
  `Number C39` rule also retains the broader `Number C` and `Number` keys.
- Match `Heavy Metal` at the beginning of a name. This covers Heavy Metal
  Raiders and the announced Heavy Metalmorph without matching Cocatorium
  the Heavy Metal Avian.
- Match `Superheavy Samurai Soul` at a token start for Soulpiercer and
  other joined names. Match `Ritual Beast Tamer`, `Welcome Labrynth`,
  `ZW -` and `sprout` at a token end for Spiritual Beast Tamer Winda,
  Farewelcome Labrynth, DZW and SZW cards, and Sylvan Princessprout.
- `Counter` uses whole tokens plus Counterpunch and Counterblow. The
  Counter Trap subtype alone does not confer membership. Encounter and
  Counterattack do not qualify by substring.
- The Eye of Timaeus, The Claw of Hermos and The Fang of Critias have
  additional permanent Legendary Dragon names. Their printed names and
  direct-card selectors stay unchanged.

## 5 existing spellings

| Source label | Existing key | Reason |
| --- | --- | --- |
| The Phantom Knights | Phantom Knights | Existing declaration alias |
| lswarm | Lswarm | Case-insensitive spelling |
| roid | Roid | Case-insensitive spelling |
| sphinx | Sphinx | Case-insensitive spelling |
| tellarknight | Tellarknight | Case-insensitive spelling |

## 18 exclusions

These decisions concern the English name policy at this checkpoint.
Revisit them if new cards supply group references.

| Label | Reason |
| --- | --- |
| Black | The Black Shasta tag gives no rule for unrelated names containing Black. |
| Cybernetic | [English Cyber Dragon Core](https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=10866&ope=2&request_locale=en) uses Cyber, already matched as a prefix. [Japanese text](https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=10866&ope=2&request_locale=ja) distinguishes the two. |
| Darkness | Broad name fragment without an English group reference. |
| Duel Dragon | The tag on Void Ogre Dragon Zero does not establish a name group. |
| Dueling Equipment | No English name or group reference uses this label. |
| Emissary of Darkness | Gorz contains the phrase. The associated cards supply no group reference. |
| Endless Darkness | References identify the exact card or cards that mention it. |
| Gadjiltron | Shared by two Ancient Gear names without group support. |
| Hex-Sealed Fusion | Parallel Fusion substitutes with no reference to the trio as a name group. |
| Mireniamu | Japanese reading covered in English by Millennium. |
| Mythical Dragon | Association on Chaos Dragon Levianeer without an English name rule. |
| Nightmare | The Nightmare Twinkle tag cannot classify all names containing Nightmare. |
| Number 10X | Barian Untopia checks for a number in the range 101 through 107. |
| Number C10X | CXyz Barian Hope specifies Number C101 through C107. |
| Sennen | Japanese reading covered in English by Millennium. |
| Yo-kai Girl | Thematic label for cards such as Ash Blossom & Joyous Spring. |
| Z-ONE | Soul Binding Gate refers to the exact Spell. |
| `\| supports_archetypes    Power Patron` | Malformed provider field on Shade the Obscure. Preserve the existing Power Patron key. |
