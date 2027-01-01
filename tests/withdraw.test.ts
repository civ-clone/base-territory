import { Land, Water } from '@civ-clone/core-terrain/Types';
import City from '@civ-clone/core-city/City';
import Game from '@civ-clone/core-game/Game';
import Generator from '@civ-clone/core-world-generator/Generator';
import { Land as LandUnit } from '@civ-clone/base-unit-type-land/Land';
import { Air } from '@civ-clone/base-unit-type-air/Air';
import { NavalTransport } from '@civ-clone/base-unit-type-naval-transport/NavalTransport';
import { Naval } from '@civ-clone/base-unit-type-naval/Naval';
import Player from '@civ-clone/core-player/Player';
import Revolt, { isRevolt } from '../Revolt';
import Terrain from '@civ-clone/core-terrain/Terrain';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
import TransportManifest from '@civ-clone/core-unit-transport/TransportManifest';
import World from '@civ-clone/core-world/World';
import { expect } from 'chai';
import { tileOwners } from '@civ-clone/core-territory/TileOwner';
import withdrawal, { WithdrawOptions } from '../withdraw';

class Plains extends Land {}
class Sea extends Water {}

const size = 12;

/** Land, with the sea along its last rows. The rival holds everything up to `held` columns in. */
const setUp = async (held: number, options: Partial<WithdrawOptions> = {}) => {
  class Coast extends Generator {
    async generate(): Promise<Terrain[]> {
      return Array.from({ length: size * size }, (_, index) =>
        index >= size * (size - 3) ? new Sea() : new Plains()
      );
    }
  }

  const game = new Game(),
    world = await new World(
      new Coast(size, size),
      game.rules,
      game.landMasses
    ).build(),
    [player, rival] = [new Player(game.rules), new Player(game.rules)],
    at = (x: number, y: number): Tile => world.get(x, y),
    city = new City(rival, at(1, 1), 'Theirs', game.rules),
    owners = game.extension(tileOwners);

  game.cities.register(city);
  world
    .filter((tile) => tile.x() < held)
    .forEach((tile) => owners.claim(tile, city));

  return {
    at,
    city,
    game,
    owners,
    player,
    rival,
    place: (Type: typeof Unit, by: Player, x: number, y: number): Unit => {
      const unit = new (Type as any)(
        null,
        by,
        at(x, y),
        game.rules,
        game.transports
      );

      game.units.register(unit);

      return unit;
    },
    ...withdrawal(game, {
      distance: (from, to) =>
        Math.ceil(
          Math.max(
            ...from.map().topology().logicalDelta!(
              from.x(),
              from.y(),
              to.x(),
              to.y()
            )!.map(Math.abs)
          )
        ),
      isByLand: (unit) => unit instanceof LandUnit,
      room: 10,
      ...options,
    }),
  };
};

describe('withdrawal', (): void => {
  it('should put a unit on the nearest tile that is nobody’s', async (): Promise<void> => {
    const left: Unit[] = [],
      { at, place, player, withdraw } = await setUp(6, {
        leaving: (unit) => left.push(unit),
      }),
      unit = place(LandUnit, player, 4, 4);

    unit.moves().set(1);
    expect(withdraw([unit]).length).to.equal(1);
    expect([unit.tile().x(), unit.moves().value()]).to.eql([6, 0]);
    expect(unit.tile().isLand()).to.equal(true);
    expect(left.length).to.equal(1);
    expect(at(4, 4) === unit.tile()).to.equal(false);
  });

  it('should keep a ship to the water, and off what isn’t safe', async (): Promise<void> => {
    const { place, player, wayOut } = await setUp(6),
      ship = place(Naval, player, 5, 10);

    expect(wayOut(ship)!.isWater()).to.equal(true);
    expect(wayOut(ship)!.x()).to.equal(6);

    const careful = await setUp(6, { isSafe: (_, tile) => tile.x() > 7 });

    expect(
      careful.wayOut(careful.place(Naval, careful.player, 5, 10))!.x()
    ).to.equal(8);
  });

  it('should not send anybody where somebody else is, or into a gap between borders', async (): Promise<void> => {
    const { at, city, owners, place, player, rival, wayOut } = await setUp(6),
      unit = place(LandUnit, player, 5, 4);

    for (let y = 0; y < size; y++) {
      place(LandUnit, rival, 6, y);
    }

    expect(wayOut(unit)!.x()).to.equal(7);

    // All but a strip of three tiles, which leads nowhere.
    for (let x = 6; x < size; x++) {
      for (let y = 0; y < size; y++) {
        if (x !== 8 || y < 3 || y > 5) {
          owners.claim(at(x, y), city);
        }
      }
    }

    expect(wayOut(unit) === null).to.equal(true);
  });

  it('should let those share a tile who may', async (): Promise<void> => {
    const { place, player, rival, wayOut } = await setUp(6, {
      mayShare: () => true,
    });

    for (let y = 0; y < size; y++) {
      place(LandUnit, rival, 6, y);
    }

    expect(wayOut(place(LandUnit, player, 5, 4))!.x()).to.equal(6);
  });

  it('should leave passengers to go with their ship', async (): Promise<void> => {
    const { at, game, place, player, withdraw } = await setUp(6),
      ship = place(NavalTransport, player, 5, 10) as NavalTransport,
      passenger = place(LandUnit, player, 5, 10);

    game.transports.register(
      new TransportManifest(ship, passenger as any, at(5, 10))
    );
    expect(withdraw([passenger, ship]).length).to.equal(1);
    expect([ship.tile().x(), passenger.tile().x()]).to.eql([6, 5]);
  });

  it('should go by a distance that isn’t whole, and no farther than it’s told', async (): Promise<void> => {
    const apart = (from: Tile, to: Tile) => from.distanceFrom(to),
      near = await setUp(6, {
        distance: apart,
        isSafe: (_, tile) => tile.y() !== 4,
      }),
      unit = near.place(LandUnit, near.player, 4, 4);

    expect(near.wayOut(unit)!.distanceFrom(unit.tile())).to.be.within(2.2, 2.3);

    const short = await setUp(6, { farthest: 1 });

    expect(
      short.wayOut(short.place(LandUnit, short.player, 4, 4)) === null
    ).to.equal(true);
  });

  it('should send aircraft straight home', async (): Promise<void> => {
    const { at, game, place, player, wayOut } = await setUp(6, {
        isByAir: (unit) => unit instanceof Air,
      }),
      home = new City(player, at(9, 4), 'Ours', game.rules);

    game.cities.register(home);
    expect(wayOut(place(Air, player, 4, 8)) === home.tile()).to.equal(true);
  });

  it('should send home whoever has nowhere else, a ship only to a port', async (): Promise<void> => {
    const { at, game, place, player, wayOut, withdraw } = await setUp(size),
      unit = place(LandUnit, player, 4, 4),
      ship = place(Naval, player, 4, 10);

    expect(withdraw([unit]).length).to.equal(0);
    expect(unit.tile() === at(4, 4)).to.equal(true);

    const [inland, port] = [
      [8, 4],
      [8, 8],
    ].map(([x, y]) => new City(player, at(x, y), 'Ours', game.rules));

    game.cities.register(inland, port);
    expect(wayOut(unit) === inland.tile()).to.equal(true);
    expect(wayOut(ship) === port.tile()).to.equal(true);
  });
});

describe('Revolt', (): void => {
  it('should be told from any other cause', (): void => {
    expect([new Revolt(), null, {}].map(isRevolt)).to.eql([true, false, false]);
  });
});
