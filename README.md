# base-territory

What follows from territory changing hands, whatever a rule set says of how cities come to hold tiles. Who holds each is
[`core-territory`](https://github.com/civ-clone/core-territory)'s.

- `reveal`: a player sees the tiles their cities hold, and those beside them.
- `releaseLostTiles`: no city goes on working a tile its player doesn't hold. Each chooses another by the rule set's
  `TileReassigned` rules, or as the caller says.
- `holdTiles`: each tile is held by the city a rule set works out it should be, and the two above follow from what that
  changes.
- `tellOfTiles`: a city that changes hands takes its tiles with it, which changes none of who holds what, so they are told
  of again (`territory:changed`).
- `withdrawal`: puts units off somebody's land, to the nearest tile they can stand on and go on from, or home
  (`Withdrawal`). The rule set says how far apart tiles are, and where isn't safe.
- `Revolt`: why a city changed hands, for one that went over to another civilization by itself.

These are functions for a rule set to call from its own rules: the package registers nothing. Civilization III and IV's rules
and the Culture add-on use them.
