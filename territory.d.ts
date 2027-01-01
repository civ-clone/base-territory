import City from '@civ-clone/core-city/City';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
/**
 * `player` sees `tiles`, and those beside them. Only tiles not seen before are told of, each once. A player with no map
 *  sees none.
 */
export declare const reveal: (
  { playerWorlds }: Pick<Game, 'playerWorlds'>,
  player: Player,
  tiles: Tile[]
) => void;
/**
 * No city works a tile its player doesn't hold, other than its own: each chooses another in its place (`reassign`), as
 *  its rules have it (`TileReassigned`) unless the caller says otherwise.
 */
export declare const releaseLostTiles: (
  game: Pick<Game, 'extension' | 'rules' | 'workedTiles'>,
  reassign?: (city: City, tile: Tile) => void
) => void;
/**
 * Has each tile held by the city `wanted` says, and by nobody where it says none, and what that changes take effect:
 *  tiles gained are seen, and tiles lost are no longer worked. Tiles held as they should be already are left alone.
 */
export declare const holdTiles: (
  game: Pick<Game, 'extension' | 'playerWorlds' | 'rules' | 'workedTiles'>,
  wanted: Map<Tile, City>
) => void;
/** A city that changed hands took its tiles with it, which changes none of what is held: so they are told of again. */
export declare const tellOfTiles: (
  game: Pick<Game, 'engine' | 'extension'>,
  city: City
) => void;
