import { holdTiles, releaseLostTiles, reveal, tellOfTiles } from '../territory';
import City from '@civ-clone/core-city/City';
import Effect from '@civ-clone/core-rule/Effect';
import Game from '@civ-clone/core-game/Game';
import Generator from '@civ-clone/core-world-generator/Generator';
import { Land } from '@civ-clone/core-terrain/Types';
import Player from '@civ-clone/core-player/Player';
import PlayerWorld from '@civ-clone/core-player-world/PlayerWorld';
import Terrain from '@civ-clone/core-terrain/Terrain';
import Tile from '@civ-clone/core-world/Tile';
import TileReassigned from '@civ-clone/core-city/Rules/TileReassigned';
import WorkedTile from '@civ-clone/core-city/WorkedTile';
import World from '@civ-clone/core-world/World';
import { expect } from 'chai';
import { tileOwners } from '@civ-clone/core-territory/TileOwner';

class Plains extends Land {}

class PlainsGenerator extends Generator {
  async generate(): Promise<Terrain[]> {
    return new Array(this.height() * this.width())
      .fill(0)
      .map((): Terrain => new Plains());
  }
}

const where = (tiles: Tile[]): string[] =>
  tiles.map((tile) => `${tile.x()},${tile.y()}`).sort();

const setUp = async () => {
  const game = new Game(),
    world = await new World(
      new PlainsGenerator(12, 12),
      game.rules,
      game.landMasses
    ).build(),
    [player, rival] = [new Player(game.rules), new Player(game.rules)],
    city = new City(player, world.get(5, 5), 'Ours', game.rules),
    owners = game.extension(tileOwners);

  owners.claim(city.tile(), city);

  return { city, game, owners, player, rival, world };
};

describe('territory', (): void => {
  it('should show a player the tiles they hold and those beside them, telling of each once', async (): Promise<void> => {
    const { game, player, rival, world } = await setUp(),
      [ours, theirs] = [player, rival].map(
        (who) => new PlayerWorld(who, world, game.rules)
      );

    game.playerWorlds.register(ours, theirs);
    ours.register(world.get(4, 4));

    reveal(game, player, [world.get(5, 5), world.get(6, 5)]);

    expect(ours.entries().length).to.equal(12);
    expect(ours.includes(world.get(7, 6))).to.equal(true);
    expect(ours.includes(world.get(8, 5))).to.equal(false);
    expect(theirs.entries().length).to.equal(0);

    reveal(game, player, [world.get(5, 5)]);
    expect(ours.entries().length).to.equal(12);
  });

  it('should show nothing to a player with no map', async (): Promise<void> => {
    const { game, player, world } = await setUp();

    expect((): void => reveal(game, player, [world.get(5, 5)])).not.to.throw();
  });

  it('should have a city stop working only what its player does not hold, and choose again', async (): Promise<void> => {
    const { city, game, owners, rival, world } = await setUp(),
      theirs = new City(rival, world.get(8, 5), 'Theirs', game.rules),
      chosen: Tile[] = [];

    game.rules.register(
      new TileReassigned(
        'test:reassigned',
        new Effect((_: City, tile: Tile): void => {
          chosen.push(tile);
        })
      )
    );

    // One held, one a rival holds and one nobody does. Its own tile isn't given up, whoever holds it.
    owners.release(city.tile());
    owners.claim(world.get(5, 6), city);
    owners.claim(world.get(6, 5), theirs);
    [
      world.get(5, 5),
      world.get(5, 6),
      world.get(6, 5),
      world.get(4, 5),
    ].forEach((tile) => game.workedTiles.register(new WorkedTile(tile, city)));

    releaseLostTiles(game);

    expect(
      where(game.workedTiles.getByCity(city).map((worked) => worked.tile()))
    ).to.eql(['5,5', '5,6']);
    expect(where(chosen)).to.eql(['4,5', '6,5']);
  });

  it('should have it choose as the caller says instead', async (): Promise<void> => {
    const { city, game, world } = await setUp(),
      chosen: string[] = [];

    game.rules.register(
      new TileReassigned(
        'test:reassigned',
        new Effect((): void => {
          chosen.push('by the rules');
        })
      )
    );
    game.workedTiles.register(new WorkedTile(world.get(4, 5), city));

    releaseLostTiles(game, (its, tile): void => {
      chosen.push(`${its.name()} ${where([tile])}`);
    });

    expect(chosen).to.eql(['Ours 4,5']);
  });

  it("should tell of each of a city's tiles again", async (): Promise<void> => {
    const { city, game, owners, world } = await setUp(),
      told: Tile[] = [];

    owners.claim(world.get(5, 6), city);
    game.engine.on('territory:changed', (tile: Tile): void => {
      told.push(tile);
    });

    tellOfTiles(game, city);

    expect(where(told)).to.eql(['5,5', '5,6']);
  });

  it('should have tiles held as they are wanted, and leave alone what is held so already', async (): Promise<void> => {
    const { city, game, owners, player, rival, world } = await setUp(),
      theirs = new City(rival, world.get(9, 9), 'Theirs', game.rules),
      seen = new PlayerWorld(rival, world, game.rules),
      [kept, lost, gained] = [city.tile(), world.get(4, 5), world.get(8, 9)],
      holding = owners.filter((entry) => entry.tile() === kept)[0];

    game.playerWorlds.register(seen);
    owners.claim(lost, city);
    game.workedTiles.register(new WorkedTile(lost, city));

    holdTiles(
      game,
      new Map([
        [kept, city],
        [theirs.tile(), theirs],
        [gained, theirs],
      ])
    );

    expect(owners.filter((entry) => entry.tile() === kept)[0]).to.equal(
      holding
    );
    expect(owners.ownerOf(kept)).to.equal(player);
    expect(owners.ownerOf(lost)).to.equal(null);
    expect(owners.ownerOf(gained)).to.equal(rival);
    expect(seen.includes(world.get(7, 8))).to.equal(true);
    expect(game.workedTiles.filter((worked) => worked.tile() === lost)).to.eql(
      []
    );

    holdTiles(game, new Map([[kept, theirs]]));

    expect(owners.cityOf(kept)).to.equal(theirs);
    expect(owners.length).to.equal(1);
  });
});
