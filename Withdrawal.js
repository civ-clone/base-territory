"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Withdrawal = void 0;
const Move_1 = require("@civ-clone/base-unit-action-move/Move");
const Moved_1 = require("@civ-clone/core-unit/Rules/Moved");
/** A unit put off somebody's land at once, however far that is, and whatever it is carrying with it. It moves no more this turn. */
class Withdrawal extends Move_1.default {
    perform() {
        const unit = this.unit();
        unit.setBusy();
        unit.setTile(this.to());
        unit.moves().set(0);
        unit.setActive(false);
        this.ruleRegistry().process(Moved_1.default, unit, this);
        return true;
    }
}
exports.Withdrawal = Withdrawal;
exports.default = Withdrawal;
//# sourceMappingURL=Withdrawal.js.map