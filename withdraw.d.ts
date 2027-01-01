import City from '@civ-clone/core-city/City';
import Game from '@civ-clone/core-game/Game';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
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
/** How units are put off land that isn't theirs, as `options` has it. */
export declare const withdrawal: (
  game: WithdrawGame,
  {
    distance,
    isByLand,
    isByAir,
    mayShare,
    isSafe,
    isPort,
    leaving,
    farthest,
    room,
  }: WithdrawOptions
) => {
  wayOut: (unit: Unit) => Tile | null;
  withdraw: (units: Unit[]) => Unit[];
};
export default withdrawal;
