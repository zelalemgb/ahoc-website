import * as migration_20261222_142037_initial from './20261222_142037_initial';
import * as migration_20261222_151257_existing_content from './20261222_151257_existing_content';
import * as migration_20261222_151637_design_controls from './20261222_151637_design_controls';

export const migrations = [
  {
    up: migration_20261222_142037_initial.up,
    down: migration_20261222_142037_initial.down,
    name: '20261222_142037_initial',
  },
  {
    up: migration_20261222_151257_existing_content.up,
    down: migration_20261222_151257_existing_content.down,
    name: '20261222_151257_existing_content',
  },
  {
    up: migration_20261222_151637_design_controls.up,
    down: migration_20261222_151637_design_controls.down,
    name: '20261222_151637_design_controls'
  },
];
