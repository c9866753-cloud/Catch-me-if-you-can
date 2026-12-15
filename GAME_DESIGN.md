# CATCH ME IF YOU CAN — Master Game Design Document

## 1. Game Identity & Visual Style
- **Title:** Catch Me If You Can
- **Genre / Category:** 3D Comedy Social Heist, Party Deduction & Multiplayer (Making Friends & Comedy).
- **Art Style:** Stylized low-poly vinyl-toy 3D (inspired by Fall Guys & Party Animals) featuring **chubby, round chibi characters** with pear-shaped bellies, oversized heads, tiny stubby arms/legs, and wobbly walk animations.
- **Tech Stack:** Mobile web browser (GitHub Pages) + Google Play & Apple App Store (Capacitor), built with **Three.js (via CDN)**, **Firebase (Auth, Realtime Database, Firestore, Cloud Functions)**, **PeerJS / Agora SDK (Proximity Voice Chat)**, and **PayMongo / Xendit (GCash, Maya, Cards)** + **App Store IAP**.

## 2. Player Accounts & Cloud Save
- **Login Options (Firebase Auth):** Google Sign-In, Facebook Login, Email & Password, and Guest Login (with option to link to an account anytime).
- **Profile & Friend ID:** Every account has a unique Player ID, custom nickname, avatar frame, and match stats.
- **Cloud Wallet (Firestore):** Syncs topped-up **Gems**, earned **Coins**, unlocked **Chibi Skins & Guard Uniforms**, **Voice Changers**, **Consumables (Jailbreak Keys)**, **Loadouts**, and **Friend Lists**.

## 3. CODM-Style Lobby & Social System
- **3D Police Lineup Stage:** Player's chubby chibi stands in front of a mugshot height-chart wall showing equipped outfits, hats, and titles (swipe to rotate).
- **Party Squad Slots (`+` Icons):** Invite up to 4 friends (or 12 with VIP Party Host) to stand side-by-side in the lineup before queuing.
- **Global World Chat:** Live chat box on the lobby screen where players post room codes, recruit teammates, showcase VIP badges, and tap names to **Add Friend**, **Invite to Party**, or **Join Room**.
- **Random Role Shuffle:** Queuing in a party with friends does NOT put everyone on the same team—at match start, the server randomly picks **1–3 Guards** and makes everyone else **Thieves** (occasionally rolling a chaotic "All Friends on One Side" lobby).
- **Dual Loadout Prep:** Every player equips **1 Thief Active Skill** AND **1 Guard Active Skill** in the lobby before hitting START.
- **Heist Maps:** Multi-room connected floor plans with branching doorways (Supermarket & Luxury Mall, Art Museum, School, Bank Vault, Night Market).

## 4. Dynamic Start-of-Round Missions
- **Match Start Mission Banner (First 3 Seconds):** Assigns specific target items to Thieves (e.g., *"Steal the Golden Trophy, swap it with a goofy fake, and survive 2:00!"*) and alerts Guards which high-value items are on patrol alert.
- **Bonus Side-Dares:** Optional mid-round comedy objectives (e.g., *"Hide in a restroom toilet stall for 10 seconds while a Guard is in the room"* or *"Swap character within 5 meters of a Guard"*) for bonus Coins and XP.

## 5. Core 2-Minute Heist Gameplay Loop
1. **Unmistakable Visual Contrast (Guards vs. Varied Crowd):**
   - **30+ AI NPCs:** Spawn with **varied, randomized civilian outfits** (different shirt colors, hoodies, hats, glasses, and skin tones) walking realistic loops across connected rooms.
   - **Thieves:** Spawn wearing randomized civilian outfits matching the AI crowd.
   - **Guards / Police:** Always wear an **unmistakable navy Security Guard / Police uniform, peaked cap, and gold badge** (Guards cannot disguise as civilians).
2. **Steal & Draw a Goofy Fake:**
   - Thieves walk up to glowing display pedestals (Golden Trophy, Giant Diamond, Crown, Golden Banana) and tap **Steal**.
   - A **5-second finger-drawing sketchpad** pops up—the Thief draws a goofy replacement doodle, which spawns onto the pedestal as a flat cardboard cutout while the Thief hides the real loot.
3. **Character / Disguise Swap (2 Charges / 20s Rule — Thieves Only):**
   - Thieves can tap **Swap Character** up to **2 times** to instantly transform their outfit, hat, and colors into a new random civilian NPC look (with a puff of smoke).
   - Once used, a **20-second cooldown** counts down before the **2 charges** refresh.
4. **Act Like an NPC & Interactive Hiding Spots:**
   - Thieves toggle **"Act Like NPC"** to lock movement speed and turns to match AI bots.
   - Thieves can duck into **interactive hiding spots**—closing a **public restroom toilet stall door**, sitting on a toilet, playing an arcade machine, or browsing a shelf—to snap into an idle bot pose.
5. **Catching by Hand, Jail & 2-Minute Timer:**
   - Guards catch Thieves **only by hand** (tapping the **Grab** button at close range).
   - Caught Thieves are thrown into the **Center Glass Jail Cage**, where they remain visible and can still talk on **Proximity Mic**.
   - **Win Conditions:** Thieves win by completing their mission steal and surviving **2:00 full minutes** without getting caught; Guards win by jailing all Thieves before time runs out.
6. **Proximity Mic Comedy:**
   - Distance-based voice chat (PeerJS/Agora)—players only hear mics of characters nearby, making laughs or noise near a Guard blow their cover.
7. **End-of-Round Mugshot Screen:**
   - If a Thief gets caught or fails the 2:00 timer, a camera flash triggers a **Wanted Mugshot Card** in front of the Police Lineup wall showing their chibi in whatever outfit they were caught wearing, a funny crime charge (e.g., *"CAUGHT ON TOILET #3"*), and a button to **Post Mugshot to Global Chat** or save the image.

## 6. Character Skills
- **Base Controls (All Players):** Virtual Joystick, **Sprint** (with stamina bar), **Act Like NPC** toggle, **Swap Character** (Thieves: 2 charges / 20s cooldown), and **Steal & Draw** (Thieves) / **Hand Grab** (Guards).
- **Equipable Thief Skills (1 Slot):**
  - *AI Auto-Pilot (5s):* Walks with exact bot pathfinding.
  - *Banana Peel / Soap Drop:* Trips chasing Guards behind you.
  - *Silent Steps:* Removes sprint dust puffs and footstep SFX for 8 seconds.
  - *Cardboard Decoy:* Leaves a fake NPC cutout inside a toilet stall while sneaking away.
- **Equipable Guard Skills (1 Slot):**
  - *Long-Arm Grab:* Doubles hand-catch reach for one lunge.
  - *NPC Pulse Scanner:* Briefly outlines hidden players inside toilet stalls or behind props within 10m.
  - *Megaphone Siren:* Forces nearby players to flinch/wave, exposing humans from AI bots.

## 7. Pay-to-Win & Social Monetization Shop (Gem Top-Ups)
- **Disguise & Jail P2W:**
  - *VIP Wardrobe Pass:* Raises Character Swap limit from **2 to 4 uses**, cuts cooldown from **20s to 10s**, and lets players pick specific outfits.
  - *Jailbreak Key (Instant Bail):* Blows open the jail cage door immediately after getting caught.
  - *VIP Stall Lock:* Locks a restroom toilet stall door from the inside for 10 seconds.
  - *Golden Plunger Breacher (Guard):* Blasts open locked toilet stalls instantly.
- **Role, Mission & Heist P2W:**
  - *Guard / Thief Priority Pass:* Boosts odds of rolling your chosen role before a match.
  - *Mission Reroll & Double Contract:* Rerolls target pedestal to a closer one and doubles Coins/XP.
  - *3D Decoy Sculptor:* Replaces goofy finger drawings with a realistic 3D fake item.
  - *Dual Skill Slot:* Equip 2 Active Skills per role instead of 1.
  - *Unlimited Sprint Juice:* Removes stamina drain for one match.
- **Mic, Mugshot & Comedy Trolls:**
  - *Voice Changer Pack:* Demon, Chipmunk, Robot, and Megaphone mic filters.
  - *Meme Drawing Stamps & Neon Pens:* Paste meme faces or draw glowing neon doodles on stolen pedestals.
  - *VIP Mugshot Poses & Record Wipe:* Custom mugshot poses/frames and an option to erase a loss from your public record.
- **Lobby & Global Chat Flex:**
  - *VIP Crown & Rainbow Name:* Highlights messages at the top of Global Chat.
  - *12-Player Mega-Party Host:* Expands party lobby slots from 4 to 12 friends.
  - *Exclusive Chibi Skins & Uniforms:* Golden Suit, Sumo Outfit, SWAT Riot Helmet, Golden Sheriff Uniform, cash-trail footsteps.

## 8. Audio & Anti-Cheat
- **Synthesized Web Audio SFX:** Bouncy footsteps (robotic ticks when acting as NPC), marker scribble + "boing" on fake placement, magical "poof" on Disguise Swap, squeaky toilet stall doors + flush taunt, police whistle + iron jail slam, and camera shutter click on Mugshot.
- **Firebase Anti-Cheat:** Firestore rules lock Gem/Skin writes to verified Cloud Function payment webhooks only; Realtime Database enforces server-side cooldowns for the 2-swap/20s limit, Jailbreak Keys, and movement speed; Global Chat enforces a 2-second anti-spam cooldown.
