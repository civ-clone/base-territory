"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tellOfTiles = exports.holdTiles = exports.releaseLostTiles = exports.reveal = void 0;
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
/**
 * Has each tile held by the city `wanted` says, and by nobody where it says none, and what that changes take effect:
 *  tiles gained are seen, and tiles lost are no longer worked. Tiles held as they should be already are left alone.
 */
const holdTiles = (game, wanted) => {
    const owners = game.extension(TileOwner_1.tileOwners), gained = new Map();
    owners
        .filter((holding) => wanted.get(holding.tile()) !== holding.city())
        .forEach((holding) => owners.unregister(holding));
    wanted.forEach((city, tile) => {
        var _a;
        if (owners.cityOf(tile) !== null) {
            return;
        }
        owners.claim(tile, city);
        gained.set(city.player(), [...((_a = gained.get(city.player())) !== null && _a !== void 0 ? _a : []), tile]);
    });
    gained.forEach((tiles, player) => (0, exports.reveal)(game, player, tiles));
    (0, exports.releaseLostTiles)(game);
};
exports.holdTiles = holdTiles;
/** A city that changed hands took its tiles with it, which changes none of what is held: so they are told of again. */
const tellOfTiles = (game, city) => game
    .extension(TileOwner_1.tileOwners)
    .tilesOf(city)
    .forEach((tile) => {
    game.engine.emit('territory:changed', tile);
});
exports.tellOfTiles = tellOfTiles;
//# sourceMappingURL=territory.js.map