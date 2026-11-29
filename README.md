# RPG HUD for Lumiverse

This repository is the Lumiverse Spindle port of the SillyTavern RPG HUD. The
read-only reference implementation is in the sibling `ST-RPG-HUD/` repository.

## Structure

- `spindle.json` declares the extension, its frontend/backend entry points, and
  the Lumiverse permissions it needs.
- `src/state.js` parses and serializes the existing `<rpg_state>` pipe format.
- `src/backend.js` reads and updates chat messages and can add the latest RPG
  state to a generation prompt when enabled in the HUD.
- `src/frontend.js` mounts the HUD in Lumiverse's drawer and renders the state.
  It listens for chat/message lifecycle events and requests fresh state scans.

The port is in progress. Current coverage includes Spindle registration, chat
scanning, core pipe parsing and serialization, a HUD with structured editing
for world and character data, entity add/remove, a raw pipe-block editor,
chat write-back, and optional prompt injection. World dates inherit the latest
explicit year in chat history when a later RPG block omits it. The state scan also rebuilds
the bond ledger from earlier RPG blocks, carries forward unfired EVENT/DOOM
timers, and repairs unchanged countdown timers when combat rounds advance.
When a bond or timer is removed from the current state, the HUD offers an
explicitly confirmed cleanup of matching entries in chat history and saved
swipes. The HUD also compares watched character lists with the preceding RPG
block and flags meaningful detail loss in item, skill, and passive entries,
while normalizing number-only quantity and counter changes.
Dropped descriptions include a suggested description-preserving version that
can be restored with an explicit button.
The restore updates only that list entry in the latest RPG block. A weekday
mismatch against the explicit calendar date can be corrected with a button
that updates only the latest RPG block's Time field.
Structured edits show a change review before saving and add an OOC instruction
so the model treats manual values as canon. Raw pipe edits produce the same
change note, and later HUD write-backs preserve it. The instruction asks the
model not to copy the note into its next state block.
A bond tracker sorts relationships by value, shows whether each person is
currently in the scene, and lets users adjust the ledger in place. Adjustments
stay synchronized with matching party and NPC bond fields.
Player, party, enemy, NPC, and vehicle cards now provide quick HP and MP/EN
adjustments and inline status effect add/remove controls; changes save to the
latest RPG block.
Dynamic meters display with current/max bars and support inline value changes,
addition, and removal for the player and each scene character.
Party, enemy, and NPC rosters can be edited in place: add a named character,
move a character between groups while retaining its tracked fields, or remove
it from the current scene.
State tools can append the current block to the Lumiverse composer, update the
latest assistant reply with the current block, or reset that block to defaults
after confirmation. Removed historical bonds can be reviewed and unblocked in
HUD preferences. The original Regex script is included unchanged at
`regex/rpg-hud-regex.json`.
Pipe diagnostics identify malformed delimiters and repeated fields with line
and character locations, and open the source block in the raw editor. The Log
drawer supports search and changed-turn filtering, and can restore the previous
saved state after confirmation. The Lore drawer compares a live activation
check with the saved post-reply snapshot and shows entry rules, activation
source, and heuristic transcript-key evidence. An optional draggable status widget
can stay visible outside the HUD drawer.
A separate Notes drawer stores private notes for the current chat or
all chats using per-user extension storage; note contents are never injected
into prompts. The Lore drawer can inspect currently activated Lumiverse
world-book entries, including their source, keywords, and entry content. It
saves the latest post-reply activation check per chat and can run a fresh live
check; probability-based results can differ from the exact generation result.
When Lumiverse has a saved generation breakdown, the drawer also shows the
resolved world-info blocks sent for that exact reply and marks current entry
text found in those blocks. Lumiverse's published breakdown does not expose
per-entry recursion edges, so an exact trigger tree is unavailable.
User preferences now persist seven visual presets (Classic, Forest, Arcane,
Slate, SAO, System, and Gray Fog), compact layout, and the floating widget
alongside the prompt-injection toggle; they can be reset or transferred with a
versioned code. Character cards show meters and status effects, with inventory and abilities
available in expandable details. The HUD can advance the campaign clock by an
hour or a day, including date and written-weekday rollover. Timer rows show
their kinds and deadline countdowns; turn timers can advance together or be
adjusted individually, while charge pools have a progress bar and spend/restore
controls. These actions save back to the latest RPG block. A separate Log drawer
summarizes the latest 30 RPG state blocks and derives changes between
consecutive blocks.
Timers can also be added using the established `Name:Value:KIND` syntax or
removed inline; removals can offer the existing history cleanup confirmation.
The SAO, System, and Gray Fog presets use distinct panel, typography, spacing,
and control layouts while sharing the same RPG data and editing actions.

## Permissions

The manifest requests `chats`, `chat_mutation`, `interceptor`, `world_books`,
`ui_panels`, and `generation` for reading/updating chat state, optionally
enriching generation prompts, inspecting active world-book entries and saved
prompt breakdowns, and showing the optional floating status widget. Lumiverse
asks the user to grant gated
permissions.
