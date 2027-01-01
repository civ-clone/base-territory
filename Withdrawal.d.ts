import Move from '@civ-clone/base-unit-action-move/Move';
/** A unit put off somebody's land at once, however far that is, and whatever it is carrying with it. It moves no more this turn. */
export declare class Withdrawal extends Move {
  perform(): boolean;
}
export default Withdrawal;
