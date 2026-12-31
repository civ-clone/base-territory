"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tellOfTiles = exports.releaseLostTiles = exports.reveal = void 0;
const TileReassigned_1 = require("@civ-clone/core-city/Rules/TileReassigned");
const TileOwner_1 = require("@civ-clone/core-territory/TileOwner");
/**
 * `player` sees `tiles`, and those beside them. Only tiles not seen before are told of, each once. A player with no map
 *  sees none.
 */
const reveal = ({ playerWorlds }, player, tiles) => playerWorlds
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
exports.reveal = reveal;
/**
 * No city works a tile its player doesn't hold, other than its own: each chooses another in its place (`reassign`), as
 *  its rules have it (`TileReassigned`) unless the caller says otherwise.
 */
const releaseLostTiles = (game, reassign = (city, tile) => {
    game.rules.process(TileReassigned_1.default, city, tile);
}) => {
    const owners = game.extension(TileOwner_1.tileOwners);
    game.workedTiles
        .filter((workedTile) => workedTile.tile() !== workedTile.city().tile() &&
        owners.ownerOf(workedTile.tile()) !== workedTile.city().player())
        .forEach((workedTile) => {
        game.workedTiles.unregister(workedTile);
        reassign(workedTile.city(), workedTile.tile());
    });
};
exports.releaseLostTiles = releaseLostTiles;
/** A city that changed hands took its tiles with it, which changes none of what is held: so they are told of again. */
const tellOfTiles = (game, city) => game
    .extension(TileOwner_1.tileOwners)
    .tilesOf(city)
    .forEach((tile) => {
    game.engine.emit('territory:changed', tile);
});
exports.tellOfTiles = tellOfTiles;
//# sourceMappingURL=territory.js.map