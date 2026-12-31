import City from '@civ-clone/core-city/City';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import TileReassigned from '@civ-clone/core-city/Rules/TileReassigned';
import { tileOwners } from '@civ-clone/core-territory/TileOwner';

/**
 * `player` sees `tiles`, and those beside them. Only tiles not seen before are told of, each once. A player with no map
 *  sees none.
 */
export const reveal = (
  { playerWorlds }: Pick<Game, 'playerWorlds'>,
  player: Player,
  tiles: Tile[]
): void =>
  playerWorlds
    .getBy('player', player)
    .filter((playerWorld) => playerWorld.player() === player)
    .forEach((playerWorld) => {
      const unseen = [
        ...new Set(tiles.flatMap((tile) => [tile, ...tile.getNeighbours()])),
      ].filter((tile) => !playerWorld.includes(tile));

      if (unseen.length > 0) {
        playerWorld.register(...unseen);
      }
    });

/**
 * No city works a tile its player doesn't hold, other than its own: each chooses another in its place (`reassign`), as
 *  its rules have it (`TileReassigned`) unless the caller says otherwise.
 */
export const releaseLostTiles = (
  game: Pick<Game, 'extension' | 'rules' | 'workedTiles'>,
  reassign: (city: City, tile: Tile) => void = (city, tile): void => {
    game.rules.process(TileReassigned, city, tile);
  }
): void => {
  const owners = game.extension(tileOwners);

  game.workedTiles
    .filter(
      (workedTile) =>
        workedTile.tile() !== workedTile.city().tile() &&
        owners.ownerOf(workedTile.tile()) !== workedTile.city().player()
    )
    .forEach((workedTile) => {
      game.workedTiles.unregister(workedTile);

      reassign(workedTile.city(), workedTile.tile());
    });
};

/** A city that changed hands took its tiles with it, which changes none of what is held: so they are told of again. */
export const tellOfTiles = (
  game: Pick<Game, 'engine' | 'extension'>,
  city: City
): void =>
  game
    .extension(tileOwners)
    .tilesOf(city)
    .forEach((tile) => {
      game.engine.emit('territory:changed', tile);
    });
