"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.withdrawal = void 0;
const Withdrawal_1 = require("./Withdrawal");
const CanEnter_1 = require("@civ-clone/core-unit/Rules/CanEnter");
const TileOwner_1 = require("@civ-clone/core-territory/TileOwner");
const isFree = (unit, tile) => {
    const holder = (0, TileOwner_1.holderOf)(tile);
    return holder === null || holder === unit.player();
};
/** How units are put off land that isn't theirs, as `options` has it. */
const withdrawal = (game, { distance, isByLand, isByAir = () => false, mayShare = () => false, isSafe = () => true, isPort = (city) => city
    .tile()
    .getNeighbours()
    .some((tile) => tile.isWater()), leaving = () => { }, farthest = 12, room = 30, }) => {
    const cityOn = (tile) => game.cities.getByTile(tile), 
    // Whether `unit` could go on from `tile` without crossing anybody's land: to land or waters of its own, or to plenty
    //  that is nobody's. `shut` are tiles already found to lead nowhere, and is added to.
    leadsOn = (unit, tile, shut) => {
        if (shut.has(tile)) {
            return false;
        }
        const found = new Set([tile]);
        for (const reached of found) {
            if (found.size >= room || (0, TileOwner_1.holderOf)(reached) === unit.player()) {
                return true;
            }
            reached
                .getNeighbours()
                .filter((next) => {
                var _a;
                return isFree(unit, next) &&
                    (next.isLand() === isByLand(unit) ||
                        ((_a = cityOn(next)) === null || _a === void 0 ? void 0 : _a.player()) === unit.player());
            })
                .forEach((next) => found.add(next));
        }
        found.forEach((reached) => shut.add(reached));
        return false;
    }, mayStand = (unit, tile) => {
        const city = cityOn(tile), isHome = (city === null || city === void 0 ? void 0 : city.player()) === unit.player();
        return (isFree(unit, tile) &&
            (city === null || isHome) &&
            (tile.isLand() === isByLand(unit) || isHome) &&
            game.units
                .getByTile(tile)
                .every((other) => other.player() === unit.player() || mayShare(unit, other)) &&
            isSafe(unit, tile) &&
            (0, CanEnter_1.canEnter)(unit, tile, unit.tile(), game.rules));
    }, 
    // The waters a ship on `from` can sail to without going far, through cities too.
    watersFrom = (from) => {
        const found = new Set([from]);
        for (const tile of found) {
            tile
                .getNeighbours()
                .filter((next) => distance(from, next) <= farthest &&
                (next.isWater() || cityOn(next) !== null))
                .forEach((next) => found.add(next));
        }
        return found;
    }, nearest = (from, items, tileOf) => items.reduce(([best, least], item) => {
        const away = distance(from, tileOf(item));
        return away < least ? [item, away] : [best, least];
    }, [null, Infinity])[0], 
    /** The nearest tile that is nobody's or its own for `unit`, by land on the same land, or else its nearest city. */
    wayOut = (unit) => {
        var _a, _b;
        const from = unit.tile(), land = game.landMasses.getByTile(from), shut = new Set(), byAir = isByAir(unit), waters = byAir || isByLand(unit) ? null : watersFrom(from);
        for (let radius = 1; !byAir && radius <= farthest; radius++) {
            const tile = nearest(from, from
                .getSurroundingArea(radius)
                .entries()
                .filter((tile) => Math.ceil(distance(from, tile)) === radius &&
                (waters === null
                    ? game.landMasses.getByTile(tile) === land
                    : waters.has(tile)) &&
                mayStand(unit, tile) &&
                leadsOn(unit, tile, shut)), (tile) => tile);
            if (tile !== null) {
                return tile;
            }
        }
        return ((_b = (_a = nearest(from, game.cities
            .getByPlayer(unit.player())
            .filter((city) => !city.destroyed() && (waters === null || isPort(city))), (city) => city.tile())) === null || _a === void 0 ? void 0 : _a.tile()) !== null && _b !== void 0 ? _b : null);
    };
    return {
        wayOut,
        /** Puts each of `units` off the land it is on, and returns those there was somewhere for. Passengers go with their ship. */
        withdraw: (units) => units.filter((unit) => {
            if (game.transports.hasUnit(unit)) {
                return false;
            }
            const to = unit.destroyed() ? null : wayOut(unit);
            if (to === null) {
                return false;
            }
            leaving(unit);
            unit.action(new Withdrawal_1.default(unit.tile(), to, unit, game.rules));
            return true;
        }),
    };
};
exports.withdrawal = withdrawal;
exports.default = exports.withdrawal;
//# sourceMappingURL=withdraw.js.map