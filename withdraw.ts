import City from '@civ-clone/core-city/City';
import Game from '@civ-clone/core-game/Game';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
import Withdrawal from './Withdrawal';
import { canEnter } from '@civ-clone/core-unit/Rules/CanEnter';
import { holderOf } from '@civ-clone/core-territory/TileOwner';

export type WithdrawGame = Pick<
  Game,
  'cities' | 'landMasses' | 'rules' | 'transports' | 'units'
>;

/** What a rule set says of who is put off somebody's land, and of where to. */
export interface WithdrawOptions {
  /** How far apart two tiles are: never less than the steps between them. */
  distance: (from: Tile, to: Tile) => number;
  /** Whether `unit` goes by land. The rest go by water, but for those that go by air. */
  isByLand: (unit: Unit) => boolean;
  /** Whether `unit` goes by air, and so straight to its nearest city: by default, none does. */
  isByAir?: (unit: Unit) => boolean;
  /** Whether `unit` may share a tile with `other`, another player's: by default, nobody does. */
  mayShare?: (unit: Unit, other: Unit) => boolean;
  /** Whether `tile`, nobody else's and with nobody else on it, is somewhere to send `unit`: all are, by default. */
  isSafe?: (unit: Unit, tile: Tile) => boolean;
  /** Whether a ship can put to sea from `city`: by default, from any beside water. */
  isPort?: (city: City) => boolean;
  /** Done to each unit just before it goes. */
  leaving?: (unit: Unit) => void;
  /** How far off the land somebody may be put: any farther and they are sent home. */
  farthest?: number;
  /** The fewest tiles of free ground or water together that are worth being sent to: a smaller gap between borders is a trap. */
  room?: number;
}

const isFree = (unit: Unit, tile: Tile): boolean => {
  const holder = holderOf(tile);

  return holder === null || holder === unit.player();
};

/** How units are put off land that isn't theirs, as `options` has it. */
export const withdrawal = (
  game: WithdrawGame,
  {
    distance,
    isByLand,
    isByAir = () => false,
    mayShare = () => false,
    isSafe = () => true,
    isPort = (city) =>
      city
        .tile()
        .getNeighbours()
        .some((tile) => tile.isWater()),
    leaving = () => {},
    farthest = 12,
    room = 30,
  }: WithdrawOptions
): {
  wayOut: (unit: Unit) => Tile | null;
  withdraw: (units: Unit[]) => Unit[];
} => {
  const cityOn = (tile: Tile): City | null => game.cities.getByTile(tile),
    // Whether `unit` could go on from `tile` without crossing anybody's land: to land or waters of its own, or to plenty
    //  that is nobody's. `shut` are tiles already found to lead nowhere, and is added to.
    leadsOn = (unit: Unit, tile: Tile, shut: Set<Tile>): boolean => {
      if (shut.has(tile)) {
        return false;
      }

      const found = new Set<Tile>([tile]);

      for (const reached of found) {
        if (found.size >= room || holderOf(reached) === unit.player()) {
          return true;
        }

        reached
          .getNeighbours()
          .filter(
            (next) =>
              isFree(unit, next) &&
              (next.isLand() === isByLand(unit) ||
                cityOn(next)?.player() === unit.player())
          )
          .forEach((next) => found.add(next));
      }

      found.forEach((reached) => shut.add(reached));

      return false;
    },
    mayStand = (unit: Unit, tile: Tile): boolean => {
      const city = cityOn(tile),
        isHome = city?.player() === unit.player();

      return (
        isFree(unit, tile) &&
        (city === null || isHome) &&
        (tile.isLand() === isByLand(unit) || isHome) &&
        game.units
          .getByTile(tile)
          .every(
            (other) => other.player() === unit.player() || mayShare(unit, other)
          ) &&
        isSafe(unit, tile) &&
        canEnter(unit, tile, unit.tile(), game.rules)
      );
    },
    // The waters a ship on `from` can sail to without going far, through cities too.
    watersFrom = (from: Tile): Set<Tile> => {
      const found = new Set<Tile>([from]);

      for (const tile of found) {
        tile
          .getNeighbours()
          .filter(
            (next) =>
              distance(from, next) <= farthest &&
              (next.isWater() || cityOn(next) !== null)
          )
          .forEach((next) => found.add(next));
      }

      return found;
    },
    nearest = <T>(
      from: Tile,
      items: T[],
      tileOf: (item: T) => Tile
    ): T | null =>
      items.reduce<[T | null, number]>(
        ([best, least], item) => {
          const away = distance(from, tileOf(item));

          return away < least ? [item, away] : [best, least];
        },
        [null, Infinity]
      )[0],
    /** The nearest tile that is nobody's or its own for `unit`, by land on the same land, or else its nearest city. */
    wayOut = (unit: Unit): Tile | null => {
      const from = unit.tile(),
        land = game.landMasses.getByTile(from),
        shut = new Set<Tile>(),
        byAir = isByAir(unit),
        waters = byAir || isByLand(unit) ? null : watersFrom(from);

      for (let radius = 1; !byAir && radius <= farthest; radius++) {
        const tile = nearest(
          from,
          from
            .getSurroundingArea(radius)
            .entries()
            .filter(
              (tile) =>
                Math.ceil(distance(from, tile)) === radius &&
                (waters === null
                  ? game.landMasses.getByTile(tile) === land
                  : waters.has(tile)) &&
                mayStand(unit, tile) &&
                leadsOn(unit, tile, shut)
            ),
          (tile) => tile
        );

        if (tile !== null) {
          return tile;
        }
      }

      return (
        nearest(
          from,
          game.cities
            .getByPlayer(unit.player())
            .filter(
              (city) => !city.destroyed() && (waters === null || isPort(city))
            ),
          (city) => city.tile()
        )?.tile() ?? null
      );
    };

  return {
    wayOut,
    /** Puts each of `units` off the land it is on, and returns those there was somewhere for. Passengers go with their ship. */
    withdraw: (units) =>
      units.filter((unit) => {
        if (game.transports.hasUnit(unit)) {
          return false;
        }

        const to = unit.destroyed() ? null : wayOut(unit);

        if (to === null) {
          return false;
        }

        leaving(unit);
        unit.action(new Withdrawal(unit.tile(), to, unit, game.rules));

        return true;
      }),
  };
};

export default withdrawal;
